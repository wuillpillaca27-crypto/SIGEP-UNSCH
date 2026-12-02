// Perfiles de humo, carga, estrés, capacidad y humo-distribuido (spec 032). Uso: k6 run tests/k6/perfiles.js -e PERFIL=humo -e CUENTAS_K6_FILE=<tsv>
import { sleep } from "k6";
import exec from "k6/execution";
import { SharedArray } from "k6/data";
import { Counter } from "k6/metrics";
import { API, iniciarSesiones, leerCuentas, recorrido, recorridoCapacidad } from "./api.js";
import capacidadBase from "./resumen-capacidad.js";
import { cuentaDerivada, validarSemilla } from "./cuentas-derivadas.js";

const PERFIL = __ENV.PERFIL || "humo";
const entero = (nombre, predeterminado) => (__ENV[nombre] === undefined || __ENV[nombre] === "" ? predeterminado : Number(__ENV[nombre]));
// Spec 032: meta y duraciones configurables; sin variables es exactamente el perfil de la spec 031.
const capacidad = capacidadBase.configurar({
  meta: entero("META", 220), duracionEscalonS: entero("DURACION_ESCALON_S", 120), duracionSostenidaS: entero("DURACION_SOSTENIDA_S", 600),
});
// Spec 032: CUENTAS=semilla deriva correo y contraseña de SIGEP_CARGA_SEMILLA (sin archivo de cuentas).
const DERIVADAS = __ENV.CUENTAS === "semilla";
const SEGMENTOS = entero("SEGMENTOS", 1);
const SEGMENTO = entero("SEGMENTO", 0);
const CUENTA_INICIAL = entero("CUENTA_INICIAL", 1);
const INICIO_COMUN = entero("INICIO_COMUN", 0);
const TOLERANCIA_INICIO_MS = 2000;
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
  // Spec 032: comprobación corta del recorrido y de las cuentas, 1 recorrido/s en total durante 60 s.
  "humo-distribuido": { executor: "constant-arrival-rate", rate: 1, timeUnit: "1s", duration: "60s",
    preAllocatedVUs: 10, maxVUs: 10 },
};
const MAX_VUS = { humo: 2, carga: 50, estres: 200, capacidad: VUS_CAPACIDAD, "humo-distribuido": 10 };
const POR_TASA = PERFIL === "capacidad" || PERFIL === "humo-distribuido";

if (!ESCENARIOS[PERFIL]) throw new Error(`PERFIL debe ser humo, carga, estres, capacidad o humo-distribuido (recibido: ${PERFIL})`);
if (!Number.isInteger(VUS_CAPACIDAD) || VUS_CAPACIDAD < 1) throw new Error("SIGEP_CAPACIDAD_VUS debe ser un entero positivo");
if (!(SEGMENTOS >= 1 && SEGMENTOS <= 5 && SEGMENTO >= 0 && SEGMENTO < SEGMENTOS)) throw new Error("SEGMENTO/SEGMENTOS fuera de rango");
// Usuarios virtuales de esta instancia (con segmentos, k6 le asigna su fracción) y cuentas que le corresponden.
const VUS_SEGMENTO = Math.ceil(MAX_VUS[PERFIL] / SEGMENTOS);
const SEMILLA = DERIVADAS ? validarSemilla(__ENV.SIGEP_CARGA_SEMILLA) : null;
// SharedArray: el TSV (hasta 20 000 cuentas) se lee una vez y no se copia en cada usuario virtual.
const cuentas = DERIVADAS ? null : new SharedArray("cuentas", () => leerCuentas(open(__ENV.CUENTAS_K6_FILE || "/corrida/cuentas-carga.tsv")));
if (!DERIVADAS && cuentas.length < MAX_VUS[PERFIL]) {
  throw new Error(`El perfil ${PERFIL} necesita ${MAX_VUS[PERFIL]} cuentas y el TSV tiene ${cuentas.length}`);
}

const FASES = PERFIL === "humo-distribuido" ? ["humo"] : [...capacidad.ESCALONES.map(String), "sostenida"];
// Spec 032: en modo parcial se publican cuantiles densos para combinar el p95 de varios generadores (research R4).
const CUANTILES = ["50", "75", "80", "85", ...Array.from({ length: 19 }, (_, i) => String(90 + i * 0.5)), "99.5", "99.9"];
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
  setupTimeout: INICIO_COMUN ? "15m" : "10m",
  // En estrés y capacidad los umbrales se informan en el resumen, pero no bloquean.
  thresholds: PERFIL === "estres" ? informativos("fase:recorrido")
    : POR_TASA ? umbralesCapacidad
      : { ...UMBRALES, "checks{fase:recorrido}": ["rate>0.99"] },
  summaryTrendStats: __ENV.PARCIAL_JSON ? ["avg", "min", "max", ...CUANTILES.map((c) => `p(${c})`)] : ["avg", "p(90)", "p(95)", "max"],
};

