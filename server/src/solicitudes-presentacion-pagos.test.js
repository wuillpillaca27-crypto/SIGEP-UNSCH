const { crearContextoPagos, pdf } = require("./test/pagos-contexto");

jest.setTimeout(120000);

describe("compuerta de presentación y solicitudes sin costo", () => {
  let contexto;
  beforeAll(async () => { contexto = await crearContextoPagos(__filename); });
  afterAll(async () => { await contexto?.cerrar(); });

  test("exige aprobación de Tesorería para monto oficial y conserva la presentación gratuita", async () => {
    const pagable = await contexto.solicitud();
    const bloqueada = await contexto.request(`/solicitudes/${pagable.id}/presentar`, { method: "POST" });
    expect(bloqueada.status).toBe(409);
    expect(bloqueada.data.codigo).toBe("PAGO_NO_APROBADO");
    expect(await contexto.prisma.pago.count({ where: { solicitudId: pagable.id } })).toBe(0);

    const gratuita = await contexto.solicitud({ monto: null });
    expect(await contexto.prisma.configuracionTramite.findFirst({ where: { programaId: contexto.programaId() } })).toMatchObject({ monto: null });
    const requisitoId = contexto.plantillaId();
    const adjunta = await contexto.request(`/solicitudes/${gratuita.id}/documentos/${requisitoId}`, {
      method: "PUT", bytes: pdf, contentType: "application/pdf", fileName: "requisito.pdf",
    });
    expect(adjunta.status).toBe(200);
    const presentada = await contexto.request(`/solicitudes/${gratuita.id}/presentar`, { method: "POST" });
    expect(presentada.status).toBe(200);
    expect(presentada.data).toMatchObject({ id: gratuita.id, estado: "presentado" });
    expect(await contexto.prisma.pago.count({ where: { solicitudId: gratuita.id } })).toBe(0);
  });
});
