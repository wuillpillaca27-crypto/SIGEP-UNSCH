#!/usr/bin/env node
// Verifica Prometheus y Grafana (perfil "observabilidad"). Uso: node verificar-observabilidad.js
// Genera algo de tráfico en la API a través de Nginx y comprueba que Prometheus lo recolecta.
const NGINX = process.env.SIGEP_URL || "http://localhost:8080";
const PROMETHEUS = "http://127.0.0.1:9090";
const GRAFANA = "http://127.0.0.1:3001";
const resultados = [];
const comprobar = (nombre, ok, detalle = "") => resultados.push({ nombre, ok, detalle });
const esperar = (ms) => new Promise((listo) => setTimeout(listo, ms));

async function consultar(expr) {
  const r = await fetch(`${PROMETHEUS}/api/v1/query?query=${encodeURIComponent(expr)}`);
  return (await r.json()).data?.result ?? [];
}

async function principal() {
  for (let i = 0; i < 5; i += 1) await fetch(`${NGINX}/api/sigep/salud`);

  // Prometheus recolecta cada 15 s: se reintenta hasta 60 s.
  let objetivos = [];
  let peticiones = [];
  for (let intento = 0; intento < 12; intento += 1) {
    objetivos = (await (await fetch(`${PROMETHEUS}/api/v1/targets`)).json()).data.activeTargets;
    peticiones = await consultar('sigep_http_peticiones_total{ruta="/api/salud"}');
    const replicasActivas = objetivos.filter((t) => t.labels.job === "sigep-api" && t.health === "up").length;
    if (objetivos.every((t) => t.health === "up") && peticiones.length && replicasActivas === Number(process.env.SIGEP_API_REPLICAS || 1)) break;
    await esperar(5000);
  }
  for (const t of objetivos) comprobar(`Prometheus recolecta ${t.labels.job} (${t.labels.instance})`, t.health === "up", t.health);
  // Spec 031: una instancia por réplica de la API y PgBouncer recolectado.
  const replicas = Number(process.env.SIGEP_API_REPLICAS || 1);
  const instanciasApi = objetivos.filter((t) => t.labels.job === "sigep-api" && t.health === "up").length;
  comprobar(`Prometheus recolecta las ${replicas} réplicas de la API`, instanciasApi === replicas, `${instanciasApi} activas`);
  comprobar("Prometheus recolecta PgBouncer", objetivos.some((t) => t.labels.job === "pgbouncer" && t.health === "up"));
  comprobar("Prometheus tiene métricas de la API (/api/salud)", peticiones.length > 0);

  const reglas = (await (await fetch(`${PROMETHEUS}/api/v1/rules`)).json()).data.groups.flatMap((g) => g.rules);
  comprobar("Reglas de alerta cargadas", reglas.length >= 5, `${reglas.length} reglas`);

  const salud = await fetch(`${GRAFANA}/api/health`);
  comprobar("Grafana responde", salud.ok, `estado ${salud.status}`);
  const anonimo = await fetch(`${GRAFANA}/api/search`);
  comprobar("Grafana exige iniciar sesión", anonimo.status === 401, `estado ${anonimo.status}`);

  const publico = await fetch(`${NGINX}/metrics`);
  comprobar("Las métricas siguen ocultas en Nginx", publico.status === 404, `estado ${publico.status}`);

  let fallos = 0;
  for (const { nombre, ok, detalle } of resultados) {
    if (!ok) fallos += 1;
    console.log(`${ok ? "✔" : "✘"} ${nombre}${detalle ? ` (${detalle})` : ""}`);
  }
  console.log(fallos ? `\n${fallos} comprobación(es) fallida(s).` : "\nObservabilidad verificada.");
  process.exitCode = fallos ? 1 : 0;
}

principal().catch((error) => { console.error(`No se pudo verificar la observabilidad: ${error.message}`); process.exitCode = 1; });
