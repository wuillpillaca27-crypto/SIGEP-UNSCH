const express = require("express");
const { randomUUID } = require("node:crypto");
const { mkdir, readFile, writeFile } = require("node:fs/promises");
const { resolve, basename } = require("node:path");
const { crearNotificacion } = require("./solicitudes");
const modalidades = ["yape", "plin", "transferencia_bancaria", "caja_unsch"];
const estados = ["pendiente_pago", "pendiente_validacion", "en_revision", "aprobado", "observado", "rechazado", "anulado", "reembolsado"];
const camposConfig = { modalidad: true, habilitado: true, titular: true, telefono: true, alias: true, banco: true, numeroCuenta: true, cci: true, instrucciones: true, qrDisponible: true };
const seguroPago = { id: true, solicitudId: true, monto: true, modalidad: true, numeroOperacion: true, estado: true, comprobanteNombre: true, comprobanteMimeType: true, comprobanteBytes: true, creadoEn: true, actualizadoEn: true };
const tipoDetectado = (buf) => {
  if (!Buffer.isBuffer(buf)) return null;
  if (buf.subarray(0, 5).toString("ascii") === "%PDF-") return /%%EOF\s*$/.test(buf.subarray(-1024).toString("ascii")) ? "application/pdf" : null;
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return "image/png";
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf.at(-2) === 0xff && buf.at(-1) === 0xd9) return "image/jpeg";
  return null;
};
const disponible = (c) => Boolean(c?.habilitado && (c.modalidad === "yape" || c.modalidad === "plin" ? c.titular && (c.telefono || c.qrRuta) : c.modalidad === "transferencia_bancaria" ? c.titular && c.banco && c.numeroCuenta && c.cci : c.instrucciones));
const requisitosConfig = { yape: ["titular"], plin: ["titular"], transferencia_bancaria: ["titular", "banco", "numeroCuenta", "cci"], caja_unsch: ["instrucciones"] };
function registrarPagos(app, prisma, autenticar, directorio) {
  const router = express.Router(); app.use("/api", autenticar, router);
  const titularPago = async (db, pagoId, usuarioId) => db.pago.findFirst({ where: { id: pagoId, solicitud: { usuarioId } }, select: seguroPago });
  const crearEvento = async (db, pago, actorId, estadoAntes, estadoDespues, motivo, accion) => {
    await db.historialPago.create({ data: { pagoId: pago.id, responsableId: actorId, estadoAntes, estadoDespues, motivo } });
    await crearNotificacion(db, { usuarioId: pago.solicitud.usuarioId, solicitudId: pago.solicitudId, tipo: `pago_${estadoDespues}`, mensaje: `El pago de tu solicitud ${pago.solicitud.codigo} está ${estadoDespues.replaceAll("_", " ")}.${motivo ? ` Motivo: ${motivo}` : ""}` });
    await db.auditoria.create({ data: { usuarioId: actorId, accion, entidad: "pago", entidadId: pago.solicitudId, detalles: JSON.stringify({ pagoId: pago.id, estadoAntes, estadoDespues, motivo }) } });
  };
  router.get("/pagos/medios", async (_req, res) => {
    const configuraciones = await prisma.configuracionMedioPago.findMany();
    res.set("Cache-Control", "no-store"); return res.json(modalidades.map((modalidad) => { const c = configuraciones.find((x) => x.modalidad === modalidad); return { ...(c ? { ...c, qrRuta: undefined, qrDisponible: Boolean(c.qrRuta) } : { modalidad }), disponible: disponible(c), ...(disponible(c) ? {} : { mensaje: "no disponible" }) }; }));
  });
  router.get("/pagos/medios/:modalidad/qr", async (req, res) => {
    if (!modalidades.includes(req.params.modalidad) || !["estudiante", "tesoreria", "administrador"].includes(req.usuario.rol)) return res.sendStatus(404);
    const cfg = await prisma.configuracionMedioPago.findUnique({ where: { modalidad: req.params.modalidad } });
    if (!cfg?.qrRuta || !disponible(cfg)) return res.sendStatus(404);
    const ruta = resolve(directorio, basename(cfg.qrRuta)); const buf = await readFile(ruta);
    res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Type": tipoDetectado(buf) }); return res.send(buf);
  });
  router.put("/pagos/configuracion-medios/:modalidad/qr", express.raw({ type: ["image/jpeg", "image/png"], limit: "10mb" }), async (req, res) => {
    if (req.usuario.rol !== "administrador") return res.sendStatus(403);
    if (!modalidades.includes(req.params.modalidad) || !["image/jpeg", "image/png"].includes(tipoDetectado(req.body))) return res.status(415).json({ error: "El QR debe ser una imagen JPG o PNG válida" });
    const ruta = resolve(directorio, `medio-${req.params.modalidad}-${randomUUID()}`); await mkdir(directorio, { recursive: true }); await writeFile(ruta, req.body, { flag: "wx", mode: 0o600 });
    const cfg = await prisma.configuracionMedioPago.upsert({ where: { modalidad: req.params.modalidad }, create: { modalidad: req.params.modalidad, actualizadoPorId: req.usuario.id, qrRuta: ruta }, update: { actualizadoPorId: req.usuario.id, actualizadoEn: new Date(), qrRuta: ruta } });
    return res.json({ modalidad: cfg.modalidad, qrDisponible: true });
  });
  router.get("/pagos/configuracion-medios", async (req, res) => {
    if (!["administrador", "tesoreria"].includes(req.usuario.rol)) return res.sendStatus(403);
    const filas = await prisma.configuracionMedioPago.findMany({ orderBy: { modalidad: "asc" } });
    return res.json(modalidades.map((modalidad) => { const c = filas.find((x) => x.modalidad === modalidad); return { ...(c || { modalidad, habilitado: false }), qrRuta: undefined, qrDisponible: Boolean(c?.qrRuta), disponible: disponible(c) }; }));
  });
  router.put("/pagos/configuracion-medios/:modalidad", async (req, res) => {
    if (req.usuario.rol !== "administrador") return res.sendStatus(403);
    const { modalidad } = req.params; if (!modalidades.includes(modalidad)) return res.sendStatus(400);
    const campos = ["habilitado", "titular", "telefono", "alias", "banco", "numeroCuenta", "cci", "instrucciones"];
    const data = {}; for (const campo of campos) if (campo in (req.body || {})) data[campo] = req.body[campo];
    if (typeof data.habilitado !== "boolean" || Object.entries(data).some(([k,v]) => k !== "habilitado" && v !== null && (typeof v !== "string" || v.length > 2000))) return res.status(400).json({ error: "Configuración inválida" });
    const actual = await prisma.configuracionMedioPago.findUnique({ where: { modalidad } });
    const merged = { ...(actual || {}), ...data, modalidad };
    if (data.habilitado && !requisitosConfig[modalidad].every((k) => typeof merged[k] === "string" && merged[k].trim())) return res.status(422).json({ error: "Completa los datos oficiales requeridos" });
    const saved = await prisma.configuracionMedioPago.upsert({ where: { modalidad }, create: { ...data, modalidad, actualizadoPorId: req.usuario.id }, update: { ...data, actualizadoPorId: req.usuario.id, actualizadoEn: new Date() } });
    return res.json({ ...saved, qrRuta: undefined });
  });
  router.get("/solicitudes/:solicitudId/pagos", async (req,res) => {
    const id = Number(req.params.solicitudId); const sol = await prisma.solicitud.findFirst({ where: { id, usuarioId: req.usuario.id }, select: { id: true } });
    if (!sol) return res.sendStatus(404);
    return res.json(await prisma.pago.findMany({ where: { solicitudId: id }, select: { ...seguroPago, historial: { select: { estadoAntes: true, estadoDespues: true, motivo: true, creadoEn: true }, orderBy: { creadoEn: "asc" } } }, orderBy: { creadoEn: "desc" } }));
  });
  router.get("/solicitudes/:solicitudId/pagos/configuracion", async (req, res) => {
    const id = Number(req.params.solicitudId);
    const solicitud = await prisma.solicitud.findFirst({ where: { id, usuarioId: req.usuario.id }, select: { id: true, programaId: true, tipoTramite: true, configuracionTramiteId: true, programa: { select: { nombre: true } } } });
    if (!solicitud) return res.sendStatus(404);
    const configuracion = solicitud.configuracionTramiteId
      ? await prisma.configuracionTramite.findUnique({ where: { id: solicitud.configuracionTramiteId }, select: { monto: true } })
      : await prisma.configuracionTramite.findFirst({ where: { programaId: solicitud.programaId, tipoTramite: solicitud.tipoTramite }, select: { monto: true } });
    const monto = configuracion?.monto ?? null;
    const nombreTramite = solicitud.configuracionTramiteId
      ? (await prisma.configuracionTramite.findUnique({ where: { id: solicitud.configuracionTramiteId }, select: { nombre: true } }))?.nombre
      : null;
    return res.json({ requerido: monto !== null, monto: monto === null ? null : String(monto), nombreTramite: nombreTramite ?? solicitud.tipoTramite.replaceAll("_", " "), programa: solicitud.programa.nombre });
  });
  router.post("/solicitudes/:solicitudId/pagos", async (req,res) => {
    if (req.usuario.rol !== "estudiante") return res.sendStatus(403);
    if (req.body && Object.keys(req.body).length) return res.status(422).json({ error: "El monto y demás campos del pago los determina el servidor" });
    const id = Number(req.params.solicitudId); const sol = await prisma.solicitud.findFirst({ where: { id, usuarioId: req.usuario.id, estado: "borrador" }, include: { configuracionTramite: true } });
    const configuracion = sol?.configuracionTramite ?? (sol ? await prisma.configuracionTramite.findFirst({ where: { programaId: sol.programaId, tipoTramite: sol.tipoTramite } }) : null);
    const monto = configuracion?.monto;
    if (!sol) return res.sendStatus(404); if (!monto || Number(monto) <= 0) return res.status(422).json({ error: "El trámite no tiene un monto oficial configurado" });
    try { const pago = await prisma.$transaction(async (db) => { const p = await db.pago.create({ data: { solicitudId: id, monto } }); await crearEvento(db, { ...p, solicitud: sol }, req.usuario.id, null, p.estado, null, "crear_pago"); return p; }); return res.status(201).json({ ...pago, monto: String(pago.monto) }); }
    catch (e) { if (e.code === "P2002" || e.code === "P2034") return res.status(409).json({ error: "Ya existe un intento de pago vigente" }); throw e; }
  });
  router.patch("/pagos/:pagoId/operacion", async (req,res) => {
    const id = Number(req.params.pagoId), modalidad = req.body?.modalidad, numeroOperacion = req.body?.numeroOperacion;
    if (!modalidades.includes(modalidad) || typeof numeroOperacion !== "string" || numeroOperacion.trim().length < 1 || numeroOperacion.length > 100) return res.sendStatus(400);
    const p = await titularPago(prisma,id,req.usuario.id); if (!p) return res.sendStatus(404); if (req.usuario.rol !== "estudiante") return res.sendStatus(403);
    if (!["pendiente_pago","observado"].includes(p.estado)) return res.status(409).json({ error: "El pago ya no se puede editar" });
    const cfg = await prisma.configuracionMedioPago.findUnique({ where: { modalidad } }); if (!disponible(cfg)) return res.status(422).json({ error: "El medio de pago no está disponible" });
    try { const actualizado = await prisma.$transaction(async (db) => { const u = await db.pago.update({ where: { id }, data: { modalidad, numeroOperacion: numeroOperacion.trim() }, include: { solicitud: true } }); await crearEvento(db, u, req.usuario.id, p.estado, p.estado, null, "registrar_operacion"); return u; }); return res.json({ ...actualizado, comprobanteRuta: undefined }); }
    catch(e) { if(e.code === "P2002") return res.status(409).json({ error: "El número de operación ya está registrado para esta modalidad" }); throw e; }
  });
  router.put("/pagos/:pagoId/comprobante", express.raw({ type: ["application/pdf","image/jpeg","image/png"], limit: "10mb" }), async (req,res) => {
    const id=Number(req.params.pagoId), p=await titularPago(prisma,id,req.usuario.id); if(!p) return res.sendStatus(404); if(req.usuario.rol!=="estudiante") return res.sendStatus(403);
    const mime=tipoDetectado(req.body); if(!mime || mime!==req.get("content-type") || req.body.length>10*1024*1024) return res.status(415).json({error:"Adjunta PDF, JPG o PNG válido de hasta 10 MB"});
    if(!["pendiente_pago","observado"].includes(p.estado)) return res.status(409).json({error:"El pago ya no se puede editar"});
    const original = String(req.get("x-file-name") || "comprobante").replace(/[\\/\0]/g, "_").slice(0,160); const ruta=resolve(directorio,`pago-${randomUUID()}`); await mkdir(directorio,{recursive:true}); await writeFile(ruta,req.body,{flag:"wx",mode:0o600});
    const actual=await prisma.pago.findUnique({where:{id},select:{numeroOperacion:true,estado:true}}); const estado=actual?.numeroOperacion ? "pendiente_validacion" : actual.estado;
    const result=await prisma.$transaction(async(db)=>{ const u=await db.pago.update({where:{id},data:{comprobanteRuta:ruta,comprobanteNombre:original,comprobanteMimeType:mime,comprobanteBytes:req.body.length,estado},include:{solicitud:true}}); await crearEvento(db,u,req.usuario.id,actual.estado,estado,null,"enviar_pago"); return u; });
    return res.json({ ...result, comprobanteRuta: undefined });
  });
  router.get("/pagos/:pagoId/comprobante", async(req,res)=>{ const id=Number(req.params.pagoId); const p=await prisma.pago.findUnique({where:{id},include:{solicitud:true}}); if(!p || !(p.solicitud.usuarioId===req.usuario.id || (req.usuario.rol==="tesoreria" && p.solicitud.usuarioId!==req.usuario.id))) return res.sendStatus(404); if(!p.comprobanteRuta) return res.sendStatus(404); const buf=await readFile(resolve(directorio,basename(p.comprobanteRuta))); res.set({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Type":p.comprobanteMimeType,"Content-Disposition":`inline; filename="${encodeURIComponent(p.comprobanteNombre||"comprobante")}"`}); return res.send(buf); });
  const tesoreria=express.Router(); tesoreria.use((req,res,next)=>req.usuario.rol==="tesoreria"?next():res.sendStatus(403)); app.use("/api/tesoreria/pagos",tesoreria);
  tesoreria.get("/", async(req,res)=>{ const pagina=Math.max(1,Number(req.query.pagina)||1), limite=Math.min(100,Math.max(1,Number(req.query.limite)||25)), buscar=String(req.query.buscar||"").trim(); const desde=Number.isFinite(Date.parse(String(req.query.desde||"")))?new Date(String(req.query.desde)):undefined, hasta=Number.isFinite(Date.parse(String(req.query.hasta||"")))?new Date(String(req.query.hasta)):undefined; const where={...(req.query.estado&&estados.includes(req.query.estado)?{estado:req.query.estado}:{}),...(req.query.modalidad&&modalidades.includes(req.query.modalidad)?{modalidad:req.query.modalidad}:{}),...((desde||hasta)?{creadoEn:{...(desde?{gte:desde}:{}),...(hasta?{lte:hasta}:{})}}:{}),...(buscar?{OR:[{numeroOperacion:{contains:buscar,mode:"insensitive"}},{solicitud:{codigo:{contains:buscar,mode:"insensitive"}}},{solicitud:{programa:{nombre:{contains:buscar,mode:"insensitive"}}}},{solicitud:{usuario:{dni:{contains:buscar}}}},{solicitud:{usuario:{nombres:{contains:buscar,mode:"insensitive"}}}},{solicitud:{usuario:{apellidos:{contains:buscar,mode:"insensitive"}}}}]}:{})}; const [datos,total]=await Promise.all([prisma.pago.findMany({where,skip:(pagina-1)*limite,take:limite,orderBy:{creadoEn:"desc"},select:{...seguroPago,solicitud:{select:{codigo:true,tipoTramite:true,usuario:{select:{dni:true,nombres:true,apellidos:true}}}}}}),prisma.pago.count({where})]); return res.json({datos,pagina,limite,total}); });
  tesoreria.get("/reporte", async (req, res) => {
    const pagina = Number(req.query.pagina ?? 1), limite = Number(req.query.limite ?? 25);
    if (!Number.isInteger(pagina) || pagina < 1 || !Number.isInteger(limite) || limite < 1 || limite > 100) return res.status(400).json({ error: "Paginación inválida" });
    const fecha = (valor, fin) => {
      if (valor === undefined || valor === "") return undefined;
      if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
      const d = new Date(`${valor}T${fin ? "23:59:59.999" : "00:00:00.000"}Z`);
      return Number.isNaN(d.valueOf()) || d.toISOString().slice(0, 10) !== valor ? null : d;
    };
    const desde = fecha(req.query.desde, false), hasta = fecha(req.query.hasta, true);
    if (desde === null || hasta === null || (desde && hasta && desde > hasta)) return res.status(400).json({ error: "Periodo inválido" });
    if (req.query.estado && !estados.includes(req.query.estado)) return res.status(400).json({ error: "Estado inválido" });
    if (req.query.modalidad && !modalidades.includes(req.query.modalidad)) return res.status(400).json({ error: "Modalidad inválida" });
    const where = {
      ...(req.query.estado ? { estado: req.query.estado } : {}),
      ...(req.query.modalidad ? { modalidad: req.query.modalidad } : {}),
      ...((desde || hasta) ? { creadoEn: { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) } } : {}),
    };
    const by = ["estado", "modalidad"];
    const [grupos, todos] = await Promise.all([
      prisma.pago.groupBy({ by, where, orderBy: [{ estado: "asc" }, { modalidad: "asc" }], skip: (pagina - 1) * limite, take: limite, _count: { _all: true }, _sum: { monto: true } }),
      prisma.pago.groupBy({ by, where }),
    ]);
    return res.json({ datos: grupos.map((x) => ({ estado: x.estado, modalidad: x.modalidad, cantidad: x._count._all, montoRecaudado: x.estado === "aprobado" ? String(x._sum.monto || 0) : "0" })), pagina, limite, total: todos.length });
  });
  tesoreria.get("/:id",async(req,res)=>{ const p=await prisma.pago.findUnique({where:{id:Number(req.params.id)},include:{solicitud:{include:{usuario:{select:{dni:true,nombres:true,apellidos:true}},programa:{select:{nombre:true}}}},historial:{include:{responsable:{select:{nombres:true,apellidos:true,rol:true}}},orderBy:{creadoEn:"asc"}}}}); if(!p||p.solicitud.usuarioId===req.usuario.id)return res.sendStatus(404); return res.json({...p,comprobanteRuta:undefined}); });
  tesoreria.patch("/:id/estado",async(req,res)=>{ const {estado,motivo}=req.body||{}; if(!["en_revision","aprobado","observado","rechazado","anulado","reembolsado"].includes(estado)||(( ["observado","rechazado","anulado","reembolsado"].includes(estado))&&(!motivo||typeof motivo!=="string"||motivo.trim().length>2000)))return res.sendStatus(400); const resultado=await prisma.$transaction(async(db)=>{ const p=await db.pago.findUnique({where:{id:Number(req.params.id)},include:{solicitud:true}}); if(!p||p.solicitud.usuarioId===req.usuario.id)return null; const permitidas={pendiente_validacion:["en_revision"],en_revision:["aprobado","observado","rechazado","anulado"],pendiente_pago:["anulado"],aprobado:["reembolsado"]}; if(!permitidas[p.estado]?.includes(estado))return {error:"Transición inválida"}; if(estado==="aprobado"){const other=await db.pago.findFirst({where:{solicitudId:p.solicitudId,estado:"aprobado",NOT:{id:p.id}},select:{id:true}});if(other)return {error:"La solicitud ya tiene un pago aprobado"};} const u=await db.pago.update({where:{id:p.id},data:{estado}}); const event={...u,solicitud:p.solicitud}; await crearEvento(db,event,req.usuario.id,p.estado,estado,motivo?.trim()||null,`pago_${estado}`); return u; }); if(!resultado)return res.sendStatus(404); if(resultado.error)return res.status(409).json({error:resultado.error}); return res.json(resultado); });
}
module.exports={registrarPagos,tipoDetectado,disponible};
