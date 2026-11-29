// Utilidades compartidas por los perfiles k6 de SIGEP. No registra credenciales ni cookies.
import http from "k6/http";
import { check } from "k6";

export const BASE_URL = (__ENV.BASE_URL || "http://127.0.0.1:18000").replace(/\/$/, "");
const JSON_CABECERA = { "Content-Type": "application/json" };

// TSV de sembrar-carga: Cuenta, Correo, DNI, ProgramaId, Contraseña.
export function leerCuentas(texto) {
  const [cabecera, ...filas] = texto.replace(/\r/g, "").trim().split("\n");
  const columnas = cabecera.split("\t");
  return filas.map((fila) => {
    const valores = fila.split("\t");
    return Object.fromEntries(columnas.map((columna, i) => [columna, valores[i]]));
  });
}

export function cookieDe(respuesta) {
  const valores = respuesta.headers["Set-Cookie"];
  const lista = Array.isArray(valores) ? valores : String(valores || "").split(/,(?=\s*\w+=)/);
  return lista.map((v) => v.split(";")[0].trim()).find((v) => v.startsWith("sigep_sesion=")) || "";
}

export function iniciarSesion(cuenta) {
  const respuesta = http.post(`${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: cuenta.Correo, password: cuenta["Contraseña"] }),
    { headers: JSON_CABECERA, tags: { name: "POST /api/auth/login", fase: "preparacion" } });
  if (respuesta.status !== 200) throw new Error(`Login de preparación respondió ${respuesta.status}`);
  const cookie = cookieDe(respuesta);
  if (!cookie) throw new Error("El login de preparación no devolvió la cookie de sesión");
  return cookie;
}

function pedir(metodo, ruta, nombre, cookie, cuerpo) {
  const parametros = { headers: { Cookie: cookie, ...(cuerpo && JSON_CABECERA) }, tags: { name: nombre, fase: "recorrido" } };
  return http.request(metodo, `${BASE_URL}${ruta}`, cuerpo ? JSON.stringify(cuerpo) : null, parametros);
}

// Mismos endpoints funcionales que la colección Postman: catálogo y solicitudes.
export function recorrido(cookie) {
  const catalogo = pedir("GET", "/api/catalogo-grados/grado_maestro", "GET /api/catalogo-grados/{tramite}", cookie);
  check(catalogo, { "catálogo 200": (r) => r.status === 200 }, { fase: "recorrido" });
  const programa = catalogo.status === 200 ? catalogo.json("datos.0.id") : null;
  if (programa) {
    const detalle = pedir("GET", `/api/catalogo-grados/grado_maestro/${programa}`, "GET /api/catalogo-grados/{tramite}/{programaId}", cookie);
    check(detalle, { "requisitos 200": (r) => r.status === 200 }, { fase: "recorrido" });
  }
  const opciones = pedir("GET", "/api/solicitudes/opciones", "GET /api/solicitudes/opciones", cookie);
  check(opciones, { "opciones 200": (r) => r.status === 200 }, { fase: "recorrido" });
  const borrador = pedir("POST", "/api/solicitudes", "POST /api/solicitudes", cookie, { tipoTramite: "grado_maestro" });
  check(borrador, { "borrador 200": (r) => r.status === 200 }, { fase: "recorrido" });
  const lista = pedir("GET", "/api/solicitudes", "GET /api/solicitudes", cookie);
  check(lista, { "seguimiento 200": (r) => r.status === 200 }, { fase: "recorrido" });
}
