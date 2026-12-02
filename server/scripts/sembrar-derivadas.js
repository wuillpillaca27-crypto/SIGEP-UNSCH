// Siembra de cuentas de carga derivadas de SIGEP_CARGA_SEMILLA (spec 032, contracts/cuentas-derivadas.md).
// Cada cuenta tiene una contraseña distinta = HMAC-SHA256(semilla, "sigep-carga-v1:" + n); el generador k6 la
// calcula por su cuenta, así que no se escribe ningún archivo de credenciales. Los hashes bcrypt se calculan en
// paralelo con hilos de trabajo. Nunca se imprimen la semilla, contraseñas ni correos.
const { randomUUID } = require("node:crypto");
const { availableParallelism } = require("node:os");
const { Worker } = require("node:worker_threads");
const { Rol } = require("@prisma/client");
const cuentas = require("./cuentas-derivadas");

const PROGRAMA = { nombre: "Maestría sintética de carga SIGEP", facultad: "Servidor de pruebas de carga", tipo: "maestria" };
const PLANTILLAS = [
  { codigo: "SIGEP-CARGA-SINT-1", nombre: "Documento sintético 1", tipo: "documental", orden: 1 },
  { codigo: "SIGEP-CARGA-SINT-2", nombre: "Documento sintético 2", tipo: "documental", orden: 2 },
  { codigo: "SIGEP-CARGA-SINT-3", nombre: "Verificación académica sintética", tipo: "academico", orden: 3 },
];
const PATRON_CORREO = { startsWith: "sigep-carga-", endsWith: "@carga.sigep.test" };
const TAMANO_LOTE = 1000;

function enteroEnRango(env, nombre, predeterminado, minimo, maximo) {
  const valor = env[nombre];
  if (valor === undefined || valor === "") return predeterminado;
  if (!/^\d+$/.test(valor) || Number(valor) < minimo || Number(valor) > maximo) {
    throw new Error(`${nombre} debe ser un entero entre ${minimo} y ${maximo}.`);
  }
  return Number(valor);
}

