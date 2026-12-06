const { crearContextoPagos, pdf } = require("./test/pagos-contexto");

jest.setTimeout(120000);

describe("Tesorería: permisos, transiciones y efectos transaccionales", () => {
  let ctx;
  beforeAll(async () => { ctx = await crearContextoPagos(__filename); });
  beforeEach(async () => { await ctx.reiniciar(); });
  afterAll(async () => { await ctx?.cerrar(); });

  async function enviarPago({ propietario = "alumno", operacion = `TESO-${Date.now()}` } = {}) {
    const solicitud = await ctx.solicitud({ propietario });
    const creado = await ctx.request(`/solicitudes/${solicitud.id}/pagos`, { actor: propietario, method: "POST", json: {} });
    await ctx.request(`/pagos/${creado.data.id}/operacion`, { actor: propietario, method: "PATCH", json: { modalidad: "caja_unsch", numeroOperacion: operacion } });
    await ctx.request(`/pagos/${creado.data.id}/comprobante`, { actor: propietario, method: "PUT", bytes: pdf, contentType: "application/pdf", fileName: "pago.pdf" });
    return { solicitud, pago: creado.data };
  }

  test("solo Tesorería consulta y decide; ni estudiantes, operador ni administrador acceden al panel", async () => {
    const { pago } = await enviarPago();
    for (const actor of ["alumno", "ajeno", "operador", "admin"]) {
      expect((await ctx.request("/tesoreria/pagos", { actor })).status).toBe(403);
      expect((await ctx.request(`/tesoreria/pagos/${pago.id}`, { actor })).status).toBe(403);
    }
    expect((await ctx.request(`/tesoreria/pagos/${pago.id}`, { actor: "tesorera" })).status).toBe(200);
  });

  test("Tesorería no puede revisar su propia solicitud ni editar la configuración institucional", async () => {
    const solicitud = await ctx.solicitud({ propietario: "tesorera" });
    const pago = await ctx.prisma.pago.create({ data: { solicitudId: solicitud.id, monto: "125.50", estado: "pendiente_validacion" } });
    const propio = await ctx.request(`/tesoreria/pagos/${pago.id}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "en_revision" } });
    expect(propio.status).toBe(404);
    expect(await ctx.prisma.historialPago.count({ where: { pagoId: pago.id } })).toBe(0);
    const editar = await ctx.request("/pagos/configuracion-medios/caja_unsch", { actor: "tesorera", method: "PUT", json: { habilitado: false } });
    expect(editar.status).toBe(403);
    expect(await ctx.prisma.solicitud.findUnique({ where: { id: solicitud.id } })).not.toBeNull();
  });

  test("observar, corregir, reenviar y aprobar conserva historial, notificación y auditoría en cada evento", async () => {
    const { solicitud, pago } = await enviarPago();
    const evento = async (estadoDespues, cantidad) => {
      expect(await ctx.prisma.historialPago.count({ where: { pagoId: pago.id, estadoDespues } })).toBe(cantidad);
      expect(await ctx.prisma.notificacion.count({ where: { solicitudId: solicitud.id, tipo: `pago_${estadoDespues}` } })).toBe(cantidad);
      expect(await ctx.prisma.auditoria.count({ where: { entidad: "pago", entidadId: solicitud.id, detalles: { contains: `\"estadoDespues\":\"${estadoDespues}\"` } } })).toBe(cantidad);
    };
    await evento("pendiente_pago", 2); // registrar operación también deja evidencia del evento
    await evento("pendiente_validacion", 1);
    expect((await ctx.request(`/tesoreria/pagos/${pago.id}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "en_revision" } })).status).toBe(200);
    expect((await ctx.request(`/tesoreria/pagos/${pago.id}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "observado", motivo: "Verifica el número" } })).status).toBe(200);
    await evento("en_revision", 1);
    await evento("observado", 1);
    expect((await ctx.request(`/pagos/${pago.id}/operacion`, { method: "PATCH", json: { modalidad: "caja_unsch", numeroOperacion: "TESO-CORREGIDO" } })).status).toBe(200);
    expect((await ctx.request(`/pagos/${pago.id}/comprobante`, { method: "PUT", bytes: pdf, contentType: "application/pdf", fileName: "corregido.pdf" })).status).toBe(200);
    await evento("pendiente_validacion", 2);
    expect((await ctx.request(`/tesoreria/pagos/${pago.id}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "en_revision" } })).status).toBe(200);
    expect((await ctx.request(`/tesoreria/pagos/${pago.id}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "aprobado" } })).status).toBe(200);
    await evento("en_revision", 2);
    await evento("aprobado", 1);
    const editarAprobado = await ctx.request(`/pagos/${pago.id}/operacion`, { method: "PATCH", json: { modalidad: "caja_unsch", numeroOperacion: "CAMBIO-POST-APROBACION" } });
    expect(editarAprobado.status).toBe(409);
    const historial = await ctx.prisma.historialPago.findMany({ where: { pagoId: pago.id }, orderBy: { id: "asc" } });
    expect(historial.map(({ estadoDespues }) => estadoDespues)).toEqual(["pendiente_pago", "pendiente_pago", "pendiente_validacion", "en_revision", "observado", "observado", "pendiente_validacion", "en_revision", "aprobado"]);
  });

  test("rechazar conserva el primer intento y permite crear un intento nuevo para la misma solicitud", async () => {
    const { solicitud, pago } = await enviarPago({ operacion: "TESO-RECHAZO-1" });
    await ctx.request(`/tesoreria/pagos/${pago.id}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "en_revision" } });
    const rechazo = await ctx.request(`/tesoreria/pagos/${pago.id}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "rechazado", motivo: "No corresponde al trámite" } });
    expect(rechazo.status).toBe(200);
    const nuevo = await ctx.request(`/solicitudes/${solicitud.id}/pagos`, { method: "POST", json: {} });
    expect(nuevo.status).toBe(201);
    expect(nuevo.data.id).not.toBe(pago.id);
    expect(await ctx.prisma.pago.findUnique({ where: { id: pago.id }, select: { estado: true } })).toEqual({ estado: "rechazado" });
  });

  test("filtra el reporte por período, estado y modalidad y pagina agregados con conteo e importe", async () => {
    const { pago } = await enviarPago({ operacion: "TESO-REPORTE-1" });
    await ctx.request(`/tesoreria/pagos/${pago.id}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "en_revision" } });
    await ctx.request(`/tesoreria/pagos/${pago.id}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "aprobado" } });
    const respuesta = await ctx.request("/tesoreria/pagos/reporte?estado=aprobado&modalidad=caja_unsch&pagina=1&limite=1", { actor: "tesorera" });
    expect(respuesta.status).toBe(200);
    expect(respuesta.data).toMatchObject({ pagina: 1, limite: 1, total: 1 });
    expect(Number(respuesta.data.datos[0].montoRecaudado)).toBe(125.5);
    expect(respuesta.data.datos[0]).toMatchObject({ estado: "aprobado", modalidad: "caja_unsch", cantidad: 1 });
    expect((await ctx.request("/tesoreria/pagos/reporte?estado=no-es-estado", { actor: "tesorera" })).status).toBe(400);
    expect((await ctx.request("/tesoreria/pagos/reporte?desde=2026-12-31&hasta=2026-01-01", { actor: "tesorera" })).status).toBe(400);
    expect(await ctx.prisma.pago.count({ where: { id: pago.id } })).toBe(1);
  });
});
