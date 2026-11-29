const { existsSync, mkdirSync, realpathSync } = require("node:fs");
const { basename, dirname, isAbsolute, join, relative, resolve, sep } = require("node:path");

const SERVIDOR = resolve(__dirname, "..");
const CARPETA_LOCAL = resolve(SERVIDOR, ".sigep-local");

// Resuelve la ruta real del ancestro existente más cercano para detectar enlaces que salgan de la base.
function rutaReal(ruta) {
  const pendientes = [];
  let actual = ruta;
  while (!existsSync(actual)) {
    pendientes.unshift(basename(actual));
    const padre = dirname(actual);
    if (padre === actual) break;
    actual = padre;
  }
  return join(realpathSync(actual), ...pendientes);
}

function dentroDe(base, ruta) {
  const rel = relative(base, ruta);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}

/**
 * Devuelve la ruta de un archivo de credenciales de prueba. Sin valor, usa la predeterminada.
 * Con valor (relativo a server/ o absoluto), exige que quede bajo server/.sigep-local/ y crea su carpeta.
 */
function resolverRutaCredenciales(valor, { base = CARPETA_LOCAL, predeterminada, servidor = SERVIDOR } = {}) {
  mkdirSync(base, { recursive: true });
  if (valor === undefined || valor === "") {
    if (predeterminada) mkdirSync(dirname(predeterminada), { recursive: true });
    return predeterminada;
  }
  if (valor.split(/[\\/]/).includes("..")) {
    throw new Error("La ruta de credenciales no puede contener '..'.");
  }
  const candidata = isAbsolute(valor) ? resolve(valor) : resolve(servidor, valor);
  const baseReal = realpathSync(base);
  if (!dentroDe(baseReal, rutaReal(candidata))) {
    throw new Error(`La ruta de credenciales debe quedar dentro de ${base}${sep}.`);
  }
  mkdirSync(dirname(candidata), { recursive: true });
  if (!dentroDe(baseReal, realpathSync(dirname(candidata)))) {
    throw new Error("La carpeta de credenciales resuelve fuera de .sigep-local.");
  }
  return candidata;
}

module.exports = { CARPETA_LOCAL, resolverRutaCredenciales };
