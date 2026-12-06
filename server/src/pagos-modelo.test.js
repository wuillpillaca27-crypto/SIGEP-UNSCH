const { crearContextoPagos } = require("./test/pagos-contexto");

jest.setTimeout(120000);

describe("modelo PostgreSQL de pagos", () => {
  let ctx;
  beforeAll(async () => { ctx = await crearContextoPagos(__filename); });
  afterAll(async () => { await ctx?.cerrar(); });

  test("mantiene relaciones, permite monto de trámite nulo o positivo y rechaza montos no positivos", async () => {
    const solicitud = await ctx.solicitud();
    const pago = await ctx.prisma.pago.create({ data: { solicitudId: solicitud.id, monto: "125.50" } });
    const relacionado = await ctx.prisma.pago.findUnique({ where: { id: pago.id }, include: { solicitud: { include: { programa: true, estudiante: true } } } });
    expect(relacionado.solicitud.usuarioId).toBe(ctx.usuarios.alumno.id);
    expect(relacionado.solicitud.programaId).toBe(ctx.programaId());

    const configuracion = await ctx.prisma.configuracionTramite.findFirst({ where: { programaId: ctx.programaId() } });
    await ctx.prisma.configuracionTramite.update({ where: { id: configuracion.id }, data: { monto: null } });
    await expect(ctx.prisma.configuracionTramite.update({ where: { id: configuracion.id }, data: { monto: "0" } })).rejects.toThrow(/monto_positivo/);
    await expect(ctx.prisma.pago.create({ data: { solicitudId: solicitud.id, monto: "0" } })).rejects.toThrow(/pagos_monto_check/);
  });

  test("PostgreSQL aplica unicidad de operación por modalidad e impide dos intentos vigentes", async () => {
    const primera = await ctx.solicitud();
    const pago = await ctx.prisma.pago.create({ data: { solicitudId: primera.id, monto: "125.50", modalidad: "caja_unsch", numeroOperacion: "MODELO-UNICO-1" } });
    await expect(ctx.prisma.pago.create({ data: { solicitudId: primera.id, monto: "125.50" } })).rejects.toMatchObject({ code: "P2002" });
    const segunda = await ctx.solicitud();
    await expect(ctx.prisma.pago.create({ data: { solicitudId: segunda.id, monto: "125.50", modalidad: "caja_unsch", numeroOperacion: "MODELO-UNICO-1" } })).rejects.toMatchObject({ code: "P2002" });
    await ctx.prisma.pago.update({ where: { id: pago.id }, data: { estado: "rechazado" } });
    await expect(ctx.prisma.pago.create({ data: { solicitudId: primera.id, monto: "125.50" } })).resolves.toMatchObject({ solicitudId: primera.id });
  });
});
