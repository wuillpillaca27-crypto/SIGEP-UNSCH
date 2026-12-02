// Spec 032: siembra de cuentas derivadas de una semilla, sin archivo de credenciales.
const bcrypt = require("bcryptjs");
const cuentas = require("./cuentas-derivadas");
const { validarDestinoDerivadas, cifrarEnParalelo, PROGRAMA } = require("./sembrar-derivadas");
const { sembrarCarga, parsearArgumentos } = require("./sembrar-carga");

const SEMILLA = "semilla-sintetica-de-prueba_0123456789-ABCDEFG";
const OTRA = "otra-semilla-sintetica-de-prueba_0123456789-XYZ";
const LOCAL = "postgresql://u:p@127.0.0.1:5432/db";
const REMOTA = "postgresql://u:p@pgbouncer:6432/db";

describe("guardas de la siembra derivada (spec 032, RF-015)", () => {
  test("base local fuera de producción: permitida", () => {
    expect(() => validarDestinoDerivadas(LOCAL, { NODE_ENV: "development" })).not.toThrow();
  });

  test("producción o base no local: solo con SIGEP_SERVIDOR_PRUEBAS=1", () => {
    for (const [url, env] of [[LOCAL, { NODE_ENV: "production" }], [REMOTA, {}], [REMOTA, { SIGEP_SERVIDOR_PRUEBAS: "true" }]]) {
      expect(() => validarDestinoDerivadas(url, env)).toThrow("SIGEP_SERVIDOR_PRUEBAS=1");
    }
    expect(() => validarDestinoDerivadas(REMOTA, { NODE_ENV: "production", SIGEP_SERVIDOR_PRUEBAS: "1" })).not.toThrow();
    expect(() => validarDestinoDerivadas("file:dev.db", {})).toThrow("postgresql://");
  });

  test("acepta --derivadas y --rollback-derivadas", () => {
    expect(parsearArgumentos(["--derivadas", "--count", "5"])).toMatchObject({ derivadas: true, count: 5, countExplicito: true });
    expect(parsearArgumentos(["--rollback-derivadas"])).toMatchObject({ rollbackDerivadas: true });
  });

  test("una semilla inválida se rechaza antes de tocar la base", async () => {
    const prisma = { usuario: { findMany: jest.fn() } };
    await expect(sembrarCarga(["--derivadas", "--count", "2"], { prisma, env: { SIGEP_CARGA_SEMILLA: "corta" }, silencioso: true }))
      .rejects.toThrow("al menos 43 caracteres");
    expect(prisma.usuario.findMany).not.toHaveBeenCalled();
  });

  test("cifra en paralelo conservando el orden", async () => {
    const claves = ["a", "b", "c", "d", "e"];
    const hashes = await cifrarEnParalelo(claves, 4, 3);
    expect(hashes).toHaveLength(5);
    for (let i = 0; i < claves.length; i += 1) expect(bcrypt.compareSync(claves[i], hashes[i])).toBe(true);
  });
});

describe("siembra derivada en PostgreSQL (spec 032)", () => {
  jest.setTimeout(120000);
  let fixture;
  const env = { SIGEP_CARGA_SEMILLA: SEMILLA, SIGEP_CARGA_BCRYPT_COSTO: "4" };
  const sembrar = (argumentos, extra = {}) => sembrarCarga(argumentos, { prisma: fixture.prisma, env, tamanoLote: 40, hilos: 2, silencioso: true, ...extra });
  const derivadas = { email: { startsWith: "sigep-carga-", endsWith: "@carga.sigep.test" } };

  beforeAll(async () => {
    const { crearBasePostgresSuite } = require("../src/test/postgres-suite");
    fixture = await crearBasePostgresSuite(__filename);
  });
  afterAll(async () => { await fixture?.cerrar(); });

  test("crea 100 cuentas con contraseña derivada, matrícula en el programa sintético, borrador, validaciones e historial", async () => {
    const { prisma } = fixture;
    const resumen = await sembrar(["--derivadas", "--count", "100"]);
    expect(resumen).toMatchObject({ modo: "derivadas", solicitadas: 100, creadas: 100, existentes: 0, estado: "sembradas" });
    expect(JSON.stringify(resumen)).not.toMatch(/@|semilla/i);
    const programa = await prisma.programa.findFirst({ where: PROGRAMA, include: { plantillasRequisito: true } });
    expect(programa.plantillasRequisito).toHaveLength(3);
    expect(await prisma.usuario.count({ where: derivadas })).toBe(100);
    expect(await prisma.estudiante.count({ where: { usuario: derivadas, programaId: programa.id, habilitadoTramites: true } })).toBe(100);
    expect(await prisma.solicitud.count({ where: { usuario: derivadas, estado: "borrador", tipoTramite: "grado_maestro" } })).toBe(100);
    expect(await prisma.validacionRequisito.count({ where: { solicitud: { usuario: derivadas } } })).toBe(300);
    expect(await prisma.historialEstado.count({ where: { solicitud: { usuario: derivadas } } })).toBe(100);
    for (const n of [1, 57, 100]) {
      const usuario = await prisma.usuario.findUnique({ where: { email: cuentas.correo(n) } });
      expect(usuario.dni).toBe(cuentas.dni(n));
      expect(await bcrypt.compare(cuentas.contrasena(SEMILLA, n), usuario.password)).toBe(true);
      expect(await bcrypt.compare(cuentas.contrasena(OTRA, n), usuario.password)).toBe(false);
    }
    const contrasenas = await prisma.usuario.findMany({ where: derivadas, select: { password: true } });
    expect(new Set(contrasenas.map(({ password }) => password)).size).toBe(100);
  });

  test("repetir no cambia nada y ampliar añade solo las que faltan", async () => {
    expect(await sembrar(["--derivadas", "--count", "100"])).toMatchObject({ creadas: 0, existentes: 100, estado: "ya_sembradas" });
    expect(await sembrar(["--derivadas", "--count", "120"])).toMatchObject({ creadas: 20, existentes: 100, estado: "sembradas" });
    expect(await fixture.prisma.usuario.count({ where: derivadas })).toBe(120);
  });

  test("con otra semilla se rechaza sin escribir", async () => {
    await expect(sembrar(["--derivadas", "--count", "130"], { env: { ...env, SIGEP_CARGA_SEMILLA: OTRA } })).rejects.toThrow("semilla distinta");
    expect(await fixture.prisma.usuario.count({ where: derivadas })).toBe(120);
  });

  test("--rollback-derivadas borra las cuentas, sus datos y el programa sintético", async () => {
    const { prisma } = fixture;
    expect(await sembrar(["--rollback-derivadas"])).toEqual({ modo: "rollback-derivadas", eliminadas: 120 });
    expect(await prisma.usuario.count({ where: derivadas })).toBe(0);
    expect(await prisma.programa.count({ where: PROGRAMA })).toBe(0);
    expect(await sembrar(["--derivadas", "--count", "3"], { env: { ...env, SIGEP_CARGA_SEMILLA: OTRA } })).toMatchObject({ creadas: 3 });
  });
});
