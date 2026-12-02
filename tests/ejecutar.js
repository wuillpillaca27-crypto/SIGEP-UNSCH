#!/usr/bin/env node
// Orquesta una corrida completa de pruebas de API en Docker, igual en Windows, Linux y GitHub Actions.
// Uso: node tests/ejecutar.js <newman|humo|limitador|carga|estres|capacidad|replicas|segmentos> [opciones]
//   --replicas N       réplicas de la API (1-8; 1 por defecto, 2 en "replicas")
//   --procesos P       procesos por réplica (1-4; 1 por defecto, 2 en "replicas")
//   --observabilidad   levanta Prometheus (127.0.0.1:19090) y Grafana (127.0.0.1:13001) de la corrida
//   --destino URL      solo "capacidad": mide contra un servidor externo sin levantar Docker (requiere --cuentas)
//   --cuentas TSV      cuentas sintéticas del destino externo; nunca se copian ni se imprimen
//   --instalar         ejecuta npm ci y genera Prisma Client en server/ (CI o primera vez)
//   --conservar        no destruye contenedores ni la carpeta de la corrida (para depurar)
//   --segmentos N      solo "segmentos" (spec 032): generadores k6 simultáneos (1-5; 2 por defecto)
const { spawn, spawnSync } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { cpus, totalmem } = require("node:os");
const { basename, dirname, join, resolve } = require("node:path");
const { resolverConexiones } = require("../server/src/conexiones");
const { resumirRecursos, textoRecursos } = require("./recursos");
const { combinar, markdown, buscarFugas, leerEntrada, ESTADOS } = require("./distribuida/combinar");
const { segmentosPara } = require("./distribuida/validar-entradas");
const { rangoDeSegmento } = require("../server/scripts/cuentas-derivadas");

const RAIZ = resolve(__dirname, "..");
const SERVIDOR = join(RAIZ, "server");
const COMPOSE = join(SERVIDOR, "docker-compose.test.yml");
const IMAGEN_NODE = "node:24-alpine";
const IMAGEN_K6 = "grafana/k6:2.4.0";
const NEWMAN = "newman@6.2.3";
const VUS_CAPACIDAD = Number(process.env.SIGEP_CAPACIDAD_VUS || 600);
const PERFILES = {
  newman: { cuentasK6: 0 },
  humo: { cuentasK6: 2 },
  limitador: { cuentasK6: 0 },
  carga: { cuentasK6: 50, limite: "50" },
  estres: { cuentasK6: 200, limite: "200" },
  // Spec 031: 20 000 cuentas de volumen; solo VUS_CAPACIDAD inician sesión (límite de login de prueba).
  capacidad: { cuentasK6: Number(process.env.SIGEP_CARGA_CANTIDAD || 20000), limite: String(VUS_CAPACIDAD) },
  replicas: { cuentasK6: 4, replicasMinimas: 2, procesosMinimos: 2 },
  // Spec 032: simulación local de la medición distribuida con cuentas derivadas de una semilla de la corrida.
  segmentos: { cuentasK6: 0, limite: "1000" },
};
const USO = "Uso: node tests/ejecutar.js <newman|humo|limitador|carga|estres|capacidad|replicas|segmentos> " +
  "[--replicas N] [--procesos P] [--observabilidad] [--destino URL --cuentas TSV] [--segmentos N] [--instalar] [--conservar]";

function salirConUso(mensaje) {
  console.error(`${mensaje}\n${USO}`);
  process.exit(2);
}

