#!/usr/bin/env node
// Verificación de humo del despliegue (local o servidor). Uso: node verificar.js [http://localhost:8080]
const base = (process.argv[2] || "http://localhost:8080").replace(/\/$/, "");
const comprobaciones = [];
const comprobar = (nombre, ok, detalle = "") => comprobaciones.push({ nombre, ok, detalle });

async function principal() {
  const portada = await fetch(`${base}/`);
  comprobar("El portal responde en /", portada.status === 200, `estado ${portada.status}`);
  comprobar("Cabecera X-Content-Type-Options", portada.headers.get("x-content-type-options") === "nosniff");
  comprobar("Cabecera X-Frame-Options", portada.headers.get("x-frame-options") === "DENY");
  comprobar("Nginx no revela su versión", !/\d/.test(portada.headers.get("server") ?? ""), portada.headers.get("server") ?? "");

  const salud = await fetch(`${base}/api/sigep/salud`);
  const cuerpo = await salud.json().catch(() => ({}));
  comprobar("La API y PostgreSQL están disponibles", salud.status === 200 && cuerpo.baseDatos === "disponible", `estado ${salud.status}`);

  const metricas = await fetch(`${base}/metrics`);
  comprobar("/metrics no es público", metricas.status === 404, `estado ${metricas.status}`);
  const docs = await fetch(`${base}/api-docs`);
  comprobar("/api-docs no es público", docs.status === 404, `estado ${docs.status}`);

  const demo = await fetch(`${base}/api/sigep/auth/login`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify({ dni: "99008001", password: "clave-de-prueba-123" }),
  });
  comprobar("Las cuentas de demostración no inician sesión", demo.status === 401, `estado ${demo.status}`);

  const ajeno = await fetch(`${base}/api/sigep/auth/login`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: "https://sitio-ajeno.example" },
    body: JSON.stringify({ dni: "12345678", password: "x" }),
  });
  comprobar("Se rechazan peticiones de otros orígenes", ajeno.status === 403, `estado ${ajeno.status}`);

  let fallos = 0;
  for (const { nombre, ok, detalle } of comprobaciones) {
    if (!ok) fallos += 1;
    console.log(`${ok ? "✔" : "✘"} ${nombre}${detalle ? ` (${detalle})` : ""}`);
  }
  console.log(fallos ? `\n${fallos} comprobación(es) fallida(s).` : `\nDespliegue verificado en ${base}.`);
  process.exitCode = fallos ? 1 : 0;
}

principal().catch((error) => { console.error(`No se pudo verificar ${base}: ${error.message}`); process.exitCode = 1; });
