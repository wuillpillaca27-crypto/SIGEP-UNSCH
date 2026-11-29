#!/usr/bin/env node
// Crea deploy/.env.prod con secretos aleatorios. Nunca se versiona (.gitignore ignora .env*).
// Uso: node generar-secretos.js [--origen https://sigep.ejemplo.edu.pe] [--puerto 80] [--forzar]
const { randomBytes } = require("node:crypto");
const { existsSync, mkdirSync, writeFileSync } = require("node:fs");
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
if (existsSync(destino) && !process.argv.includes("--forzar")) {
  console.error("Ya existe deploy/.env.prod. No se sobrescribe: cambiar la contraseña rompería el acceso a la base existente.");
  console.error("Si de verdad quieres regenerarlo (base nueva), usa --forzar.");
  process.exit(1);
}

const contenido = [
  "# Generado por generar-secretos.js. NO subir a Git ni compartir.",
  `POSTGRES_PASSWORD=${randomBytes(24).toString("hex")}`,
  `SIGEP_JWT_SECRET=${randomBytes(48).toString("base64url")}`,
  `SIGEP_ORIGEN_PUBLICO=${origen}`,
  `SIGEP_PUERTO_HTTP=${puerto}`,
  "SIGEP_RESPALDO_CADA_SEGUNDOS=86400",
  "",
].join("\n");
writeFileSync(destino, contenido, { mode: 0o600 });
mkdirSync(resolve(__dirname, "respaldos"), { recursive: true });
console.log(`deploy/.env.prod creado (origen ${origen}, puerto ${puerto}). Los secretos no se muestran.`);
