const { EventEmitter } = require("node:events");
const { coordinarProcesos } = require("./procesos");

// cluster simulado: registra fork() y permite emitir "exit" y "message".
function clusterFalso({ isPrimary = true } = {}) {
  const cluster = new EventEmitter();
  cluster.isPrimary = isPrimary;
  cluster.trabajadores = [];
  cluster.fork = () => {
    const trabajador = { id: cluster.trabajadores.length + 1, enviados: [], send(m) { this.enviados.push(m); }, kill: jest.fn() };
    cluster.trabajadores.push(trabajador);
    return trabajador;
  };
  Object.defineProperty(cluster, "workers", { get: () => Object.fromEntries(cluster.trabajadores.map((t) => [t.id, t])) });
  return cluster;
}

const opcionesBase = (cluster, extra = {}) => ({
  cluster, avisar: jest.fn(), retrasoMs: 0, registrarSenales: false, agregador: { clusterMetrics: async () => "metricas" }, ...extra,
});

describe("procesos de la API (spec 031)", () => {
  test("con un proceso no coordina ni crea trabajadores", () => {
    const cluster = clusterFalso();
    expect(coordinarProcesos(1, opcionesBase(cluster))).toBe(false);
    expect(cluster.trabajadores).toHaveLength(0);
  });

  test("en un trabajador no coordina aunque se pidan varios procesos", () => {
    const cluster = clusterFalso({ isPrimary: false });
    expect(coordinarProcesos(4, opcionesBase(cluster))).toBe(false);
  });

  test("el principal crea P trabajadores y repone uno caído", async () => {
    jest.useFakeTimers();
    try {
      const cluster = clusterFalso();
      expect(coordinarProcesos(3, opcionesBase(cluster))).toBe(true);
      expect(cluster.trabajadores).toHaveLength(3);
      cluster.emit("exit", cluster.trabajadores[0], 1, null);
      jest.runOnlyPendingTimers();
      expect(cluster.trabajadores).toHaveLength(4);
    } finally {
      jest.useRealTimers();
    }
  });

  test("deja de reponer tras 5 caídas en un minuto y termina con error", () => {
    jest.useFakeTimers();
    const salir = jest.fn();
    try {
      const cluster = clusterFalso();
      const avisar = jest.fn();
      coordinarProcesos(2, opcionesBase(cluster, { avisar, salir }));
      for (let i = 0; i < 6; i += 1) {
        cluster.emit("exit", cluster.trabajadores.at(-1), 1, null);
        jest.runOnlyPendingTimers();
      }
      expect(cluster.trabajadores).toHaveLength(2 + 5);
      expect(avisar.mock.calls.flat().join(" ")).toContain("procesos_sin_reposicion");
      expect(salir).toHaveBeenCalledWith(1);
    } finally {
      jest.useRealTimers();
    }
  });

  test("responde por IPC las métricas agregadas a quien las pide", async () => {
    const cluster = clusterFalso();
    coordinarProcesos(2, opcionesBase(cluster));
    const [trabajador] = cluster.trabajadores;
    cluster.emit("message", trabajador, { tipo: "sigep:metricas", id: 7 });
    await new Promise((listo) => setImmediate(listo));
    expect(trabajador.enviados).toEqual([{ tipo: "sigep:metricas", id: 7, texto: "metricas" }]);
  });

  test("rechaza valores de procesos fuera de 1-4", () => {
    const { resolverProcesos } = require("./procesos");
    expect(resolverProcesos({})).toBe(1);
    expect(resolverProcesos({ SIGEP_API_PROCESOS: "4" })).toBe(4);
    for (const valor of ["0", "5", "2.5", "dos"]) {
      expect(() => resolverProcesos({ SIGEP_API_PROCESOS: valor })).toThrow("SIGEP_API_PROCESOS debe ser un entero entre 1 y 4");
    }
  });
});
