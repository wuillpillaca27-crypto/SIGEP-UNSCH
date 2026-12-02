const { randomBytes, randomUUID } = require("node:crypto");
const { writeFileSync } = require("node:fs");
const { PrismaClient, Rol } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");

const TAMANO_LOTE = 1000;
const TOTAL_DEFAULT = 20000;
const MAXIMO_AUTENTICABLES = 20000;
const AUTENTICABLES_DEFAULT = 200;

class RollbackVerificado extends Error {
  constructor(resumen) {
    super("Carga y CRUD verificados; rollback solicitado.");
    this.resumen = resumen;
  }
}

function parsearArgumentos(argumentos) {
  const opciones = { count: TOTAL_DEFAULT, countExplicito: false, runId: Date.now().toString(36), rollback: false };
  for (let indice = 0; indice < argumentos.length; indice += 1) {
    const argumento = argumentos[indice];
    if (argumento === "--rollback") opciones.rollback = true;
    else if (argumento === "--derivadas") opciones.derivadas = true;
    else if (argumento === "--rollback-derivadas") opciones.rollbackDerivadas = true;
    else if (argumento === "--count") { opciones.count = Number(argumentos[++indice]); opciones.countExplicito = true; }
    else if (argumento.startsWith("--count=")) { opciones.count = Number(argumento.slice("--count=".length)); opciones.countExplicito = true; }
    else if (argumento === "--run-id") opciones.runId = argumentos[++indice];
    else if (argumento.startsWith("--run-id=")) opciones.runId = argumento.slice("--run-id=".length);
    else if (argumento === "--help") opciones.help = true;
    else throw new Error(`Argumento desconocido: ${argumento}`);
  }
  if (!Number.isSafeInteger(opciones.count) || opciones.count < 1 || opciones.count > 20000) {
    throw new Error("--count debe ser un entero entre 1 y 20000.");
  }
  if (!/^[a-zA-Z0-9_-]{1,30}$/.test(opciones.runId)) {
    throw new Error("--run-id solo admite letras, números, guion y guion bajo (máximo 30 caracteres).");
  }
  return opciones;
}

function validarDestino(url) {
  if (!url?.startsWith("postgresql://")) {
    throw new Error("DATABASE_URL debe usar el esquema postgresql://.");
  }
  const destino = new URL(url);
  if (process.env.NODE_ENV === "production" || !["localhost", "127.0.0.1", "::1"].includes(destino.hostname)) {
    throw new Error("La siembra solo se permite contra PostgreSQL local fuera de producción.");
  }
}

function enteroEnRango(env, nombre, predeterminado, minimo, maximo) {
  const valor = env[nombre];
  if (valor === undefined || valor === "") return predeterminado;
  if (!/^\d+$/.test(valor) || Number(valor) < minimo || Number(valor) > maximo) {
    throw new Error(`${nombre} debe ser un entero entre ${minimo} y ${maximo}.`);
  }
  return Number(valor);
}

// Cantidad de cuentas autenticables: --count prevalece sobre SIGEP_CARGA_CANTIDAD; por defecto 200 (spec 031).
function resolverCantidadAutenticable(opciones, env = process.env) {
  if (opciones.countExplicito) return opciones.count;
  return enteroEnRango(env, "SIGEP_CARGA_CANTIDAD", AUTENTICABLES_DEFAULT, 1, MAXIMO_AUTENTICABLES);
}

// Coste de bcrypt de las cuentas sintéticas. Solo existe aquí: la siembra ya rechaza producción.
const resolverCostoBcrypt = (env = process.env) => enteroEnRango(env, "SIGEP_CARGA_BCRYPT_COSTO", 10, 4, 12);

