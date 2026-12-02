// Latencia base de un generador hacia el destino (spec 032, research R12): 20 peticiones secuenciales a
// GET <origen><ruta_api>/salud sin carga. Escribe latencia-<segmento>.json; no registra cabeceras ni cuerpos.
// Uso: node tests/distribuida/latencia.js <url-de-la-api> <segmento> <archivo-salida>
const { writeFileSync } = require("node:fs");

const MUESTRAS = 20;

function percentil(valores, p) {
  const orden = [...valores].sort((a, b) => a - b);
  if (!orden.length) return null;
  const posicion = (p / 100) * (orden.length - 1);
  const bajo = Math.floor(posicion);
  const alto = Math.ceil(posicion);
  return Math.round((orden[bajo] + (orden[alto] - orden[bajo]) * (posicion - bajo)) * 100) / 100;
}

async function medir(api, { muestras = MUESTRAS, pedir = (url) => fetch(url, { signal: AbortSignal.timeout(10000) }) } = {}) {
  const tiempos = [];
  let fallidas = 0;
  for (let i = 0; i < muestras; i += 1) {
    const inicio = performance.now();
    try {
      const respuesta = await pedir(`${api.replace(/\/+$/, "")}/salud`);
      await respuesta.arrayBuffer();
      if (respuesta.status === 200) tiempos.push(performance.now() - inicio); else fallidas += 1;
    } catch {
      fallidas += 1;
    }
  }
  return { muestras, p50Ms: percentil(tiempos, 50), p95Ms: percentil(tiempos, 95), fallidas };
}

async function principal([api, segmento, archivo] = process.argv.slice(2)) {
  if (!api || !/^\d$/.test(segmento ?? "") || !archivo) {
    console.error("Uso: node tests/distribuida/latencia.js <url-de-la-api> <segmento> <archivo-salida>");
    return 2;
  }
  const resultado = { segmento: Number(segmento), ...(await medir(api)) };
  writeFileSync(archivo, JSON.stringify(resultado, null, 2));
  console.log(`Latencia base del generador ${resultado.segmento + 1}: p50 ${resultado.p50Ms} ms · p95 ${resultado.p95Ms} ms · fallidas ${resultado.fallidas}`);
  return 0;
}

if (require.main === module) principal().then((codigo) => { process.exitCode = codigo; });

module.exports = { percentil, medir, principal };
