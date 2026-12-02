// Perfiles de humo, carga, estrés y capacidad. Uso: k6 run tests/k6/perfiles.js -e PERFIL=humo -e CUENTAS_K6_FILE=<tsv>
import { sleep } from "k6";
import exec from "k6/execution";
import { SharedArray } from "k6/data";
import { Counter } from "k6/metrics";
import { API, iniciarSesiones, leerCuentas, recorrido, recorridoCapacidad } from "./api.js";
import capacidad from "./resumen-capacidad.js";

const PERFIL = __ENV.PERFIL || "humo";
const UMBRALES = { "http_req_duration{fase:recorrido}": ["p(95)<500"], "http_req_failed{fase:recorrido}": ["rate<0.01"] };
const VUS_CAPACIDAD = Number(__ENV.SIGEP_CAPACIDAD_VUS || 600);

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
  // Spec 031: recorridos a tasa constante por escalón (40-220/s), independiente del tiempo de respuesta,
  // más 10 min sostenidos a 220/s. Los usuarios virtuales se crean todos al inicio y reutilizan su sesión.
  capacidad: { executor: "ramping-arrival-rate", startRate: 0, timeUnit: "1s",
    preAllocatedVUs: VUS_CAPACIDAD, maxVUs: VUS_CAPACIDAD, stages: capacidad.etapas() },
};
const MAX_VUS = { humo: 2, carga: 50, estres: 200, capacidad: VUS_CAPACIDAD };

if (!ESCENARIOS[PERFIL]) throw new Error(`PERFIL debe ser humo, carga, estres o capacidad (recibido: ${PERFIL})`);
if (!Number.isInteger(VUS_CAPACIDAD) || VUS_CAPACIDAD < 1) throw new Error("SIGEP_CAPACIDAD_VUS debe ser un entero positivo");
// SharedArray: el TSV (hasta 20 000 cuentas) se lee una vez y no se copia en cada usuario virtual.
const cuentas = new SharedArray("cuentas", () => leerCuentas(open(__ENV.CUENTAS_K6_FILE || "/corrida/cuentas-carga.tsv")));
if (cuentas.length < MAX_VUS[PERFIL]) {
  throw new Error(`El perfil ${PERFIL} necesita ${MAX_VUS[PERFIL]} cuentas y el TSV tiene ${cuentas.length}`);
}

const FASES = [...capacidad.ESCALONES.map(String), "sostenida"];
const recorridosIniciados = new Counter("recorridos_iniciados");
// Umbrales siempre verdaderos: solo obligan a k6 a calcular las submétricas que usa el resumen.
const informativos = (filtro) => ({
  [`http_req_duration{${filtro}}`]: ["p(95)>=0"], [`http_req_failed{${filtro}}`]: ["rate>=0"],
});
const umbralesCapacidad = Object.assign({}, ...FASES.map((fase) => ({
  ...informativos(`escalon:${fase}`), [`checks{escalon:${fase}}`]: ["rate>=0"], [`recorridos_iniciados{escalon:${fase}}`]: ["count>=0"],
})));

export const options = {
  scenarios: { [PERFIL]: ESCENARIOS[PERFIL] },
  setupTimeout: "10m",
  // En estrés y capacidad los umbrales se informan en el resumen, pero no bloquean.
  thresholds: PERFIL === "estres" ? informativos("fase:recorrido")
    : PERFIL === "capacidad" ? umbralesCapacidad
      : { ...UMBRALES, "checks{fase:recorrido}": ["rate>0.99"] },
  summaryTrendStats: ["avg", "p(90)", "p(95)", "max"],
};

// Una cuenta distinta por usuario virtual; cada una inicia sesión una sola vez, antes de medir.
export function setup() {
  const usadas = [];
  for (let i = 0; i < MAX_VUS[PERFIL]; i += 1) usadas.push(cuentas[i]);
  // inicioMedicion: el escenario empieza al terminar setup(); permite situar las muestras de CPU por fase.
  return { cookies: iniciarSesiones(usadas), inicioMedicion: Date.now() };
}