// ── Argumentos ─────────────────────────────────────────────────────────────
const comando = process.argv[2];
if (!PERFILES[comando]) salirConUso("Comando desconocido.");
const perfil = PERFILES[comando];
const banderas = new Set();
const valores = {};
for (let i = 3; i < process.argv.length; i += 1) {
  const [nombre, enLinea] = process.argv[i].split(/=(.*)/s);
  if (["--replicas", "--procesos", "--destino", "--cuentas", "--segmentos"].includes(nombre)) {
    valores[nombre] = enLinea ?? process.argv[++i];
    if (valores[nombre] === undefined) salirConUso(`${nombre} necesita un valor.`);
  } else if (["--instalar", "--conservar", "--observabilidad"].includes(nombre)) banderas.add(nombre);
  else salirConUso(`Opción desconocida: ${process.argv[i]}`);
}
const replicas = valores["--replicas"] ?? String(perfil.replicasMinimas ?? 1);
const procesos = valores["--procesos"] ?? String(perfil.procesosMinimos ?? 1);
let conexiones;
try {
  conexiones = resolverConexiones({
    SIGEP_API_REPLICAS: replicas, SIGEP_API_PROCESOS: procesos, SIGEP_DB_POOL: process.env.SIGEP_DB_POOL,
    SIGEP_PGBOUNCER_MAX_CLIENTES: process.env.SIGEP_PGBOUNCER_MAX_CLIENTES || "400",
  });
} catch (error) {
  salirConUso(error.message);
}
if (conexiones.replicas < (perfil.replicasMinimas ?? 1) || conexiones.procesos < (perfil.procesosMinimos ?? 1)) {
  salirConUso(`"${comando}" necesita al menos ${perfil.replicasMinimas} réplicas y ${perfil.procesosMinimos} procesos.`);
}
const destino = valores["--destino"];
if (destino !== undefined) {
  if (comando !== "capacidad") salirConUso("--destino solo se admite con capacidad.");
  if (!/^https?:\/\/[^\s]+$/.test(destino)) salirConUso("--destino debe ser una URL http(s).");
  if (!valores["--cuentas"] || !existsSync(valores["--cuentas"])) salirConUso("--destino necesita --cuentas con un TSV existente.");
}
if (!Number.isInteger(VUS_CAPACIDAD) || VUS_CAPACIDAD < 1) salirConUso("SIGEP_CAPACIDAD_VUS debe ser un entero positivo.");
if (valores["--segmentos"] !== undefined && comando !== "segmentos") salirConUso("--segmentos solo se admite con segmentos.");
const SEGMENTOS = Number(valores["--segmentos"] ?? 2);
if (!Number.isInteger(SEGMENTOS) || SEGMENTOS < 1 || SEGMENTOS > 5) salirConUso("--segmentos debe ser un entero entre 1 y 5.");

const RUN_ID = process.env.RUN_ID || `local-${randomBytes(4).toString("hex")}`;
if (!/^[A-Za-z0-9_-]{1,60}$/.test(RUN_ID)) salirConUso("RUN_ID solo admite letras, números, guion y guion bajo (máximo 60).");
const PROYECTO = `sigep-pruebas-${RUN_ID}`.toLowerCase();
const CORRIDA_REL = `.sigep-local/pruebas-api/${RUN_ID}`;
const CORRIDA = join(SERVIDOR, CORRIDA_REL);
const RED = `${PROYECTO}_default`;
const NOMBRES_REPLICAS = Array.from({ length: conexiones.replicas }, (_, i) => `${PROYECTO}-api-${i + 1}`);

// Variables de la corrida: base de pruebas efímera, nunca la de desarrollo.
const entorno = {
  ...process.env,
  DATABASE_URL: "postgresql://sigep_test:local_test_only@127.0.0.1:55432/sigep_test",
  NODE_ENV: "development",
  SIGEP_JWT_SECRET: randomBytes(48).toString("base64url"),
  SIGEP_CUENTAS_ACADEMICAS_PATH: `${CORRIDA_REL}/cuentas-academicas.tsv`,
  SIGEP_CUENTAS_CARGA_PATH: `${CORRIDA_REL}/cuentas-carga.tsv`,
  SIGEP_API_REPLICAS: String(conexiones.replicas),
  SIGEP_API_PROCESOS: String(conexiones.procesos),
};
delete entorno.SIGEP_LOGIN_LIMITE;
delete entorno.SIGEP_CARGA_CANTIDAD;
if (perfil.limite) entorno.SIGEP_LOGIN_LIMITE = perfil.limite;

