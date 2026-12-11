const { crearContextoPagos, pdf } = require("./test/pagos-contexto");
jest.setTimeout(120000);

describe("presentación y privacidad de comprobantes", () => {
  let ctx;
  beforeAll(async () => { ctx = await crearContextoPagos(__filename); });
  beforeEach(async () => { await ctx.reiniciar(); });
  afterAll(async () => { await ctx?.cerrar(); });

  test("bloquea presentación mientras falta aprobación y preserva el flujo sin monto", async () => {
    const pagada = await ctx.solicitud();
    const pendiente = await ctx.request(`/solicitudes/${pagada.id}/presentar`, { method: "POST", json: {} });
    expect(pendiente.status).toBe(409);
    const sinPago = await ctx.solicitud({ monto: null });
    const respuesta = await ctx.request(`/solicitudes/${sinPago.id}/presentar`, { method: "POST", json: {} });
    expect(respuesta.status).toBe(422); // el pago no se exige; el requisito documental conserva su validación vigente.
    expect(respuesta.data).not.toHaveProperty("codigo", "PAGO_NO_APROBADO");
    expect(respuesta.data.error).toMatch(/documentos obligatorios/);
    expect(await ctx.prisma.solicitud.findUnique({ where: { id: sinPago.id }, select: { estado: true } })).toEqual({ estado: "borrador" });
  });

  test("solo dueño y Tesorería descargan el comprobante; tercero y administrador reciben 404", async () => {
    const solicitud = await ctx.solicitud();
    const creado = await ctx.request(`/solicitudes/${solicitud.id}/pagos`, { method: "POST", json: {} });
    const pago = creado.data;
    await ctx.request(`/pagos/${pago.id}/operacion`, { method: "PATCH", json: { modalidad: "caja_unsch", numeroOperacion: "PRIVACIDAD-1" } });
    await ctx.request(`/pagos/${pago.id}/comprobante`, { method: "PUT", bytes: pdf, contentType: "application/pdf", fileName: "recibo.pdf" });
    const url = `/pagos/${pago.id}/comprobante`;
    const propietario = await ctx.request(url, { rawResponse: true });
    const tesoreria = await ctx.request(url, { actor: "tesorera", rawResponse: true });
    expect(propietario.status).toBe(200);
    expect(tesoreria.status).toBe(200);
    expect(propietario.data.equals(pdf)).toBe(true);
    expect(propietario.headers.get("cache-control")).toBe("no-store");
    expect((await ctx.request(url, { actor: "ajeno", rawResponse: true })).status).toBe(404);
    expect((await ctx.request(url, { actor: "admin", rawResponse: true })).status).toBe(404);
  });

  test("una solicitud con pago aprobado puede presentarse", async () => {
    const solicitud = await ctx.solicitud();
    const pago = (await ctx.request(`/solicitudes/${solicitud.id}/pagos`, { method: "POST", json: {} })).data;
    await ctx.request(`/pagos/${pago.id}/operacion`, { method: "PATCH", json: { modalidad: "caja_unsch", numeroOperacion: "PRESENTAR-1" } });
    await ctx.request(`/pagos/${pago.id}/comprobante`, { method: "PUT", bytes: pdf, contentType: "application/pdf" });
    await ctx.request(`/tesoreria/pagos/${pago.id}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "en_revision" } });
    await ctx.request(`/tesoreria/pagos/${pago.id}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "aprobado" } });
    await ctx.request(`/solicitudes/${solicitud.id}/documentos/${ctx.plantillaId()}`, { method: "PUT", bytes: pdf, contentType: "application/pdf", fileName: "requisito.pdf" });
    const presentada = await ctx.request(`/solicitudes/${solicitud.id}/presentar`, { method: "POST", json: {} });
    expect(presentada.status).toBe(200);
    expect(await ctx.prisma.solicitud.findUnique({ where: { id: solicitud.id }, select: { estado: true } })).toEqual({ estado: "presentado" });
  });

  test("recorre requisito, comprobante observado, corrección, aprobación de Tesorería y presentación", async () => {
    const solicitud = await ctx.solicitud();
    const creado = await ctx.request(`/solicitudes/${solicitud.id}/pagos`, { method: "POST", json: {} });
    expect(creado.status).toBe(201);
    const pagoId = creado.data.id;
    expect(Number(creado.data.monto)).toBe(Number(ctx.montoOficial));
    expect((await ctx.request(`/solicitudes/${solicitud.id}/documentos/${ctx.plantillaId()}`, { method: "PUT", bytes: pdf, contentType: "application/pdf", fileName: "requisito.pdf" })).status).toBe(200);
    expect((await ctx.request(`/pagos/${pagoId}/operacion`, { method: "PATCH", json: { modalidad: "caja_unsch", numeroOperacion: "RECORRIDO-LOCAL-1" } })).status).toBe(200);
    expect((await ctx.request(`/pagos/${pagoId}/comprobante`, { method: "PUT", bytes: pdf, contentType: "application/pdf", fileName: "comprobante.pdf" })).status).toBe(200);
    expect((await ctx.request(`/tesoreria/pagos/${pagoId}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "en_revision" } })).status).toBe(200);
    expect((await ctx.request(`/tesoreria/pagos/${pagoId}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "observado", motivo: "Verificar el número de operación" } })).status).toBe(200);
    expect((await ctx.request(`/solicitudes/${solicitud.id}/presentar`, { method: "POST", json: {} })).status).toBe(409);
    expect((await ctx.request(`/pagos/${pagoId}/operacion`, { method: "PATCH", json: { modalidad: "caja_unsch", numeroOperacion: "RECORRIDO-LOCAL-1-CORREGIDO" } })).status).toBe(200);
    expect((await ctx.request(`/pagos/${pagoId}/comprobante`, { method: "PUT", bytes: pdf, contentType: "application/pdf", fileName: "comprobante-corregido.pdf" })).status).toBe(200);
    expect((await ctx.request(`/tesoreria/pagos/${pagoId}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "en_revision" } })).status).toBe(200);
    expect((await ctx.request(`/tesoreria/pagos/${pagoId}/estado`, { actor: "tesorera", method: "PATCH", json: { estado: "aprobado" } })).status).toBe(200);
    const presentada = await ctx.request(`/solicitudes/${solicitud.id}/presentar`, { method: "POST", json: {} });
    expect(presentada.status).toBe(200);
    expect(await ctx.prisma.pago.findUnique({ where: { id: pagoId }, select: { estado: true } })).toEqual({ estado: "aprobado" });
    expect(await ctx.prisma.solicitud.findUnique({ where: { id: solicitud.id }, select: { estado: true } })).toEqual({ estado: "presentado" });
  });
});
