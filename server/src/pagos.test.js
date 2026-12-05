const { tipoDetectado, disponible } = require("./pagos");
describe("validación de comprobantes de pago", () => {
  test("reconoce firmas PDF, PNG y JPG", () => {
    expect(tipoDetectado(Buffer.from("%PDF-1.7\ncontenido\n%%EOF"))).toBe("application/pdf");
    expect(tipoDetectado(Buffer.from([137,80,78,71,13,10,26,10,1]))).toBe("image/png");
    expect(tipoDetectado(Buffer.from([255,216,1,255,217]))).toBe("image/jpeg");
  });
  test("rechaza contenido desconocido y medios sin datos oficiales", () => {
    expect(tipoDetectado(Buffer.from("no es un documento"))).toBeNull();
    expect(disponible({ modalidad:"yape", habilitado:true, titular:"UNSCH" })).toBeFalsy();
    expect(disponible({ modalidad:"transferencia_bancaria", habilitado:true, titular:"UNSCH", banco:"Banco", numeroCuenta:"1", cci:"2" })).toBeTruthy();
  });
});
