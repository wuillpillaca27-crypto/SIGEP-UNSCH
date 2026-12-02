// Lógica pura del perfil "capacidad" (spec 031). CommonJS para usarla en k6 (require) y en Jest.
// No depende de k6: recibe números y devuelve el resumen del contrato contracts/resumen-capacidad.md.

const ESCALONES_BASE = [40, 80, 120, 160, 200, 220];
const META_BASE = 220;
const TRANSICION_S = 5;
const SEGUNDOS_POR_RECORRIDO = 90;
const UMBRAL_P95_MS = 500;
const UMBRAL_ERRORES = 0.01;
const UMBRAL_INICIADOS = 0.99;

function enteroPositivo(valor, nombre, maximo = Infinity) {
  if (!Number.isInteger(valor) || valor < 1 || valor > maximo) {
    throw new Error(`${nombre} debe ser un entero entre 1 y ${maximo === Infinity ? "∞" : maximo}`);
  }
  return valor;
}

// Escalones proporcionales a la meta (spec 032, RF-007): sin repetidos, mínimo 1 y el último igual a la meta.
function escalonesPara(meta) {
  const lista = [];
  for (const base of ESCALONES_BASE) {
    const tasa = Math.min(meta, Math.max(1, Math.round((meta * base) / META_BASE)));
    if (lista.at(-1) !== tasa) lista.push(tasa);
  }
  return lista;
}

// Perfil de capacidad. Sin argumentos es exactamente el de la spec 031 (40-220/s, 2 min por escalón, 10 min a 220).
function configurar({ meta = META_BASE, duracionEscalonS = 120, duracionSostenidaS = 600 } = {}) {
  enteroPositivo(meta, "La meta por segundo", META_BASE);
  enteroPositivo(duracionEscalonS, "La duración de cada escalón");
  enteroPositivo(duracionSostenidaS, "La duración de la fase sostenida");
  const ESCALONES = escalonesPara(meta);
  const DURACION_ESCALON_S = duracionEscalonS;
  const DURACION_SOSTENIDA_S = duracionSostenidaS;

  // Etapas de ramping-arrival-rate: transición corta y meseta por escalón; luego la fase sostenida.
  function etapas() {
    const lista = [];
    for (const tasa of ESCALONES) {
      lista.push({ target: tasa, duration: `${TRANSICION_S}s` }, { target: tasa, duration: `${DURACION_ESCALON_S}s` });
    }
    lista.push({ target: ESCALONES.at(-1), duration: `${DURACION_SOSTENIDA_S}s` });
    return lista;
  }

  // Fase a la que pertenece un recorrido que empieza "segundos" después del inicio del escenario.
  function faseEn(segundos) {
    let inicio = 0;
    for (const tasa of ESCALONES) {
      if (segundos < inicio + TRANSICION_S) return "transicion";
      if (segundos < inicio + TRANSICION_S + DURACION_ESCALON_S) return String(tasa);
      inicio += TRANSICION_S + DURACION_ESCALON_S;
    }
    return segundos < inicio + DURACION_SOSTENIDA_S ? "sostenida" : "fin";
  }

  function evaluar({ fases, entorno = {}, destino = "", definitiva = false }) {
    const evaluadas = fases.map(evaluarFase);
    const completa = fases.length === ESCALONES.length + 1 &&
      fases.every((f) => f.iniciados > 0 && Number.isFinite(f.p95Ms) && Number.isFinite(f.erroresTasa));
    let ultimo = null;
    for (const fase of evaluadas.filter((f) => f.fase !== "sostenida")) {
      if (!fase.cumple) break;
      ultimo = { fase: fase.fase, personas: fase.personas };
    }
    return {
      perfil: "capacidad", destino, tipo: definitiva ? "definitiva" : "orientativa", entorno,
      fases: evaluadas, ultimoEscalonQueCumple: ultimo,
      metaAlcanzada: completa && evaluadas.every((f) => f.cumple), completa,
    };
  }

  return {
    ESCALONES, DURACION_ESCALON_S, DURACION_SOSTENIDA_S, TRANSICION_S, SEGUNDOS_POR_RECORRIDO,
    FASES: [...ESCALONES.map(String), "sostenida"], etapas, faseEn, evaluar, texto, configurar,
  };
}

