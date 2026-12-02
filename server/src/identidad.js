const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { createSecretKey, randomUUID } = require("node:crypto");
const { registrarGoogle } = require("./identidad-google");
const { permiteDemostracion, usuariosVisibles } = require("./datos-demostracion");
const { crearAlmacen } = require("./almacen-efimero");

const perfil = {
  id: true, nombres: true, apellidos: true, dni: true, email: true, rol: true, puedeAprobar: true,
  estudiantes: { orderBy: { id: "asc" }, select: {
    id: true, codigoUniv: true, programa: { select: { id: true, nombre: true, tipo: true, activo: true } },
  } },
};
const perfilPublico = ({ estudiantes = [], ...usuario }) => ({
  ...usuario,
  estudiantes,
  estudiante: estudiantes[0] ?? null,
});

const nombreCookie = "sigep_sesion";
const opcionesCookie = { httpOnly: true, sameSite: "lax", secure: !permiteDemostracion(), path: "/" };
const hashAlternativo = bcrypt.hashSync("sigep-comparacion-reservada", 12);

function leerCookie(req, nombre) {
  return req.get("cookie")?.split(";").map((parte) => parte.trim()).find((parte) => parte.startsWith(nombre + "="))?.slice(nombre.length + 1);
}

const LIMITE_LOGIN_PREDETERMINADO = 10;

// SIGEP_LOGIN_LIMITE solo existe para pruebas de carga: en producción el límite es siempre 10, salvo en un
// servidor de pruebas con el modo explícito SIGEP_SERVIDOR_PRUEBAS=1 (spec 032), que nunca usa producción.
function resolverLimiteLogin(env = process.env) {
  const valor = env.SIGEP_LOGIN_LIMITE;
  if (valor === undefined || valor === "") return LIMITE_LOGIN_PREDETERMINADO;
  if (!/^\d+$/.test(valor) || Number(valor) < 1 || !Number.isSafeInteger(Number(valor))) {
    throw new Error("SIGEP_LOGIN_LIMITE debe ser un entero positivo.");
  }
  const limite = Number(valor);
  if (env.NODE_ENV === "production" && limite !== LIMITE_LOGIN_PREDETERMINADO && env.SIGEP_SERVIDOR_PRUEBAS !== "1") {
    throw new Error("SIGEP_LOGIN_LIMITE no puede ser distinto de 10 en producción.");
  }
  return limite;
}

// cacheSesiones (spec 031): perfil de la sesión en Redis durante unos segundos. La revocación del token se
// consulta siempre; desactivar una cuenta o cambiar matrículas desde administración invalida la caché.
function registrarIdentidad(app, prisma, secreto, almacen = crearAlmacen(), { cacheSesiones } = {}) {
  const limiteLogin = resolverLimiteLogin();
  // Spec 031: con el secreto como texto, jsonwebtoken intenta en cada verificación interpretarlo como clave
  // pública, falla y lo convierte de nuevo (~10 % de la CPU de la API). La clave se crea una sola vez.
  const clave = secreto ? createSecretKey(Buffer.from(secreto)) : null;
  const buscarUsuario = (id) => prisma.usuario.findFirst({ where: { id, activo: true, ...usuariosVisibles() }, select: perfil });
  const leerUsuario = (id) => (cacheSesiones ? cacheSesiones.obtener(`sesion:${id}`, () => buscarUsuario(id)) : buscarUsuario(id));
  function iniciarSesion(res, usuario) {
    const token = jwt.sign({}, clave, { algorithm: "HS256", issuer: "sigep", audience: "sigep-web", subject: String(usuario.id), jwtid: randomUUID(), expiresIn: "1h" });
    res.cookie(nombreCookie, token, { ...opcionesCookie, maxAge: 3600_000 });
  }

  function verificarSesion(req) {
    return jwt.verify(leerCookie(req, nombreCookie), clave, { algorithms: ["HS256"], issuer: "sigep", audience: "sigep-web" });
  }

  async function autenticar(req, res, next) {
    res.set("Cache-Control", "no-store");
    if (!secreto) return res.status(503).json({ error: "El ingreso con cuentas SIGEP aún no está habilitado" });
    if (!leerCookie(req, nombreCookie)) return res.status(401).json({ codigo: "SESION_AUSENTE", error: "Inicia sesión para continuar" });
    let sesion;
    try {
      sesion = verificarSesion(req);
      if (!Number.isSafeInteger(Number(sesion.sub))) throw new Error("Sesión inválida");
    } catch (error) {
      if (error.name === "TokenExpiredError") {
        return res.status(401).json({ codigo: "SESION_EXPIRADA", error: "Tu sesión expiró. Inicia sesión nuevamente" });
      }
      return res.status(401).json({ codigo: "SESION_INVALIDA", error: "Inicia sesión nuevamente" });
    }
    // En el mismo ciclo: el cliente de Redis envía ambas consultas juntas (un solo viaje de ida y vuelta).
    const [revocada, usuario] = await Promise.all([
      Promise.resolve().then(() => almacen.estaRevocada(sesion.jti)).catch(() => true),
      leerUsuario(Number(sesion.sub)),
    ]);
    if (revocada || !usuario) return res.status(401).json({ codigo: "SESION_INVALIDA", error: "Inicia sesión nuevamente" });
    req.usuario = usuario;
    return next();
  }

  app.post("/api/auth/login", async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!secreto) return res.status(503).json({ error: "El ingreso con cuentas SIGEP aún no está habilitado" });
    const { dni, email, password } = req.body ?? {};
    const identificador = typeof dni === "string" && /^\d{8}$/.test(dni)
      ? { dni }
      : typeof email === "string" && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? { email: email.trim().toLowerCase() } : null;
    if (!identificador || typeof password !== "string" || Buffer.byteLength(password) > 72 || !password) {
      return res.status(400).json({ error: "Revisa tus credenciales" });
    }
    const veces = await almacen.registrarIntento(req.ip, 60_000);
    if (veces === null) return res.status(429).json({ error: "Vuelve a intentar en un minuto" });
    if (veces > limiteLogin) return res.status(429).json({ error: "Demasiados intentos. Vuelve a intentar en un minuto" });
    const usuario = await prisma.usuario.findFirst({
      where: { ...identificador, activo: true, ...usuariosVisibles() }, select: { ...perfil, password: true },
    });
    const coincide = await bcrypt.compare(password, usuario?.password ?? hashAlternativo);
    if (!usuario || !coincide) {
      console.info("SIGEP auth: acceso rechazado");
      return res.status(401).json({ error: "Credenciales incorrectas" });
    }
    const { password: _password, ...datos } = usuario;
    iniciarSesion(res, datos);
    console.info("SIGEP auth: acceso por contraseña", datos.id);
    return res.json({ usuario: perfilPublico(datos) });
  });
  app.post("/api/auth/logout", async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      const sesion = verificarSesion(req);
      await almacen.revocar(sesion.jti, sesion.exp);
      console.info("SIGEP auth: cierre de sesión", sesion.sub);
    } catch { /* Cerrar la sesión también borra cookies vencidas. */ }
    res.clearCookie(nombreCookie, opcionesCookie);
    return res.json({ ok: true });
  });
  app.get("/api/auth/perfil", autenticar, (req, res) => res.json(perfilPublico(req.usuario)));
  registrarGoogle(app, { prisma, secreto, perfil, opcionesCookie, leerCookie, iniciarSesion });
  return autenticar;
}

module.exports = { registrarIdentidad, resolverLimiteLogin };