export default function (datos) {
  const cookie = datos.cookies[(exec.vu.idInTest - 1) % datos.cookies.length];
  if (PERFIL !== "capacidad") {
    recorrido(cookie);
    sleep(1);
    return;
  }
  // El recorrido cuenta en la fase en la que empieza; las transiciones no se evalúan.
  const fase = capacidad.faseEn((Date.now() - exec.scenario.startTime) / 1000);
  if (fase === "fin") return;
  exec.vu.metrics.tags.escalon = fase;
  recorridosIniciados.add(1);
  recorridoCapacidad(cookie);
}

function resumenCapacidad(datos) {
  const valor = (nombre, campo) => datos.metrics[nombre]?.values?.[campo];
  const fases = FASES.map((fase) => {
    const sostenida = fase === "sostenida";
    const fallosHttp = valor(`http_req_failed{escalon:${fase}}`, "rate");
    const checks = valor(`checks{escalon:${fase}}`, "rate");
    return {
      fase,
      programado: sostenida ? capacidad.ESCALONES.at(-1) : Number(fase),
      duracionS: sostenida ? capacidad.DURACION_SOSTENIDA_S : capacidad.DURACION_ESCALON_S,
      iniciados: valor(`recorridos_iniciados{escalon:${fase}}`, "count") ?? 0,
      p95Ms: valor(`http_req_duration{escalon:${fase}}`, "p(95)"),
      // Error = petición fallida o respuesta con forma incorrecta (comprobación fallida).
      erroresTasa: fallosHttp === undefined ? undefined : Math.max(fallosHttp, checks === undefined ? 0 : 1 - checks),
    };
  });
  const resumen = capacidad.evaluar({
    fases,
    destino: API,
    definitiva: __ENV.DEFINITIVA === "1",
    entorno: {
      replicas: Number(__ENV.REPLICAS) || null, procesos: Number(__ENV.PROCESOS) || null, cuentas: cuentas.length,
      vus: VUS_CAPACIDAD, cpus: Number(__ENV.CPUS) || null, memoriaGiB: Number(__ENV.MEMORIA_GIB) || null,
    },
  });
  // Solo la marca de tiempo: setup_data también contiene las cookies de sesión, que nunca se escriben.
  const inicio = datos.setup_data?.inicioMedicion;
  return Number.isFinite(inicio) ? { ...resumen, inicioMedicion: new Date(inicio).toISOString() } : resumen;
}

export function handleSummary(datos) {
  if (PERFIL === "capacidad") {
    const resumen = resumenCapacidad(datos);
    const salida = { stdout: capacidad.texto(resumen) };
    if (__ENV.RESUMEN_JSON) salida[__ENV.RESUMEN_JSON] = JSON.stringify(resumen, null, 2);
    return salida;
  }
  const duracion = datos.metrics["http_req_duration{fase:recorrido}"] || datos.metrics.http_req_duration;
  const fallos = datos.metrics["http_req_failed{fase:recorrido}"] || datos.metrics.http_req_failed;
  const p95 = duracion?.values?.["p(95)"] ?? NaN;
  const tasa = fallos?.values?.rate ?? NaN;
  const cumple = p95 < 500 && tasa < 0.01;
  const texto = [
    "",
    `SIGEP k6 · perfil ${PERFIL} contra ${API}`,
    `  p95 recorrido: ${p95.toFixed(1)} ms (umbral < 500)`,
    `  errores recorrido: ${(tasa * 100).toFixed(2)} % (umbral < 1 %)`,
    `  iteraciones: ${datos.metrics.iterations?.values?.count ?? 0}`,
    `  resultado de umbrales: ${cumple ? "CUMPLE" : "NO CUMPLE"}${PERFIL === "estres" ? " (informativo en estrés)" : ""}`,
    "",
  ].join("\n");
  return { stdout: texto };
}
