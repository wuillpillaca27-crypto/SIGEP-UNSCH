#!/usr/bin/env node
// Orquesta una corrida completa de pruebas de API en Docker, igual en Windows, Linux y GitHub Actions.
// Uso: node tests/ejecutar.js <newman|humo|limitador|carga|estres> [--instalar] [--conservar]
//   --instalar   ejecuta npm ci y genera Prisma Client en server/ (CI o primera vez)
//   --conservar  no destruye contenedores ni la carpeta de la corrida (para depurar)
const { spawnSync } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const { mkdirSync, rmSync } = require("node:fs");
const { join, resolve } = require("node:path");

const RAIZ = resolve(__dirname, "..");
const SERVIDOR = join(RAIZ, "server");
const COMPOSE = join(SERVIDOR, "docker-compose.test.yml");
const IMAGEN_NODE = "node:24-alpine";
const IMAGEN_K6 = "grafana/k6:2.4.0";
const NEWMAN = "newman@6.2.3";
const PERFILES = {
  newman: { cuentasK6: 0 },
  humo: { cuentasK6: 2 },
  limitador: { cuentasK6: 0 },
  carga: { cuentasK6: 50, limite: "50" },
  estres: { cuentasK6: 200, limite: "200" },
};

const comando = process.argv[2];
const opciones = new Set(process.argv.slice(3));
if (!PERFILES[comando]) {
  console.error("Uso: node tests/ejecutar.js <newman|humo|limitador|carga|estres> [--instalar] [--conservar]");
  process.exit(2);
}
const perfil = PERFILES[comando];

const RUN_ID = process.env.RUN_ID || `local-${randomBytes(4).toString("hex")}`;
if (!/^[A-Za-z0-9_-]{1,60}$/.test(RUN_ID)) {
  console.error("RUN_ID solo admite letras, números, guion y guion bajo (máximo 60).");
  process.exit(2);
}
const PROYECTO = `sigep-pruebas-${RUN_ID}`.toLowerCase();
const CORRIDA_REL = `.sigep-local/pruebas-api/${RUN_ID}`;
const CORRIDA = join(SERVIDOR, CORRIDA_REL);
const RED = `${PROYECTO}_default`;

// Variables de la corrida: base de pruebas efímera, nunca la de desarrollo.
const entorno = {
  ...process.env,
  DATABASE_URL: "postgresql://sigep_test:local_test_only@127.0.0.1:55432/sigep_test",
  NODE_ENV: "development",
  SIGEP_JWT_SECRET: randomBytes(48).toString("base64url"),
  SIGEP_CUENTAS_ACADEMICAS_PATH: `${CORRIDA_REL}/cuentas-academicas.tsv`,
  SIGEP_CUENTAS_CARGA_PATH: `${CORRIDA_REL}/cuentas-carga.tsv`,
};
delete entorno.SIGEP_LOGIN_LIMITE;
if (perfil.limite) entorno.SIGEP_LOGIN_LIMITE = perfil.limite;

function ejecutar(programa, argumentos, { cwd = RAIZ, env = entorno, permitirFallo = false } = {}) {
  console.log(`\n> ${programa} ${argumentos.join(" ")}`);
  const resultado = spawnSync(programa, argumentos, {
    cwd, env, stdio: "inherit", shell: process.platform === "win32" && programa === "npm",
  });
  if (resultado.error) {
    if (permitirFallo) { console.warn(`Aviso: no se pudo ejecutar ${programa} (${resultado.error.code})`); return 1; }
    throw new Error(`No se pudo ejecutar ${programa}: ${resultado.error.message}. ¿Está en el PATH de esta terminal?`);
  }
  if (resultado.status !== 0 && !permitirFallo) {
    throw new Error(`${programa} ${argumentos[0]} terminó con código ${resultado.status}`);
  }
  return resultado.status;
}

const compose = (argumentos, extra) => ejecutar("docker", ["compose", "-p", PROYECTO, "-f", COMPOSE, ...argumentos], extra);
const nodeServidor = (script, argumentos = []) => ejecutar(process.execPath, [script, ...argumentos], { cwd: SERVIDOR });
// En Linux el usuario del contenedor debe poder leer los archivos 0600 de la corrida.
const usuario = typeof process.getuid === "function" ? ["--user", `${process.getuid()}:${process.getgid()}`] : [];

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

function correrK6(script, variables = []) {
  ejecutar("docker", ["run", "--rm", "--network", RED, ...usuario, "-e", "K6_NO_USAGE_REPORT=true",
    "-v", `${join(RAIZ, "tests/k6")}:/scripts:ro`, "-v", `${CORRIDA}:/corrida:ro`,
    IMAGEN_K6, "run", `/scripts/${script}`, "-e", "BASE_URL=http://api:8000", ...variables]);
}

let codigo = 0;
try {
  console.log(`Corrida ${RUN_ID} · perfil ${comando} · proyecto Compose ${PROYECTO}`);
  // Se crea con el usuario actual: si Docker la creara al montarla, en Linux quedaría como root.
  mkdirSync(CORRIDA, { recursive: true, mode: 0o700 });
  compose(["up", "-d", "--wait", "postgres"]);
  if (opciones.has("--instalar")) {
    ejecutar("npm", ["ci"], { cwd: SERVIDOR });
    ejecutar("npm", ["run", "db:generate"], { cwd: SERVIDOR });
  }
  nodeServidor("scripts/inicializar-base.js");
  if (comando !== "limitador") nodeServidor("scripts/sembrar-demo.js");
  if (perfil.cuentasK6) {
    nodeServidor("scripts/sembrar-carga.js", ["--count", String(perfil.cuentasK6), "--run-id", RUN_ID.replace(/[^A-Za-z0-9_-]/g, "").slice(-30)]);
  }
  compose(["up", "-d", "--build", "--wait", "api"]);
  if (comando === "newman") correrNewman();
  else if (comando === "limitador") correrK6("login-limitador.js");
  else correrK6("perfiles.js", ["-e", `PERFIL=${comando}`, "-e", "CUENTAS_K6_FILE=/corrida/cuentas-carga.tsv"]);
  console.log(`\n✔ Corrida ${comando} aprobada.`);
} catch (error) {
  codigo = 1;
  console.error(`\n✘ Corrida ${comando} fallida: ${error.message}`);
  compose(["logs", "--tail", "60", "api"], { permitirFallo: true });
} finally {
  if (opciones.has("--conservar")) {
    console.log(`\nSe conservan el proyecto ${PROYECTO} y la carpeta ${CORRIDA_REL}. Limpia con:`);
    console.log(`  docker compose -p ${PROYECTO} -f server/docker-compose.test.yml down --volumes --remove-orphans`);
  } else {
    compose(["down", "--volumes", "--remove-orphans"], { permitirFallo: true });
    try {
      rmSync(CORRIDA, { recursive: true, force: true });
    } catch (error) {
      console.warn(`Aviso: no se pudo borrar ${CORRIDA_REL} (${error.code}). Bórrala manualmente.`);
    }
  }
}
process.exitCode = codigo;