// Modo k6: cuentas de estudiante que pueden iniciar sesión, cada una con matrícula en el programa demo de maestría
// y una solicitud en borrador. Todo en una transacción por lotes; el TSV se escribe solo tras confirmarla.
async function sembrarAutenticables(prisma, opciones, archivo, { env = process.env, tamanoLote = TAMANO_LOTE } = {}) {
  const bcrypt = require("bcryptjs");
  const { facultadDemostracion } = require("../src/datos-demostracion");
  const cantidad = resolverCantidadAutenticable(opciones, env);
  const costo = resolverCostoBcrypt(env);
  const prefijo = `sigep-load-${opciones.runId}-`;
  const programa = await prisma.programa.findFirst({
    where: { facultad: facultadDemostracion, tipo: "maestria", activo: true }, orderBy: { id: "asc" }, select: { id: true },
  });
  if (!programa) throw new Error("No existe el programa demo de maestría; ejecuta antes npm run db:seed:demo.");
  if (await prisma.usuario.count({ where: { email: { startsWith: prefijo } } })) {
    throw new Error("El run-id ya existe; usa otro para evitar duplicar la siembra.");
  }
  const plantillas = await prisma.plantillaRequisito.findMany({
    where: { programaId: programa.id, tipoTramite: "grado_maestro", activo: true }, select: { id: true }, orderBy: { id: "asc" },
  });
  // Una contraseña aleatoria por corrida, cifrada una sola vez: 20 000 cifrados bcrypt tardarían decenas de minutos.
  const password = randomBytes(15).toString("base64url");
  const hash = await bcrypt.hash(password, costo);
  const correo = (n) => `${prefijo}${n}@load.test`;
  const filas = [];

  await prisma.$transaction(async (tx) => {
    for (let inicio = 0; inicio < cantidad; inicio += tamanoLote) {
      const numeros = Array.from({ length: Math.min(tamanoLote, cantidad - inicio) }, (_, i) => inicio + i + 1);
      await tx.usuario.createMany({ data: numeros.map((n) => ({
        nombres: `Carga${n}`, apellidos: "SIGEP Prueba", dni: String(9100000000 + n), email: correo(n), rol: Rol.estudiante, password: hash,
      })) });
      const usuarios = await tx.usuario.findMany({ where: { email: { in: numeros.map(correo) } }, select: { id: true, email: true } });
      const ids = usuarios.map(({ id }) => id);
      const idPorCorreo = new Map(usuarios.map(({ id, email }) => [email, id]));
      await tx.estudiante.createMany({ data: numeros.map((n) => ({
        usuarioId: idPorCorreo.get(correo(n)), programaId: programa.id, codigoUniv: `K6-${opciones.runId}-${n}`,
      })) });
      const estudiantes = await tx.estudiante.findMany({ where: { usuarioId: { in: ids } }, select: { id: true, usuarioId: true } });
      await tx.solicitud.createMany({ data: estudiantes.map(({ id, usuarioId }) => ({
        codigo: `SIGEP-${randomUUID()}`, estudianteId: id, usuarioId, programaId: programa.id, tipoTramite: "grado_maestro", estado: "borrador",
      })) });
      const solicitudes = await tx.solicitud.findMany({ where: { usuarioId: { in: ids } }, select: { id: true } });
      if (plantillas.length) {
        await tx.validacionRequisito.createMany({
          data: solicitudes.flatMap(({ id }) => plantillas.map((plantilla) => ({ solicitudId: id, plantillaId: plantilla.id }))),
        });
      }
      await tx.historialEstado.createMany({ data: solicitudes.map(({ id }) => ({ solicitudId: id, estadoDespues: "borrador" })) });
      for (const n of numeros) filas.push([n, correo(n), String(9100000000 + n), programa.id, password].join("\t"));
    }
    const total = await tx.usuario.count({ where: { email: { startsWith: prefijo } } });
    if (total !== cantidad) throw new Error(`Conteo de carga inconsistente: esperados ${cantidad}, leídos ${total}.`);
  }, { maxWait: 10000, timeout: 600000 });

  writeFileSync(archivo, "Cuenta\tCorreo\tDNI\tProgramaId\tContraseña\n" + filas.join("\n") + "\n", { mode: 0o600 });
  return { runId: opciones.runId, requested: cantidad, inserted: filas.length, autenticables: true, plantillas: plantillas.length };
}

