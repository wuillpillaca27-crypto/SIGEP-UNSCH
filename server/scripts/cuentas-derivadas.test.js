// Spec 032: contraseñas de carga derivadas de una semilla, iguales en Node y en k6.
const { createHmac } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const cuentas = require("./cuentas-derivadas");

// Semilla sintética de prueba; los vectores se verificaron con una implementación independiente (Python hmac).
const SEMILLA = "semilla-sintetica-de-prueba_0123456789-ABCDEFG";
const VECTORES = { 1: "Iaj0rNPNKoSCu9SksvEE8obOqFmdEVOR-yQQt2as5aM", 20000: "pzsvXj_IQeYStxaJZfVPOhT6t1rnr1Td7uglXErX_to" };

// Carga el módulo de k6 sustituyendo k6/crypto por una implementación con node:crypto.
function moduloK6() {
  const fuente = readFileSync(join(__dirname, "../../tests/k6/cuentas-derivadas.js"), "utf8")
    .replace(/^import crypto from "k6\/crypto";$/m, "")
    .replace(/^export function /gm, "function ");
  const crypto = { hmac: (alg, clave, mensaje, cod) => createHmac(alg, clave).update(mensaje).digest(cod === "base64rawurl" ? "base64url" : cod) };
  return new Function("crypto", `${fuente}\nreturn { validarSemilla, cuentaDerivada };`)(crypto);
}

describe("cuentas derivadas (spec 032)", () => {
  test("contraseña = base64url(HMAC-SHA256(semilla, 'sigep-carga-v1:' + n)) con vectores fijos", () => {
    for (const [n, esperado] of Object.entries(VECTORES)) expect(cuentas.contrasena(SEMILLA, Number(n))).toBe(esperado);
    expect(cuentas.contrasena(SEMILLA, 1)).toHaveLength(43);
  });

  test("la copia de k6 produce los mismos correos y contraseñas", () => {
    const k6 = moduloK6();
    for (const n of [1, 2, 150, 20000]) {
      expect(k6.cuentaDerivada(n, SEMILLA)).toEqual({ Cuenta: String(n), Correo: cuentas.correo(n), "Contraseña": cuentas.contrasena(SEMILLA, n) });
    }
    expect(() => k6.validarSemilla("corta")).toThrow("al menos 43");
  });

  test("semillas distintas dan contraseñas distintas", () => {
    const otra = `${SEMILLA}x`;
    expect(cuentas.contrasena(otra, 1)).not.toBe(cuentas.contrasena(SEMILLA, 1));
  });

  test("identidad de la cuenta: correo, DNI y código", () => {
    expect(cuentas.correo(7)).toBe("sigep-carga-7@carga.sigep.test");
    expect(cuentas.dni(7)).toBe("9200000007");
    expect(cuentas.dni(20000)).toBe("9200020000");
    expect(cuentas.codigoUniv(7)).toBe("CARGA-7");
    for (const n of [0, 20001, 1.5, "3"]) expect(() => cuentas.correo(n)).toThrow("entre 1 y 20000");
  });

  test("la semilla se valida sin mostrarse en el error", () => {
    expect(cuentas.validarSemilla(SEMILLA)).toBe(SEMILLA);
    for (const mala of [undefined, "", "a".repeat(42), `${"a".repeat(42)}+`, `${"a".repeat(42)}=`]) {
      let mensaje = "";
      try { cuentas.validarSemilla(mala); } catch (error) { mensaje = error.message; }
      expect(mensaje).toContain("al menos 43 caracteres base64url");
      if (mala) expect(mensaje).not.toContain(mala);
    }
  });

  test("reparto por segmentos sin solapes que cubre todos los usuarios virtuales", () => {
    for (let total = 1; total <= 5; total += 1) {
      const rangos = Array.from({ length: total }, (_, i) => cuentas.rangoDeSegmento(i, total, 600));
      const usadas = rangos.flatMap(({ inicial, cantidad }) => Array.from({ length: cantidad }, (_, j) => inicial + j));
      expect(new Set(usadas).size).toBe(usadas.length);
      expect(usadas.length).toBeGreaterThanOrEqual(600);
      expect(rangos[0].inicial).toBe(1);
    }
    expect(cuentas.rangoDeSegmento(3, 4, 600)).toEqual({ inicial: 451, cantidad: 150 });
    expect(() => cuentas.rangoDeSegmento(4, 4, 600)).toThrow("fuera de rango");
    expect(() => cuentas.rangoDeSegmento(0, 6, 600)).toThrow("entre 1 y 5");
    expect(() => cuentas.rangoDeSegmento(4, 5, 30000)).toThrow("más de 20000");
  });
});
