// Spec 032: el modo explícito de servidor de pruebas es la única forma de elevar el límite de login con
// NODE_ENV=production, y nunca aparece en el despliegue de producción documentado.
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { resolverLimiteLogin } = require("../src/identidad");

const DEPLOY = join(__dirname, "../../deploy");

describe("modo de servidor de pruebas (spec 032, RF-015 y RF-030)", () => {
  test("en producción, sin el modo, el límite de login es siempre 10", () => {
    expect(resolverLimiteLogin({ NODE_ENV: "production" })).toBe(10);
    expect(resolverLimiteLogin({ NODE_ENV: "production", SIGEP_LOGIN_LIMITE: "10" })).toBe(10);
    expect(() => resolverLimiteLogin({ NODE_ENV: "production", SIGEP_LOGIN_LIMITE: "1000" }))
      .toThrow("SIGEP_LOGIN_LIMITE no puede ser distinto de 10 en producción");
  });

  test("solo SIGEP_SERVIDOR_PRUEBAS=1 permite elevarlo en producción", () => {
    expect(resolverLimiteLogin({ NODE_ENV: "production", SIGEP_LOGIN_LIMITE: "1000", SIGEP_SERVIDOR_PRUEBAS: "1" })).toBe(1000);
    for (const valor of ["0", "true", "si", " 1", ""]) {
      expect(() => resolverLimiteLogin({ NODE_ENV: "production", SIGEP_LOGIN_LIMITE: "1000", SIGEP_SERVIDOR_PRUEBAS: valor }))
        .toThrow("distinto de 10 en producción");
    }
  });

  test("fuera de producción el comportamiento no cambia", () => {
    expect(resolverLimiteLogin({ NODE_ENV: "development", SIGEP_LOGIN_LIMITE: "600" })).toBe(600);
    expect(resolverLimiteLogin({})).toBe(10);
  });

  test("el Compose y la plantilla de producción no activan el modo ni contienen la semilla", () => {
    for (const archivo of ["docker-compose.prod.yml", ".env.prod.example"]) {
      const contenido = readFileSync(join(DEPLOY, archivo), "utf8");
      expect(contenido).not.toMatch(/SIGEP_SERVIDOR_PRUEBAS/);
      expect(contenido).not.toMatch(/SIGEP_CARGA_SEMILLA/);
    }
  });

  test("la capa del servidor de pruebas no trae valores secretos", () => {
    const capa = readFileSync(join(DEPLOY, "docker-compose.servidor-pruebas.yml"), "utf8");
    expect(capa).toMatch(/SIGEP_SERVIDOR_PRUEBAS: "1"/);
    expect(capa).toMatch(/SIGEP_CARGA_SEMILLA: \$\{SIGEP_CARGA_SEMILLA:\?/);
    const plantilla = readFileSync(join(DEPLOY, ".env.servidor-pruebas.example"), "utf8");
    expect(plantilla).toMatch(/^SIGEP_CARGA_SEMILLA=$/m);
  });

  test("la capa eleva el limit_req sobre el nginx.conf de producción, que no cambia", () => {
    const nginx = readFileSync(join(DEPLOY, "nginx/nginx.conf"), "utf8");
    // Si estos valores cambian en producción, la capa del servidor de pruebas debe actualizarse a la vez.
    expect(nginx).toContain("rate=20r/s");
    expect(nginx).toContain("burst=40 ");
    const capa = readFileSync(join(DEPLOY, "docker-compose.servidor-pruebas.yml"), "utf8");
    expect(capa).toContain("s#rate=20r/s#rate=5000r/s#");
    expect(capa).toContain("s#burst=40 #burst=10000 #");
  });
});
