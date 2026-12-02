const client = require("prom-client");
const { crearCacheConsultas, resolverTtl } = require("./cache-consultas");

function clienteFalso() {
  const datos = new Map();
  return {
    isReady: true,
    datos,
    async get(llave) { return datos.has(llave) ? String(datos.get(llave)) : null; },
    async set(llave, valor, opciones) { datos.set(llave, valor); datos.set(`${llave}:ttl`, opciones.EX); return "OK"; },
    async incr(llave) { const valor = Number(datos.get(llave) ?? 0) + 1; datos.set(llave, valor); return valor; },
  };
}

async function contador(registro, resultado) {
  const metrica = (await registro.getMetricsAsJSON()).find((m) => m.name === "sigep_cache_consultas_total");
  return metrica?.values.find((v) => v.labels.resultado === resultado)?.value ?? 0;
}

describe("caché de consultas en Redis (spec 031)", () => {
  test("vigencia: 60 s por defecto, configurable entre 0 y 600", () => {
    expect(resolverTtl({})).toBe(60);
    expect(resolverTtl({ SIGEP_CACHE_TTL: "0" })).toBe(0);
    expect(resolverTtl({ SIGEP_CACHE_TTL: "600" })).toBe(600);
    for (const valor of ["601", "-1", "1.5", "x"]) {
      expect(() => resolverTtl({ SIGEP_CACHE_TTL: valor })).toThrow("SIGEP_CACHE_TTL debe ser un entero entre 0 y 600");
    }
  });

  test("la segunda consulta se sirve desde Redis sin recalcular, con vigencia y generación en la clave", async () => {
    const cliente = clienteFalso();
    const registro = new client.Registry();
    const cache = crearCacheConsultas({ cliente, ttl: 60, registro });
    const calcular = jest.fn(async () => ({ datos: [{ id: 1, creado: new Date(0) }] }));
    const primera = await cache.obtener("catalogo:grado_maestro", calcular);
    const segunda = await cache.obtener("catalogo:grado_maestro", calcular);
    expect(calcular).toHaveBeenCalledTimes(1);
    expect(segunda).toEqual(JSON.parse(JSON.stringify(primera)));
    expect(cliente.datos.get("sigep:cache:0:catalogo:grado_maestro:ttl")).toBe(60);
    expect(await contador(registro, "fallo")).toBe(1);
    expect(await contador(registro, "acierto")).toBe(1);
  });

  test("invalidar incrementa la generación y la siguiente consulta recalcula", async () => {
    const cliente = clienteFalso();
    const cache = crearCacheConsultas({ cliente, ttl: 60 });
    let version = 1;
    const calcular = async () => ({ version });
    expect(await cache.obtener("opciones:5:grados", calcular)).toEqual({ version: 1 });
    version = 2;
    expect(await cache.obtener("opciones:5:grados", calcular)).toEqual({ version: 1 });
    await cache.invalidar();
    expect(cliente.datos.get("sigep:cache:generacion")).toBe(1);
    expect(await cache.obtener("opciones:5:grados", calcular)).toEqual({ version: 2 });
  });

  test("las opciones se aíslan por persona", async () => {
    const cache = crearCacheConsultas({ cliente: clienteFalso(), ttl: 60 });
    await cache.obtener("opciones:1:grados", async () => ({ de: 1 }));
    expect(await cache.obtener("opciones:2:grados", async () => ({ de: 2 }))).toEqual({ de: 2 });
  });

  test("con Redis caído responde desde la base sin error ni caché local", async () => {
    const cliente = { ...clienteFalso(), isReady: false };
    const avisar = jest.fn();
    const cache = crearCacheConsultas({ cliente, ttl: 60, avisar });
    const calcular = jest.fn(async () => ({ ok: true }));
    expect(await cache.obtener("catalogo:x", calcular)).toEqual({ ok: true });
    expect(await cache.obtener("catalogo:x", calcular)).toEqual({ ok: true });
    expect(calcular).toHaveBeenCalledTimes(2);
    await expect(cache.invalidar()).resolves.toBeUndefined();
  });

  test("si Redis falla a mitad de la consulta también responde desde la base", async () => {
    const cliente = { ...clienteFalso(), async get() { throw new Error("conexión perdida"); } };
    const cache = crearCacheConsultas({ cliente, ttl: 60, avisar: () => {} });
    expect(await cache.obtener("catalogo:x", async () => ({ ok: 1 }))).toEqual({ ok: 1 });
  });

  test("no guarda resultados nulos (404) ni errores de cálculo", async () => {
    const cliente = clienteFalso();
    const cache = crearCacheConsultas({ cliente, ttl: 60 });
    expect(await cache.obtener("catalogo:x:9", async () => null)).toBeNull();
    await expect(cache.obtener("catalogo:x:8", async () => { throw new Error("P1001"); })).rejects.toThrow("P1001");
    expect([...cliente.datos.keys()].filter((k) => k.startsWith("sigep:cache:0:"))).toHaveLength(0);
  });

  test("sin cliente o con vigencia 0 no usa caché", async () => {
    for (const cache of [crearCacheConsultas(), crearCacheConsultas({ cliente: clienteFalso(), ttl: 0 })]) {
      const calcular = jest.fn(async () => 1);
      await cache.obtener("a", calcular);
      await cache.obtener("a", calcular);
      expect(calcular).toHaveBeenCalledTimes(2);
    }
  });

});