// Inyectables para pruebas: prisma (cliente ya conectado), archivo (ruta del TSV), env y tamanoLote.
async function sembrarCarga(argumentos = process.argv.slice(2), inyectado = {}) {
  require("dotenv").config({ path: require("node:path").resolve(__dirname, "../.env"), quiet: true });
  const opciones = parsearArgumentos(argumentos);
  // Spec 032: cuentas derivadas de SIGEP_CARGA_SEMILLA, sin TSV (contracts/cuentas-derivadas.md).
  if (opciones.derivadas || opciones.rollbackDerivadas) return sembrarModoDerivado(opciones, inyectado);
  if (inyectado.prisma && inyectado.archivo) {
    return sembrarAutenticables(inyectado.prisma, opciones, inyectado.archivo, inyectado);
  }
  if (opciones.help) {
    console.log("Uso: npm run db:seed:load -- [--count 20000] [--run-id id] [--rollback]\n" +
      "Con SIGEP_CUENTAS_CARGA_PATH crea cuentas autenticables: --count o SIGEP_CARGA_CANTIDAD (200 por defecto, máximo 20000)" +
      " y SIGEP_CARGA_BCRYPT_COSTO (4-12, 10 por defecto).\n" +
      "Spec 032: --derivadas [--count N] siembra cuentas con contraseña derivada de SIGEP_CARGA_SEMILLA (sin archivo);" +
      " --rollback-derivadas las borra.");
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  validarDestino(databaseUrl);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  if (process.env.SIGEP_CUENTAS_CARGA_PATH) {
    const { resolverRutaCredenciales } = require("./rutas-corrida");
    const archivo = resolverRutaCredenciales(process.env.SIGEP_CUENTAS_CARGA_PATH);
    try {
      console.log(JSON.stringify(await sembrarAutenticables(prisma, opciones, archivo)));
    } finally {
      await prisma.$disconnect();
    }
    return;
  }
  const prefijo = `sigep-load-${opciones.runId}-`;
  let resumen;

  try {
    resumen = await prisma.$transaction(async (tx) => {
      const previos = await tx.usuario.count({ where: { email: { startsWith: prefijo } } });
      if (previos !== 0) throw new Error("El run-id ya existe; usa otro para evitar duplicar la siembra.");

      let insertados = 0;
      const instante = new Date();
      for (let inicio = 0; inicio < opciones.count; inicio += TAMANO_LOTE) {
        const fin = Math.min(inicio + TAMANO_LOTE, opciones.count);
        const lote = Array.from({ length: fin - inicio }, (_, desplazamiento) => {
          const numero = inicio + desplazamiento + 1;
          return {
            nombres: `Carga${numero}`,
            apellidos: "SIGEP Prueba",
            dni: String(9000000000 + numero),
            email: `${prefijo}${numero}@load.test`,
            password: "HASH_NO_AUTENTICABLE_CARGA",
            rol: Rol.estudiante,
            activo: true,
            creadoEn: instante,
            actualizadoEn: instante,
          };
        });
        const resultado = await tx.usuario.createMany({ data: lote });
        insertados += resultado.count;
      }

      const total = await tx.usuario.count({ where: { email: { startsWith: prefijo } } });
      if (insertados !== opciones.count || total !== opciones.count) {
        throw new Error(`Conteo de carga inconsistente: esperados ${opciones.count}, insertados ${insertados}, leídos ${total}.`);
      }

      const probe = await tx.usuario.create({
        data: {
          nombres: "Carga CRUD",
          apellidos: "SIGEP Prueba",
          dni: String(9000000000 + opciones.count + 1),
          email: `${prefijo}probe@load.test`,
          password: "HASH_NO_AUTENTICABLE_CARGA",
          rol: Rol.estudiante,
        },
      });
      const lectura = await tx.usuario.findUnique({ where: { id: probe.id }, select: { email: true } });
      const actualizacion = await tx.usuario.update({
        where: { id: probe.id }, data: { nombres: "Carga CRUD actualizada" }, select: { nombres: true },
      });
      await tx.usuario.delete({ where: { id: probe.id } });
      const eliminado = await tx.usuario.findUnique({ where: { id: probe.id }, select: { id: true } });
      if (lectura?.email !== `${prefijo}probe@load.test` || actualizacion.nombres !== "Carga CRUD actualizada" || eliminado) {
        throw new Error("La verificación CRUD sintética no produjo los resultados esperados.");
      }
      const resultado = { runId: opciones.runId, requested: opciones.count, inserted: insertados, verified: total, crud: "passed" };
      if (opciones.rollback) throw new RollbackVerificado(resultado);
      return resultado;
    }, { maxWait: 10000, timeout: 120000 });
  } catch (error) {
    if (!opciones.rollback || !(error instanceof RollbackVerificado)) throw error;
    resumen = error.resumen;
  } finally {
    await prisma.$disconnect();
  }

  console.log(JSON.stringify({ ...resumen, persisted: !opciones.rollback }));
}

async function sembrarModoDerivado(opciones, inyectado) {
  const derivadas = require("./sembrar-derivadas");
  const env = inyectado.env ?? process.env;
  const count = opciones.countExplicito ? opciones.count : enteroEnRango(env, "SIGEP_CARGA_CANTIDAD", 20000, 1, MAXIMO_AUTENTICABLES);
  let prisma = inyectado.prisma;
  if (!prisma) {
    derivadas.validarDestinoDerivadas(process.env.DATABASE_URL, env);
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  }
  try {
    const resultado = opciones.rollbackDerivadas
      ? await derivadas.borrarDerivadas(prisma)
      : await derivadas.sembrarDerivadas(prisma, { count, env, tamanoLote: inyectado.tamanoLote, hilos: inyectado.hilos });
    if (!inyectado.silencioso) console.log(JSON.stringify(resultado));
    return resultado;
  } finally {
    if (!inyectado.prisma) await prisma.$disconnect();
  }
}

if (require.main === module) {
  sembrarCarga().catch((error) => {
    console.error(JSON.stringify({ error: error.name, detail: error.message.replace(/postgresql:\/\/[^\s"']+/gi, "[DATABASE_URL]") }));
    process.exitCode = 1;
  });
}

module.exports = {
  MAXIMO_AUTENTICABLES, parsearArgumentos, resolverCantidadAutenticable, resolverCostoBcrypt, sembrarCarga, validarDestino,
};
