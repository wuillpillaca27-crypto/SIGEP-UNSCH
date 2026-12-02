// Cuentas de carga derivadas de una semilla secreta (spec 032, contracts/cuentas-derivadas.md).
// El servidor de pruebas y los generadores k6 calculan la misma contraseña por separado: no hay archivo de cuentas.
// Nunca se incluye la semilla en mensajes de error ni en salidas.
const { createHmac } = require("node:crypto");

const MAXIMO_CUENTAS = 20000;
const PREFIJO_MENSAJE = "sigep-carga-v1:";
const FORMATO_SEMILLA = /^[A-Za-z0-9_-]{43,}$/;

function validarSemilla(semilla, nombre = "SIGEP_CARGA_SEMILLA") {
  if (typeof semilla !== "string" || !FORMATO_SEMILLA.test(semilla)) {
    throw new Error(`${nombre} debe tener al menos 43 caracteres base64url (32 bytes aleatorios). ` +
      "Genérala con: node -e \"console.log(require('crypto').randomBytes(32).toString('base64url'))\"");
  }
  return semilla;
}

function validarNumero(n) {
  if (!Number.isSafeInteger(n) || n < 1 || n > MAXIMO_CUENTAS) {
    throw new Error(`El número de cuenta debe ser un entero entre 1 y ${MAXIMO_CUENTAS}.`);
  }
  return n;
}

const contrasena = (semilla, n) =>
  createHmac("sha256", semilla).update(`${PREFIJO_MENSAJE}${validarNumero(n)}`).digest("base64url");
const correo = (n) => `sigep-carga-${validarNumero(n)}@carga.sigep.test`;
const dni = (n) => `92${String(validarNumero(n)).padStart(8, "0")}`;
const codigoUniv = (n) => `CARGA-${validarNumero(n)}`;

// Cuentas del segmento i de N con V usuarios virtuales en total: bloques de ⌈V/N⌉ sin solapes.
function rangoDeSegmento(indice, total, vus) {
  if (!Number.isInteger(total) || total < 1 || total > 5) throw new Error("El número de segmentos debe estar entre 1 y 5.");
  if (!Number.isInteger(indice) || indice < 0 || indice >= total) throw new Error("El índice de segmento está fuera de rango.");
  if (!Number.isInteger(vus) || vus < 1) throw new Error("Los usuarios virtuales deben ser un entero positivo.");
  const cantidad = Math.ceil(vus / total);
  const inicial = indice * cantidad + 1;
  if (inicial + cantidad - 1 > MAXIMO_CUENTAS) throw new Error(`El reparto necesita más de ${MAXIMO_CUENTAS} cuentas.`);
  return { inicial, cantidad };
}

module.exports = { MAXIMO_CUENTAS, PREFIJO_MENSAJE, validarSemilla, contrasena, correo, dni, codigoUniv, rangoDeSegmento };
