// Recursos por escalón durante el perfil "capacidad" (spec 031).
// Como script: node tests/recursos.js <proyecto> <archivo.jsonl> muestrea "docker stats" hasta que lo detengan.
// Como módulo: resume las muestras por fase del perfil (mismas fases que k6/resumen-capacidad.js).
const { execFile } = require("node:child_process");
const { appendFileSync } = require("node:fs");
const { faseEn, ESCALONES } = require("./k6/resumen-capacidad");

const SERVICIOS = ["api", "postgres", "pgbouncer", "redis", "entrada"];
const FASES = [...ESCALONES.map(String), "sostenida"];

// "208.4MiB / 7.658GiB" → 208.4
function memoriaMiB(uso) {
  const m = /^([\d.]+)\s*([KMG]i?B|B)/.exec(String(uso).trim());
  if (!m) return null;
  const factor = { B: 1 / 1048576, KiB: 1 / 1024, KB: 1 / 1024, MiB: 1, MB: 1, GiB: 1024, GB: 1024 }[m[2]] ?? 1;
  return Number(m[1]) * factor;
}

// Clasifica "sigep-pruebas-x-api-3" como { servicio: "api", nombre: "api-3" }; null si no es de la corrida.
function clasificar(nombre, proyecto) {
  if (!nombre.startsWith(`${proyecto}-`)) return null;
  const resto = nombre.slice(proyecto.length + 1);
  const servicio = resto.replace(/-\d+$/, "");
  return SERVICIOS.includes(servicio) ? { servicio, nombre: resto } : null;
}

const media = (valores) => (valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : null);
const redondear = (n, d = 1) => (n === null ? null : Math.round(n * 10 ** d) / 10 ** d);

// muestras: [{ t (ms), nombre, cpu (%), memMiB }]; inicioMs: inicio del escenario de k6.
function resumirRecursos(muestras, inicioMs, proyecto) {
  const porFase = new Map(FASES.map((f) => [f, new Map()]));
  for (const m of muestras) {
    const fase = faseEn((m.t - inicioMs) / 1000);
    const clase = clasificar(m.nombre, proyecto);
    if (!porFase.has(fase) || !clase) continue;
    const contenedores = porFase.get(fase);
    if (!contenedores.has(clase.nombre)) contenedores.set(clase.nombre, { servicio: clase.servicio, cpu: [], mem: [] });
    contenedores.get(clase.nombre).cpu.push(m.cpu);
    contenedores.get(clase.nombre).mem.push(m.memMiB);
  }
  return FASES.map((fase) => {
    const contenedores = [...porFase.get(fase).values()];
    const fila = { fase, muestras: Math.max(0, ...contenedores.map((c) => c.cpu.length)) };
    for (const servicio of SERVICIOS) {
      const propios = contenedores.filter((c) => c.servicio === servicio);
      const cpus = propios.map((c) => media(c.cpu));
      fila[servicio] = propios.length ? {
        cpuTotal: redondear(cpus.reduce((a, b) => a + b, 0)),
        cpuPorContenedor: redondear(media(cpus)),
        cpuMaxima: redondear(Math.max(...propios.flatMap((c) => c.cpu))),
        memMiB: redondear(media(propios.map((c) => media(c.mem)))),
      } : null;
    }
    return fila;
  });
}

function textoRecursos(filas) {
  const v = (n) => (n === null || n === undefined ? "—" : String(n).replace(".", ","));
  const lineas = ["", "  CPU media por fase (% de un núcleo; docker stats cada ~5 s)",
    "  Fase       API total  API/réplica  API máx  PostgreSQL  PgBouncer  Redis  Nginx  Mem API (MiB)"];
  for (const f of filas) {
    const nombre = f.fase === "sostenida" ? "Sostenida" : `${f.fase}/s`;
    lineas.push(`  ${nombre.padEnd(10)}${v(f.api?.cpuTotal).padStart(10)}${v(f.api?.cpuPorContenedor).padStart(13)}` +
      `${v(f.api?.cpuMaxima).padStart(9)}${v(f.postgres?.cpuTotal).padStart(12)}${v(f.pgbouncer?.cpuTotal).padStart(11)}` +
      `${v(f.redis?.cpuTotal).padStart(7)}${v(f.entrada?.cpuTotal).padStart(7)}${v(f.api?.memMiB).padStart(15)}`);
  }
  return lineas.join("\n");
}

function muestrear(proyecto, archivo) {
  const ciclo = () => {
    const t = Date.now();
    execFile("docker", ["stats", "--no-stream", "--format", "{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}"], (error, salida) => {
      if (!error) {
        const instante = Math.round((t + Date.now()) / 2);
        const lineas = String(salida).trim().split("\n").filter((l) => l.startsWith(`${proyecto}-`)).map((l) => {
          const [nombre, cpu, mem] = l.split("\t");
          return JSON.stringify({ t: instante, nombre, cpu: Number.parseFloat(cpu) || 0, memMiB: memoriaMiB(mem) });
        });
        if (lineas.length) appendFileSync(archivo, `${lineas.join("\n")}\n`);
      }
      setTimeout(ciclo, 3000);
    });
  };
  ciclo();
}

if (require.main === module) {
  const [proyecto, archivo] = process.argv.slice(2);
  if (!proyecto || !archivo) { console.error("Uso: node tests/recursos.js <proyecto> <archivo.jsonl>"); process.exit(2); }
  muestrear(proyecto, archivo);
}

module.exports = { memoriaMiB, clasificar, resumirRecursos, textoRecursos };
