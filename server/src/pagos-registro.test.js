const { crearContextoPagos, pdf } = require("./test/pagos-contexto");
const { tipoDetectado, disponible } = require("./pagos");

jest.setTimeout(120000);

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=", "base64");
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x02, 0xff, 0xd9]);

describe("registro de pagos", () => {
  let ctx;
  beforeAll(async () => { ctx = await crearContextoPagos(__filename); });
  beforeEach(async () => { await ctx.reiniciar(); });
  afterAll(async () => { await ctx?.cerrar(); });

  async function iniciarPago() {
    const solicitud = await ctx.solicitud();
    const registro = await ctx.request(`/solicitudes/${solicitud.id}/pagos`, { method: "POST", json: {} });
    expect(registro.status).toBe(201);
    return { solicitud, pago: registro.data };
  }

  test("usa el monto oficial del servidor y rechaza un monto aportado por el cliente", async () => {
    const solicitud = await ctx.solicitud();
    const manipulado = await ctx.request(`/solicitudes/${solicitud.id}/pagos`, { method: "POST", json: { monto: 0.01 } });
    expect(manipulado.status).toBe(422);
    const correcto = await ctx.request(`/solicitudes/${solicitud.id}/pagos`, { method: "POST", json: {} });
    expect(correcto.status).toBe(201);
    expect(Number(correcto.data.monto)).toBe(Number(ctx.montoOficial));
  });

  test("solo el dueño consulta intentos y números de operación concurrentes producen un único registro", async () => {
    const { solicitud, pago } = await iniciarPago();
    const ajena = await ctx.request(`/solicitudes/${solicitud.id}/pagos`, { actor: "ajeno" });
    expect(ajena.status).toBe(404);
    const segundoIntento = await iniciarPago();
    const enviar = (id) => ctx.request(`/pagos/${id}/operacion`, { method: "PATCH", json: { modalidad: "caja_unsch", numeroOperacion: "CONCURRENTE-REGISTRO-1" } });
    const respuestas = await Promise.all([enviar(pago.id), enviar(segundoIntento.pago.id)]);
    expect(respuestas.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await ctx.prisma.pago.count({ where: { modalidad: "caja_unsch", numeroOperacion: "CONCURRENTE-REGISTRO-1" } })).toBe(1);
  });

  test("identifica comprobantes PDF, JPG y PNG por firma y rechaza contenido disfrazado", () => {
    expect(tipoDetectado(pdf)).toBe("application/pdf");
    expect(tipoDetectado(jpg)).toBe("image/jpeg");
    expect(tipoDetectado(png)).toBe("image/png");
    expect(tipoDetectado(Buffer.from("%PDF-archivo de texto disfrazado"))).toBeNull();
    expect(tipoDetectado(Buffer.from("\x89PNG\r\n\x1a\ntexto falso"))).toBeNull();
  });

  test("no publica medios con datos institucionales incompletos", () => {
    expect(disponible({ modalidad: "yape", habilitado: true, titular: null, telefono: null, qrRuta: null })).toBe(false);
    expect(disponible({ modalidad: "caja_unsch", habilitado: true, instrucciones: "Fixture aislada automatizada" })).toBe(true);
    expect(disponible({ modalidad: "transferencia_bancaria", habilitado: true, titular: "Fixture", banco: "", numeroCuenta: null, cci: null })).toBe(false);
  });

  test.each([
    ["application/pdf", pdf, "recibo.pdf"],
    ["image/jpeg", jpg, "recibo.jpg"],
    ["image/png", png, "recibo.png"],
  ])("acepta archivo %s validado por contenido y no por el nombre", async (mime, bytes, nombre) => {
    const { solicitud, pago } = await iniciarPago();
    await ctx.request(`/pagos/${pago.id}/operacion`, { method: "PATCH", json: { modalidad: "caja_unsch", numeroOperacion: `ARCHIVO-${nombre}` } });
    const subida = await ctx.request(`/pagos/${pago.id}/comprobante`, { method: "PUT", bytes, contentType: mime, fileName: nombre });
    expect(subida.status).toBe(200);
    expect(subida.data).toMatchObject({ estado: "pendiente_validacion", comprobanteMimeType: mime, comprobanteBytes: bytes.length });
    expect(await ctx.prisma.historialPago.count({ where: { pagoId: pago.id } })).toBeGreaterThan(1);
    expect(solicitud.id).toBe(pago.solicitudId);
  });

  test("rechaza MIME discordante, contenido disfrazado y comprobante mayor de 10 MiB", async () => {
    const solicitud = await ctx.solicitud();
    const { data: pago } = await ctx.request(`/solicitudes/${solicitud.id}/pagos`, { method: "POST", json: {} });
    const falso = await ctx.request(`/pagos/${pago.id}/comprobante`, { method: "PUT", bytes: pdf, contentType: "image/png", fileName: "recibo.png" });
    expect(falso.status).toBe(415);
    const segundo = await ctx.request(`/solicitudes/${solicitud.id}/pagos`, { method: "POST", json: {} });
    expect(segundo.status).toBe(409); // El intento vigente bloquea otro pago en la misma solicitud.
    const solicitudDos = await ctx.solicitud();
    const tercero = await ctx.request(`/solicitudes/${solicitudDos.id}/pagos`, { method: "POST", json: {} });
    const sobredimensionado = await ctx.request(`/pagos/${tercero.data.id}/comprobante`, { method: "PUT", bytes: Buffer.alloc(10 * 1024 * 1024 + 1, 65), contentType: "application/pdf", fileName: "grande.pdf" });
    expect(sobredimensionado.status).toBe(413);
  });
});
