const { once } = require("node:events");
const bcrypt = require("bcryptjs");
const express = require("express");
const { crearBasePostgresSuite } = require("./test/postgres-suite");
const { registrarIdentidad } = require("./identidad");
const { registrarSolicitudes } = require("./solicitudes");

jest.setTimeout(120000);
const clave = "solo-pruebas-seguras-037";

describe("Catálogo autenticado de trámites", () => {
  let fixture, prisma, servidor, pedir, token;
  beforeAll(async () => {
    fixture = await crearBasePostgresSuite(__filename); prisma = fixture.prisma;
    await prisma.$transaction(async (db) => {
      const hash = bcrypt.hashSync(clave, 4);
      await db.usuario.createMany({ data: [
        { nombres: "Ada", apellidos: "Estudiante", dni: "12345671", email: "ada037@test.invalid", password: hash, rol: "estudiante" },
        { nombres: "Otra", apellidos: "Persona", dni: "12345672", email: "otra037@test.invalid", password: hash, rol: "estudiante" },
        { nombres: "Operador", apellidos: "Prueba", dni: "12345673", email: "operador037@test.invalid", password: hash, rol: "operador" },
      ] });
      await db.programa.createMany({ data: [
        { id: 1, nombre: "Maestría A", tipo: "maestria", facultad: "Posgrado" },
        { id: 2, nombre: "Diplomado B", tipo: "diplomado", facultad: "Posgrado" },
        { id: 3, nombre: "Programa ajeno", tipo: "maestria", facultad: "Posgrado" },
      ] });
      await db.estudiante.createMany({ data: [
        { usuarioId: 1, programaId: 1, codigoUniv: "M037-A" },
        { usuarioId: 1, programaId: 2, codigoUniv: "D037-B" },
        { usuarioId: 2, programaId: 3, codigoUniv: "M037-X" },
      ] });
      const a = await db.configuracionTramite.create({ data: { programaId: 1, tipoTramite: "grado_maestro", nombre: "Grado con pago", descripcion: "Descripción A", monto: "240.50", plazos: "20 días", habilitado: true } });
      const b = await db.configuracionTramite.create({ data: { programaId: 1, tipoTramite: "grado_maestro", nombre: "Constancia de egreso", descripcion: "Descripción B", monto: null, habilitado: true } });
      const c = await db.configuracionTramite.create({ data: { programaId: 2, tipoTramite: "certificado_diplomado", nombre: "Certificado diplomado", monto: "90.00", habilitado: true } });
      await db.configuracionTramite.create({ data: { programaId: 3, tipoTramite: "grado_maestro", nombre: "Trámite privado", monto: "500.00", habilitado: true } });
      await db.plantillaRequisito.createMany({ data: [
        { programaId: 1, tipoTramite: "grado_maestro", configuracionTramiteId: a.id, codigo: "REQ037-A", nombre: "Acta A", descripcion: "Requisito A", tipo: "documental" },
        { programaId: 1, tipoTramite: "grado_maestro", configuracionTramiteId: b.id, codigo: "REQ037-B", nombre: "Constancia B", descripcion: "Requisito B", tipo: "documental" },
        { programaId: 2, tipoTramite: "certificado_diplomado", configuracionTramiteId: c.id, codigo: "REQ037-C", nombre: "Pago C", descripcion: "Requisito C", tipo: "documental" },
      ] });
    });
    const app = express(); app.use(express.json());
    const autenticar = registrarIdentidad(app, prisma, "secreto-local-de-prueba-037");
    registrarSolicitudes(app, prisma, autenticar, "uploads-test");
    servidor = app.listen(0, "127.0.0.1"); await once(servidor, "listening");
    const api = `http://127.0.0.1:${servidor.address().port}/api`;
    pedir = async (path, { method = "GET", cookie, body } = {}) => {
      const response = await fetch(api + path, { method, headers: { ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }) }, body: body ? JSON.stringify(body) : undefined });
      return { status: response.status, body: response.status === 204 ? null : await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] };
    };
    token = (await pedir("/auth/login", { method: "POST", body: { email: "ada037@test.invalid", password: clave } })).cookie;
  });
  afterAll(async () => { if (servidor?.listening) { servidor.closeAllConnections(); await new Promise((resolve) => servidor.close(resolve)); } await fixture?.cerrar(); });

  test("lista varias configuraciones para las matrículas propias y marca las gratuitas", async () => {
    const respuesta = await pedir("/solicitudes/catalogo", { cookie: token });
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos).toHaveLength(3);
    expect(respuesta.body.datos.map((item) => item.programa.nombre)).toEqual(["Diplomado B", "Maestría A", "Maestría A"]);
    expect(respuesta.body.datos).toEqual(expect.arrayContaining([
      expect.objectContaining({ nombre: "Grado con pago", monto: "240.5", sinCosto: false, requisitos: [expect.objectContaining({ nombre: "Acta A" })] }),
      expect.objectContaining({ nombre: "Constancia de egreso", monto: null, sinCosto: true, requisitos: [expect.objectContaining({ nombre: "Constancia B" })] }),
    ]));
    expect(JSON.stringify(respuesta.body)).not.toContain("Trámite privado");
  });

  test("requiere sesión de estudiante para consultar el catálogo", async () => {
    expect((await pedir("/solicitudes/catalogo")).status).toBe(401);
    const operador = await pedir("/auth/login", { method: "POST", body: { email: "operador037@test.invalid", password: clave } });
    expect((await pedir("/solicitudes/catalogo", { cookie: operador.cookie })).status).toBe(403);
  });

  test("crea y retoma por configuración exacta y rechaza una configuración ajena", async () => {
    const listado = await pedir("/solicitudes/catalogo", { cookie: token });
    const opcion = listado.body.datos.find((item) => item.nombre === "Constancia de egreso");
    const primera = await pedir("/solicitudes", { method: "POST", cookie: token, body: { configuracionTramiteId: opcion.configuracionTramiteId, programaId: opcion.programa.id, tipoTramite: opcion.tipoTramite } });
    const segunda = await pedir("/solicitudes", { method: "POST", cookie: token, body: { configuracionTramiteId: opcion.configuracionTramiteId, programaId: opcion.programa.id, tipoTramite: opcion.tipoTramite } });
    expect(primera.status).toBe(200);
    expect(primera.body).toMatchObject({ configuracionTramiteId: opcion.configuracionTramiteId, tipoTramite: "grado_maestro" });
    expect(segunda.body.id).toBe(primera.body.id);
    const ajena = await pedir("/solicitudes", { method: "POST", cookie: token, body: { configuracionTramiteId: 4, tipoTramite: "grado_maestro" } });
    expect(ajena.status).toBe(422);
  });
});
