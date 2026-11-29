// Perfiles de humo, carga y estrés. Uso: k6 run tests/k6/perfiles.js -e PERFIL=humo -e CUENTAS_K6_FILE=<tsv>
import { sleep } from "k6";
import exec from "k6/execution";
import { BASE_URL, iniciarSesion, leerCuentas, recorrido } from "./api.js";

const PERFIL = __ENV.PERFIL || "humo";
const UMBRALES = { "http_req_duration{fase:recorrido}": ["p(95)<500"], "http_req_failed{fase:recorrido}": ["rate<0.01"] };

const ESCENARIOS = {
  humo: { executor: "constant-vus", vus: 2, duration: "30s" },
  carga: { executor: "ramping-vus", startVUs: 0, stages: [
    { duration: "1m", target: 50 }, { duration: "5m", target: 50 }, { duration: "1m", target: 0 }] },
  estres: { executor: "ramping-vus", startVUs: 0, stages: [
    { duration: "10s", target: 50 }, { duration: "2m", target: 50 },
    { duration: "10s", target: 100 }, { duration: "2m", target: 100 },
    { duration: "10s", target: 150 }, { duration: "2m", target: 150 },
    { duration: "10s", target: 200 }, { duration: "2m", target: 200 },
    { duration: "20s", target: 0 }] },
};
const MAX_VUS = { humo: 2, carga: 50, estres: 200 };

if (!ESCENARIOS[PERFIL]) throw new Error(`PERFIL debe ser humo, carga o estres (recibido: ${PERFIL})`);
const cuentas = leerCuentas(open(__ENV.CUENTAS_K6_FILE || "/corrida/cuentas-carga.tsv"));
if (cuentas.length < MAX_VUS[PERFIL]) {
  throw new Error(`El perfil ${PERFIL} necesita ${MAX_VUS[PERFIL]} cuentas y el TSV tiene ${cuentas.length}`);
}

export const options = {
  scenarios: { [PERFIL]: ESCENARIOS[PERFIL] },
  setupTimeout: "5m",
  // En estrés los umbrales se informan en el resumen, pero no bloquean (condiciones siempre verdaderas
  // que solo sirven para que k6 calcule las submétricas del recorrido).
  thresholds: PERFIL === "estres"
    ? { "http_req_duration{fase:recorrido}": ["p(95)>=0"], "http_req_failed{fase:recorrido}": ["rate>=0"] }
    : { ...UMBRALES, "checks{fase:recorrido}": ["rate>0.99"] },
  summaryTrendStats: ["avg", "p(90)", "p(95)", "max"],
};

// Una cuenta distinta por usuario virtual; cada una inicia sesión una sola vez.
export function setup() {
  return { cookies: cuentas.slice(0, MAX_VUS[PERFIL]).map(iniciarSesion) };
}

export default function (datos) {
  const cookie = datos.cookies[(exec.vu.idInTest - 1) % datos.cookies.length];
  recorrido(cookie);
  sleep(1);
}

export function handleSummary(datos) {
  const duracion = datos.metrics["http_req_duration{fase:recorrido}"] || datos.metrics.http_req_duration;
  const fallos = datos.metrics["http_req_failed{fase:recorrido}"] || datos.metrics.http_req_failed;
  const p95 = duracion?.values?.["p(95)"] ?? NaN;
  const tasa = fallos?.values?.rate ?? NaN;
  const cumple = p95 < 500 && tasa < 0.01;
  const texto = [
    "",
    `SIGEP k6 · perfil ${PERFIL} contra ${BASE_URL}`,
    `  p95 recorrido: ${p95.toFixed(1)} ms (umbral < 500)`,
    `  errores recorrido: ${(tasa * 100).toFixed(2)} % (umbral < 1 %)`,
    `  iteraciones: ${datos.metrics.iterations?.values?.count ?? 0}`,
    `  resultado de umbrales: ${cumple ? "CUMPLE" : "NO CUMPLE"}${PERFIL === "estres" ? " (informativo en estrés)" : ""}`,
    "",
  ].join("\n");
  return { stdout: texto };
}
