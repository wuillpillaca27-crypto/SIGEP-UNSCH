const { crearAlmacen, crearMemoria, crearRedis } = require("./almacen-efimero");

// Cliente Redis falso con la misma interfaz mínima de node-redis.
function clienteFalso() {
  const datos = new Map();
  return {
    isReady: true,
    on() {},
    async incr(llave) { const valor = (datos.get(llave) ?? 0) + 1; datos.set(llave, valor); return valor; },
    async pExpire(llave, ms) { datos.set(`${llave}:ttl`, ms); return 1; },
    async set(llave, valor, opciones) { datos.set(llave, valor); datos.set(`${llave}:ttl`, opciones.EX); return "OK"; },
    async exists(llave) { return datos.has(llave) ? 1 : 0; },
    async quit() {},
    datos,
  };
}

describe("almacén efímero de identidad", () => {
  test("sin REDIS_URL usa memoria", () => {
    expect(crearAlmacen({ url: "" }).tipo).toBe("memoria");
  });

  test("rechaza una REDIS_URL con otro esquema", () => {
    expect(() => crearAlmacen({ url: "http://redis:6379" })).toThrow("redis://");
  });

  test("memoria cuenta intentos por clave y reinicia al vencer la ventana", async () => {
    const memoria = crearMemoria();
    expect(await memoria.registrarIntento("ip-a", 60_000)).toBe(1);
    expect(await memoria.registrarIntento("ip-a", 60_000)).toBe(2);
    expect(await memoria.registrarIntento("ip-b", 60_000)).toBe(1);
    expect(await memoria.registrarIntento("ip-c", -1)).toBe(1);
    expect(await memoria.registrarIntento("ip-c", 60_000)).toBe(1);
  });

  test("memoria devuelve null cuando no hay espacio para nuevas IP", async () => {
    const memoria = crearMemoria({ maximoClaves: 1 });
    await memoria.registrarIntento("ip-a", 60_000);
    expect(await memoria.registrarIntento("ip-b", 60_000)).toBeNull();
  });

  test("memoria revoca sesiones hasta su vencimiento", async () => {
    const memoria = crearMemoria();
    await memoria.revocar("jti-1", Date.now() / 1000 + 60);
    await memoria.revocar("jti-viejo", Date.now() / 1000 - 1);
    expect(await memoria.estaRevocada("jti-1")).toBe(true);
    expect(await memoria.estaRevocada("jti-viejo")).toBe(false);
    expect(await memoria.estaRevocada("otro")).toBe(false);
  });

  test("Redis comparte intentos con expiración fija desde el primero", async () => {
    const cliente = clienteFalso();
    const almacen = crearRedis(cliente);
    expect(await almacen.registrarIntento("10.0.0.1", 60_000)).toBe(1);
    expect(await almacen.registrarIntento("10.0.0.1", 60_000)).toBe(2);
    expect(cliente.datos.get("sigep:login:10.0.0.1:ttl")).toBe(60_000);
  });

  test("Redis guarda revocaciones con TTL hasta el vencimiento del token", async () => {
    const cliente = clienteFalso();
    const almacen = crearRedis(cliente);
    await almacen.revocar("jti-2", Date.now() / 1000 + 120);
    expect(await almacen.estaRevocada("jti-2")).toBe(true);
    expect(cliente.datos.get("sigep:revocada:jti-2:ttl")).toBeGreaterThanOrEqual(119);
  });

  test("si Redis falla usa memoria y avisa una sola vez", async () => {
    const avisos = [];
    const cliente = { ...clienteFalso(), isReady: false };
    const almacen = crearRedis(cliente, { avisar: (texto) => avisos.push(texto) });
    expect(await almacen.registrarIntento("ip", 60_000)).toBe(1);
    expect(await almacen.registrarIntento("ip", 60_000)).toBe(2);
    await almacen.revocar("jti-3", Date.now() / 1000 + 60);
    expect(await almacen.estaRevocada("jti-3")).toBe(true);
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain("redis_no_disponible");
  });
});

describe("contador genérico por espacio (spec 031)", () => {
  test("memoria separa espacios y conserva registrarIntento como espacio login", async () => {
    const memoria = crearMemoria();
    expect(await memoria.contar("orientacion", "ip-a", 60_000)).toBe(1);
    expect(await memoria.contar("orientacion", "ip-a", 60_000)).toBe(2);
    expect(await memoria.contar("login", "ip-a", 60_000)).toBe(1);
    expect(await memoria.registrarIntento("ip-a", 60_000)).toBe(2);
  });

  test("Redis usa la clave sigep:<espacio>:<clave> y la de login no cambia", async () => {
    const cliente = clienteFalso();
    const almacen = crearRedis(cliente);
    expect(await almacen.contar("orientacion", "10.0.0.2", 60_000)).toBe(1);
    expect(cliente.datos.get("sigep:orientacion:10.0.0.2")).toBe(1);
    expect(cliente.datos.get("sigep:orientacion:10.0.0.2:ttl")).toBe(60_000);
    await almacen.registrarIntento("10.0.0.2", 60_000);
    expect(cliente.datos.get("sigep:login:10.0.0.2")).toBe(1);
  });

  test("Redis expone su cliente para la caché y la memoria no", () => {
    const cliente = clienteFalso();
    expect(crearRedis(cliente).cliente).toBe(cliente);
    expect(crearMemoria().cliente).toBeNull();
  });
});
