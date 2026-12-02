const cluster = require("node:cluster");
const client = require("prom-client");

const CUBETAS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5];
const RUTA_METRICAS = "/metrics";

// Patrón de ruta acotado: nunca la URL concreta (sin IDs, query string ni datos personales).
function patronRuta(req, estado) {
  if (req.route?.path !== undefined) return `${req.baseUrl ?? ""}${String(req.route.path)}`;
  return estado === 404 ? "no_encontrada" : "sin_patron";
}

function escribirPorDefecto(linea) {
  if (process.env.NODE_ENV === "test") return;
  process.stdout.write(`${JSON.stringify(linea)}\n`);
}

// En un trabajador de node:cluster, pide al proceso principal las métricas agregadas de todos los procesos.
function pedirAlPrincipal({ esperaMs = 5000 } = {}) {
  return new Promise((resolver, rechazar) => {
    const id = `${process.pid}-${Date.now()}-${Math.random()}`;
    const alRecibir = (mensaje) => {
      if (mensaje?.tipo !== "sigep:metricas" || mensaje.id !== id) return;
      clearTimeout(limite);
      process.off("message", alRecibir);
      return mensaje.error ? rechazar(new Error("El proceso principal no pudo agregar las métricas")) : resolver(mensaje.texto);
    };
    const limite = setTimeout(() => {
      process.off("message", alRecibir);
      rechazar(new Error("El proceso principal no respondió"));
    }, esperaMs);
    process.on("message", alRecibir);
    process.send({ tipo: "sigep:metricas", id });
  });
}

function registrarObservabilidad(app, {
  registro = new client.Registry(),
  escribir = escribirPorDefecto,
  proceso = cluster.isWorker ? String(cluster.worker.id) : "1",
  pedirAgregadas = cluster.isWorker ? pedirAlPrincipal : null,
} = {}) {
  client.collectDefaultMetrics({ register: registro, prefix: "sigep_" });
  // Con varios procesos, cada trabajador responde al principal con este registro (spec 031).
  // Crear un AggregatorRegistry instala en el trabajador el listener IPC de prom-client que responde al principal.
  if (cluster.isWorker) {
    new client.AggregatorRegistry(); // eslint-disable-line no-new
    client.AggregatorRegistry.setRegistries([registro]);
  }
  const peticiones = new client.Counter({
    name: "sigep_http_peticiones_total",
    help: "Peticiones HTTP atendidas por la API SIGEP",
    labelNames: ["metodo", "ruta", "estado"],
    registers: [registro],
  });
  const duracion = new client.Histogram({
    name: "sigep_http_duracion_segundos",
    help: "Duración de las peticiones HTTP de la API SIGEP en segundos",
    labelNames: ["metodo", "ruta"],
    buckets: CUBETAS,
    registers: [registro],
  });
  const porProceso = new client.Counter({
    name: "sigep_peticiones_por_proceso_total",
    help: "Peticiones HTTP atendidas por cada proceso de la réplica (spec 031)",
    labelNames: ["proceso"],
    registers: [registro],
  });

  app.use((req, res, next) => {
    if (req.path === RUTA_METRICAS) return next();
    const inicio = process.hrtime.bigint();
    res.on("finish", () => {
      const segundos = Number(process.hrtime.bigint() - inicio) / 1e9;
      const estado = res.statusCode;
      const ruta = patronRuta(req, estado);
      peticiones.inc({ metodo: req.method, ruta, estado: String(estado) });
      duracion.observe({ metodo: req.method, ruta }, segundos);
      porProceso.inc({ proceso });
      try {
        escribir({
          nivel: "info", evento: "peticion", metodo: req.method, ruta, estado,
          duracionMs: Math.round(segundos * 1e6) / 1e3, fecha: new Date().toISOString(),
        });
      } catch { /* Un fallo de log no debe afectar la respuesta. */ }
    });
    return next();
  });

  app.get(RUTA_METRICAS, async (_req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      const cuerpo = pedirAgregadas ? await pedirAgregadas() : await registro.metrics();
      res.set("Content-Type", registro.contentType);
      return res.send(cuerpo);
    } catch {
      return res.status(500).type("text/plain").send("No se pudieron generar las métricas");
    }
  });

  return registro;
}

module.exports = { registrarObservabilidad, patronRuta };
