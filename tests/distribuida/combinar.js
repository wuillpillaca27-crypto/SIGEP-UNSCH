// Une los resultados parciales de los generadores en un único resumen por fase (spec 032,
// contracts/resumen-parcial.md → contracts/resumen-distribuido.md). El p95 conjunto se obtiene de la mezcla de
// las distribuciones de cada generador, reconstruidas a partir de sus cuantiles (research R4); también se
// publica su cota exacta [mín, máx] de los p95 individuales.
// Uso: node tests/distribuida/combinar.js --entrada <carpeta> --salida <carpeta> --generadores N [--contexto archivo.json]
const { existsSync, readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } = require("node:fs");
const { join, relative } = require("node:path");
const perfilCapacidad = require("../k6/resumen-capacidad");

const ESTADOS = { definitiva: "DEFINITIVA (generador separado)", incompleta: "INCOMPLETA", red: "NO CONCLUYENTE (red)" };
const LATENCIA_MAXIMA_MS = 250;
const ACLARACION = "Mide rendimiento sostenido con sesiones reutilizadas; no demuestra 20 000 conexiones simultáneas ni el pico de inicios de sesión.";

function archivos(carpeta) {
  if (!existsSync(carpeta)) return [];
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });
}

function leerJson(ruta) {
  try { return JSON.parse(readFileSync(ruta, "utf8")); } catch { return null; }
}

// Distribución acumulada de un generador: interpolación lineal entre sus cuantiles (min = 0 %, max = 100 %).
function funcionDistribucion(cuantilesMs) {
  const puntos = Object.entries(cuantilesMs || {})
    .map(([clave, valor]) => [clave === "min" ? 0 : clave === "max" ? 1 : Number(clave) / 100, valor])
    .filter(([q, v]) => Number.isFinite(q) && Number.isFinite(v))
    .sort((a, b) => a[0] - b[0]);
  if (puntos.length < 2) return null;
  for (let i = 1; i < puntos.length; i += 1) puntos[i][1] = Math.max(puntos[i][1], puntos[i - 1][1]);
  const F = (x) => {
    if (x < puntos[0][1]) return 0;
    if (x >= puntos.at(-1)[1]) return 1;
    for (let i = 1; i < puntos.length; i += 1) {
      const [q0, v0] = puntos[i - 1];
      const [q1, v1] = puntos[i];
      if (x < v1) return v1 === v0 ? q1 : q0 + ((q1 - q0) * (x - v0)) / (v1 - v0);
    }
    return 1;
  };
  return { F, minimo: puntos[0][1], maximo: puntos.at(-1)[1] };
}

// Percentil de la mezcla ponderada por peticiones. componentes: [{ peso, cuantilesMs }].
function percentilMezcla(componentes, objetivo = 0.95) {
  const validos = componentes.map((c) => ({ peso: c.peso, d: funcionDistribucion(c.cuantilesMs) })).filter((c) => c.peso > 0 && c.d);
  if (!validos.length) return null;
  const total = validos.reduce((s, c) => s + c.peso, 0);
  const F = (x) => validos.reduce((s, c) => s + (c.peso / total) * c.d.F(x), 0);
  let bajo = Math.min(...validos.map((c) => c.d.minimo));
  let alto = Math.max(...validos.map((c) => c.d.maximo));
  for (let i = 0; i < 80; i += 1) {
    const medio = (bajo + alto) / 2;
    if (F(medio) >= objetivo) alto = medio; else bajo = medio;
  }
  return Math.round(alto * 100) / 100;
}

function combinarFase(nombre, parciales) {
  const fases = parciales.map((p) => p.fases.find((f) => f.fase === nombre)).filter(Boolean);
  const suma = (campo) => fases.reduce((s, f) => s + (Number(f[campo]) || 0), 0);
  const peticiones = suma("peticiones");
  const checksTotales = suma("checksTotales");
  const p95s = fases.filter((f) => f.peticiones > 0 && Number.isFinite(f.cuantilesMs?.["95"])).map((f) => f.cuantilesMs["95"]);
  return {
    fase: nombre,
    programado: Math.round(suma("programado") * 1e6) / 1e6,
    duracionS: fases[0]?.duracionS,
    iniciados: suma("iniciados"),
    p95Ms: percentilMezcla(fases.map((f) => ({ peso: f.peticiones, cuantilesMs: f.cuantilesMs }))) ?? undefined,
    erroresTasa: peticiones ? Math.max(suma("fallidas") / peticiones, checksTotales ? 1 - suma("checksCorrectos") / checksTotales : 0) : undefined,
    p95Cota: p95s.length ? { min: Math.min(...p95s), max: Math.max(...p95s) } : null,
    generadores: parciales.map((p) => ({ segmento: p.segmento.indice, iniciados: p.fases.find((f) => f.fase === nombre)?.iniciados ?? 0 })),
    completaEnTodos: fases.length === parciales.length,
  };
}

