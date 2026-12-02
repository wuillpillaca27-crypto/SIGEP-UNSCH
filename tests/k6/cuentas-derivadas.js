// Copia para k6 de server/scripts/cuentas-derivadas.js (spec 032). Una prueba de Jest comprueba que ambas
// producen los mismos valores. No registra la semilla ni las contraseñas.
import crypto from "k6/crypto";

const FORMATO_SEMILLA = /^[A-Za-z0-9_-]{43,}$/;

export function validarSemilla(semilla) {
  if (typeof semilla !== "string" || !FORMATO_SEMILLA.test(semilla)) {
    throw new Error("SIGEP_CARGA_SEMILLA debe tener al menos 43 caracteres base64url (32 bytes aleatorios)");
  }
  return semilla;
}

// Mismo formato que leerCuentas() del TSV para reutilizar iniciarSesiones().
export function cuentaDerivada(n, semilla) {
  return {
    Cuenta: String(n),
    Correo: `sigep-carga-${n}@carga.sigep.test`,
    "Contraseña": crypto.hmac("sha256", semilla, `sigep-carga-v1:${n}`, "base64rawurl"),
  };
}
