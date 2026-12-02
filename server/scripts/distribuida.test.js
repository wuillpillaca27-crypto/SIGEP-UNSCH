// Spec 032: salvaguardas del workflow (validar-entradas) y combinación de resultados (combinar, latencia).
const { mkdtempSync, writeFileSync, mkdirSync, readFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { validar, esPublica, segmentosPara, principal: validarCli } = require("../../tests/distribuida/validar-entradas");
const { combinar, percentilMezcla, markdown, buscarFugas, principal: combinarCli, ESTADOS } = require("../../tests/distribuida/combinar");
const { percentil, medir } = require("../../tests/distribuida/latencia");

const SEMILLA = "semilla-sintetica-de-prueba_0123456789-ABCDEFG";
const PUBLICA = "93.184.216.34";

describe("validar-entradas (spec 032, CE-002)", () => {
  const entradas = (cambios = {}) => ({
    base_url: "https://pruebas.example.org/api", generadores: "4", perfil: "capacidad", meta_por_segundo: "220",
    confirmacion: "pruebas.example.org", entorno_de_pruebas: "false", ...cambios,
  });
  const opciones = (cambios = {}) => {
    const comprobarHttps = jest.fn(async () => {});
    return { semilla: SEMILLA, dominios: "", resolver: jest.fn(async () => [{ address: PUBLICA }]), comprobarHttps, ...cambios };
  };
  const rechaza = async (e, o, mensaje) => {
    const opts = opciones(o);
    await expect(validar(entradas(e), opts)).rejects.toThrow(mensaje);
    return opts;
  };

  test("entradas válidas: segmentos, secuencia, host, origen y ruta de la API; una sola comprobación HTTPS", async () => {
    const opts = opciones();
    const r = await validar(entradas(), opts);
    expect(r).toMatchObject({ host: "pruebas.example.org", origen: "https://pruebas.example.org", rutaApi: "/api", generadores: 4, meta: 220 });
    expect(r.segmentos).toEqual([0, 1, 2, 3]);
    expect(r.secuencia).toBe("0,1/4,2/4,3/4,1");
    expect(r.fracciones).toEqual(["0:1/4", "1/4:2/4", "2/4:3/4", "3/4:1"]);
    expect(opts.comprobarHttps).toHaveBeenCalledTimes(1);
    expect(opts.comprobarHttps).toHaveBeenCalledWith("https://pruebas.example.org/api/salud");
    expect((await validar(entradas({ base_url: "https://pruebas.example.org/" }), opciones())).rutaApi).toBe("/api");
    expect((await validar(entradas({ base_url: "https://pruebas.example.org/api/sigep" }), opciones())).rutaApi).toBe("/api/sigep");
  });

  test("confirmación distinta del host: rechazo sin red", async () => {
    const opts = await rechaza({ confirmacion: "otro.example.org" }, {}, "La confirmación debe ser exactamente pruebas.example.org");
    expect(opts.resolver).not.toHaveBeenCalled();
    expect(opts.comprobarHttps).not.toHaveBeenCalled();
    await expect(validar(entradas({ confirmacion: "PRUEBAS.example.org." }), opciones())).resolves.toBeTruthy();
  });

  test("unsch.edu.pe y subdominios bloqueados salvo entorno_de_pruebas; dominios extra por variable", async () => {
    for (const host of ["unsch.edu.pe", "sigep.unsch.edu.pe", "UNSCH.EDU.PE."]) {
      const confirmacion = host.toLowerCase().replace(/\.$/, "");
      const opts = await rechaza({ base_url: `https://${host}/api`, confirmacion }, {}, "dominio de producción institucional");
      expect(opts.comprobarHttps).not.toHaveBeenCalled();
    }
    await expect(validar(entradas({ base_url: "https://unsch.edu.pe.example.com/api", confirmacion: "unsch.edu.pe.example.com" }), opciones()))
      .resolves.toBeTruthy();
    const permitido = await validar(entradas({ base_url: "https://pruebas.unsch.edu.pe/api", confirmacion: "pruebas.unsch.edu.pe", entorno_de_pruebas: "true" }), opciones());
    expect(permitido).toMatchObject({ entornoDePruebas: true, dominioProtegido: "unsch.edu.pe" });
    await rechaza({}, { dominios: "example.org, otro.test" }, "dominio de producción institucional");
  });

  test("solo HTTPS, sin credenciales ni parámetros", async () => {
    await rechaza({ base_url: "http://pruebas.example.org/api" }, {}, "Solo se admiten direcciones HTTPS");
    await rechaza({ base_url: "https://u:p@pruebas.example.org/api" }, {}, "no puede incluir credenciales");
    await rechaza({ base_url: "https://pruebas.example.org/api?x=1" }, {}, "parámetros");
    await rechaza({ base_url: "no es una url" }, {}, "no es una dirección válida");
  });

  test("destinos privados, locales o reservados se rechazan antes de la petición HTTPS", async () => {
    for (const ip of ["10.0.0.5", "172.16.3.1", "192.168.1.10", "127.0.0.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1"]) {
      const opts = await rechaza({}, { resolver: async () => [{ address: PUBLICA }, { address: ip }] }, "debe ser un servidor público");
      expect(opts.comprobarHttps).not.toHaveBeenCalled();
    }
    await rechaza({ base_url: "https://10.1.1.1/api", confirmacion: "10.1.1.1" }, {}, "debe ser un servidor público");
    await rechaza({}, { resolver: async () => { throw new Error("ENOTFOUND"); } }, "No se pudo resolver");
    expect(esPublica("8.8.8.8")).toBe(true);
    expect(esPublica("2606:4700:4700::1111")).toBe(true);
  });

  test("certificado inválido o /salud inaccesible", async () => {
    await rechaza({}, { comprobarHttps: async () => { throw new Error("CERT_HAS_EXPIRED"); } }, "No se pudo verificar el destino por HTTPS");
  });

  test("rangos de generadores, perfil y meta", async () => {
    for (const g of ["0", "6", "2.5", ""]) await rechaza({ generadores: g }, {}, "generadores debe ser un entero entre 1 y 5");
    for (const m of ["0", "221", "abc"]) await rechaza({ meta_por_segundo: m }, {}, "meta_por_segundo debe ser un entero entre 1 y 220");
    await rechaza({ perfil: "estres" }, {}, "perfil debe ser humo o capacidad");
    expect(segmentosPara(1)).toEqual({ segmentos: [0], secuencia: "0,1", fracciones: ["0:1"] });
  });

  test("semilla ausente o inválida, sin mostrarla", async () => {
    for (const semilla of [undefined, "", "x".repeat(42)]) await rechaza({}, { semilla }, "Configura el secreto SIGEP_CARGA_SEMILLA");
  });

  test("CLI: escribe las salidas y nunca la semilla; error con ::error::", async () => {
    const carpeta = mkdtempSync(join(tmpdir(), "sigep-validar-"));
    const salida = join(carpeta, "out");
    writeFileSync(salida, "");
    const errores = jest.spyOn(console, "error").mockImplementation(() => {});
    const registros = jest.spyOn(console, "log").mockImplementation(() => {});
    try {
      const codigo = await validarCli({
        ENTRADA_BASE_URL: "http://pruebas.example.org", ENTRADA_GENERADORES: "2", ENTRADA_PERFIL: "humo", ENTRADA_META: "220",
        ENTRADA_CONFIRMACION: "pruebas.example.org", SIGEP_CARGA_SEMILLA: SEMILLA, GITHUB_OUTPUT: salida,
      });
      expect(codigo).toBe(1);
      expect(errores.mock.calls.flat().join(" ")).toMatch(/::error::Solo se admiten direcciones HTTPS/);
      expect(errores.mock.calls.flat().join(" ")).not.toContain(SEMILLA);
      expect(readFileSync(salida, "utf8")).toBe("");
    } finally {
      errores.mockRestore();
      registros.mockRestore();
      rmSync(carpeta, { recursive: true, force: true });
    }
  });
});

// Cuantiles sintéticos de una distribución uniforme entre a y b (ms).
function uniforme(a, b) {
  const c = { min: a, max: b };
  for (const q of ["50", "75", "80", "85", ...Array.from({ length: 19 }, (_, i) => String(90 + i * 0.5)), "99.5", "99.9"]) {
    c[q] = a + ((b - a) * Number(q)) / 100;
  }
  return c;
}

function parcial(indice, total, { estado = "completo", fases, cuantiles = uniforme(10, 110), fallidas = 0, iniciadosPorFase } = {}) {
  const nombres = fases || ["40", "80", "120", "160", "200", "220", "sostenida"];
  return {
    version: 1, perfil: nombres[0] === "humo" ? "humo" : "capacidad", segmento: { indice, total, fraccion: `${indice}/${total}:${indice + 1}/${total}` },
    meta: 220, duracionEscalonS: 120, duracionSostenidaS: 600, inicioComun: "2026-12-02T15:00:00.000Z", inicioReal: "2026-12-02T15:00:00.100Z",
    estado, cuentas: { inicial: indice * 150 + 1, cantidad: 150 },
    fases: nombres.map((fase) => {
      const tasa = fase === "humo" ? 1 : fase === "sostenida" ? 220 : Number(fase);
      const duracionS = fase === "humo" ? 60 : fase === "sostenida" ? 600 : 120;
      const iniciados = iniciadosPorFase ?? Math.round((tasa * duracionS) / total);
      return { fase, programado: tasa / total, duracionS, iniciados, peticiones: iniciados * 3, fallidas,
        checksCorrectos: iniciados * 3, checksTotales: iniciados * 3, cuantilesMs: cuantiles };
    }),
  };
}
const latencia = (segmento, p95Ms = 120) => ({ segmento, muestras: 20, p50Ms: p95Ms - 10, p95Ms, fallidas: 0 });

describe("combinar (spec 032, HU4)", () => {
  test("p95 de la mezcla: igual al individual si las distribuciones coinciden y dentro de la cota si no", () => {
    expect(percentilMezcla([{ peso: 10, cuantilesMs: uniforme(10, 110) }, { peso: 10, cuantilesMs: uniforme(10, 110) }])).toBeCloseTo(105, 1);
    const p95 = percentilMezcla([{ peso: 10, cuantilesMs: uniforme(0, 100) }, { peso: 10, cuantilesMs: uniforme(0, 200) }]);
    expect(p95).toBeGreaterThan(95);
    expect(p95).toBeLessThan(190);
    // Mezcla 50/50 de U(0,100) y U(0,200): F(x) = x/200 + x/400 para x ≤ 100, y 0,5 + x/400 después → p95 = 180.
    expect(p95).toBeCloseTo(180, 0);
    expect(percentilMezcla([{ peso: 0, cuantilesMs: uniforme(0, 1) }])).toBeNull();
  });

  test("4 generadores completos: suma por fase, personas, cota y DEFINITIVA", () => {
    const r = combinar({ parciales: [0, 1, 2, 3].map((i) => parcial(i, 4)), latencias: [0, 1, 2, 3].map((i) => latencia(i)), generadores: 4,
      contexto: { ejecucion: "42", lanzadoPor: "quien-lanza", aprobadoPor: "quien-aprueba", dominio: "pruebas.example.org", entornoDePruebas: false } });
    expect(r.tipo).toBe(ESTADOS.definitiva);
    const f220 = r.fases.find((f) => f.fase === "220");
    expect(f220).toMatchObject({ programado: 220, logrado: 220, personas: 19800, cumple: true, erroresPct: 0 });
    expect(f220.p95Cota).toEqual({ min: 105, max: 105 });
    expect(f220.p95Ms).toBeCloseTo(105, 1);
    expect(f220.generadores).toHaveLength(4);
    expect(r.metaAlcanzada).toBe(true);
    expect(r.ultimoEscalonQueCumple).toEqual({ fase: "220", personas: 19800 });
    expect(r.distribuida).toMatchObject({ lanzadoPor: "quien-lanza", aprobadoPor: "quien-aprueba", dominio: "pruebas.example.org", fecha: "2026-12-02T15:00:00.000Z" });
    expect(r.aclaracion).toMatch(/no demuestra 20 000 conexiones simultáneas/);
  });

  test("errores combinados a partir de recuentos y p95 por encima del umbral", () => {
    const lentos = uniforme(100, 700);
    const r = combinar({ parciales: [parcial(0, 2, { fallidas: 30 }), parcial(1, 2, { cuantiles: lentos })], latencias: [latencia(0), latencia(1)], generadores: 2 });
    const f40 = r.fases[0];
    expect(f40.erroresPct).toBeCloseTo((30 / (2 * 2400 * 3)) * 100, 3);
    expect(f40.p95Cota.max).toBeCloseTo(670, 0);
    expect(f40.cumple).toBe(false);
    expect(r.metaAlcanzada).toBe(false);
  });

  test("INCOMPLETA si falta un generador, uno es tardío o falta una fase; NO CONCLUYENTE (red) con latencia > 250 ms", () => {
    const latencias = [0, 1].map((i) => latencia(i));
    expect(combinar({ parciales: [parcial(0, 2)], latencias, generadores: 2 })).toMatchObject({ tipo: ESTADOS.incompleta, metaAlcanzada: false });
    expect(combinar({ parciales: [parcial(0, 2), parcial(1, 2, { estado: "tardio" })], latencias, generadores: 2 }).tipo).toBe(ESTADOS.incompleta);
    const corta = parcial(1, 2);
    corta.fases.pop();
    expect(combinar({ parciales: [parcial(0, 2), corta], latencias, generadores: 2 }).tipo).toBe(ESTADOS.incompleta);
    const red = combinar({ parciales: [parcial(0, 2), parcial(1, 2)], latencias: [latencia(0), latencia(1, 251)], generadores: 2 });
    expect(red).toMatchObject({ tipo: ESTADOS.red, metaAlcanzada: false });
    expect(combinar({ parciales: [parcial(0, 2), parcial(1, 2)], latencias: [latencia(0)], generadores: 2 }).tipo).toBe(ESTADOS.red);
  });

  test("perfil humo: una fase y comprobación correcta", () => {
    const r = combinar({ parciales: [parcial(0, 2, { fases: ["humo"] }), parcial(1, 2, { fases: ["humo"] })], latencias: [latencia(0), latencia(1)], generadores: 2 });
    expect(r).toMatchObject({ perfil: "humo", tipo: ESTADOS.definitiva, metaAlcanzada: true, completa: true });
    expect(r.fases[0]).toMatchObject({ fase: "humo", programado: 1, logrado: 1 });
    expect(markdown(r)).toContain("Comprobación humo: **CORRECTA**");
  });

  test("Markdown con estado, ejecución, tabla de fases, generadores y aclaración", () => {
    const r = combinar({ parciales: [parcial(0, 1)], latencias: [latencia(0)], generadores: 1, contexto: { dominio: "pruebas.example.org", entornoDePruebas: true } });
    const md = markdown(r);
    for (const texto of ["**Estado: DEFINITIVA (generador separado)**", "`pruebas.example.org`", "entorno_de_pruebas=true",
      "| 220/s |", "| Sostenida |", "Último escalón que cumple: **220/s ≈ 19 800 personas**", "| Generador | Estado |", "no demuestra 20 000"]) {
      expect(md).toContain(texto);
    }
  });

  test("búsqueda de fugas y CLI: no publica si encuentra semilla, cookies, tokens o correos", () => {
    const carpeta = mkdtempSync(join(tmpdir(), "sigep-combinar-"));
    const errores = jest.spyOn(console, "error").mockImplementation(() => {});
    const registros = jest.spyOn(console, "log").mockImplementation(() => {});
    try {
      const entrada = join(carpeta, "entrada");
      mkdirSync(join(entrada, "parcial-0"), { recursive: true });
      writeFileSync(join(entrada, "parcial-0", "parcial-0.json"), JSON.stringify(parcial(0, 1)));
      writeFileSync(join(entrada, "parcial-0", "latencia-0.json"), JSON.stringify(latencia(0)));
      expect(buscarFugas(entrada, SEMILLA)).toEqual([]);
      expect(combinarCli(["--entrada", entrada, "--salida", join(carpeta, "ok"), "--generadores", "1"], { SIGEP_CARGA_SEMILLA: SEMILLA })).toBe(0);
      expect(JSON.parse(readFileSync(join(carpeta, "ok", "resumen-distribuido.json"), "utf8")).tipo).toBe(ESTADOS.definitiva);
      writeFileSync(join(entrada, "parcial-0", "log.txt"),
        `x ${SEMILLA} sigep_sesion=abc eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTYifQ sigep-carga-1@carga.sigep.test`);
      expect(buscarFugas(entrada, SEMILLA).map((f) => f.motivo)).toEqual(["semilla", "cookie de sesión", "token JWT", "correo de cuenta de carga"]);
      expect(combinarCli(["--entrada", entrada, "--salida", join(carpeta, "no"), "--generadores", "1"], { SIGEP_CARGA_SEMILLA: SEMILLA })).toBe(3);
      expect(errores.mock.calls.flat().join(" ")).not.toContain(SEMILLA);
      expect(combinarCli(["--entrada", entrada], {})).toBe(2);
    } finally {
      errores.mockRestore();
      registros.mockRestore();
      rmSync(carpeta, { recursive: true, force: true });
    }
  });
});

describe("latencia base (spec 032, R12)", () => {
  test("percentiles y recuento de fallos", async () => {
    expect(percentil([10, 20, 30, 40, 50], 50)).toBe(30);
    expect(percentil([], 95)).toBeNull();
    let n = 0;
    const pedir = async () => ({ status: (n += 1) === 3 ? 503 : 200, arrayBuffer: async () => new ArrayBuffer(0) });
    const r = await medir("https://pruebas.example.org/api/", { muestras: 5, pedir });
    expect(r).toMatchObject({ muestras: 5, fallidas: 1 });
    expect(r.p95Ms).toBeGreaterThanOrEqual(0);
  });
});
