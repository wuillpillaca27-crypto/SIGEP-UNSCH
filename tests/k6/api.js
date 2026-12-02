// Utilidades compartidas por los perfiles k6 de SIGEP. No registra credenciales ni cookies.
import http from "k6/http";
import { check } from "k6";

// BASE_URL: origen del destino (por defecto, el Nginx "entrada" del entorno de pruebas).
// API_RUTA: prefijo de la API ("/api"; detrás del Nginx de producción sería "/api/sigep").
export const BASE_URL = (__ENV.BASE_URL || "http://entrada").replace(/\/$/, "");
export const ENTRADA = BASE_URL;
export const API = `${BASE_URL}${(__ENV.API_RUTA || "/api").replace(/\/$/, "")}`;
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

const cuerpoLogin = (cuenta) => JSON.stringify({ email: cuenta.Correo, password: cuenta["Contraseña"] });
const opcionesLogin = { headers: JSON_CABECERA, tags: { name: "POST /api/auth/login", fase: "preparacion" } };

export function iniciarSesion(cuenta) {
  const respuesta = http.post(`${API}/auth/login`, cuerpoLogin(cuenta), opcionesLogin);
  if (respuesta.status !== 200) throw new Error(`Login de preparación respondió ${respuesta.status}`);
  const cookie = cookieDe(respuesta);
  if (!cookie) throw new Error("El login de preparación no devolvió la cookie de sesión");
  return cookie;
}

// Inicia sesión con varias cuentas en lotes paralelos. Cualquier estado distinto de 200 aborta la preparación:
// un 429 indica que el destino aplica el limitador de producción y no admite la medición.
export function iniciarSesiones(cuentas, lote = 20) {
  const cookies = [];
  for (let inicio = 0; inicio < cuentas.length; inicio += lote) {
    const grupo = cuentas.slice(inicio, inicio + lote);
    const respuestas = http.batch(grupo.map((cuenta) => ["POST", `${API}/auth/login`, cuerpoLogin(cuenta), opcionesLogin]));
    respuestas.forEach((respuesta) => {
      if (respuesta.status !== 200) {
        // Sin correos ni contraseñas en el mensaje (spec 032): solo el estado y la causa probable.
        const pista = respuesta.status === 429
          ? " (limitador activo: revisa SIGEP_SERVIDOR_PRUEBAS, SIGEP_LOGIN_LIMITE y el limit_req de Nginx; ¿el destino es producción?)"
          : respuesta.status === 401 ? " (credenciales rechazadas: revisa que la semilla y la siembra del destino coincidan)" : "";
        throw new Error(`Login de preparación respondió ${respuesta.status}${pista}`);
      }
      const cookie = cookieDe(respuesta);
      if (!cookie) throw new Error("El login de preparación no devolvió la cookie de sesión");
      cookies.push(cookie);
    });
  }
  return cookies;
}

function pedir(metodo, ruta, nombre, cookie, cuerpo) {
  const parametros = { headers: { Cookie: cookie, ...(cuerpo && JSON_CABECERA) }, tags: { name: nombre, fase: "recorrido" } };
  return http.request(metodo, `${API}${ruta}`, cuerpo ? JSON.stringify(cuerpo) : null, parametros);
}

// Mismos endpoints funcionales que la colección Postman: catálogo y solicitudes.
export function recorrido(cookie) {
  const catalogo = pedir("GET", "/catalogo-grados/grado_maestro", "GET /api/catalogo-grados/{tramite}", cookie);
  check(catalogo, { "catálogo 200": (r) => r.status === 200 }, { fase: "recorrido" });
  const programa = catalogo.status === 200 ? catalogo.json("datos.0.id") : null;
  if (programa) {
    const detalle = pedir("GET", `/catalogo-grados/grado_maestro/${programa}`, "GET /api/catalogo-grados/{tramite}/{programaId}", cookie);
    check(detalle, { "requisitos 200": (r) => r.status === 200 }, { fase: "recorrido" });
  }
  const opciones = pedir("GET", "/solicitudes/opciones", "GET /api/solicitudes/opciones", cookie);
  check(opciones, { "opciones 200": (r) => r.status === 200 }, { fase: "recorrido" });
  const borrador = pedir("POST", "/solicitudes", "POST /api/solicitudes", cookie, { tipoTramite: "grado_maestro" });
  check(borrador, { "borrador 200": (r) => r.status === 200 }, { fase: "recorrido" });
  const lista = pedir("GET", "/solicitudes", "GET /api/solicitudes", cookie);
  check(lista, { "seguimiento 200": (r) => r.status === 200 }, { fase: "recorrido" });
}

const esJson = (r, comprobar) => { try { return comprobar(r.json()); } catch { return false; } };

// Recorrido del modelo de capacidad (spec 031): perfil → opciones → listado, con sesión ya iniciada.
export function recorridoCapacidad(cookie) {
  const perfil = pedir("GET", "/auth/perfil", "GET /api/auth/perfil", cookie);
  check(perfil, { "perfil 200 con identificador": (r) => r.status === 200 && esJson(r, (c) => Number.isInteger(c.id)) });
  const opciones = pedir("GET", "/solicitudes/opciones", "GET /api/solicitudes/opciones", cookie);
  check(opciones, { "opciones 200 con matrículas": (r) => r.status === 200 && esJson(r, (c) => Array.isArray(c.matriculas)) });
  const lista = pedir("GET", "/solicitudes", "GET /api/solicitudes", cookie);
  check(lista, { "listado 200 con solicitudes": (r) => r.status === 200 && esJson(r, (c) => Array.isArray(c) && c.length > 0) });
}