function combinar({ parciales, latencias = [], generadores, contexto = {} }) {
  const porSegmento = new Map(parciales.map((p) => [p.segmento.indice, p]));
  const latenciaDe = new Map(latencias.map((l) => [l.segmento, l]));
  const estadoGeneradores = Array.from({ length: generadores }, (_, i) => {
    const parcial = porSegmento.get(i);
    const latencia = latenciaDe.get(i);
    return {
      segmento: i, estado: parcial ? parcial.estado : "fallido",
      iniciados: parcial ? parcial.fases.reduce((s, f) => s + f.iniciados, 0) : 0,
      latenciaBase: latencia ? { p50Ms: latencia.p50Ms, p95Ms: latencia.p95Ms } : null,
    };
  });
  const base = parciales[0];
  const perfil = base?.perfil === "humo" ? "humo" : "capacidad";
  const nombres = base ? base.fases.map((f) => f.fase) : [];
  const combinadas = nombres.map((nombre) => combinarFase(nombre, parciales));
  let resumen;
  if (perfil === "capacidad" && base) {
    const configuracion = perfilCapacidad.configurar({ meta: base.meta, duracionEscalonS: base.duracionEscalonS, duracionSostenidaS: base.duracionSostenidaS });
    resumen = configuracion.evaluar({ fases: combinadas, destino: contexto.destino || "", definitiva: true, entorno: {} });
  } else {
    const fases = combinadas.map(perfilCapacidad.evaluarFase);
    const completa = combinadas.length === 1 && combinadas[0].iniciados > 0 && Number.isFinite(combinadas[0].p95Ms);
    resumen = { perfil: "humo", destino: contexto.destino || "", fases, ultimoEscalonQueCumple: null, completa,
      metaAlcanzada: completa && fases.every((f) => f.cumple) };
  }
  // Datos propios de la ejecución distribuida en cada fase.
  resumen.fases = resumen.fases.map((fase, i) => ({ ...fase, p95Cota: combinadas[i].p95Cota, generadores: combinadas[i].generadores }));
  const faltan = estadoGeneradores.some((g) => g.estado !== "completo") || !combinadas.every((f) => f.completaEnTodos) || !resumen.completa;
  const redLenta = estadoGeneradores.some((g) => !g.latenciaBase || !(g.latenciaBase.p95Ms <= LATENCIA_MAXIMA_MS));
  const tipo = faltan ? ESTADOS.incompleta : redLenta ? ESTADOS.red : ESTADOS.definitiva;
  return {
    ...resumen,
    perfil,
    tipo,
    entorno: { generadores, vus: contexto.vus ?? null, cuentas: parciales.reduce((s, p) => s + (p.cuentas?.cantidad || 0), 0) },
    metaAlcanzada: tipo === ESTADOS.definitiva && resumen.metaAlcanzada,
    distribuida: {
      ejecucion: contexto.ejecucion ?? null, lanzadoPor: contexto.lanzadoPor ?? null, aprobadoPor: contexto.aprobadoPor ?? null,
      dominio: contexto.dominio ?? null, fecha: base?.inicioComun ?? null,
      parametros: { generadores, perfil, meta: base?.meta ?? null, entornoDePruebas: Boolean(contexto.entornoDePruebas) },
      generadores: estadoGeneradores,
    },
    aclaracion: ACLARACION,
  };
}

const num = (n, d = 1) => (n === null || n === undefined || !Number.isFinite(n) ? "—" : n.toFixed(d).replace(".", ","));
const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

