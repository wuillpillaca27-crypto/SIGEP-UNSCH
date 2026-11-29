#!/usr/bin/env node
// Crea deploy/.env.prod con secretos aleatorios. Nunca se versiona (.gitignore ignora .env*).
// Uso: node generar-secretos.js [--origen https://sigep.ejemplo.edu.pe] [--puerto 80] [--forzar]
const { randomBytes } = require("node:crypto");
const { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { resolve } = require("node:path");

const destino = resolve(__dirname, ".env.prod");
const argumento = (nombre, defecto) => {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : defecto;
};
const puerto = argumento("puerto", "8080");
const origen = argumento("origen", puerto === "80" ? "http://localhost" : `http://localhost:${puerto}`);

if (!/^\d{1,5}$/.test(puerto)) throw new Error("--puerto debe ser numérico.");
if (!/^https?:\/\/[^/\s?#]+$/.test(origen)) throw new Error("--origen debe ser como https://dominio (sin ruta ni barra final).");
// Claves que versiones nuevas del despliegue pueden necesitar; se agregan sin tocar las existentes.
const completables = { GRAFANA_ADMIN_PASSWORD: () => randomBytes(18).toString("base64url") };

if (existsSync(destino) && !process.argv.includes("--forzar")) {
  const actual = readFileSync(destino, "utf8");
  const faltantes = Object.keys(completables).filter((clave) => !new RegExp(`^${clave}=`, "m").test(actual));
  if (!faltantes.length) {
    console.log("deploy/.env.prod ya existe y está completo. No se modifica (usa --forzar solo para una base nueva).");
    process.exit(0);
  }
  appendFileSync(destino, `${actual.endsWith("\n") ? "" : "\n"}${faltantes.map((c) => `${c}=${completables[c]()}`).join("\n")}\n`);
  console.log(`deploy/.env.prod completado con: ${faltantes.join(", ")}. Los valores existentes no cambiaron.`);
  process.exit(0);
}

const contenido = [
  "# Generado por generar-secretos.js. NO subir a Git ni compartir.",
  `POSTGRES_PASSWORD=${randomBytes(24).toString("hex")}`,
  `SIGEP_JWT_SECRET=${randomBytes(48).toString("base64url")}`,
  `SIGEP_ORIGEN_PUBLICO=${origen}`,
  `SIGEP_PUERTO_HTTP=${puerto}`,
  "SIGEP_RESPALDO_CADA_SEGUNDOS=86400",
  ...Object.entries(completables).map(([clave, generar]) => `${clave}=${generar()}`),
  "",
].join("\n");
writeFileSync(destino, contenido, { mode: 0o600 });
mkdirSync(resolve(__dirname, "respaldos"), { recursive: true });
console.log(`deploy/.env.prod creado (origen ${origen}, puerto ${puerto}). Los secretos no se muestran.`);
