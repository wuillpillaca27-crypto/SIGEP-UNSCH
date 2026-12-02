// Caché de consultas en Redis (spec 031): catálogos públicos y opciones de trámite por persona.
// Invalidación por generación: toda modificación de administración incrementa sigep:cache:generacion
// y las claves anteriores dejan de usarse (vencen solas). Sin Redis se consulta la base: no hay caché local.
const client = require("prom-client");

const GENERACION = "sigep:cache:generacion";

function resolverTtl(env = process.env, { nombre = "SIGEP_CACHE_TTL", predeterminado = 60, maximo = 600 } = {}) {
  const valor = env[nombre];
  if (valor === undefined || valor === "") return predeterminado;
  if (!/^\d+$/.test(valor) || Number(valor) > maximo) throw new Error(`${nombre} debe ser un entero entre 0 y ${maximo}.`);
  return Number(valor);
}

// Perfil de la sesión (spec 031): vigencia corta porque lo consulta cada petición autenticada.
const resolverTtlSesion = (env = process.env) =>
  resolverTtl(env, { nombre: "SIGEP_CACHE_SESION_TTL", predeterminado: 15, maximo: 60 });

// Varias cachés (consultas y sesiones) comparten generación y métrica; "tipo" las distingue.
const contadores = new WeakMap();
function contadorDe(registro) {
  if (!registro) return null;
  if (!contadores.has(registro)) {
    contadores.set(registro, new client.Counter({
      name: "sigep_cache_consultas_total",
      help: "Consultas a la caché de Redis (catálogos, opciones y sesiones) por resultado",
      labelNames: ["tipo", "resultado"],
      registers: [registro],
    }));
  }
  return contadores.get(registro);
}

function crearCacheConsultas({ cliente = null, ttl = resolverTtl(), registro, avisar = console.warn, tipo = "consultas" } = {}) {
  const consultas = contadorDe(registro);
  const marcar = (resultado) => consultas?.inc({ tipo, resultado });
  const activa = Boolean(cliente) && ttl > 0;
  let avisado = false;
  const fallo = (error) => {
    if (avisado) return;
    avisado = true;
    avisar(JSON.stringify({ nivel: "warn", evento: "cache_no_disponible", detalle: error.message, respaldo: "base_de_datos" }));
  };
  cliente?.on?.("ready", () => { avisado = false; });

  return {
    activa,
    // calcular() devuelve el cuerpo de la respuesta; null o undefined (p. ej. 404) no se guardan.
    async obtener(clave, calcular) {
      if (!activa) { marcar("desactivada"); return calcular(); }
      let llave;
      try {
        if (!cliente.isReady) throw new Error("Redis no está listo");
        const generacion = (await cliente.get(GENERACION)) ?? "0";
        llave = `sigep:cache:${generacion}:${clave}`;
        const guardado = await cliente.get(llave);
        if (guardado !== null) { marcar("acierto"); return JSON.parse(guardado); }
      } catch (error) {
        fallo(error);
        marcar("error");
        return calcular();
      }
      marcar("fallo");
      const valor = await calcular();
      if (valor !== null && valor !== undefined) {
        try { await cliente.set(llave, JSON.stringify(valor), { EX: ttl }); } catch (error) { fallo(error); }
      }
      return valor;
    },
    async invalidar() {
      if (!cliente) return;
      try {
        if (!cliente.isReady) throw new Error("Redis no está listo");
        await cliente.incr(GENERACION);
      } catch (error) {
        fallo(error); // El dato antiguo dura como máximo la vigencia (SIGEP_CACHE_TTL).
      }
    },
  };
}

module.exports = { crearCacheConsultas, resolverTtl, resolverTtlSesion, GENERACION };
