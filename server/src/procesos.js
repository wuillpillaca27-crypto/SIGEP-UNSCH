// Procesos de la API por réplica (spec 031). Con SIGEP_API_PROCESOS > 1 el proceso principal crea
// trabajadores node:cluster que comparten el puerto, los repone si caen y agrega sus métricas.
const { entero } = require("./conexiones");

const MAX_REPOSICIONES = 5;
const VENTANA_REPOSICION_MS = 60_000;

const resolverProcesos = (env = process.env) => entero(env, "SIGEP_API_PROCESOS", 1, 1, 4);
const registrar = (evento, datos = {}) => JSON.stringify({ nivel: "warn", evento, ...datos, fecha: new Date().toISOString() });

/**
 * Devuelve true si este proceso es el principal y coordina trabajadores; el llamador no debe iniciar la API.
 * Devuelve false con un solo proceso o en un trabajador: el llamador inicia la API como siempre.
 */
function coordinarProcesos(procesos, {
  cluster = require("node:cluster"),
  avisar = console.warn,
  retrasoMs = 1000,
  registrarSenales = true,
  salir = (codigo) => process.exit(codigo),
  agregador,
  ahora = Date.now,
} = {}) {
  if (procesos <= 1 || !cluster.isPrimary) return false;
  const metricas = agregador ?? new (require("prom-client").AggregatorRegistry)();
  const caidas = [];
  let cerrando = false;

  for (let i = 0; i < procesos; i += 1) cluster.fork();

  cluster.on("exit", (trabajador, codigo, senal) => {
    if (cerrando) return;
    const instante = ahora();
    while (caidas.length && caidas[0] <= instante - VENTANA_REPOSICION_MS) caidas.shift();
    if (caidas.length >= MAX_REPOSICIONES) {
      avisar(registrar("procesos_sin_reposicion", { maximo: MAX_REPOSICIONES, ventanaSegundos: VENTANA_REPOSICION_MS / 1000 }));
      cerrando = true;
      for (const otro of Object.values(cluster.workers ?? {})) otro?.kill?.("SIGTERM");
      salir(1);
      return;
    }
    caidas.push(instante);
    avisar(registrar("proceso_repuesto", { trabajador: trabajador.id, codigo, senal }));
    setTimeout(() => { if (!cerrando) cluster.fork(); }, retrasoMs);
  });

  // Un trabajador pide por IPC las métricas de todos los procesos (ver middleware/observabilidad.js).
  cluster.on("message", (trabajador, mensaje) => {
    if (mensaje?.tipo !== "sigep:metricas") return;
    metricas.clusterMetrics()
      .then((texto) => trabajador.send({ tipo: "sigep:metricas", id: mensaje.id, texto }))
      .catch(() => trabajador.send({ tipo: "sigep:metricas", id: mensaje.id, error: true }));
  });

  if (registrarSenales) {
    for (const senal of ["SIGTERM", "SIGINT"]) {
      process.once(senal, () => {
        cerrando = true;
        for (const trabajador of Object.values(cluster.workers ?? {})) trabajador?.kill?.("SIGTERM");
        setTimeout(() => salir(0), 10_000).unref();
        cluster.on("exit", () => { if (!Object.keys(cluster.workers ?? {}).length) salir(0); });
      });
    }
  }
  console.log(JSON.stringify({ nivel: "info", evento: "procesos_iniciados", procesos }));
  return true;
}

module.exports = { coordinarProcesos, resolverProcesos };
