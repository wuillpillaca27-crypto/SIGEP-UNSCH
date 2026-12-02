// Verificación con varias réplicas y procesos (spec 031, contracts/ejecucion.md). 1 VU, 1 iteración;
// todas las comprobaciones son obligatorias. Habla con cada réplica por su nombre de contenedor y con
// el punto de entrada (Nginx). No registra credenciales, cookies ni datos personales.
import http from "k6/http";
import { check, fail, sleep } from "k6";
import { API, ENTRADA, cookieDe, leerCuentas } from "./api.js";

const REPLICAS = (__ENV.REPLICAS || "").split(",").map((r) => r.trim()).filter(Boolean);
const PROCESOS = Number(__ENV.PROCESOS || 1);
const RUTA = __ENV.API_RUTA || "/api";
if (REPLICAS.length < 2) throw new Error("REPLICAS debe nombrar al menos dos réplicas");
const directa = (indice) => `http://${REPLICAS[indice % REPLICAS.length]}:8000${RUTA}`;

const carga = leerCuentas(open(__ENV.CUENTAS_K6_FILE || "/corrida/cuentas-carga.tsv"));
const academicas = leerCuentas(open(__ENV.CUENTAS_ACADEMICAS_FILE || "/corrida/cuentas-academicas.tsv"));
const administrador = academicas.find((c) => c.Rol === "administrador");
if (carga.length < 4 || !administrador) throw new Error("Faltan cuentas sintéticas de carga o de administración");

export const options = { vus: 1, iterations: 1, thresholds: { checks: ["rate==1"] } };
const JSON_CABECERA = { "Content-Type": "application/json" };
const etiquetas = (nombre) => ({ tags: { name: nombre, fase: "replicas" } });

function ingresar(base, cuenta) {
  const r = http.post(`${base}/auth/login`, JSON.stringify({ email: cuenta.Correo, password: cuenta["Contraseña"] }),
    { headers: JSON_CABECERA, ...etiquetas("POST /auth/login") });
  if (r.status !== 200) fail(`El inicio de sesión de preparación respondió ${r.status}`);
  return cookieDe(r);
}
const pedir = (metodo, url, cookie, cuerpo, cabeceras = {}) => http.request(metodo, url, cuerpo ?? null,
  { headers: { ...(cookie && { Cookie: cookie }), ...cabeceras }, ...etiquetas(`${metodo} ${url.replace(/\d+/g, "{n}")}`) });
const comprobar = (nombre, ok) => { const r = check(null, { [nombre]: () => ok }); if (!r) console.error(`✘ ${nombre}`); return r; };

function revocacion() {
  const cookie = ingresar(directa(0), carga[0]);
  const salida = pedir("POST", `${directa(1)}/auth/logout`, cookie);
  const estados = REPLICAS.map((_, i) => pedir("GET", `${directa(i)}/auth/perfil`, cookie).status);
  comprobar("logout en la réplica 2 responde 200", salida.status === 200);
  comprobar("la sesión cerrada se rechaza con 401 en todas las réplicas", estados.every((e) => e === 401));
}

function orientacion() {
  const consulta = JSON.stringify({ nombres: "Prueba Réplicas", correo: "replicas@prueba.test", asunto: "Prueba", descripcion: "Verificación sintética" });
  const estados = [];
  for (let i = 0; i < 21; i += 1) estados.push(pedir("POST", `${directa(i)}/orientacion`, null, consulta, JSON_CABECERA).status);
  comprobar("orientación admite 20 envíos por IP entre todas las réplicas", estados.slice(0, 20).every((e) => e !== 429));
  comprobar("orientación rechaza el envío 21 con 429", estados[20] === 429);
}

function cache() {
  const cookie = ingresar(API, carga[1]);
  const leer = () => pedir("GET", `${directa(1)}/solicitudes/opciones`, cookie).json("matriculas.0");
  const antes = leer();
  leer(); // segunda lectura: desde la caché si está activa
  const admin = ingresar(directa(0), administrador);
  const cambio = pedir("PATCH", `${directa(0)}/administracion/matriculas/${antes.matriculaId}`, admin, JSON.stringify({
    estadoAcad: antes.estadoAcad, fechaInicio: String(antes.fechaInicio).slice(0, 10), fechaFin: "", habilitadoTramites: false,
  }), JSON_CABECERA);
  const despues = leer();
  comprobar("administración modifica la matrícula en la réplica 1", cambio.status === 200);
  comprobar("la réplica 2 refleja el cambio en la siguiente consulta", antes.habilitadoTramites === true && despues.habilitadoTramites === false);
}