function ejecutar(programa, argumentos, { cwd = RAIZ, env = entorno, permitirFallo = false, capturar = false } = {}) {
  console.log(`\n> ${programa} ${argumentos.join(" ")}`);
  const resultado = spawnSync(programa, argumentos, {
    cwd, env, stdio: capturar ? ["ignore", "pipe", "inherit"] : "inherit", encoding: "utf8",
    shell: process.platform === "win32" && programa === "npm",
  });
  if (resultado.error) {
    if (permitirFallo) { console.warn(`Aviso: no se pudo ejecutar ${programa} (${resultado.error.code})`); return { status: 1, stdout: "" }; }
    throw new Error(`No se pudo ejecutar ${programa}: ${resultado.error.message}. ¿Está en el PATH de esta terminal?`);
  }
  if (resultado.status !== 0 && !permitirFallo) {
    throw new Error(`${programa} ${argumentos[0]} terminó con código ${resultado.status}`);
  }
  return resultado;
}

const perfilesCompose = banderas.has("--observabilidad") ? ["--profile", "observabilidad"] : [];
const compose = (argumentos, extra) => ejecutar("docker", ["compose", "-p", PROYECTO, "-f", COMPOSE, ...perfilesCompose, ...argumentos], extra);
const nodeServidor = (script, argumentos = []) => ejecutar(process.execPath, [script, ...argumentos], { cwd: SERVIDOR });
// En Linux el usuario del contenedor debe poder leer los archivos 0600 de la corrida.
const usuario = typeof process.getuid === "function" ? ["--user", `${process.getuid()}:${process.getgid()}`] : [];

function recursosDocker() {
  const info = ejecutar("docker", ["info", "--format", "{{.NCPU}} {{.MemTotal}}"], { capturar: true, permitirFallo: true });
  const [ncpu, memoria] = String(info.stdout || "").trim().split(" ").map(Number);
  return { cpus: ncpu || cpus().length, memoriaGiB: (memoria || totalmem()) / 1024 ** 3 };
}

function correrNewman() {
  ejecutar(process.execPath, ["tests/postman/generar-coleccion.js", "--check"]);
  ejecutar(process.execPath, ["tests/postman/generar-entorno.js",
    "--plantilla", "tests/postman/entornos/ci.json",
    "--cuentas", join(CORRIDA, "cuentas-academicas.tsv"),
    "--salida", join(CORRIDA, "newman-entorno.json")]);
  ejecutar("docker", ["run", "--rm", "--network", RED, ...usuario, "-e", "HOME=/tmp", "-e", "npm_config_cache=/tmp/.npm",
    "-v", `${join(RAIZ, "tests/postman")}:/coleccion:ro`, "-v", `${CORRIDA}:/corrida:ro`,
    IMAGEN_NODE, "npx", "--yes", NEWMAN, "run", "/coleccion/coleccion-api.json",
    "--environment", "/corrida/newman-entorno.json", "--reporters", "cli", "--color", "on"]);
}

function correrK6(script, variables = [], { red = RED, carpeta = CORRIDA, escritura = false, baseUrl = "http://entrada" } = {}) {
  ejecutar("docker", ["run", "--rm", ...(red ? ["--network", red] : []), ...usuario, "-e", "K6_NO_USAGE_REPORT=true",
    "-v", `${join(RAIZ, "tests/k6")}:/scripts:ro`, "-v", `${carpeta}:/corrida${escritura ? "" : ":ro"}`,
    IMAGEN_K6, "run", `/scripts/${script}`, "-e", `BASE_URL=${baseUrl}`, ...variables]);
}

