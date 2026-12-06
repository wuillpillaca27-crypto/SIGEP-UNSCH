#!/usr/bin/env node
// Crea el entorno temporal de Newman combinando una plantilla pública con las cuentas sintéticas de la corrida.
// Uso: node tests/postman/generar-entorno.js --plantilla <json> --cuentas <tsv> --salida <json>
// Las rutas de cuentas y salida deben quedar bajo server/.sigep-local/. Nunca imprime credenciales.
const { readFileSync, writeFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { resolverRutaCredenciales } = require("../../server/scripts/rutas-corrida");

function argumento(nombre) {
  const indice = process.argv.indexOf(`--${nombre}`);
  const valor = indice >= 0 ? process.argv[indice + 1] : undefined;
  if (!valor) throw new Error(`Falta --${nombre}.`);
  return valor;
}

function leerCuentas(texto) {
  const [cabecera, ...filas] = texto.replace(/\r/g, "").trim().split("\n");
  const columnas = cabecera.split("\t");
  return new Map(filas.map((fila) => {
    const valores = fila.split("\t");
    const registro = Object.fromEntries(columnas.map((columna, i) => [columna, valores[i]]));
    return [registro.Cuenta, registro];
  }));
}

function principal() {
  const plantilla = JSON.parse(readFileSync(resolve(argumento("plantilla")), "utf8"));
  const cuentas = leerCuentas(readFileSync(resolverRutaCredenciales(resolve(argumento("cuentas"))), "utf8"));
  const salida = resolverRutaCredenciales(resolve(argumento("salida")));
  const valores = [...plantilla.values];
  for (const clave of ["maestria", "diplomado", "administracion", "tesoreria"]) {
    const cuenta = cuentas.get(clave);
    if (!cuenta?.DNI || !cuenta["Contraseña"]) {
      throw new Error(`El TSV no tiene la cuenta '${clave}'. Ejecuta db:seed:demo sobre una base vacía.`);
    }
    valores.push(
      { key: `${clave}Dni`, value: cuenta.DNI, type: "default", enabled: true },
      { key: `${clave}Password`, value: cuenta["Contraseña"], type: "secret", enabled: true },
    );
  }
  writeFileSync(salida, JSON.stringify({ ...plantilla, values: valores }, null, 2), { mode: 0o600 });
  console.log("Entorno de Newman generado para la corrida (credenciales omitidas en la salida).");
}

try {
  principal();
} catch (error) {
  console.error(`No se pudo generar el entorno de Newman: ${error.message}`);
  process.exit(1);
}
