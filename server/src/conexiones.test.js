const { resolverConexiones } = require("./conexiones");

describe("presupuesto de conexiones (spec 031, RF-018)", () => {
  test("valores predeterminados: 1 réplica, 1 proceso y pool de 10", () => {
    expect(resolverConexiones({})).toEqual({ replicas: 1, procesos: 1, pool: 10, maximoClientes: null });
  });

  test("acepta el máximo 8 × 4 × 10 = 320 con 400 clientes en PgBouncer", () => {
    expect(resolverConexiones({
      SIGEP_API_REPLICAS: "8", SIGEP_API_PROCESOS: "4", SIGEP_DB_POOL: "10", SIGEP_PGBOUNCER_MAX_CLIENTES: "400",
    })).toEqual({ replicas: 8, procesos: 4, pool: 10, maximoClientes: 400 });
  });

  test("impide arrancar si réplicas × procesos × pool supera los clientes de PgBouncer", () => {
    expect(() => resolverConexiones({
      SIGEP_API_REPLICAS: "8", SIGEP_API_PROCESOS: "4", SIGEP_DB_POOL: "20", SIGEP_PGBOUNCER_MAX_CLIENTES: "400",
    })).toThrow("8 réplicas × 4 procesos × 20 conexiones = 640 supera SIGEP_PGBOUNCER_MAX_CLIENTES (400)");
  });

  test.each([
    ["SIGEP_API_REPLICAS", "9", "entre 1 y 8"],
    ["SIGEP_API_REPLICAS", "0", "entre 1 y 8"],
    ["SIGEP_API_PROCESOS", "5", "entre 1 y 4"],
    ["SIGEP_DB_POOL", "51", "entre 1 y 50"],
    ["SIGEP_DB_POOL", "x", "entre 1 y 50"],
    ["SIGEP_PGBOUNCER_MAX_CLIENTES", "-1", "entre 1 y 10000"],
  ])("rechaza %s=%s", (nombre, valor, mensaje) => {
    expect(() => resolverConexiones({ [nombre]: valor })).toThrow(`${nombre} debe ser un entero ${mensaje}`);
  });
});