function evaluarFase({ fase, programado, duracionS, iniciados = 0, p95Ms, erroresTasa }) {
  const esperados = programado * duracionS;
  const logrado = iniciados / duracionS;
  const iniciadosPct = esperados ? (iniciados / esperados) * 100 : 0;
  const motivos = [];
  if (!(p95Ms < UMBRAL_P95_MS)) motivos.push("p95");
  if (!(erroresTasa < UMBRAL_ERRORES)) motivos.push("errores");
  if (!(iniciados >= esperados * UMBRAL_INICIADOS)) motivos.push("iniciados");
  return {
    fase, programado, logrado, iniciadosPct, omitidos: Math.max(0, Math.round(esperados - iniciados)),
    personas: Math.round(logrado * SEGUNDOS_POR_RECORRIDO), p95Ms: p95Ms ?? null,
    erroresPct: erroresTasa === undefined ? null : erroresTasa * 100, cumple: motivos.length === 0, motivos,
  };
}

// Separador de miles propio: el motor de k6 no garantiza toLocaleString con configuración regional.
const entero = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const decimal = (n, d = 1) => (n === null || n === undefined || Number.isNaN(n) ? "—" : n.toFixed(d).replace(".", ","));
const columna = (valor, ancho) => String(valor).padStart(ancho);

function texto(resumen) {
  const { entorno: e } = resumen;
  const lineas = [
    "",
    `SIGEP k6 · perfil capacidad contra ${resumen.destino}`,
    `  Entorno: ${e.replicas ?? "?"} réplicas × ${e.procesos ?? "?"} procesos · ${e.cuentas ?? "?"} cuentas · ` +
      `${e.vus ?? "?"} usuarios virtuales · ${e.cpus ?? "?"} CPU · ${decimal(e.memoriaGiB)} GiB`,
    `  Tipo: ${resumen.tipo === "definitiva" ? "DEFINITIVA (generador en otro equipo)" : "ORIENTATIVA (generador y sistema pueden compartir CPU)"}`,
    "",
    "  Fase       Programado  Logrado  Iniciados  Omitidos  Personas  p95 (ms)  Errores  Resultado",
  ];
  for (const f of resumen.fases) {
    const nombre = f.fase === "sostenida" ? "Sostenida" : `${f.fase}/s`;
    const resultado = f.cumple ? "CUMPLE" : `NO CUMPLE (${f.motivos.join(", ")})`;
    lineas.push(`  ${nombre.padEnd(10)}${columna(decimal(f.programado), 11)}${columna(decimal(f.logrado), 9)}` +
      `${columna(decimal(f.iniciadosPct) + " %", 11)}${columna(f.omitidos, 10)}${columna(entero(f.personas), 10)}` +
      `${columna(decimal(f.p95Ms), 10)}${columna(decimal(f.erroresPct, 2) + " %", 9)}  ${resultado}`);
  }
  const ultimo = resumen.ultimoEscalonQueCumple;
  lineas.push(
    "",
    `  Último escalón que cumple: ${ultimo ? `${ultimo.fase}/s ≈ ${entero(ultimo.personas)} personas (un recorrido cada 90 s)` : "ninguno"}`,
    `  Meta 220/s durante 10 min: ${!resumen.completa ? "INCOMPLETA (faltan fases)" : resumen.metaAlcanzada ? "ALCANZADA" : "NO ALCANZADA"}`,
    "  Mide rendimiento sostenido con sesiones reutilizadas; no mide 20 000 conexiones simultáneas ni logins masivos.",
    "",
  );
  return lineas.join("\n");
}

// Por defecto, el perfil de la spec 031; configurar() crea otro con meta y duraciones distintas (spec 032).
module.exports = { ...configurar(), evaluarFase, escalonesPara };