function markdown(r) {
  const d = r.distribuida;
  const filas = r.fases.map((f) => `| ${f.fase === "sostenida" ? "Sostenida" : f.fase === "humo" ? "Humo" : `${f.fase}/s`} | ${num(f.programado)} | ` +
    `${num(f.logrado)} | ${num(f.iniciadosPct)} % | ${miles(f.personas)} | ${num(f.p95Ms)} (${f.p95Cota ? `${num(f.p95Cota.min)}–${num(f.p95Cota.max)}` : "—"}) | ` +
    `${num(f.erroresPct, 2)} % | ${f.cumple ? "CUMPLE" : `NO CUMPLE (${f.motivos.join(", ")})`} |`);
  const generadores = d.generadores.map((g) => `| ${g.segmento + 1} | ${g.estado} | ${miles(g.iniciados)} | ` +
    `${g.latenciaBase ? `${num(g.latenciaBase.p50Ms)} / ${num(g.latenciaBase.p95Ms)}` : "—"} |`);
  const ultimo = r.ultimoEscalonQueCumple;
  return [
    `# SIGEP · Capacidad distribuida: ${r.perfil}`,
    "",
    `**Estado: ${r.tipo}**`,
    "",
    `- Dominio: \`${d.dominio ?? "—"}\` · inicio común: ${d.fecha ?? "—"}`,
    `- Lanzada por: ${d.lanzadoPor ?? "—"} · aprobada por: ${d.aprobadoPor ?? (r.perfil === "humo" ? "no requiere" : "—")}`,
    `- Parámetros: ${d.parametros.generadores} generadores · perfil ${d.parametros.perfil} · meta ${d.parametros.meta ?? "—"}/s` +
      `${d.parametros.entornoDePruebas ? " · **entorno_de_pruebas=true**" : ""}`,
    "",
    "| Fase | Programado | Logrado | Iniciados | Personas | p95 ms (cota) | Errores | Resultado |",
    "|---|---:|---:|---:|---:|---:|---:|---|",
    ...filas,
    "",
    r.perfil === "capacidad"
      ? `Último escalón que cumple: **${ultimo ? `${ultimo.fase}/s ≈ ${miles(ultimo.personas)} personas` : "ninguno"}** · ` +
        `Meta: **${r.metaAlcanzada ? "ALCANZADA" : r.completa ? "NO ALCANZADA" : "INCOMPLETA"}**`
      : `Comprobación humo: **${r.metaAlcanzada ? "CORRECTA" : "CON FALLOS"}**`,
    "",
    "| Generador | Estado | Recorridos iniciados | Latencia base p50 / p95 (ms) |",
    "|---:|---|---:|---:|",
    ...generadores,
    "",
    `> ${r.aclaracion} Personas = recorridos/s logrados × 90. Un p95 de latencia base mayor de ${LATENCIA_MAXIMA_MS} ms hace el resultado NO CONCLUYENTE (red).`,
    "",
  ].join("\n");
}

// Busca credenciales o datos de cuentas en los artefactos antes de publicarlos (CE-006). Nunca muestra lo hallado.
function buscarFugas(carpeta, semilla) {
  const patrones = [
    ...(semilla ? [{ motivo: "semilla", prueba: (t) => t.includes(semilla) }] : []),
    { motivo: "cookie de sesión", prueba: (t) => t.includes("sigep_sesion=") },
    { motivo: "token JWT", prueba: (t) => /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.test(t) },
    { motivo: "correo de cuenta de carga", prueba: (t) => /@carga\.sigep\.test/.test(t) },
  ];
  return archivos(carpeta).flatMap((ruta) => {
    const texto = readFileSync(ruta, "utf8");
    return patrones.filter(({ prueba }) => prueba(texto)).map(({ motivo }) => ({ archivo: relative(carpeta, ruta), motivo }));
  });
}

function leerEntrada(carpeta) {
  const todos = archivos(carpeta);
  const parciales = todos.filter((r) => /parcial-\d+\.json$/.test(r)).map(leerJson).filter((p) => p?.version === 1 && p.segmento);
  const latencias = todos.filter((r) => /latencia-\d+\.json$/.test(r)).map(leerJson).filter((l) => Number.isInteger(l?.segmento));
  return { parciales, latencias };
}

function principal(argumentos = process.argv.slice(2), env = process.env) {
  const opcion = (nombre) => { const i = argumentos.indexOf(nombre); return i >= 0 ? argumentos[i + 1] : undefined; };
  const entrada = opcion("--entrada");
  const salida = opcion("--salida");
  const generadores = Number(opcion("--generadores"));
  if (!entrada || !salida || !Number.isInteger(generadores) || generadores < 1 || generadores > 5) {
    console.error("Uso: node tests/distribuida/combinar.js --entrada <carpeta> --salida <carpeta> --generadores N [--contexto archivo.json]");
    return 2;
  }
  const fugas = buscarFugas(entrada, env.SIGEP_CARGA_SEMILLA);
  if (fugas.length) {
    for (const { archivo, motivo } of fugas) console.error(`::error::Posible fuga (${motivo}) en ${archivo}; no se publica el resumen.`);
    return 3;
  }
  const contexto = opcion("--contexto") ? leerJson(opcion("--contexto")) || {} : {};
  const resultado = combinar({ ...leerEntrada(entrada), generadores, contexto });
  mkdirSync(salida, { recursive: true });
  writeFileSync(join(salida, "resumen-distribuido.json"), JSON.stringify(resultado, null, 2));
  writeFileSync(join(salida, "resumen-distribuido.md"), markdown(resultado));
  console.log(markdown(resultado));
  return 0;
}

if (require.main === module) process.exitCode = principal();

module.exports = { ESTADOS, LATENCIA_MAXIMA_MS, funcionDistribucion, percentilMezcla, combinar, markdown, buscarFugas, leerEntrada, principal };