function variablesCapacidad({ cuentas, definitiva }) {
  const { cpus: ncpu, memoriaGiB } = definitiva ? { cpus: cpus().length, memoriaGiB: totalmem() / 1024 ** 3 } : recursosDocker();
  return ["-e", "PERFIL=capacidad", "-e", `CUENTAS_K6_FILE=${cuentas}`, "-e", `SIGEP_CAPACIDAD_VUS=${VUS_CAPACIDAD}`,
    "-e", "RESUMEN_JSON=/corrida/resumen-capacidad.json", "-e", `DEFINITIVA=${definitiva ? 1 : 0}`,
    "-e", `REPLICAS=${definitiva ? "" : conexiones.replicas}`, "-e", `PROCESOS=${definitiva ? "" : conexiones.procesos}`,
    "-e", `CPUS=${ncpu}`, "-e", `MEMORIA_GIB=${memoriaGiB.toFixed(1)}`,
    ...(process.env.API_RUTA ? ["-e", `API_RUTA=${process.env.API_RUTA}`] : [])];
}

function exigirResumenCompleto(carpeta) {
  const archivo = join(carpeta, "resumen-capacidad.json");
  if (!existsSync(archivo)) throw new Error("k6 no escribió el resumen de capacidad");
  const resumen = JSON.parse(readFileSync(archivo, "utf8"));
  if (!resumen.completa) throw new Error("La medición de capacidad está incompleta: faltan fases");
  return resumen;
}

// Spec 031: con Redis caído las protecciones dejan de compartirse; la medición no es válida.
function exigirRedisCompartido() {
  const registros = compose(["logs", "--no-color", "api"], { capturar: true, permitirFallo: true }).stdout || "";
  if (registros.includes("redis_no_disponible")) throw new Error("Alguna réplica usó el respaldo en memoria (redis_no_disponible)");
}

const esperar = (ms) => new Promise((listo) => setTimeout(listo, ms));

// Spec 031: consultas más costosas del recorrido (pg_stat_statements, solo en el entorno de pruebas).
// El texto está normalizado por PostgreSQL ($1, $2…): no contiene correos ni otros valores.
const psql = (sql, extra = {}) => compose(["exec", "-T", "postgres", "psql", "-U", "sigep_test", "-d", "sigep_test",
  "-X", "-q", "-A", "-t", "-F", "\t", "-c", sql], extra);
const CONSULTAS_COSTOSAS = "SELECT calls, round(total_exec_time::numeric, 1), round(mean_exec_time::numeric, 3), rows, " +
  "round((100 * total_exec_time / sum(total_exec_time) OVER ())::numeric, 1), left(regexp_replace(query, '\\s+', ' ', 'g'), 400) " +
  "FROM pg_stat_statements WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database()) " +
  "ORDER BY total_exec_time DESC LIMIT 10";

function reiniciarEstadisticasConsultas() {
  psql("CREATE EXTENSION IF NOT EXISTS pg_stat_statements; SELECT pg_stat_statements_reset();", { capturar: true });
}

function guardarConsultasCostosas(carpeta) {
  const filas = String(psql(CONSULTAS_COSTOSAS, { capturar: true, permitirFallo: true }).stdout || "").trim().split("\n").filter(Boolean)
    .map((linea) => {
      const [llamadas, totalMs, mediaMs, filasDevueltas, porcentaje, consulta] = linea.split("\t");
      return { llamadas: Number(llamadas), totalMs: Number(totalMs), mediaMs: Number(mediaMs), filas: Number(filasDevueltas),
        porcentaje: Number(porcentaje), consulta };
    });
  writeFileSync(join(carpeta, "consultas-costosas.json"), JSON.stringify(filas, null, 2));
  console.log("\n  Consultas más costosas (pg_stat_statements, tiempo total)");
  filas.forEach((f, i) => console.log(`  ${String(i + 1).padStart(2)}. ${String(f.porcentaje).padStart(5)} % · ${f.llamadas} llamadas · ` +
    `${f.mediaMs} ms de media · ${f.consulta.slice(0, 140)}`));
  return filas;
}

function iniciarMuestreo(archivo) {
  rmSync(archivo, { force: true });
  return spawn(process.execPath, [join(__dirname, "recursos.js"), PROYECTO, archivo], { stdio: "ignore" });
}

