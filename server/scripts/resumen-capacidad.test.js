const {
  ESCALONES, DURACION_ESCALON_S, DURACION_SOSTENIDA_S, TRANSICION_S,
  etapas, faseEn, evaluar, texto,
} = require("../../tests/k6/resumen-capacidad");

// Fase que cumple: tasa completa, p95 bajo y sin errores.
const buena = (fase, extra = {}) => {
  const programado = fase === "sostenida" ? 220 : Number(fase);
  const duracionS = fase === "sostenida" ? DURACION_SOSTENIDA_S : DURACION_ESCALON_S;
  return { fase, programado, duracionS, iniciados: programado * duracionS, p95Ms: 200, erroresTasa: 0, ...extra };
};
const todas = (cambios = {}) => [...ESCALONES.map(String), "sostenida"].map((fase) => buena(fase, cambios[fase]));
const entorno = { replicas: 1, procesos: 1, cuentas: 20000, vus: 600, cpus: 8, memoriaGiB: 16 };

describe("resumen del perfil capacidad", () => {
  test("define seis escalones de 2 min con transiciones de 5 s y 10 min sostenidos a 220", () => {
    expect(ESCALONES).toEqual([40, 80, 120, 160, 200, 220]);
    const lista = etapas();
    expect(lista).toHaveLength(13);
    expect(lista[0]).toEqual({ target: 40, duration: `${TRANSICION_S}s` });
    expect(lista[1]).toEqual({ target: 40, duration: `${DURACION_ESCALON_S}s` });
    expect(lista.at(-1)).toEqual({ target: 220, duration: `${DURACION_SOSTENIDA_S}s` });
  });

  test("asigna cada instante a su escalón, transición o fase sostenida", () => {
    expect(faseEn(0)).toBe("transicion");
    expect(faseEn(4.9)).toBe("transicion");
    expect(faseEn(5)).toBe("40");
    expect(faseEn(124.9)).toBe("40");
    expect(faseEn(125)).toBe("transicion");
    expect(faseEn(130)).toBe("80");
    expect(faseEn(6 * 125)).toBe("sostenida");
    expect(faseEn(6 * 125 + 599)).toBe("sostenida");
    expect(faseEn(6 * 125 + 600)).toBe("fin");
  });

  test("todo cumple: meta alcanzada y último escalón 220", () => {
    const resumen = evaluar({ fases: todas(), entorno, destino: "http://entrada/api", definitiva: false });
    expect(resumen.completa).toBe(true);
    expect(resumen.metaAlcanzada).toBe(true);
    expect(resumen.ultimoEscalonQueCumple).toEqual({ fase: "220", personas: 19800 });
    expect(resumen.fases.every((f) => f.cumple && f.omitidos === 0)).toBe(true);
    expect(resumen.tipo).toBe("orientativa");
  });

  test("falla en 120 por recorridos no iniciados aunque p95 y errores sean bajos", () => {
    const resumen = evaluar({ fases: todas({ "120": { iniciados: 120 * 120 * 0.9 } }), entorno, destino: "x", definitiva: true });
    const fase = resumen.fases.find((f) => f.fase === "120");
    expect(fase.cumple).toBe(false);
    expect(fase.motivos).toEqual(["iniciados"]);
    expect(fase.omitidos).toBe(1440);
    expect(fase.logrado).toBeCloseTo(108);
    expect(fase.personas).toBe(9720);
    // Los escalones posteriores no cuentan aunque cumplan.
    expect(resumen.ultimoEscalonQueCumple).toEqual({ fase: "80", personas: 7200 });
    expect(resumen.metaAlcanzada).toBe(false);
    expect(resumen.tipo).toBe("definitiva");
  });

  test("informa p95 y errores como motivos y 'ninguno' si falla el primer escalón", () => {
    const resumen = evaluar({ fases: todas({ "40": { p95Ms: 812.6, erroresTasa: 0.02 } }), entorno, destino: "x" });
    expect(resumen.fases[0].motivos).toEqual(["p95", "errores"]);
    expect(resumen.ultimoEscalonQueCumple).toBeNull();
    expect(texto(resumen)).toContain("Último escalón que cumple: ninguno");
  });

  test("el umbral es estricto: p95 = 500 ms o errores = 1 % no cumplen; 99 % iniciados sí", () => {
    const resumen = evaluar({ fases: todas({
      "40": { p95Ms: 500 }, "80": { erroresTasa: 0.01 }, "120": { iniciados: 120 * 120 * 0.99 },
    }), entorno, destino: "x" });
    expect(resumen.fases.slice(0, 3).map((f) => f.cumple)).toEqual([false, false, true]);
  });

  test("una fase sin recorridos marca la corrida como incompleta", () => {
    const fases = todas();
    fases[6] = { ...fases[6], iniciados: 0, p95Ms: undefined, erroresTasa: undefined };
    const resumen = evaluar({ fases, entorno, destino: "x" });
    expect(resumen.completa).toBe(false);
    expect(resumen.metaAlcanzada).toBe(false);
    expect(texto(resumen)).toContain("INCOMPLETA");
  });

  test("la meta exige también la fase sostenida", () => {
    const resumen = evaluar({ fases: todas({ sostenida: { p95Ms: 650 } }), entorno, destino: "x" });
    expect(resumen.ultimoEscalonQueCumple.fase).toBe("220");
    expect(resumen.metaAlcanzada).toBe(false);
  });

  test("el texto incluye entorno, tabla, equivalencia y la advertencia de alcance", () => {
    const salida = texto(evaluar({ fases: todas(), entorno, destino: "http://entrada/api" }));
    expect(salida).toContain("1 réplicas × 1 procesos");
    expect(salida).toContain("ORIENTATIVA");
    expect(salida).toContain("19 800");
    expect(salida).toContain("ALCANZADA");
    expect(salida).toContain("no mide 20 000 conexiones simultáneas");
  });
});

