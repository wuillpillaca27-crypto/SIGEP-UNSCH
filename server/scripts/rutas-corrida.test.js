const { mkdtempSync, rmSync, symlinkSync, existsSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { tmpdir } = require("node:os");
const { resolverRutaCredenciales } = require("./rutas-corrida");

describe("ruta de credenciales por corrida", () => {
  let raiz; let base; let opciones;
  beforeEach(() => {
    raiz = mkdtempSync(join(tmpdir(), "sigep-rutas-"));
    base = join(raiz, ".sigep-local");
    opciones = { base, servidor: raiz, predeterminada: join(base, "cuentas-academicas.tsv") };
  });
  afterEach(() => rmSync(raiz, { recursive: true, force: true }));

  test("sin variable conserva la ruta predeterminada", () => {
    expect(resolverRutaCredenciales(undefined, opciones)).toBe(opciones.predeterminada);
    expect(resolverRutaCredenciales("", opciones)).toBe(opciones.predeterminada);
  });

  test("acepta la carpeta de la corrida y la crea", () => {
    const ruta = resolverRutaCredenciales(".sigep-local/pruebas-api/RUN1/cuentas-academicas.tsv", opciones);
    expect(ruta).toBe(resolve(base, "pruebas-api/RUN1/cuentas-academicas.tsv"));
    expect(existsSync(join(base, "pruebas-api/RUN1"))).toBe(true);
  });

  test("rechaza rutas con '..', absolutas externas y la propia base", () => {
    expect(() => resolverRutaCredenciales(".sigep-local/../fuera.tsv", opciones)).toThrow("..");
    expect(() => resolverRutaCredenciales(join(raiz, "fuera.tsv"), opciones)).toThrow(".sigep-local");
    expect(() => resolverRutaCredenciales(".sigep-local", opciones)).toThrow();
  });

  (process.platform === "win32" ? test.skip : test)("rechaza enlaces que resuelven fuera de la base", () => {
    resolverRutaCredenciales(undefined, opciones);
    const externa = mkdtempSync(join(tmpdir(), "sigep-externa-"));
    try {
      symlinkSync(externa, join(base, "enlace"));
      expect(() => resolverRutaCredenciales(".sigep-local/enlace/cuentas.tsv", opciones)).toThrow();
    } finally {
      rmSync(externa, { recursive: true, force: true });
    }
  });
});