function resumirMuestreo(archivo, resumen) {
  if (!existsSync(archivo) || !resumen.inicioMedicion) return null;
  const muestras = readFileSync(archivo, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const recursos = resumirRecursos(muestras, Date.parse(resumen.inicioMedicion), PROYECTO);
  console.log(textoRecursos(recursos));
  return recursos;
}

async function exigirRespuestasPorEntrada(motivo, veces = 40) {
  for (let i = 0; i < veces; i += 1) {
    const respuesta = await fetch("http://127.0.0.1:18000/api/catalogo-grados/grado_maestro");
    if (respuesta.status !== 200) throw new Error(`${motivo}: la entrada respondió ${respuesta.status}`);
  }
}

function peticionesDeCatalogo(contenedor) {
  const script = "fetch('http://127.0.0.1:8000/metrics').then(r=>r.text()).then(t=>{let n=0;for(const l of t.split('\\n'))" +
    "if(l.startsWith('sigep_http_peticiones_total{')&&l.includes('ruta=\"/api/catalogo-grados/:tramite\"'))n+=Number(l.split(' ').pop());console.log(n)})";
  return Number(ejecutar("docker", ["exec", contenedor, "node", "-e", script], { capturar: true }).stdout.trim());
}

// Spec 031, HU2-6: un trabajador caído se repone y una réplica recreada recibe tráfico sin reiniciar la entrada.
async function comprobarResiliencia() {
  const matar = "const fs=require('fs');for(const d of fs.readdirSync('/proc')){if(!/^\\d+$/.test(d)||d==='1')continue;" +
    "try{const c=fs.readFileSync('/proc/'+d+'/stat','utf8').split(') ')[1].split(' ');if(c[1]==='1'){process.kill(Number(d),'SIGKILL');" +
    "console.log('trabajador detenido');break}}catch{}}";
  ejecutar("docker", ["exec", NOMBRES_REPLICAS[0], "node", "-e", matar]);
  await esperar(3000);
  await exigirRespuestasPorEntrada("Tras detener un trabajador");
  const ultima = NOMBRES_REPLICAS.at(-1);
  ejecutar("docker", ["rm", "-f", ultima]);
  // Una réplica que muere de golpe puede causar un 502 por proceso de Nginx hasta que la marca caída
  // (fail_timeout) y el DNS la retira (valid=10s). Se informa y después todo debe responder 200.
  let transitorios = 0;
  for (let i = 0; i < 20; i += 1) {
    if ((await fetch("http://127.0.0.1:18000/api/catalogo-grados/grado_maestro")).status !== 200) transitorios += 1;
  }
  console.log(`Peticiones fallidas justo después de eliminar la réplica: ${transitorios} de 20`);
  await esperar(12000);
  await exigirRespuestasPorEntrada("Con una réplica eliminada");
  compose(["up", "-d", "--wait", "--no-recreate", "api"]);
  await esperar(15000); // el resolver de Nginx refresca cada 10 s
  await exigirRespuestasPorEntrada("Con la réplica recreada", 60);
  const recibidas = peticionesDeCatalogo(ultima);
  if (!(recibidas > 0)) throw new Error("La réplica recreada no recibió tráfico a través de la entrada");
  console.log(`✔ Trabajador repuesto y réplica recreada con ${recibidas} peticiones de catálogo recibidas por la entrada.`);
}

// ── Spec 032: simulación local de la medición distribuida ─────────────────────
// Perfil corto (meta 20/s, escalones de 20 s, 40 s sostenidos) repartido entre N generadores k6 simultáneos con
// cuentas derivadas de una semilla de la corrida. Comprueba que la suma de los segmentos es la carga total.
const SIMULACION = { meta: 20, duracionEscalonS: 20, duracionSostenidaS: 40, vus: 40, margenInicioMs: 45000 };

function k6Asincrono(argumentos, etiqueta) {
  return new Promise((resolver) => {
    const hijo = spawn("docker", argumentos, { env: entorno, stdio: ["ignore", "pipe", "pipe"] });
    const salida = [];
    hijo.stdout.on("data", (d) => salida.push(d));
    hijo.stderr.on("data", (d) => salida.push(d));
    hijo.on("close", (codigo) => {
      const texto = Buffer.concat(salida).toString("utf8").split("\n").filter((l) => /SIGEP k6|iniciados|level=error|tardío|después del inicio/.test(l));
      console.log(`\n[${etiqueta}] k6 terminó con código ${codigo}\n${texto.join("\n")}`);
      resolver(codigo);
    });
  });
}

async function simularSegmentos() {
  const { meta, duracionEscalonS, duracionSostenidaS, vus, margenInicioMs } = SIMULACION;
  const carpeta = join(CORRIDA, "segmentos");
  mkdirSync(carpeta, { recursive: true });
  const { secuencia, fracciones } = segmentosPara(SEGMENTOS);
  for (let i = 0; i < SEGMENTOS; i += 1) {
    ejecutar(process.execPath, [join(__dirname, "distribuida/latencia.js"), "http://127.0.0.1:18000/api", String(i), join(carpeta, `latencia-${i}.json`)]);
  }
  const inicioComun = Date.now() + margenInicioMs;
  console.log(`\n> ${SEGMENTOS} generadores k6 en paralelo; inicio común ${new Date(inicioComun).toISOString()}`);
  const codigos = await Promise.all(Array.from({ length: SEGMENTOS }, (_, i) => k6Asincrono(["run", "--rm", "--network", RED, ...usuario,
    "-e", "SIGEP_CARGA_SEMILLA", "-e", "K6_NO_USAGE_REPORT=true",
    "-v", `${join(RAIZ, "tests/k6")}:/scripts:ro`, "-v", `${carpeta}:/salida`, IMAGEN_K6, "run", "--quiet",
    "--execution-segment", fracciones[i], "--execution-segment-sequence", secuencia, "/scripts/perfiles.js",
    "-e", "BASE_URL=http://entrada", "-e", "PERFIL=capacidad", "-e", "CUENTAS=semilla",
    "-e", `SEGMENTO=${i}`, "-e", `SEGMENTOS=${SEGMENTOS}`, "-e", `CUENTA_INICIAL=${rangoDeSegmento(i, SEGMENTOS, vus).inicial}`,
    "-e", `SIGEP_CAPACIDAD_VUS=${vus}`, "-e", `META=${meta}`, "-e", `DURACION_ESCALON_S=${duracionEscalonS}`,
    "-e", `DURACION_SOSTENIDA_S=${duracionSostenidaS}`, "-e", `INICIO_COMUN=${inicioComun}`, "-e", `PARCIAL_JSON=/salida/parcial-${i}.json`,
  ], `generador ${i + 1}/${SEGMENTOS}`)));
  if (codigos.some((codigo) => codigo !== 0)) throw new Error(`Algún generador k6 falló (códigos ${codigos.join(", ")})`);

  const fugas = buscarFugas(carpeta, entorno.SIGEP_CARGA_SEMILLA);
  if (fugas.length) throw new Error(`Posibles fugas en los resultados: ${fugas.map((f) => `${f.motivo} (${f.archivo})`).join(", ")}`);
  const resultado = combinar({ ...leerEntrada(carpeta), generadores: SEGMENTOS, contexto: { dominio: "entrada (local)", destino: "http://entrada/api" } });
  writeFileSync(join(carpeta, "resumen-distribuido.json"), JSON.stringify(resultado, null, 2));
  writeFileSync(join(carpeta, "resumen-distribuido.md"), markdown(resultado));
  console.log(`\n${markdown(resultado)}`);

  // RF-026: en cada fase, los recorridos de los segmentos suman tasa × duración (tolerancia: 1 por segmento).
  const diferencias = resultado.fases.map((f) => {
    const esperados = f.programado * (f.fase === "sostenida" ? duracionSostenidaS : duracionEscalonS);
    const iniciados = f.generadores.reduce((s, g) => s + g.iniciados, 0);
    return { fase: f.fase, esperados, iniciados, diferencia: Math.abs(iniciados - esperados) };
  });
  for (const d of diferencias) console.log(`  ${d.fase.padEnd(10)} esperados ${d.esperados} · suma de segmentos ${d.iniciados} · diferencia ${d.diferencia}`);
  const destinoResumen = join(SERVIDOR, ".sigep-local", "pruebas-api", `resumen-segmentos-${RUN_ID}.json`);
  writeFileSync(destinoResumen, JSON.stringify({ ...resultado, comprobacionSuma: diferencias }, null, 2));
  console.log(`\nResumen conservado en server/.sigep-local/pruebas-api/${basename(destinoResumen)}`);
  if (!resultado.completa || resultado.tipo === ESTADOS.incompleta) throw new Error(`El resumen combinado está ${resultado.tipo}`);
  const fuera = diferencias.filter((d) => d.diferencia > SEGMENTOS);
  if (fuera.length) throw new Error(`La suma de los segmentos no equivale a la carga total en: ${fuera.map((d) => d.fase).join(", ")}`);
  console.log("\n✔ La suma de los segmentos equivale a la carga total en todas las fases.");
}

async function principal() {
  console.log(`Corrida ${RUN_ID} · perfil ${comando} · ${conexiones.replicas} réplicas × ${conexiones.procesos} procesos · proyecto ${PROYECTO}`);
  // Se crea con el usuario actual: si Docker la creara al montarla, en Linux quedaría como root.
  mkdirSync(CORRIDA, { recursive: true, mode: 0o700 });
  if (banderas.has("--observabilidad")) {
    entorno.SIGEP_GRAFANA_PASSWORD = randomBytes(18).toString("base64url");
    writeFileSync(join(CORRIDA, "grafana-acceso.txt"),
      `Grafana: http://127.0.0.1:13001 (tablero «SIGEP · Capacidad»)\nUsuario: admin\nContraseña: ${entorno.SIGEP_GRAFANA_PASSWORD}\n`, { mode: 0o600 });
  }
  compose(["up", "-d", "--wait", "postgres"]);
  if (banderas.has("--instalar")) {
    ejecutar("npm", ["ci"], { cwd: SERVIDOR });
    ejecutar("npm", ["run", "db:generate"], { cwd: SERVIDOR });
  }
  nodeServidor("scripts/inicializar-base.js");
  if (comando !== "limitador") nodeServidor("scripts/sembrar-demo.js");
  if (comando === "segmentos") {
    // Semilla de la corrida, solo en memoria: la reciben la siembra y los contenedores k6, nunca se imprime.
    entorno.SIGEP_CARGA_SEMILLA = randomBytes(32).toString("base64url");
    nodeServidor("scripts/sembrar-carga.js", ["--derivadas", "--count", String(SIMULACION.vus)]);
  }
  if (perfil.cuentasK6) {
    nodeServidor("scripts/sembrar-carga.js", ["--count", String(perfil.cuentasK6), "--run-id", RUN_ID.replace(/[^A-Za-z0-9_-]/g, "").slice(-30)]);
  }
  compose(["up", "-d", "--build", "--wait", "entrada", ...(banderas.has("--observabilidad") ? ["prometheus", "grafana",
    "postgres-exporter", "redis-exporter", "pgbouncer-exporter"] : [])]);
  if (banderas.has("--observabilidad")) {
    console.log(`\nGrafana en http://127.0.0.1:13001; acceso en ${join(CORRIDA_REL, "grafana-acceso.txt")} (usa --conservar para mantenerlo).`);
  }
  if (comando === "newman") correrNewman();
  else if (comando === "segmentos") await simularSegmentos();
  else if (comando === "limitador") correrK6("login-limitador.js");
  else if (comando === "replicas") {
    correrK6("replicas.js", ["-e", `REPLICAS=${NOMBRES_REPLICAS.join(",")}`, "-e", `PROCESOS=${conexiones.procesos}`,
      "-e", "CUENTAS_K6_FILE=/corrida/cuentas-carga.tsv", "-e", "CUENTAS_ACADEMICAS_FILE=/corrida/cuentas-academicas.tsv"]);
    await comprobarResiliencia();
    exigirRedisCompartido();
  } else if (comando === "capacidad") {
    reiniciarEstadisticasConsultas();
    const archivoMuestras = join(CORRIDA, "recursos.jsonl");
    const muestreo = iniciarMuestreo(archivoMuestras);
    try {
      correrK6("perfiles.js", variablesCapacidad({ cuentas: "/corrida/cuentas-carga.tsv", definitiva: false }), { escritura: true });
    } finally {
      muestreo.kill();
    }
    const resumen = exigirResumenCompleto(CORRIDA);
    exigirRedisCompartido();
    resumen.recursos = resumirMuestreo(archivoMuestras, resumen);
    resumen.consultasCostosas = guardarConsultasCostosas(CORRIDA);
    const destinoResumen = join(SERVIDOR, ".sigep-local", "pruebas-api", `resumen-capacidad-${RUN_ID}.json`);
    writeFileSync(destinoResumen, JSON.stringify(resumen, null, 2));
    console.log(`\nResumen conservado en server/.sigep-local/pruebas-api/${basename(destinoResumen)}`);
  } else {
    correrK6("perfiles.js", ["-e", `PERFIL=${comando}`, "-e", "CUENTAS_K6_FILE=/corrida/cuentas-carga.tsv"]);
  }
  console.log(`\n✔ Corrida ${comando} aprobada.`);
}

async function principalExterno() {
  console.log(`Corrida ${RUN_ID} · capacidad contra ${destino} (definitiva: generador en este equipo, sistema en el destino)`);
  mkdirSync(CORRIDA, { recursive: true, mode: 0o700 });
  const cuentas = resolve(valores["--cuentas"]);
  ejecutar("docker", ["run", "--rm", ...usuario, "-e", "K6_NO_USAGE_REPORT=true",
    "-v", `${join(RAIZ, "tests/k6")}:/scripts:ro`, "-v", `${CORRIDA}:/corrida`, "-v", `${dirname(cuentas)}:/cuentas:ro`,
    IMAGEN_K6, "run", "/scripts/perfiles.js", "-e", `BASE_URL=${destino.replace(/\/$/, "")}`,
    ...variablesCapacidad({ cuentas: `/cuentas/${basename(cuentas)}`, definitiva: true })]);
  const resumen = exigirResumenCompleto(CORRIDA);
  const destinoResumen = join(SERVIDOR, ".sigep-local", "pruebas-api", `resumen-capacidad-${RUN_ID}.json`);
  writeFileSync(destinoResumen, JSON.stringify(resumen, null, 2));
  console.log(`\nResumen conservado en server/.sigep-local/pruebas-api/${basename(destinoResumen)}`);
  console.log("\n✔ Corrida capacidad (destino externo) completa.");
}

(async () => {
  let codigo = 0;
  try {
    if (destino) await principalExterno();
    else await principal();
  } catch (error) {
    codigo = 1;
    console.error(`\n✘ Corrida ${comando} fallida: ${error.message}`);
    if (!destino) compose(["logs", "--tail", "60", "api"], { permitirFallo: true });
  } finally {
    if (banderas.has("--conservar")) {
      console.log(`\nSe conservan el proyecto ${PROYECTO} y la carpeta ${CORRIDA_REL}. Limpia con:`);
      console.log(`  docker compose -p ${PROYECTO} -f server/docker-compose.test.yml --profile observabilidad down --volumes --remove-orphans`);
    } else {
      if (!destino) compose(["down", "--volumes", "--remove-orphans"], { permitirFallo: true });
      try {
        rmSync(CORRIDA, { recursive: true, force: true });
      } catch (error) {
        console.warn(`Aviso: no se pudo borrar ${CORRIDA_REL} (${error.code}). Bórrala manualmente.`);
      }
    }
  }
  process.exitCode = codigo;
})();
