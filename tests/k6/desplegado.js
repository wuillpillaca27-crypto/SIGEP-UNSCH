// Medición ligera de un SIGEP ya desplegado (spec 038, T013). Solo lecturas públicas: sin cuentas, sin escrituras.
// Uso: k6 run -e BASE_URL=https://<tu-servidor> -e RESUMEN_JSON=resumen.json tests/k6/desplegado.js
// Úsalo solo contra un servidor propio. Nginx limita la API a 20 peticiones/s por IP (ráfaga de 40).
import http from "k6/http";
import { check } from "k6";
import exec from "k6/execution";
import { Counter } from "k6/metrics";

const BASE_URL = (__ENV.BASE_URL || "").replace(/\/$/, "");
if (!/^https?:\/\/\S+$/.test(BASE_URL)) throw new Error("Define BASE_URL con la URL del servidor propio");

const PAUSA_S = 5;
const VUS = 50;
// Escalones de tasa constante (peticiones/s); el último de la API supera a propósito el límite de Nginx.
const ESCALONES = [
  { nombre: "api_5", tasa: 5, duracionS: 30, ruta: "/api/sigep/salud" },
  { nombre: "api_10", tasa: 10, duracionS: 30, ruta: "/api/sigep/salud" },
  { nombre: "api_15", tasa: 15, duracionS: 60, ruta: "/api/sigep/salud" },
  { nombre: "api_30", tasa: 30, duracionS: 30, ruta: "/api/sigep/salud" },
  { nombre: "portal_2", tasa: 2, duracionS: 30, ruta: "/" },
  { nombre: "portal_5", tasa: 5, duracionS: 30, ruta: "/" },
  { nombre: "portal_10", tasa: 10, duracionS: 30, ruta: "/" },
];

const scenarios = {};
const thresholds = {};
let inicio = 0;
for (const { nombre, tasa, duracionS } of ESCALONES) {
  scenarios[nombre] = {
    executor: "constant-arrival-rate", rate: tasa, timeUnit: "1s", duration: `${duracionS}s`,
    startTime: `${inicio}s`, preAllocatedVUs: VUS, maxVUs: VUS, gracefulStop: `${PAUSA_S}s`,
  };
  inicio += duracionS + PAUSA_S;
  // Siempre verdaderos: solo obligan a k6 a calcular las métricas por escalón.
  thresholds[`http_req_duration{scenario:${nombre}}`] = ["p(95)>=0"];
  thresholds[`http_req_failed{scenario:${nombre}}`] = ["rate>=0"];
  thresholds[`http_reqs{scenario:${nombre}}`] = ["count>=0"];
  thresholds[`limitadas_429{scenario:${nombre}}`] = ["count>=0"];
}

const limitadas = new Counter("limitadas_429");
const RUTAS = Object.fromEntries(ESCALONES.map((e) => [e.nombre, e.ruta]));

export const options = { scenarios, thresholds, summaryTrendStats: ["avg", "min", "med", "p(90)", "p(95)", "p(99)", "max"] };

export default function () {
  const ruta = RUTAS[exec.scenario.name];
  const r = http.get(`${BASE_URL}${ruta}`, { tags: { name: ruta } });
  limitadas.add(r.status === 429 ? 1 : 0);
  check(r, { "estado 200": (x) => x.status === 200 });
}

export function handleSummary(datos) {
  const v = (nombre) => datos.metrics[nombre]?.values ?? {};
  const n = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "-").padStart(10);
  const filas = ESCALONES.map(({ nombre }) => {
    const d = v(`http_req_duration{scenario:${nombre}}`);
    return `  ${nombre.padEnd(11)}${n(v(`http_reqs{scenario:${nombre}}`).count, 0)}${n(d.med)}${n(d["p(95)"])}${n(d["p(99)"])}` +
      `${n(v(`http_req_failed{scenario:${nombre}}`).rate * 100, 2)}${n(v(`limitadas_429{scenario:${nombre}}`).count, 0)}`;
  });
  const total = v("http_req_duration");
  const texto = [
    "", "SIGEP k6 · servidor desplegado (lecturas públicas)",
    `  ${"Escalón".padEnd(11)}${["Peticiones", "med (ms)", "p95 (ms)", "p99 (ms)", "Fallos %", "429"].map((t) => t.padStart(10)).join("")}`,
    ...filas, "",
    `  vus_max: ${v("vus_max").max} · vus (máx. activos): ${v("vus").max} · iterations: ${v("iterations").count} · http_reqs: ${v("http_reqs").count}`,
    `  http_req_failed: ${(v("http_req_failed").rate * 100).toFixed(2)} % · p95: ${total["p(95)"]?.toFixed(1)} ms · p99: ${total["p(99)"]?.toFixed(1)} ms` +
      ` · dropped_iterations: ${v("dropped_iterations").count ?? 0}`, "",
  ].join("\n");
  const salida = { stdout: texto };
  if (__ENV.RESUMEN_JSON) salida[__ENV.RESUMEN_JSON] = JSON.stringify(datos, null, 2);
  return salida;
}
