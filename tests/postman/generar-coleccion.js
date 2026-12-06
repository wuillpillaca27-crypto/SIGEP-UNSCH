#!/usr/bin/env node
// Genera tests/postman/coleccion-api.json a partir de server/openapi.json.
// Uso: node tests/postman/generar-coleccion.js           (escribe la colección)
//      node tests/postman/generar-coleccion.js --check   (falla si OpenAPI y la colección no coinciden)
const { readFileSync, writeFileSync } = require("node:fs");
const { resolve } = require("node:path");

const RAIZ = resolve(__dirname, "../..");
const OPENAPI = resolve(RAIZ, "server/openapi.json");
const SALIDA = resolve(__dirname, "coleccion-api.json");

// Fragmentos de script reutilizados por las pruebas de Postman.
const guardarCookie = [
  "const cabeceras = pm.response.headers.all().filter((h) => h.key.toLowerCase() === 'set-cookie');",
  "const sesion = cabeceras.map((h) => h.value.split(';')[0]).find((v) => v.startsWith('sigep_sesion='));",
  "pm.test('devuelve la cookie de sesión', () => pm.expect(sesion, 'cookie sigep_sesion').to.be.a('string'));",
  "pm.collectionVariables.set('cookieSesion', sesion || '');",
];
const idDe = "const cuerpo = pm.response.json(); const id = cuerpo.id ?? cuerpo.solicitud?.id ?? cuerpo.datos?.id;";
const listaDe = "const cuerpo = pm.response.json(); const lista = Array.isArray(cuerpo) ? cuerpo : (cuerpo.datos ?? cuerpo.solicitudes ?? []);";

