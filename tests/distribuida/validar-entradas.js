// Salvaguardas de la medición distribuida (spec 032, contracts/workflow.md, research R10).
// Se ejecutan antes de la aprobación y de cualquier carga. Orden: comprobaciones sin red, después la resolución
// DNS (destino público) y por último una sola petición de salud por HTTPS para validar el certificado.
// Nunca se muestra la semilla.
const dns = require("node:dns/promises");
const { BlockList, isIP } = require("node:net");
const { appendFileSync } = require("node:fs");

const DOMINIO_INSTITUCIONAL = "unsch.edu.pe";
const FORMATO_SEMILLA = /^[A-Za-z0-9_-]{43,}$/;

class ErrorValidacion extends Error {}
const fallar = (mensaje) => { throw new ErrorValidacion(mensaje); };

// Direcciones que no son un servidor público de Internet.
const noPublicas = new BlockList();
for (const [red, prefijo] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
]) noPublicas.addSubnet(red, prefijo, "ipv4");
for (const [red, prefijo] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["2001:db8::", 32], ["64:ff9b::", 96]]) {
  noPublicas.addSubnet(red, prefijo, "ipv6");
}

function esPublica(direccion) {
  const tipo = isIP(direccion);
  if (!tipo) return false;
  if (tipo === 6) {
    const mapeada = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(direccion);
    if (mapeada) return esPublica(mapeada[1]);
  }
  return !noPublicas.check(direccion, tipo === 4 ? "ipv4" : "ipv6");
}

const normalizarHost = (host) => String(host || "").trim().toLowerCase().replace(/\.$/, "");

function entero(valor, nombre, minimo, maximo) {
  const numero = Number(valor);
  if (!/^\d+$/.test(String(valor ?? "").trim()) || numero < minimo || numero > maximo) {
    fallar(`${nombre} debe ser un entero entre ${minimo} y ${maximo}.`);
  }
  return numero;
}

function dominiosProtegidos(lista = "") {
  const dominios = String(lista).split(",").map(normalizarHost).filter(Boolean);
  return [...new Set([DOMINIO_INSTITUCIONAL, ...dominios])];
}

const enDominio = (host, dominio) => host === dominio || host.endsWith(`.${dominio}`);

function segmentosPara(total) {
  const fraccion = (i) => (i === 0 ? "0" : i === total ? "1" : `${i}/${total}`);
  return {
    segmentos: Array.from({ length: total }, (_, i) => i),
    secuencia: Array.from({ length: total + 1 }, (_, i) => fraccion(i)).join(","),
    fracciones: Array.from({ length: total }, (_, i) => `${fraccion(i)}:${fraccion(i + 1)}`),
  };
}

async function comprobarHttpsPorDefecto(url) {
  // fetch de Node verifica el certificado TLS; un certificado inválido lanza un error.
  const respuesta = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15000) });
  if (respuesta.status !== 200) throw new Error(`estado ${respuesta.status}`);
}

/**
 * entradas: { base_url, generadores, perfil, meta_por_segundo, confirmacion, entorno_de_pruebas }
 * opciones: { semilla, dominios (texto separado por comas), resolver(host) → [{ address }], comprobarHttps(url) }
 */
