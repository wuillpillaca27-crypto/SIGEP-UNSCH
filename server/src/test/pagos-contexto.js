const bcrypt = require("bcryptjs");
const express = require("express");
const { mkdtemp, rm } = require("node:fs/promises");
const { once } = require("node:events");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { randomInt } = require("node:crypto");
const { crearBasePostgresSuite } = require("./postgres-suite");
const { registrarIdentidad } = require("../identidad");
const { registrarSolicitudes } = require("../solicitudes");
const { registrarPagos } = require("../pagos");

const clave = "pago-suite-password-segura";
const pdf = Buffer.from("%PDF-1.7\nFixture PDF de prueba\n%%EOF\n");

async function crearContextoPagos(nombreSuite) {
  const carpeta = await mkdtemp(join(tmpdir(), "sigep-pagos-"));
  const fixture = await crearBasePostgresSuite(nombreSuite);
  const prisma = fixture.prisma;
  const app = express();
  app.use(express.json({ limit: "32kb" }));
  const limiteLoginOriginal = process.env.SIGEP_LOGIN_LIMITE;
  process.env.SIGEP_LOGIN_LIMITE = "100";
  const autenticar = registrarIdentidad(app, prisma, "secreto-de-pagos-suite-aislado-y-largo");
  if (limiteLoginOriginal === undefined) delete process.env.SIGEP_LOGIN_LIMITE;
  else process.env.SIGEP_LOGIN_LIMITE = limiteLoginOriginal;
  const uploads = join(carpeta, "uploads");
  registrarSolicitudes(app, prisma, autenticar, uploads);
  registrarPagos(app, prisma, autenticar, uploads);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const api = `http://127.0.0.1:${server.address().port}/api`;
  const usuarios = {};
  const tokens = new Map();
  let programa;
  let estudiante;
  let plantilla;

  async function reiniciar() {
    await prisma.$transaction(async (tx) => {
      await tx.auditoria.deleteMany();
      await tx.notificacion.deleteMany();
      await tx.historialPago.deleteMany();
      await tx.pago.deleteMany();
      await tx.validacionRequisito.deleteMany();
      await tx.documentoSolicitud.deleteMany();
      await tx.historialEstado.deleteMany();
      await tx.solicitud.deleteMany();
      await tx.configuracionMedioPago.deleteMany();
      await tx.configuracionTramite.deleteMany();
      await tx.plantillaRequisito.deleteMany();
      await tx.estudiante.deleteMany();
      await tx.programa.deleteMany();
      await tx.usuario.deleteMany();
      const hash = await bcrypt.hash(clave, 4);
      const fixtureId = randomInt(10000000, 99999990);
      for (const [indice, [alias, rol]] of Object.entries({ alumno: "estudiante", ajeno: "estudiante", tesorera: "tesoreria", admin: "administrador", operador: "operador" }).entries()) {
        usuarios[alias] = await tx.usuario.create({ data: {
          id: fixtureId + indice,
          nombres: alias, apellidos: "Fixture pagos", dni: `${fixtureId}-${alias}`,
          email: `${alias}-${fixtureId}@pagos.test.invalid`, password: hash, rol,
        } });
      }
      programa = await tx.programa.create({ data: {
        nombre: "Programa de fixture de pagos", facultad: "Fixture aislada", tipo: "doctorado",
        configuracionTramite: { create: { tipoTramite: "grado_doctor", nombre: "Grado de Doctor", habilitado: true, monto: "125.50" } },
      } });
      estudiante = await tx.estudiante.create({ data: {
        usuarioId: usuarios.alumno.id, programaId: programa.id, codigoUniv: "PAGO-FIXTURE-1",
      } });
      await tx.estudiante.create({ data: {
        usuarioId: usuarios.ajeno.id, programaId: programa.id, codigoUniv: "PAGO-FIXTURE-2",
      } });
      plantilla = await tx.plantillaRequisito.create({ data: {
        programaId: programa.id, tipoTramite: "grado_doctor", codigo: `PAGO-${Date.now()}-${Math.random()}`,
        nombre: "Documento fixture", descripcion: "Solo prueba automatizada aislada.", tipo: "documental",
      } });
      await tx.configuracionMedioPago.create({ data: {
        modalidad: "caja_unsch", habilitado: true,
        instrucciones: "Fixture aislada automatizada; no es dato institucional ni instrucción de pago.",
        actualizadoPorId: usuarios.admin.id,
      } });
    });
    await fixture.sincronizarSecuencias();
    tokens.clear();
  }

  async function token(alias) {
    if (tokens.has(alias)) return tokens.get(alias);
    const response = await fetch(`${api}/auth/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: usuarios[alias].email, password: clave }),
    });
    if (!response.ok) throw new Error(`No inició sesión ${alias}: ${response.status}`);
    const cookie = response.headers.get("set-cookie")?.split(";")[0];
    if (!cookie) throw new Error(`El login de ${alias} no entregó cookie de sesión`);
    tokens.set(alias, cookie);
    return cookie;
  }

  async function request(path, { actor = "alumno", method = "GET", json, bytes, contentType, fileName, rawResponse = false } = {}) {
    const headers = { Cookie: await token(actor) };
    if (json !== undefined) headers["Content-Type"] = "application/json";
    if (contentType) headers["Content-Type"] = contentType;
    if (fileName) headers["X-File-Name"] = fileName;
    const response = await fetch(`${api}${path}`, {
      method, headers,
      ...(json !== undefined ? { body: JSON.stringify(json) } : bytes ? { body: bytes } : {}),
    });
    const data = rawResponse
      ? Buffer.from(await response.arrayBuffer())
      : await response.json().catch(() => null);
    return { status: response.status, data, headers: response.headers };
  }

  async function solicitud({ propietario = "alumno", monto = "125.50" } = {}) {
    const owner = usuarios[propietario];
    const requestStudent = propietario === "alumno" || propietario === "ajeno" ? propietario : "alumno";
    const matricula = requestStudent === "alumno" ? estudiante : await prisma.estudiante.findFirst({ where: { usuarioId: usuarios.ajeno.id } });
    const row = await prisma.solicitud.create({ data: {
      codigo: `SIGEP-PAGO-${Date.now()}-${Math.random()}`,
      usuarioId: owner.id, estudianteId: matricula.id, programaId: programa.id, tipoTramite: "grado_doctor",
      validaciones: { create: { plantillaId: plantilla.id } },
    } });
    if (monto === null) {
      const configuracion = await prisma.configuracionTramite.findFirst({ where: { programaId: programa.id } });
      await prisma.configuracionTramite.update({ where: { id: configuracion.id }, data: { monto: null } });
    }
    return row;
  }

  await reiniciar();
  return {
    prisma, usuarios, programaId: () => programa.id, plantillaId: () => plantilla.id,
    reiniciar, token, request, solicitud, montoOficial: "125.50",
    async cerrar() {
      server.closeAllConnections();
      if (server.listening) await new Promise((resolve) => server.close(resolve));
      await fixture.cerrar();
      await rm(carpeta, { recursive: true, force: true, maxRetries: 12, retryDelay: 100 });
    },
  };
}

module.exports = { crearContextoPagos, pdf };