// Cada caso: operación del contrato, estado esperado (debe estar documentado) y aserciones adicionales.
const CASOS = [
  { nombre: "Salud de la API", metodo: "GET", ruta: "/api/salud", estado: 200 },
  { nombre: "Perfil sin sesión responde 401", metodo: "GET", ruta: "/api/auth/perfil", estado: 401 },
  { nombre: "Login con cuerpo inválido responde 400", metodo: "POST", ruta: "/api/auth/login", estado: 400, cuerpo: {} },
  { nombre: "Login con credenciales incorrectas responde 401", metodo: "POST", ruta: "/api/auth/login", estado: 401,
    cuerpo: { dni: "99999998", password: "clave-incorrecta-de-prueba" } },
  { nombre: "Catálogo de maestrías", metodo: "GET", ruta: "/api/catalogo-grados/{tramite}", valores: { tramite: "grado_maestro" }, estado: 200,
    pruebas: [
      "const datos = pm.response.json().datos;",
      "pm.test('lista programas en datos', () => { pm.expect(datos).to.be.an('array').that.is.not.empty; });",
      "if (Array.isArray(datos) && datos[0]) pm.collectionVariables.set('programaId', String(datos[0].id));",
    ] },
  { nombre: "Requisitos de un programa del catálogo", metodo: "GET", ruta: "/api/catalogo-grados/{tramite}/{programaId}",
    valores: { tramite: "grado_maestro", programaId: "{{programaId}}" }, estado: 200 },
  { nombre: "Trámite inexistente en el catálogo responde 404", metodo: "GET", ruta: "/api/catalogo-grados/{tramite}",
    valores: { tramite: "tramite_inexistente" }, estado: 404 },
  { nombre: "Login de estudiante de maestría", metodo: "POST", ruta: "/api/auth/login", estado: 200,
    cuerpo: { dni: "{{maestriaDni}}", password: "{{maestriaPassword}}" }, pruebas: guardarCookie },
  { nombre: "Perfil con sesión", metodo: "GET", ruta: "/api/auth/perfil", estado: 200, sesion: true,
    pruebas: ["pm.test('perfil sin contraseña', () => pm.expect(pm.response.json()).to.not.have.property('password'));"] },
  { nombre: "Modalidades de pago institucionales", metodo: "GET", ruta: "/api/pagos/medios", estado: 200, sesion: true,
    pruebas: ["pm.test('los medios se enumeran', () => pm.expect(pm.response.json()).to.be.an('array'));"] },
  { nombre: "Opciones de trámites de grado", metodo: "GET", ruta: "/api/solicitudes/opciones", estado: 200, sesion: true },
  { nombre: "Catálogo de trámites pagables de mis programas", metodo: "GET", ruta: "/api/solicitudes/catalogo", estado: 200, sesion: true,
    pruebas: ["const datos = pm.response.json().datos;", "pm.test('el catálogo solo contiene opciones configuradas', () => pm.expect(datos).to.be.an('array'));", "if (datos?.[0]) pm.collectionVariables.set('configuracionTramiteId', String(datos[0].configuracionTramiteId));"] },
  { nombre: "Crear solicitud de grado de maestro", metodo: "POST", ruta: "/api/solicitudes", estado: 200, sesion: true,
    cuerpo: { tipoTramite: "grado_maestro" },
    pruebas: [idDe, "pm.test('devuelve el id de la solicitud', () => pm.expect(id).to.be.a('number'));",
      "pm.collectionVariables.set('solicitudGradoId', String(id));"] },
  { nombre: "Consultar monto oficial del trámite", metodo: "GET", ruta: "/api/solicitudes/{solicitudId}/pagos/configuracion",
    valores: { solicitudId: "{{solicitudGradoId}}" }, estado: 200, sesion: true,
    pruebas: ["pm.test('el servidor informa si el pago es requerido', () => pm.expect(pm.response.json()).to.have.property('requerido'));"] },
  { nombre: "No aceptar monto del cliente sin configuración oficial", metodo: "POST", ruta: "/api/solicitudes/{solicitudId}/pagos",
    valores: { solicitudId: "{{solicitudGradoId}}" }, estado: 422, sesion: true, cuerpo: { monto: 1 } },
  { nombre: "Seguimiento de la solicitud de grado", metodo: "GET", ruta: "/api/solicitudes", estado: 200, sesion: true,
    pruebas: [listaDe, "const s = lista.find((x) => String(x.id) === pm.collectionVariables.get('solicitudGradoId'));",
      "pm.test('la solicitud aparece con su estado', () => { pm.expect(s).to.be.an('object'); pm.expect(s).to.have.property('estado'); });"] },
  { nombre: "Estudiante sin permiso de administración responde 403", metodo: "GET", ruta: "/api/administracion/configuracion",
    estado: 403, sesion: true },
  { nombre: "Presentar solicitud inexistente responde 404", metodo: "POST", ruta: "/api/solicitudes/{id}/presentar",
    valores: { id: "999999999" }, estado: 404, sesion: true },
  { nombre: "Cerrar sesión de maestría", metodo: "POST", ruta: "/api/auth/logout", estado: 200, sesion: true,
    pruebas: ["pm.collectionVariables.set('cookieSesion', '');"] },
  { nombre: "Login de estudiante de diplomado", metodo: "POST", ruta: "/api/auth/login", estado: 200,
    cuerpo: { dni: "{{diplomadoDni}}", password: "{{diplomadoPassword}}" }, pruebas: guardarCookie },
  { nombre: "Opciones de certificación", metodo: "GET", ruta: "/api/solicitudes/opciones-certificacion", estado: 200, sesion: true,
    pruebas: ["pm.test('incluye programas certificables', () => pm.expect(pm.response.json().programas).to.be.an('array'));"] },
  { nombre: "Crear solicitud de certificado de diplomado", metodo: "POST", ruta: "/api/solicitudes", estado: 200, sesion: true,
    cuerpo: { tipoTramite: "certificado_diplomado" },
    pruebas: [idDe, "pm.test('devuelve el id de la solicitud', () => pm.expect(id).to.be.a('number'));",
      "pm.collectionVariables.set('solicitudCertificacionId', String(id));"] },
  { nombre: "Seguimiento de la solicitud de certificación", metodo: "GET", ruta: "/api/solicitudes", estado: 200, sesion: true,
    pruebas: [listaDe, "const s = lista.find((x) => String(x.id) === pm.collectionVariables.get('solicitudCertificacionId'));",
      "pm.test('la solicitud aparece con su estado', () => { pm.expect(s).to.be.an('object'); pm.expect(s).to.have.property('estado'); });"] },
  { nombre: "Cerrar sesión de diplomado", metodo: "POST", ruta: "/api/auth/logout", estado: 200, sesion: true,
    pruebas: ["pm.collectionVariables.set('cookieSesion', '');"] },
];

