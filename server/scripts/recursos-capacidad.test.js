// Spec 031: CPU y memoria por fase del perfil capacidad a partir de muestras de "docker stats".
const { memoriaMiB, clasificar, resumirRecursos, textoRecursos } = require("../../tests/recursos");

const P = "sigep-pruebas-local-x";

describe("recursos por fase (spec 031)", () => {
  test("interpreta la memoria de docker stats", () => {
    expect(memoriaMiB("208.4MiB / 7.658GiB")).toBeCloseTo(208.4);
    expect(memoriaMiB("1.5GiB / 7.658GiB")).toBeCloseTo(1536);
    expect(memoriaMiB("512KiB / 1GiB")).toBeCloseTo(0.5);
    expect(memoriaMiB("—")).toBeNull();
  });

  test("solo clasifica contenedores de la corrida", () => {
    expect(clasificar(`${P}-api-3`, P)).toEqual({ servicio: "api", nombre: "api-3" });
    expect(clasificar(`${P}-postgres-1`, P)).toEqual({ servicio: "postgres", nombre: "postgres-1" });
    expect(clasificar(`${P}-prometheus-1`, P)).toBeNull();
    expect(clasificar("sigep-api-1", P)).toBeNull();
  });

  test("agrega por fase: suma de réplicas, media por réplica y máximo; descarta transiciones", () => {
    const inicio = 1_000_000;
    const en = (s) => inicio + s * 1000;
    const muestras = [
      { t: en(2), nombre: `${P}-api-1`, cpu: 500, memMiB: 1 }, // transición: se descarta
      { t: en(10), nombre: `${P}-api-1`, cpu: 40, memMiB: 100 },
      { t: en(10), nombre: `${P}-api-2`, cpu: 60, memMiB: 120 },
      { t: en(20), nombre: `${P}-api-1`, cpu: 60, memMiB: 100 },
      { t: en(20), nombre: `${P}-api-2`, cpu: 80, memMiB: 120 },
      { t: en(10), nombre: `${P}-postgres-1`, cpu: 30, memMiB: 50 },
    ];
    const [cuarenta, ochenta] = resumirRecursos(muestras, inicio, P);
    expect(cuarenta.fase).toBe("40");
    expect(cuarenta.api).toEqual({ cpuTotal: 120, cpuPorContenedor: 60, cpuMaxima: 80, memMiB: 110 });
    expect(cuarenta.postgres.cpuTotal).toBe(30);
    expect(cuarenta.redis).toBeNull();
    expect(ochenta.api).toBeNull();
    expect(textoRecursos([cuarenta])).toContain("40/s");
  });
});
