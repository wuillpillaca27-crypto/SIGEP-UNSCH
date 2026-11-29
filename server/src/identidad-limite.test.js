const { resolverLimiteLogin } = require("./identidad");

describe("SIGEP_LOGIN_LIMITE", () => {
  test("usa 10 cuando la variable no existe o está vacía", () => {
    expect(resolverLimiteLogin({})).toBe(10);
    expect(resolverLimiteLogin({ SIGEP_LOGIN_LIMITE: "" })).toBe(10);
  });

  test.each(["50", "200"])("acepta %s fuera de producción", (valor) => {
    expect(resolverLimiteLogin({ SIGEP_LOGIN_LIMITE: valor, NODE_ENV: "development" })).toBe(Number(valor));
  });

  test.each(["0", "-1", "abc", "1.5", " 50"])("rechaza el valor no válido %p", (valor) => {
    expect(() => resolverLimiteLogin({ SIGEP_LOGIN_LIMITE: valor })).toThrow("entero positivo");
  });

  test("en producción rechaza cualquier valor distinto de 10", () => {
    expect(() => resolverLimiteLogin({ SIGEP_LOGIN_LIMITE: "50", NODE_ENV: "production" })).toThrow("producción");
  });

  test("en producción acepta 10 explícito y el predeterminado", () => {
    expect(resolverLimiteLogin({ SIGEP_LOGIN_LIMITE: "10", NODE_ENV: "production" })).toBe(10);
    expect(resolverLimiteLogin({ NODE_ENV: "production" })).toBe(10);
  });
});
