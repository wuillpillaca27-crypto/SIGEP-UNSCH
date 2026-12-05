require("dotenv").config();

// Se valida antes de cargar Express, Prisma y prom-client para que una configuración inválida falle al instante.
const url = process.env.DATABASE_URL;
if (!url?.startsWith("postgresql://")) {
  throw new Error("DATABASE_URL debe usar el esquema postgresql://.");
}

// Spec 031: presupuesto de conexiones y procesos por réplica. Con varios procesos, este proceso solo coordina.
const { resolverConexiones } = require("./conexiones");
const conexiones = resolverConexiones();
if (require("./procesos").coordinarProcesos(conexiones.procesos)) return;

const { resolve } = require("node:path");
const { readFileSync } = require("node:fs");
const cors = require("cors");
const express = require("express");
const swaggerUi = require("swagger-ui-express");
const openapi = require("../openapi.json");
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const { leerNormativa, registrarCatalogo } = require("./catalogo-grados");
const { registrarIdentidad } = require("./identidad");
const { registrarSolicitudes } = require("./solicitudes");
const { registrarRevision } = require("./revision-grados");
const { registrarVerificacion } = require("./verificacion-documentos");
const { registrarAdministracion } = require("./administracion");
const { registrarOrientacion } = require("./orientacion");
const { registrarPagos } = require("./pagos");
const { registrarObservabilidad } = require("./middleware/observabilidad");
const { crearAlmacen } = require("./almacen-efimero");
const { crearCacheConsultas, resolverTtlSesion } = require("./cache-consultas");


const schema = new URL(url).searchParams.get("schema") ?? undefined;
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: conexiones.pool }, { schema }) });
const app = express();
const origenes = (process.env.CLIENT_ORIGINS ?? "http://localhost:3000,http://127.0.0.1:3000").split(",").map((valor) => valor.trim());
const erroresBaseDatos = new Set([
  "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN",
  "P1000", "P1001", "P1002", "P1003", "P1008", "P1010", "P1017", "P2021", "P2022", "P2024",
  "28P01", "3D000", "42P01", "53300", "57P01", "PrismaClientInitializationError",
]);

app.disable("x-powered-by");
// Detrás de Nginx, req.ip debe ser la IP del usuario y no la del proxy (limitador de login).
const proxies = process.env.SIGEP_TRUST_PROXY;
if (proxies) app.set("trust proxy", /^\d+$/.test(proxies) ? Number(proxies) : proxies);
const registro = registrarObservabilidad(app);
// Spec 032: un servidor de pruebas de carga lo anuncia en el log para que nunca pase inadvertido.
if (process.env.SIGEP_SERVIDOR_PRUEBAS === "1") {
  console.warn(JSON.stringify({ nivel: "warn", evento: "servidor_de_pruebas_activo", detalle: "límite de login de pruebas permitido" }));
}
// Estado efímero y caché compartidos por todas las réplicas y procesos a través de Redis (specs 027 y 031).
const almacen = crearAlmacen();
const cache = crearCacheConsultas({ cliente: almacen.cliente, registro });
const cacheSesiones = crearCacheConsultas({ cliente: almacen.cliente, registro, ttl: resolverTtlSesion(), tipo: "sesiones" });
app.use(cors({ origin: origenes }));
app.use("/api", (req, res, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origen = req.get("origin");
    if (req.get("sec-fetch-site") === "cross-site" || (origen && !origenes.includes(origen))) {
      return res.status(403).json({ error: "Origen de solicitud no autorizado" });
    }
  }
  next();
});
app.use(express.json({ limit: "32kb" }));
app.get("/api/salud", async (_req, res) => {
  res.set("Cache-Control", "no-store");
  await prisma.programa.findFirst({ select: { id: true } });
  return res.json({ estado: "disponible", baseDatos: "disponible" });
});
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openapi));
const normativa = process.env.SIGEP_NORMATIVA_PATH
  ? leerNormativa(readFileSync(process.env.SIGEP_NORMATIVA_PATH, "utf8"))
  : undefined;
registrarCatalogo(app, prisma, normativa, cache);
const secreto = process.env.SIGEP_JWT_SECRET;
if (secreto && Buffer.byteLength(secreto) < 32) throw new Error("SIGEP_JWT_SECRET debe tener al menos 32 bytes.");
const autenticar = registrarIdentidad(app, prisma, secreto, almacen, { cacheSesiones });
const directorio = resolve(process.env.SIGEP_UPLOAD_DIR ?? "uploads/documentos");
registrarSolicitudes(app, prisma, autenticar, directorio, { cache });
registrarPagos(app, prisma, autenticar, directorio);
registrarRevision(app, prisma, autenticar, directorio);
registrarAdministracion(app, prisma, autenticar, cache);
registrarOrientacion(app, prisma, autenticar, almacen);
registrarVerificacion(app, prisma, { demostracion: process.env.SIGEP_DEMOSTRACION === "1" });
app.use("/api", (_req, res) => res.status(404).json({ codigo: "RUTA_INEXISTENTE", error: "La ruta de la API no existe" }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.too.large") return res.status(413).json({ error: "El archivo o solicitud supera el tamaño permitido" });
  if (error.type === "entity.parse.failed") return res.status(400).json({ error: "La solicitud tiene un formato inválido" });
  if (error.status === 404) return res.status(404).json({ error: "Archivo no encontrado" });
  const codigo = error.code ?? error.name;
  console.error("Error de la API SIGEP", req.method, req.route?.path ?? "sin ruta", codigo);
  if (erroresBaseDatos.has(codigo)) {
    return res.status(503).json({ codigo: "BASE_DATOS_NO_DISPONIBLE", error: "PostgreSQL no está disponible o su esquema requiere configuración" });
  }
  return res.status(500).json({ codigo: "ERROR_INTERNO", error: "La API no pudo completar la operación por un error interno" });
});

const puerto = Number(process.env.PORT ?? 8000);
const servidor = app.listen(puerto, process.env.HOST ?? "127.0.0.1", () => {
  console.log(`API SIGEP disponible en el puerto ${puerto}`);
});
// Spec 031: Nginx reutiliza conexiones inactivas con la API hasta 60 s. Si Node las cerrara antes (5 s por
// defecto), Nginx escribiría en una conexión ya cerrada, recibiría ECONNRESET y retiraría la réplica 10 s.
servidor.keepAliveTimeout = 65_000;
servidor.headersTimeout = 66_000;