async function validar(entradas, { semilla, dominios = "", resolver = (host) => dns.lookup(host, { all: true }), comprobarHttps = comprobarHttpsPorDefecto } = {}) {
  const generadores = entero(entradas.generadores, "generadores", 1, 5);
  const perfil = String(entradas.perfil || "");
  if (!["humo", "capacidad"].includes(perfil)) fallar("perfil debe ser humo o capacidad.");
  const meta = entero(entradas.meta_por_segundo, "meta_por_segundo", 1, 220);
  if (typeof semilla !== "string" || !FORMATO_SEMILLA.test(semilla)) {
    fallar("Configura el secreto SIGEP_CARGA_SEMILLA (al menos 43 caracteres base64url; ver specs/032-k6-distribuido/quickstart.md).");
  }
  let url;
  try { url = new URL(String(entradas.base_url || "").trim()); } catch { fallar("base_url no es una dirección válida."); }
  if (url.protocol !== "https:") fallar("Solo se admiten direcciones HTTPS.");
  if (url.username || url.password) fallar("La dirección no puede incluir credenciales.");
  if (url.search || url.hash) fallar("La dirección no puede incluir parámetros ni fragmentos.");
  const host = normalizarHost(url.hostname.replace(/^\[|\]$/g, ""));
  if (normalizarHost(entradas.confirmacion) !== host) fallar(`La confirmación debe ser exactamente ${host}.`);
  const entornoDePruebas = entradas.entorno_de_pruebas === true || String(entradas.entorno_de_pruebas).toLowerCase() === "true";
  const protegido = dominiosProtegidos(dominios).find((dominio) => enDominio(host, dominio));
  if (protegido && !entornoDePruebas) {
    fallar(`${host} es un dominio de producción institucional (${protegido}). Solo se admite con entorno_de_pruebas=true.`);
  }
  let direcciones;
  try { direcciones = isIP(host) ? [{ address: host }] : await resolver(host); } catch { fallar(`No se pudo resolver ${host}.`); }
  if (!direcciones?.length || !direcciones.every(({ address }) => esPublica(address))) {
    fallar("El destino debe ser un servidor público: resuelve a una dirección privada, local o reservada.");
  }
  const rutaApi = url.pathname.replace(/\/+$/, "") || "/api";
  try {
    await comprobarHttps(`${url.origin}${rutaApi}/salud`);
  } catch {
    fallar("No se pudo verificar el destino por HTTPS (certificado inválido o /salud inaccesible).");
  }
  return {
    host, origen: url.origin, rutaApi, perfil, meta, generadores, entornoDePruebas, dominioProtegido: protegido || null,
    ...segmentosPara(generadores),
  };
}

// CLI para GitHub Actions: lee las entradas del entorno y escribe las salidas en $GITHUB_OUTPUT.
async function principal(env = process.env) {
  try {
    const resultado = await validar({
      base_url: env.ENTRADA_BASE_URL, generadores: env.ENTRADA_GENERADORES, perfil: env.ENTRADA_PERFIL,
      meta_por_segundo: env.ENTRADA_META, confirmacion: env.ENTRADA_CONFIRMACION, entorno_de_pruebas: env.ENTRADA_ENTORNO_DE_PRUEBAS,
    }, { semilla: env.SIGEP_CARGA_SEMILLA, dominios: env.SIGEP_DOMINIOS_PRODUCCION });
    const salidas = {
      host: resultado.host, origen: resultado.origen, ruta_api: resultado.rutaApi, perfil: resultado.perfil, meta: resultado.meta,
      generadores: resultado.generadores, segmentos: JSON.stringify(resultado.segmentos), secuencia: resultado.secuencia,
      fracciones: JSON.stringify(resultado.fracciones), entorno_de_pruebas: String(resultado.entornoDePruebas),
    };
    if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, Object.entries(salidas).map(([k, v]) => `${k}=${v}\n`).join(""));
    console.log(`✔ Destino validado: ${resultado.host} · ${resultado.generadores} generadores · perfil ${resultado.perfil}` +
      `${resultado.dominioProtegido ? ` · ENTORNO DE PRUEBAS en ${resultado.dominioProtegido}` : ""}`);
    return 0;
  } catch (error) {
    const mensaje = error instanceof ErrorValidacion ? error.message : "Error inesperado al validar las entradas.";
    console.error(`::error::${mensaje}`);
    return 1;
  }
}

if (require.main === module) principal().then((codigo) => { process.exitCode = codigo; });

module.exports = { validar, principal, esPublica, dominiosProtegidos, segmentosPara, ErrorValidacion };
