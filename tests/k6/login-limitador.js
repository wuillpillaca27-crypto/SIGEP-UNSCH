// Verifica el limitador de login: 10 intentos permitidos por IP y 429 en el undécimo.
// Requiere un contenedor api recién creado sin SIGEP_LOGIN_LIMITE.
import http from "k6/http";
import { check, fail } from "k6";
import { BASE_URL } from "./api.js";

export const options = { vus: 1, iterations: 1, thresholds: { checks: ["rate==1"] } };

export default function () {
  const estados = [];
  for (let intento = 1; intento <= 11; intento += 1) {
    const respuesta = http.post(`${BASE_URL}/api/auth/login`,
      JSON.stringify({ dni: "99999999", password: "clave-incorrecta-de-prueba" }),
      { headers: { "Content-Type": "application/json" }, tags: { name: "POST /api/auth/login", fase: "limitador" } });
    estados.push(respuesta.status);
  }
  const resultado = check(estados, {
    "los 10 primeros intentos no reciben 429": (lista) => lista.slice(0, 10).every((estado) => estado !== 429),
    "el undécimo intento recibe 429": (lista) => lista[10] === 429,
  });
  console.log(`Estados observados: ${estados.join(", ")}`);
  if (!resultado) fail("El limitador de login no se comportó como se esperaba");
}
