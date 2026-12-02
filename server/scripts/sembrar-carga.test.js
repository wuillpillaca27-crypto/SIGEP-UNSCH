const { existsSync, mkdtempSync, readFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const bcrypt = require("bcryptjs");
const {
  parsearArgumentos, validarDestino, resolverCantidadAutenticable, resolverCostoBcrypt, sembrarCarga,
} = require("./sembrar-carga");

describe("siembra sintética de carga", () => {
  test("usa 20.000 usuarios con run-id único por defecto", () => {
    const opciones = parsearArgumentos([]);
    expect(opciones.count).toBe(20000);
    expect(opciones.runId).toMatch(/^[a-zA-Z0-9_-]+$/);
    expect(opciones.rollback).toBe(false);
  });

  test("acepta parámetros acotados y rollback de verificación", () => {
    expect(parsearArgumentos(["--count", "20000", "--run-id", "smoke-011", "--rollback"])).toMatchObject({
      count: 20000,
      runId: "smoke-011",
      rollback: true,
    });
  });

  test.each(["0", "20001", "NaN"]) ("rechaza un conteo fuera del rango: %s", (count) => {
    expect(() => parsearArgumentos(["--count", count])).toThrow("entero entre 1 y 20000");
  });

  test("rechaza esquemas SQLite y destinos PostgreSQL remotos", () => {
    expect(() => validarDestino("file:./grados.sqlite")).toThrow("postgresql://");
    expect(() => validarDestino("postgresql://db.example:5432/sigep"))
      .toThrow("PostgreSQL local fuera de producción");
  });

  test("acepta PostgreSQL local y rechaza producción", () => {
    expect(() => validarDestino("postgresql://127.0.0.1:5432/sigep")).not.toThrow();
    const anterior = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      expect(() => validarDestino("postgresql://127.0.0.1:5432/sigep"))
        .toThrow("PostgreSQL local fuera de producción");
    } finally {
      if (anterior === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = anterior;
    }
  });
});

describe("siembra autenticable masiva (spec 031)", () => {
  test("cantidad: --count prevalece, luego SIGEP_CARGA_CANTIDAD y por defecto 200", () => {
    expect(resolverCantidadAutenticable(parsearArgumentos([]), {})).toBe(200);
    expect(resolverCantidadAutenticable(parsearArgumentos([]), { SIGEP_CARGA_CANTIDAD: "20000" })).toBe(20000);
    expect(resolverCantidadAutenticable(parsearArgumentos(["--count", "50"]), { SIGEP_CARGA_CANTIDAD: "900" })).toBe(50);
    // El modo no autenticable conserva su valor predeterminado.
    expect(parsearArgumentos([]).count).toBe(20000);
  });

  test.each(["0", "20001", "1.5", "muchas"])("rechaza SIGEP_CARGA_CANTIDAD=%s antes de escribir", (valor) => {
    expect(() => resolverCantidadAutenticable(parsearArgumentos([]), { SIGEP_CARGA_CANTIDAD: valor }))
      .toThrow("SIGEP_CARGA_CANTIDAD debe ser un entero entre 1 y 20000");
  });

  test("coste de bcrypt: 10 por defecto y solo entre 4 y 12", () => {
    expect(resolverCostoBcrypt({})).toBe(10);
    expect(resolverCostoBcrypt({ SIGEP_CARGA_BCRYPT_COSTO: "4" })).toBe(4);
    for (const valor of ["3", "13", "x"]) {
      expect(() => resolverCostoBcrypt({ SIGEP_CARGA_BCRYPT_COSTO: valor })).toThrow("SIGEP_CARGA_BCRYPT_COSTO debe ser un entero entre 4 y 12");
    }
  });
});

describe("siembra autenticable en PostgreSQL (spec 031)", () => {
  jest.setTimeout(60000);
  let fixture;
  let carpeta;
  beforeAll(async () => {
    const { crearBasePostgresSuite } = require("../src/test/postgres-suite");
    const { facultadDemostracion } = require("../src/datos-demostracion");
    fixture = await crearBasePostgresSuite(__filename);
    const { prisma } = fixture;
    await prisma.programa.create({ data: { id: 1, nombre: "Maestría de demostración", tipo: "maestria", facultad: facultadDemostracion, activo: true } });
    await prisma.plantillaRequisito.createMany({ data: [
      { programaId: 1, tipoTramite: "grado_maestro", codigo: "CARGA-1", nombre: "Requisito 1", descripcion: "Sintético", tipo: "documental", activo: true },
      { programaId: 1, tipoTramite: "grado_maestro", codigo: "CARGA-2", nombre: "Requisito 2", descripcion: "Sintético", tipo: "academico", activo: true },
      { programaId: 1, tipoTramite: "grado_maestro", codigo: "CARGA-3", nombre: "Inactivo", descripcion: "Sintético", tipo: "otro", activo: false },
    ] });
    carpeta = mkdtempSync(join(tmpdir(), "sigep-carga-"));
  });
  afterAll(async () => {
    await fixture?.cerrar();
    if (carpeta) rmSync(carpeta, { recursive: true, force: true });
  });

  test("crea cuentas con matrícula, solicitud, validaciones e historial y un TSV con contraseña compartida", async () => {
    const { prisma } = fixture;
    const archivo = join(carpeta, "cuentas.tsv");
    const resumen = await sembrarCarga(["--count", "3", "--run-id", "t031a"], {
      prisma, archivo, env: { SIGEP_CARGA_BCRYPT_COSTO: "4" }, tamanoLote: 2, silencioso: true,
    });
    expect(resumen).toMatchObject({ inserted: 3, autenticables: true });
    const donde = { usuario: { email: { startsWith: "sigep-load-t031a-" } } };
    expect(await prisma.usuario.count({ where: donde.usuario })).toBe(3);
    expect(await prisma.estudiante.count({ where: { usuario: donde.usuario } })).toBe(3);
    expect(await prisma.solicitud.count({ where: { ...donde, estado: "borrador", tipoTramite: "grado_maestro" } })).toBe(3);
    expect(await prisma.validacionRequisito.count({ where: { solicitud: donde } })).toBe(6);
    expect(await prisma.historialEstado.count({ where: { solicitud: donde, estadoDespues: "borrador" } })).toBe(3);
    const filas = readFileSync(archivo, "utf8").trim().split("\n");
    expect(filas[0]).toBe("Cuenta\tCorreo\tDNI\tProgramaId\tContraseña");
    expect(filas).toHaveLength(4);
    const contrasenas = new Set(filas.slice(1).map((fila) => fila.split("\t")[4]));
    expect(contrasenas.size).toBe(1);
    const usuario = await prisma.usuario.findFirst({ where: { email: "sigep-load-t031a-3@load.test" } });
    expect(await bcrypt.compare([...contrasenas][0], usuario.password)).toBe(true);
  });

  test("un fallo en el último lote no deja datos parciales ni escribe el TSV", async () => {
    const { prisma } = fixture;
    // Ocupa el código universitario de la cuenta 3 para forzar un error en el segundo lote.
    await prisma.usuario.create({ data: {
      nombres: "Ocupante", apellidos: "Prueba", dni: "90000000001", email: "ocupante@load.test", password: "x", rol: "estudiante",
      estudiantes: { create: [{ programaId: 1, codigoUniv: "K6-t031b-3" }] },
    } });
    const archivo = join(carpeta, "fallida.tsv");
    await expect(sembrarCarga(["--count", "3", "--run-id", "t031b"], {
      prisma, archivo, env: { SIGEP_CARGA_BCRYPT_COSTO: "4" }, tamanoLote: 2, silencioso: true,
    })).rejects.toThrow();
    expect(await prisma.usuario.count({ where: { email: { startsWith: "sigep-load-t031b-" } } })).toBe(0);
    expect(existsSync(archivo)).toBe(false);
  });
});