function documentos() {
  const cookie = ingresar(API, carga[2]);
  const [solicitud] = pedir("GET", `${directa(0)}/solicitudes`, cookie).json();
  const requisito = solicitud?.validaciones?.find((v) => v.plantilla.tipo === "documental");
  if (!requisito) fail("La solicitud sembrada no tiene un requisito documental");
  const pdf = "%PDF-1.4\n% documento sintético de prueba\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n";
  const subida = pedir("PUT", `${directa(0)}/solicitudes/${solicitud.id}/documentos/${requisito.plantilla.id}`, cookie, pdf,
    { "Content-Type": "application/pdf" });
  const documento = subida.json("documentos")?.find((d) => d.tipoDoc === String(requisito.plantilla.id));
  const descarga = documento ? pedir("GET", `${directa(1)}/solicitudes/${solicitud.id}/documentos/${documento.id}`, cookie) : null;
  comprobar("documento subido en la réplica 1", subida.status === 200 && Boolean(documento));
  comprobar("documento descargado en la réplica 2 con el mismo tamaño", descarga?.status === 200 && descarga.body.length === pdf.length);
}

function borradoresConcurrentes() {
  const cookie = ingresar(API, carga[3]);
  const [actual] = pedir("GET", `${directa(0)}/solicitudes`, cookie).json();
  pedir("POST", `${directa(0)}/solicitudes/${actual.id}/desistir`, cookie, JSON.stringify({ motivo: "Prueba de concurrencia" }), JSON_CABECERA);
  const cuerpo = JSON.stringify({ tipoTramite: "grado_maestro" });
  const [a, b] = http.batch([0, 1].map((i) => ["POST", `${directa(i)}/solicitudes`, cuerpo,
    { headers: { Cookie: cookie, ...JSON_CABECERA }, ...etiquetas("POST /solicitudes concurrente") }]));
  const borradores = pedir("GET", `${directa(1)}/solicitudes`, cookie).json().filter((s) => s.estado === "borrador");
  comprobar("dos borradores simultáneos por réplicas distintas responden 200", a.status === 200 && b.status === 200);
  comprobar("ambos devuelven el mismo borrador (bloqueo por estudiante a través de PgBouncer)",
    a.json("id") === b.json("id") && borradores.length === 1);
}

function reparto() {
  for (let i = 0; i < REPLICAS.length * PROCESOS * 10; i += 1) pedir("GET", `${directa(i)}/salud`);
  REPLICAS.forEach((replica, i) => {
    const metricas = http.get(`http://${replica}:8000/metrics`, etiquetas("GET /metrics")).body || "";
    const activos = metricas.split("\n").filter((l) => l.startsWith("sigep_peticiones_por_proceso_total{") && Number(l.split(" ").pop()) > 0);
    comprobar(`la réplica ${i + 1} reparte peticiones entre sus ${PROCESOS} procesos`, activos.length >= PROCESOS);
  });
}

function limitador() {
  // Los inicios de sesión anteriores cuentan en la misma ventana de 60 s por IP: se espera a que venza.
  sleep(61);
  const cuerpo = JSON.stringify({ dni: "99999999", password: "clave-incorrecta-de-prueba" });
  const estados = [];
  for (let i = 0; i < 11; i += 1) {
    const base = i < 5 ? `${ENTRADA}${RUTA}` : directa(i);
    estados.push(pedir("POST", `${base}/auth/login`, null, cuerpo, JSON_CABECERA).status);
  }
  console.log(`Estados del limitador: ${estados.join(", ")}`);
  comprobar("los 10 primeros intentos entre entrada y réplicas no reciben 429", estados.slice(0, 10).every((e) => e !== 429));
  comprobar("el undécimo intento recibe 429 aunque cambie de réplica", estados[10] === 429);
}

export default function () {
  revocacion();
  orientacion();
  cache();
  documentos();
  borradoresConcurrentes();
  reparto();
  limitador();
}