// Una cuenta distinta por usuario virtual; cada una inicia sesión una sola vez, antes de medir.
export function setup() {
  const usadas = [];
  if (DERIVADAS) for (let i = 0; i < VUS_SEGMENTO; i += 1) usadas.push(cuentaDerivada(CUENTA_INICIAL + i, SEMILLA));
  else for (let i = 0; i < MAX_VUS[PERFIL]; i += 1) usadas.push(cuentas[i]);
  const cookies = iniciarSesiones(usadas);
  // Spec 032: todos los generadores empiezan a medir en el mismo instante. Uno tardío sigue midiendo
  // (no altera la carga de los demás), pero su parcial queda "tardio" y la ejecución será INCOMPLETA.
  if (INICIO_COMUN) {
    const espera = INICIO_COMUN - Date.now();
    if (espera > 0) sleep(espera / 1000);
  }
  const inicioMedicion = Date.now();
  const estado = INICIO_COMUN && inicioMedicion - INICIO_COMUN > TOLERANCIA_INICIO_MS ? "tardio" : "completo";
  if (estado === "tardio") console.error(`Generador ${SEGMENTO}: empezó ${inicioMedicion - INICIO_COMUN} ms después del inicio común`);
  // inicioMedicion: el escenario empieza al terminar setup(); permite situar las muestras de CPU por fase.
  return { cookies, inicioMedicion, estado };
}

export default function (datos) {
  // Con segmentos, idInInstance numera los usuarios virtuales de esta instancia, que usa sus propias cuentas.
  const vu = DERIVADAS ? exec.vu.idInInstance : exec.vu.idInTest;
  const cookie = datos.cookies[(vu - 1) % datos.cookies.length];
  if (PERFIL === "humo-distribuido") {
    exec.vu.metrics.tags.escalon = "humo";
    recorridosIniciados.add(1);
    recorridoCapacidad(cookie);
    return;
  }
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
      replicas: Number(__ENV.REPLICAS) || null, procesos: Number(__ENV.PROCESOS) || null, cuentas: DERIVADAS ? MAX_VUS[PERFIL] : cuentas.length,
      vus: VUS_CAPACIDAD, cpus: Number(__ENV.CPUS) || null, memoriaGiB: Number(__ENV.MEMORIA_GIB) || null,
    },
  });
  // Solo la marca de tiempo: setup_data también contiene las cookies de sesión, que nunca se escriben.
  const inicio = datos.setup_data?.inicioMedicion;
  return Number.isFinite(inicio) ? { ...resumen, inicioMedicion: new Date(inicio).toISOString() } : resumen;
}

// Spec 032 (contracts/resumen-parcial.md): datos de un generador para combinarlos con los de los demás.
// Solo recuentos, cuantiles y marcas de tiempo: nunca cookies, correos ni la semilla.
function resumenParcial(datos) {
  const valores = (nombre) => (datos.metrics[nombre] && datos.metrics[nombre].values) || {};
  const tasaFase = (fase) => (fase === "humo" ? 1 : fase === "sostenida" ? capacidad.ESCALONES.at(-1) : Number(fase));
  const duracionDe = (fase) => (fase === "humo" ? 60 : fase === "sostenida" ? capacidad.DURACION_SOSTENIDA_S : capacidad.DURACION_ESCALON_S);
  const inicio = datos.setup_data ? datos.setup_data.inicioMedicion : undefined;
  return {
    version: 1, perfil: PERFIL === "humo-distribuido" ? "humo" : "capacidad",
    segmento: { indice: SEGMENTO, total: SEGMENTOS, fraccion: `${SEGMENTO}/${SEGMENTOS}:${SEGMENTO + 1}/${SEGMENTOS}` },
    meta: capacidad.ESCALONES.at(-1), duracionEscalonS: capacidad.DURACION_ESCALON_S, duracionSostenidaS: capacidad.DURACION_SOSTENIDA_S,
    inicioComun: INICIO_COMUN ? new Date(INICIO_COMUN).toISOString() : null,
    inicioReal: Number.isFinite(inicio) ? new Date(inicio).toISOString() : null,
    estado: (datos.setup_data && datos.setup_data.estado) || "completo",
    cuentas: { inicial: CUENTA_INICIAL, cantidad: VUS_SEGMENTO },
    fases: FASES.map((fase) => {
      const fallos = valores(`http_req_failed{escalon:${fase}}`);
      const checks = valores(`checks{escalon:${fase}}`);
      const duracion = valores(`http_req_duration{escalon:${fase}}`);
      const cuantilesMs = { min: duracion.min ?? null, max: duracion.max ?? null };
      for (const c of CUANTILES) cuantilesMs[c] = duracion[`p(${c})`] ?? null;
      return {
        fase, programado: tasaFase(fase) / SEGMENTOS, duracionS: duracionDe(fase),
        iniciados: valores(`recorridos_iniciados{escalon:${fase}}`).count ?? 0,
        peticiones: (fallos.passes ?? 0) + (fallos.fails ?? 0), fallidas: fallos.passes ?? 0,
        checksCorrectos: checks.passes ?? 0, checksTotales: (checks.passes ?? 0) + (checks.fails ?? 0), cuantilesMs,
      };
    }),
  };
}

export function handleSummary(datos) {
  if (__ENV.PARCIAL_JSON) {
    const parcial = resumenParcial(datos);
    const lineas = parcial.fases.map((f) => `  ${f.fase.padEnd(10)} iniciados ${f.iniciados} · peticiones ${f.peticiones} · fallidas ${f.fallidas}`);
    return {
      stdout: ["", `SIGEP k6 · generador ${SEGMENTO + 1} de ${SEGMENTOS} · ${parcial.estado}`, ...lineas, ""].join("\n"),
      [__ENV.PARCIAL_JSON]: JSON.stringify(parcial, null, 2),
    };
  }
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
