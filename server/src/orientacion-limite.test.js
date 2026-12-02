const { once } = require("node:events");
const express = require("express");
const { crearMemoria } = require("./almacen-efimero");
const { registrarOrientacion } = require("./orientacion");

// Prisma mínimo: la consulta se registra sin base de datos.
const prismaFalso = { consultaOrientacion: { create: async () => ({ codigo: "ORI-PRUEBA", creadoEn: new Date(0) }) } };
const negar = (_req, res) => res.status(401).json({});

async function levantar(almacen) {
  const app = express();
  app.use(express.json());
  registrarOrientacion(app, prismaFalso, negar, almacen);
  const servidor = app.listen(0, "127.0.0.1");
  await once(servidor, "listening");
  return { servidor, url: `http://127.0.0.1:${servidor.address().port}/api/orientacion` };
}

const consulta = { nombres: "Persona Prueba", correo: "persona@prueba.test", asunto: "Asunto", descripcion: "Descripción" };
const enviar = (url) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(consulta) });

describe("límite de orientación compartido entre instancias (spec 031, RF-014)", () => {
  test("dos instancias con el mismo almacén admiten 20 envíos por IP en total, no 20 cada una", async () => {
    const almacen = crearMemoria();
    const [a, b] = [await levantar(almacen), await levantar(almacen)];
    try {
      const estados = [];
      for (let i = 0; i < 21; i += 1) estados.push((await enviar(i % 2 ? b.url : a.url)).status);
      expect(estados.slice(0, 20).every((estado) => estado !== 429)).toBe(true);
      expect(estados[20]).toBe(429);
    } finally {
      a.servidor.close();
      b.servidor.close();
    }
  });

  test("sin almacén explícito conserva el límite de 20 por proceso", async () => {
    const a = await levantar(undefined);
    try {
      const estados = [];
      for (let i = 0; i < 21; i += 1) estados.push((await enviar(a.url)).status);
      expect(estados.filter((estado) => estado === 429)).toHaveLength(1);
      expect(estados[20]).toBe(429);
    } finally {
      a.servidor.close();
    }
  });
});
