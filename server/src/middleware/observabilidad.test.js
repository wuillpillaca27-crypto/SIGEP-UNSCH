const express = require("express");
const client = require("prom-client");
const { registrarObservabilidad } = require("./observabilidad");

async function levantar() {
  const lineas = [];
  const registro = new client.Registry();
  const app = express();
  app.use(express.json());
  registrarObservabilidad(app, { registro, escribir: (linea) => lineas.push(linea) });
  app.get("/api/solicitudes/:id", (_req, res) => res.json({ ok: true }));
  app.post("/api/auth/login", (_req, res) => res.status(400).json({ error: "Revisa tus credenciales" }));
  app.get("/api/falla", () => { throw new Error("falla controlada"); });
  app.use("/api", (_req, res) => res.status(404).json({ error: "La ruta de la API no existe" }));
  app.use((_error, _req, res, _next) => res.status(500).json({ error: "interno" }));
  const servidor = await new Promise((listo) => { const s = app.listen(0, "127.0.0.1", () => listo(s)); });
  const base = `http://127.0.0.1:${servidor.address().port}`;
  // finish se emite tras enviar la respuesta; se espera un ciclo para leer el log.
  const pedir = async (ruta, opciones) => { const r = await fetch(base + ruta, opciones); await r.text(); await new Promise((l) => setImmediate(l)); return r; };
  return { lineas, registro, servidor, pedir };
}

// Busca una serie sin depender del orden de las etiquetas.
function serie(cuerpo, nombre, etiquetas) {
  return cuerpo.split("\n").find((linea) => linea.startsWith(`${nombre}{`)
    && Object.entries(etiquetas).every(([clave, valor]) => linea.includes(`${clave}="${valor}"`)));
}

describe("observabilidad de la API", () => {
  let ctx;
  beforeEach(async () => { ctx = await levantar(); });
  afterEach(async () => { await new Promise((listo) => ctx.servidor.close(listo)); });

  test("emite una línea JSON por petición con patrón de ruta y sin datos sensibles", async () => {
    await ctx.pedir("/api/solicitudes/123?dni=99008001&correo=persona@demo.test", {
      headers: { Cookie: "sigep_sesion=jwt.secreto.valor", Authorization: "Bearer token-secreto" },
    });
    await ctx.pedir("/api/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dni: "99008001", password: "clave-secreta" }),
    });
    expect(ctx.lineas).toHaveLength(2);
    expect(ctx.lineas[0]).toMatchObject({ nivel: "info", evento: "peticion", metodo: "GET", ruta: "/api/solicitudes/:id", estado: 200 });
    expect(typeof ctx.lineas[0].duracionMs).toBe("number");
    expect(ctx.lineas[1]).toMatchObject({ metodo: "POST", ruta: "/api/auth/login", estado: 400 });
    const texto = JSON.stringify(ctx.lineas.map(({ fecha: _f, duracionMs: _d, ...resto }) => resto));
    for (const sensible of ["123", "99008001", "persona@demo.test", "jwt.secreto", "token-secreto", "clave-secreta", "127.0.0.1", "?"]) {
      expect(texto).not.toContain(sensible);
    }
  });

  test("expone métricas acotadas por ruta y estado, con métricas por defecto", async () => {
    await ctx.pedir("/api/solicitudes/1");
    await ctx.pedir("/api/solicitudes/2");
    await ctx.pedir("/api/auth/login", { method: "POST" });
    await ctx.pedir("/api/no-existe/99008001");
    await ctx.pedir("/api/falla");
    const respuesta = await fetch(`http://127.0.0.1:${ctx.servidor.address().port}/metrics`);
    const cuerpo = await respuesta.text();
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get("content-type")).toBe(ctx.registro.contentType);
    expect(respuesta.headers.get("cache-control")).toBe("no-store");
    const total = "sigep_http_peticiones_total";
    expect(serie(cuerpo, total, { metodo: "GET", ruta: "/api/solicitudes/:id", estado: "200" })).toMatch(/ 2$/);
    expect(serie(cuerpo, total, { metodo: "POST", ruta: "/api/auth/login", estado: "400" })).toMatch(/ 1$/);
    expect(serie(cuerpo, total, { metodo: "GET", ruta: "no_encontrada", estado: "404" })).toMatch(/ 1$/);
    expect(serie(cuerpo, total, { metodo: "GET", ruta: "/api/falla", estado: "500" })).toMatch(/ 1$/);
    expect(serie(cuerpo, "sigep_http_duracion_segundos_bucket", { le: "0.5", metodo: "GET", ruta: "/api/solicitudes/:id" })).toBeDefined();
    expect(cuerpo).toContain("sigep_process_cpu_seconds_total");
    expect(cuerpo).not.toContain("99008001");
    expect(cuerpo).not.toContain('ruta="/metrics"');
  });

  test("responde 500 sin detalles si falla la serialización", async () => {
    jest.spyOn(ctx.registro, "metrics").mockRejectedValueOnce(new Error("detalle interno"));
    const respuesta = await fetch(`http://127.0.0.1:${ctx.servidor.address().port}/metrics`);
    expect(respuesta.status).toBe(500);
    expect(await respuesta.text()).not.toContain("detalle interno");
  });
});

describe("observabilidad con varios procesos (spec 031)", () => {
  async function levantarCon(opciones) {
    const registro = new client.Registry();
    const app = express();
    registrarObservabilidad(app, { registro, escribir: () => {}, ...opciones });
    app.get("/api/salud", (_req, res) => res.json({ ok: true }));
    const servidor = await new Promise((listo) => { const s = app.listen(0, "127.0.0.1", () => listo(s)); });
    const base = `http://127.0.0.1:${servidor.address().port}`;
    return { registro, servidor, base };
  }

  test("cuenta las peticiones por proceso sin cambiar las métricas de la spec 029", async () => {
    const ctx = await levantarCon({ proceso: "3" });
    try {
      await (await fetch(`${ctx.base}/api/salud`)).text();
      await new Promise((l) => setImmediate(l));
      const cuerpo = await (await fetch(`${ctx.base}/metrics`)).text();
      expect(serie(cuerpo, "sigep_peticiones_por_proceso_total", { proceso: "3" })).toMatch(/ 1$/);
      expect(serie(cuerpo, "sigep_http_peticiones_total", { metodo: "GET", ruta: "/api/salud", estado: "200" })).toBeDefined();
    } finally {
      ctx.servidor.close();
    }
  });

  test("en un trabajador, /metrics devuelve las métricas agregadas que envía el principal", async () => {
    const pedirAgregadas = jest.fn(async () => "sigep_agregado_total 42\n");
    const ctx = await levantarCon({ proceso: "2", pedirAgregadas });
    try {
      const respuesta = await fetch(`${ctx.base}/metrics`);
      expect(respuesta.status).toBe(200);
      expect(await respuesta.text()).toBe("sigep_agregado_total 42\n");
      expect(pedirAgregadas).toHaveBeenCalledTimes(1);
    } finally {
      ctx.servidor.close();
    }
  });

  test("si el principal no responde, /metrics devuelve 500 sin afectar la API", async () => {
    const ctx = await levantarCon({ pedirAgregadas: async () => { throw new Error("sin respuesta"); } });
    try {
      expect((await fetch(`${ctx.base}/metrics`)).status).toBe(500);
      expect((await fetch(`${ctx.base}/api/salud`)).status).toBe(200);
    } finally {
      ctx.servidor.close();
    }
  });
});