function validar(openapi) {
  const errores = [];
  for (const caso of CASOS) {
    const operacion = openapi.paths?.[caso.ruta]?.[caso.metodo.toLowerCase()];
    if (!operacion) errores.push(`${caso.metodo} ${caso.ruta} no existe en server/openapi.json`);
    else if (!operacion.responses?.[String(caso.estado)]) {
      errores.push(`${caso.metodo} ${caso.ruta}: el estado ${caso.estado} no está documentado en OpenAPI`);
    }
  }
  return errores;
}

function item(caso) {
  const segmentos = caso.ruta.split("/").filter(Boolean)
    .map((parte) => parte.replace(/^\{(.+)\}$/, (_, nombre) => caso.valores?.[nombre] ?? `{{${nombre}}}`));
  const cabeceras = [];
  if (caso.cuerpo) cabeceras.push({ key: "Content-Type", value: "application/json" });
  if (caso.sesion) cabeceras.push({ key: "Cookie", value: "{{cookieSesion}}" });
  const pruebas = [
    `pm.test('${caso.metodo} ${caso.ruta} responde ${caso.estado}', () => pm.response.to.have.status(${caso.estado}));`,
    ...(caso.pruebas ?? []),
  ];
  return {
    name: caso.nombre,
    request: {
      method: caso.metodo,
      header: cabeceras,
      ...(caso.cuerpo && { body: { mode: "raw", raw: JSON.stringify(caso.cuerpo), options: { raw: { language: "json" } } } }),
      url: { raw: `{{baseUrl}}/${segmentos.join("/")}`, host: ["{{baseUrl}}"], path: segmentos },
      description: `OpenAPI: ${caso.metodo} ${caso.ruta}`,
    },
    event: [{ listen: "test", script: { type: "text/javascript", exec: pruebas } }],
  };
}

function generar(openapi) {
  return {
    info: {
      name: "SIGEP · Pruebas de API",
      description: `Generada desde server/openapi.json (OpenAPI ${openapi.openapi}). No editar a mano: ejecuta node tests/postman/generar-coleccion.js.`,
      schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    item: CASOS.map(item),
    variable: ["cookieSesion", "programaId", "solicitudGradoId", "solicitudCertificacionId"].map((key) => ({ key, value: "" })),
  };
}

function principal() {
  let openapi;
  try {
    openapi = JSON.parse(readFileSync(OPENAPI, "utf8"));
  } catch (error) {
    console.error(`No se pudo leer o interpretar server/openapi.json: ${error.message}`);
    process.exit(1);
  }
  const errores = validar(openapi);
  if (errores.length) {
    console.error(`La colección no corresponde con OpenAPI:\n- ${errores.join("\n- ")}`);
    process.exit(1);
  }
  const texto = `${JSON.stringify(generar(openapi), null, 2)}\n`;
  if (process.argv.includes("--check")) {
    let actual = "";
    try { actual = readFileSync(SALIDA, "utf8").replace(/\r\n/g, "\n"); } catch { /* se informa abajo */ }
    if (actual !== texto) {
      console.error("tests/postman/coleccion-api.json está desactualizada. Ejecuta: node tests/postman/generar-coleccion.js");
      process.exit(1);
    }
    console.log(`Colección sincronizada con OpenAPI: ${CASOS.length} solicitudes.`);
    return;
  }
  writeFileSync(SALIDA, texto);
  console.log(`Colección generada: ${CASOS.length} solicitudes en tests/postman/coleccion-api.json.`);
}

principal();
