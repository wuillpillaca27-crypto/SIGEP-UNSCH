const { tipoPorPrograma, configuracionHabilitada } = require("./solicitudes");
const { facultadesDemostracion, programasVisibles, requisitosVisibles } = require("./datos-demostracion");
const { crearCacheConsultas } = require("./cache-consultas");

const tipos = new Map(Object.entries(tipoPorPrograma).map(([programa, tramite]) => [tramite, programa]));

function leerFormatos(formatos) {
  if (!Array.isArray(formatos) || formatos.length > 20) throw new Error("Lista de formatos oficiales inválida.");
  return formatos.map((formato) => {
    const { nombre, url } = formato ?? {};
    const enlace = typeof url === "string" && url.length <= 2000 ? URL.parse(url) : null;
    if (typeof nombre !== "string" || !nombre.trim() || nombre.length > 160 ||
        enlace?.protocol !== "https:" || enlace.username || enlace.password) {
      throw new Error("Cada formato oficial requiere un nombre y una URL HTTPS válida.");
    }
    return { nombre: nombre.trim(), url: enlace.href };
  });
}

function leerNormativa(texto) {
  const registros = JSON.parse(texto.replace(/^\uFEFF/, ""));
  if (!Array.isArray(registros)) throw new Error("Se esperaba una lista de registros normativos.");
  const resultado = new Map();
  for (const entrada of registros) {
    const { tramite, programaId, fuente, costos, plazos, procedimiento, observaciones, formatos } = entrada ?? {};
    const datos = { fuente, costos, plazos, procedimiento, observaciones };
    const clave = `${tramite}/${programaId}`;
    if (!tipos.has(tramite) || !Number.isSafeInteger(programaId) || programaId < 1 ||
        typeof fuente !== "string" || !fuente.trim() || resultado.has(clave) ||
        Object.values(datos).some((valor) => valor !== undefined && (typeof valor !== "string" || !valor.trim() || valor.length > 2000))) {
      throw new Error("Hay un registro normativo inválido o duplicado.");
    }
    resultado.set(clave, { ...datos, ...(formatos === undefined ? {} : { formatos: leerFormatos(formatos) }) });
  }
  return resultado;
}

// cache: catálogo público en Redis (spec 031); sin caché configurada se consulta siempre la base.
function registrarCatalogo(app, prisma, normativa = new Map(), cache = crearCacheConsultas()) {
  app.get("/api/catalogo-grados/:tramite", async (req, res) => {
    const tipo = tipos.get(req.params.tramite);
    if (!tipo) return res.status(404).json({ error: "Trámite desconocido" });

    const datos = await cache.obtener(`catalogo:${req.params.tramite}`, () => prisma.programa.findMany({
      where: { activo: true, tipo, ...programasVisibles(), ...configuracionHabilitada(tipoPorPrograma[tipo]) },
      select: { id: true, nombre: true },
      orderBy: [{ nombre: "asc" }, { id: "asc" }],
    }));
    return res.json({ datos });
  });

  app.get("/api/catalogo-grados/:tramite/:programaId", async (req, res) => {
    const tipoTramite = req.params.tramite;
    const tipo = tipos.get(tipoTramite);
    const id = Number(req.params.programaId);
    if (!tipo || !/^[1-9]\d*$/.test(req.params.programaId) || !Number.isSafeInteger(id)) {
      return res.status(404).json({ error: "Programa desconocido" });
    }

    const programa = await cache.obtener(`catalogo:${tipoTramite}:${id}`, () => prisma.programa.findFirst({
      where: { id, tipo, activo: true, ...programasVisibles(), ...configuracionHabilitada(tipoTramite) },
      select: {
        facultad: true,
        configuracionTramite: { where: { habilitado: true, tipoTramite }, orderBy: { id: "asc" }, take: 1,
          select: { id: true, fuente: true, costos: true, plazos: true, procedimiento: true,
            plantillasRequisito: { where: { activo: true, ...requisitosVisibles() },
              select: { id: true, nombre: true, descripcion: true, tipo: true, obligatorio: true, versionNorm: true },
              orderBy: [{ orden: "asc" }, { id: "asc" }] } } },
      },
    }));
    if (!programa) return res.status(404).json({ error: "Programa desconocido" });
    if (facultadesDemostracion.includes(programa.facultad)) {
      return res.json({ requisitos: programa.configuracionTramite[0]?.plantillasRequisito ?? [], demostracion: true });
    }
    const registro = normativa.get(`${tipoTramite}/${id}`);
    const configuracionTramite = programa.configuracionTramite[0];
    const condiciones = configuracionTramite?.fuente ? configuracionTramite : registro;
    return res.json({
      requisitos: configuracionTramite?.plantillasRequisito ?? [],
      ...condiciones,
      ...(registro?.formatos?.length && { formatos: registro.formatos, fuenteFormatos: registro.fuente }),
    });
  });
}

module.exports = { leerNormativa, registrarCatalogo };
