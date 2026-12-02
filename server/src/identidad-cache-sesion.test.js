// Spec 031: el perfil de la sesión se lee de Redis durante unos segundos, pero la revocación del token se
// consulta siempre y una modificación de administración (nueva generación) obliga a releer la base.
const { once } = require("node:events");
const express = require("express");
const jwt = require("jsonwebtoken");
const { registrarIdentidad } = require("./identidad");
const { crearCacheConsultas, resolverTtlSesion } = require("./cache-consultas");

const secreto = "secreto-sintetico-cache-de-sesion-0123456789";

function clienteFalso() {
  const datos = new Map();
  return {
    isReady: true,
    async get(llave) { return datos.has(llave) ? String(datos.get(llave)) : null; },
    async set(llave, valor) { datos.set(llave, valor); return "OK"; },
    async incr(llave) { const valor = Number(datos.get(llave) ?? 0) + 1; datos.set(llave, valor); return valor; },
  };
}

async function contexto() {
  const usuarios = new Map([[7, { id: 7, nombres: "Eva", apellidos: "Sintética", dni: "11112222", email: "eva@test.invalid",
    rol: "estudiante", puedeAprobar: false, estudiantes: [] }]]);
  const prisma = { usuario: { findFirst: jest.fn(async ({ where }) => usuarios.get(where.id) ?? null) } };
  const revocados = new Set();
  const almacen = { estaRevocada: jest.fn(async (jti) => revocados.has(jti)) };
  const cacheSesiones = crearCacheConsultas({ cliente: clienteFalso(), ttl: 15, tipo: "sesiones" });
  const app = express();
  registrarIdentidad(app, prisma, secreto, almacen, { cacheSesiones });
  const servidor = app.listen(0, "127.0.0.1");
  await once(servidor, "listening");
  const base = `http://127.0.0.1:${servidor.address().port}/api`;
  const cookie = (sub, jti) => `sigep_sesion=${jwt.sign({}, secreto, {
    algorithm: "HS256", issuer: "sigep", audience: "sigep-web", subject: String(sub), jwtid: jti, expiresIn: "1h" })}`;
  const perfil = async (c) => (await fetch(`${base}/auth/perfil`, { headers: { Cookie: c, Connection: "close" } })).status;
  return { prisma, usuarios, revocados, almacen, cacheSesiones, servidor, cookie, perfil };
}

describe("caché del perfil de sesión (spec 031)", () => {
  let ctx;
  beforeEach(async () => { ctx = await contexto(); });
  afterEach(async () => { await new Promise((listo) => ctx.servidor.close(listo)); });

  test("vigencia: 15 s por defecto, entre 0 y 60", () => {
    expect(resolverTtlSesion({})).toBe(15);
    expect(resolverTtlSesion({ SIGEP_CACHE_SESION_TTL: "0" })).toBe(0);
    expect(() => resolverTtlSesion({ SIGEP_CACHE_SESION_TTL: "61" }))
      .toThrow("SIGEP_CACHE_SESION_TTL debe ser un entero entre 0 y 60");
  });

  test("peticiones seguidas leen el perfil de la base una sola vez", async () => {
    const c = ctx.cookie(7, "a");
    expect(await ctx.perfil(c)).toBe(200);
    expect(await ctx.perfil(c)).toBe(200);
    expect(await ctx.perfil(c)).toBe(200);
    expect(ctx.prisma.usuario.findFirst).toHaveBeenCalledTimes(1);
    expect(ctx.almacen.estaRevocada).toHaveBeenCalledTimes(3);
  });

  test("un token revocado se rechaza aunque el perfil esté en caché", async () => {
    const c = ctx.cookie(7, "b");
    expect(await ctx.perfil(c)).toBe(200);
    ctx.revocados.add("b");
    expect(await ctx.perfil(c)).toBe(401);
  });

  test("una cuenta desactivada por administración se rechaza en la siguiente petición", async () => {
    const c = ctx.cookie(7, "c");
    expect(await ctx.perfil(c)).toBe(200);
    ctx.usuarios.delete(7); // la consulta con activo: true ya no la encuentra
    await ctx.cacheSesiones.invalidar(); // lo que hace administración tras cualquier modificación
    expect(await ctx.perfil(c)).toBe(401);
    expect(ctx.prisma.usuario.findFirst).toHaveBeenCalledTimes(2);
  });

  test("una cuenta inexistente o inactiva no se guarda en caché", async () => {
    const c = ctx.cookie(99, "d");
    expect(await ctx.perfil(c)).toBe(401);
    expect(await ctx.perfil(c)).toBe(401);
    expect(ctx.prisma.usuario.findFirst).toHaveBeenCalledTimes(2);
  });

  test("si la consulta de revocación falla, la sesión se rechaza", async () => {
    ctx.almacen.estaRevocada.mockRejectedValueOnce(new Error("Redis caído"));
    expect(await ctx.perfil(ctx.cookie(7, "e"))).toBe(401);
  });
});