describe("perfil configurable (spec 032, RF-007)", () => {
  const { configurar } = require("../../tests/k6/resumen-capacidad");

  test("sin argumentos es exactamente el perfil de la spec 031", () => {
    const perfil = configurar();
    expect(perfil.ESCALONES).toEqual([40, 80, 120, 160, 200, 220]);
    expect(perfil.DURACION_ESCALON_S).toBe(120);
    expect(perfil.DURACION_SOSTENIDA_S).toBe(600);
    expect(perfil.etapas()).toEqual(etapas());
    expect(perfil.FASES).toEqual(["40", "80", "120", "160", "200", "220", "sostenida"]);
  });

  test("con otra meta, escalones proporcionales sin repetidos y sin superarla", () => {
    expect(configurar({ meta: 100 }).ESCALONES).toEqual([18, 36, 55, 73, 91, 100]);
    expect(configurar({ meta: 20 }).ESCALONES).toEqual([4, 7, 11, 15, 18, 20]);
    expect(configurar({ meta: 3 }).ESCALONES).toEqual([1, 2, 3]);
    expect(configurar({ meta: 1 }).ESCALONES).toEqual([1]);
  });

  test("duraciones cortas: etapas y fases coherentes", () => {
    const corto = configurar({ meta: 20, duracionEscalonS: 20, duracionSostenidaS: 40 });
    expect(corto.etapas()).toHaveLength(6 * 2 + 1);
    expect(corto.faseEn(0)).toBe("transicion");
    expect(corto.faseEn(5)).toBe("4");
    expect(corto.faseEn(24.9)).toBe("4");
    expect(corto.faseEn(25)).toBe("transicion");
    expect(corto.faseEn(6 * 25)).toBe("sostenida");
    expect(corto.faseEn(6 * 25 + 40)).toBe("fin");
  });

  test("valores fuera de rango se rechazan", () => {
    for (const meta of [0, 221, 1.5]) expect(() => configurar({ meta })).toThrow("La meta por segundo debe ser un entero entre 1 y 220");
    expect(() => configurar({ duracionEscalonS: 0 })).toThrow("duración de cada escalón");
  });
});