// Base local fuera de producción, o un servidor de pruebas con el modo explícito activado (research R8).
function validarDestinoDerivadas(url, env = process.env) {
  if (!url?.startsWith("postgresql://")) throw new Error("DATABASE_URL debe usar el esquema postgresql://.");
  const local = ["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname);
  if ((env.NODE_ENV === "production" || !local) && env.SIGEP_SERVIDOR_PRUEBAS !== "1") {
    throw new Error("Las cuentas derivadas solo se siembran en una base local fuera de producción o en un servidor de pruebas " +
      "con SIGEP_SERVIDOR_PRUEBAS=1.");
  }
}

const CODIGO_HILO = `
const { parentPort, workerData } = require("node:worker_threads");
const bcrypt = require(workerData.bcrypt);
parentPort.postMessage(workerData.lista.map((clave) => bcrypt.hashSync(clave, workerData.costo)));`;

// Reparte los cifrados entre hilos; devuelve los hashes en el mismo orden que las contraseñas.
async function cifrarEnParalelo(claves, costo, hilos = availableParallelism()) {
  if (!claves.length) return [];
  const partes = Math.max(1, Math.min(hilos, claves.length));
  const tamano = Math.ceil(claves.length / partes);
  const bcrypt = require.resolve("bcryptjs");
  const resultados = await Promise.all(Array.from({ length: partes }, (_, i) => new Promise((resolver, rechazar) => {
    const hilo = new Worker(CODIGO_HILO, { eval: true, workerData: { bcrypt, costo, lista: claves.slice(i * tamano, (i + 1) * tamano) } });
    hilo.once("message", resolver);
    hilo.once("error", rechazar);
  })));
  return resultados.flat();
}

async function asegurarPrograma(prisma) {
  const existente = await prisma.programa.findFirst({ where: PROGRAMA, select: { id: true } });
  if (existente) return existente.id;
  const programa = await prisma.programa.create({ data: { ...PROGRAMA, activo: true }, select: { id: true } });
  await prisma.plantillaRequisito.createMany({ data: PLANTILLAS.map((plantilla) => ({
    ...plantilla, programaId: programa.id, tipoTramite: "grado_maestro", descripcion: "Requisito sintético del servidor de pruebas de carga",
    obligatorio: true, activo: true,
  })) });
  return programa.id;
}

const numeroDe = (email) => Number(/^sigep-carga-(\d+)@/.exec(email)?.[1]);

async function sembrarDerivadas(prisma, { count = cuentas.MAXIMO_CUENTAS, env = process.env, tamanoLote = TAMANO_LOTE, hilos } = {}) {
  const semilla = cuentas.validarSemilla(env.SIGEP_CARGA_SEMILLA);
  const costo = enteroEnRango(env, "SIGEP_CARGA_BCRYPT_COSTO", 8, 4, 12);
  const bcrypt = require("bcryptjs");
  const existentes = await prisma.usuario.findMany({ where: { email: PATRON_CORREO }, select: { email: true, password: true } });
  const primera = existentes.find(({ email }) => email === cuentas.correo(1));
  if (existentes.length && (!primera || !(await bcrypt.compare(cuentas.contrasena(semilla, 1), primera.password)))) {
    throw new Error("Las cuentas derivadas existentes se crearon con otra semilla (semilla distinta). " +
      "Ejecuta --rollback-derivadas y vuelve a sembrar.");
  }
  const presentes = new Set(existentes.map(({ email }) => numeroDe(email)));
  const faltan = Array.from({ length: count }, (_, i) => i + 1).filter((n) => !presentes.has(n));
  const programaId = await asegurarPrograma(prisma);
  if (!faltan.length) {
    return { modo: "derivadas", solicitadas: count, creadas: 0, existentes: presentes.size, estado: "ya_sembradas", programaId };
  }
  const hashes = await cifrarEnParalelo(faltan.map((n) => cuentas.contrasena(semilla, n)), costo, hilos);
  const hashDe = new Map(faltan.map((n, i) => [n, hashes[i]]));
  const plantillas = await prisma.plantillaRequisito.findMany({
    where: { programaId, tipoTramite: "grado_maestro", activo: true }, select: { id: true }, orderBy: { id: "asc" },
  });

  await prisma.$transaction(async (tx) => {
    for (let inicio = 0; inicio < faltan.length; inicio += tamanoLote) {
      const numeros = faltan.slice(inicio, inicio + tamanoLote);
      await tx.usuario.createMany({ data: numeros.map((n) => ({
        nombres: `Carga${n}`, apellidos: "SIGEP Prueba", dni: cuentas.dni(n), email: cuentas.correo(n), rol: Rol.estudiante,
        password: hashDe.get(n), activo: true,
      })) });
      const usuarios = await tx.usuario.findMany({ where: { email: { in: numeros.map(cuentas.correo) } }, select: { id: true, email: true } });
      const ids = usuarios.map(({ id }) => id);
      await tx.estudiante.createMany({ data: usuarios.map(({ id, email }) => ({
        usuarioId: id, programaId, codigoUniv: cuentas.codigoUniv(numeroDe(email)),
      })) });
      const estudiantes = await tx.estudiante.findMany({ where: { usuarioId: { in: ids } }, select: { id: true, usuarioId: true } });
      await tx.solicitud.createMany({ data: estudiantes.map(({ id, usuarioId }) => ({
        codigo: `SIGEP-${randomUUID()}`, estudianteId: id, usuarioId, programaId, tipoTramite: "grado_maestro", estado: "borrador",
      })) });
      const solicitudes = await tx.solicitud.findMany({ where: { usuarioId: { in: ids } }, select: { id: true } });
      if (plantillas.length) {
        await tx.validacionRequisito.createMany({
          data: solicitudes.flatMap(({ id }) => plantillas.map((plantilla) => ({ solicitudId: id, plantillaId: plantilla.id }))),
        });
      }
      await tx.historialEstado.createMany({ data: solicitudes.map(({ id }) => ({ solicitudId: id, estadoDespues: "borrador" })) });
    }
    const total = await tx.usuario.count({ where: { email: PATRON_CORREO } });
    if (total !== presentes.size + faltan.length) throw new Error(`Conteo inconsistente: esperados ${presentes.size + faltan.length}, leídos ${total}.`);
  }, { maxWait: 10000, timeout: 900000 });

  return { modo: "derivadas", solicitadas: count, creadas: faltan.length, existentes: presentes.size, estado: "sembradas", programaId };
}

// Borra solo lo que creó la siembra derivada: sus cuentas con todo lo asociado y el programa sintético.
async function borrarDerivadas(prisma) {
  return prisma.$transaction(async (tx) => {
    const usuarios = { email: PATRON_CORREO };
    const solicitud = { usuario: usuarios };
    await tx.historialEstado.deleteMany({ where: { solicitud } });
    await tx.validacionRequisito.deleteMany({ where: { solicitud } });
    await tx.documentoSolicitud.deleteMany({ where: { solicitud } });
    await tx.notificacion.deleteMany({ where: { usuario: usuarios } });
    await tx.solicitud.deleteMany({ where: solicitud });
    await tx.estudiante.deleteMany({ where: { usuario: usuarios } });
    const { count } = await tx.usuario.deleteMany({ where: usuarios });
    const programa = await tx.programa.findFirst({ where: PROGRAMA, select: { id: true } });
    if (programa && !(await tx.estudiante.count({ where: { programaId: programa.id } }))) {
      await tx.plantillaRequisito.deleteMany({ where: { programaId: programa.id } });
      await tx.configuracionTramite.deleteMany({ where: { programaId: programa.id } });
      await tx.programa.delete({ where: { id: programa.id } });
    }
    return { modo: "rollback-derivadas", eliminadas: count };
  }, { maxWait: 10000, timeout: 900000 });
}

module.exports = { PROGRAMA, PLANTILLAS, validarDestinoDerivadas, cifrarEnParalelo, sembrarDerivadas, borrarDerivadas };
