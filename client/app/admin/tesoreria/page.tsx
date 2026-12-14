"use client";

import { useCallback, useEffect, useState } from "react";
import Boton from "../../components/ui/Boton";
import Campo from "../../components/ui/Campo";
import Paginacion from "../../components/ui/Paginacion";
import Tabla from "../../components/ui/Tabla";
import { API_URL } from "../../lib/constants";
import { textoEstadoPago } from "../../mis-tramites/estado-pago";

type PagoFila = { id: number; solicitudId: number; monto: string; modalidad: string | null; numeroOperacion: string | null; estado: string; comprobanteNombre: string | null; solicitud?: { codigo: string; tipoTramite: string; usuario: { dni: string; nombres: string; apellidos: string } } };
type ReporteFila = { id: number; estado: string; modalidad: string; cantidad: number; montoRecaudado: string };
type Respuesta<T> = { datos: T[]; total: number; pagina: number; limite: number };
const modalidades = ["yape", "plin", "transferencia_bancaria", "caja_unsch"];
const estados = ["pendiente_validacion", "en_revision", "aprobado", "observado", "rechazado", "anulado", "reembolsado"];
const opciones = { credentials: "same-origin" as RequestCredentials };

export default function TesoreriaPage() {
  const [lista, setLista] = useState<Respuesta<PagoFila>>({ datos: [], total: 0, pagina: 1, limite: 25 });
  const [reporte, setReporte] = useState<Respuesta<ReporteFila>>({ datos: [], total: 0, pagina: 1, limite: 25 });
  const [estado, setEstado] = useState(""); const [modalidad, setModalidad] = useState("");
  const [desde, setDesde] = useState(""); const [hasta, setHasta] = useState("");
  const [pagina, setPagina] = useState(1); const [paginaReporte, setPaginaReporte] = useState(1);
  const [buscar, setBuscar] = useState(""); const [mensaje, setMensaje] = useState("");
  const cargar = useCallback(async () => {
    setMensaje("Cargando pagos y reporte");
    try {
      const construirQuery = (p: number) => new URLSearchParams({ pagina: String(p), limite: "25", ...(estado ? { estado } : {}), ...(modalidad ? { modalidad } : {}), ...(desde ? { desde } : {}), ...(hasta ? { hasta } : {}) });
      const filtros = construirQuery(pagina);
      if (buscar) filtros.set("buscar", buscar);
      const [r, rr] = await Promise.all([fetch(`${API_URL}/tesoreria/pagos?${filtros}`, opciones), fetch(`${API_URL}/tesoreria/pagos/reporte?${construirQuery(paginaReporte)}`, opciones)]);
      if (!r.ok || !rr.ok) throw new Error("No se pudo cargar la información de Tesorería");
      setLista(await r.json()); setReporte(await rr.json()); setMensaje("Información actualizada");
    } catch (e) { setMensaje(e instanceof Error ? e.message : "Error al cargar"); }
  }, [estado, modalidad, desde, hasta, pagina, paginaReporte, buscar]);
  useEffect(() => { void Promise.resolve().then(cargar); }, [cargar]);
  async function decidir(id: number, nuevoEstado: string) {
    const motivo = ["observado", "rechazado", "anulado", "reembolsado"].includes(nuevoEstado) ? window.prompt("Motivo de la decisión") : null;
    if (motivo === null && ["observado", "rechazado", "anulado", "reembolsado"].includes(nuevoEstado)) return;
    const r = await fetch(`${API_URL}/tesoreria/pagos/${id}/estado`, { ...opciones, method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ estado: nuevoEstado, motivo }) });
    setMensaje(r.ok ? `Pago ${nuevoEstado.replaceAll("_", " ")}` : "No se pudo actualizar el pago"); await cargar();
  }
  const columnas = [
    { clave: "codigo", encabezado: "Solicitud", render: (p: PagoFila) => p.solicitud?.codigo ?? p.solicitudId },
    { clave: "estudiante", encabezado: "Estudiante", render: (p: PagoFila) => `${p.solicitud?.usuario.nombres ?? ""} ${p.solicitud?.usuario.apellidos ?? ""} (${p.solicitud?.usuario.dni ?? ""})` },
    { clave: "monto", encabezado: "Monto", render: (p: PagoFila) => `S/ ${p.monto}` },
    { clave: "estado", encabezado: "Estado", render: (p: PagoFila) => textoEstadoPago(p.estado) }, { clave: "operacion", encabezado: "Operación", render: (p: PagoFila) => p.numeroOperacion ?? "—" },
    { clave: "acciones", encabezado: "Acciones", render: (p: PagoFila) => <div className="acciones-tabla">{p.comprobanteNombre && <a href={`${API_URL}/pagos/${p.id}/comprobante`} target="_blank" rel="noreferrer">Ver comprobante</a>}{p.estado === "pendiente_validacion" && <Boton type="button" onClick={() => void decidir(p.id, "en_revision")}>Iniciar revisión</Boton>}{p.estado === "en_revision" && <><Boton type="button" onClick={() => void decidir(p.id, "aprobado")}>Aprobar</Boton><Boton type="button" onClick={() => void decidir(p.id, "observado")}>Observar</Boton><Boton type="button" onClick={() => void decidir(p.id, "rechazado")}>Rechazar</Boton></>}</div> },
  ];
  const columnasReporte = [
    { clave: "estado", encabezado: "Estado" }, { clave: "modalidad", encabezado: "Modalidad" },
    { clave: "cantidad", encabezado: "Pagos" }, { clave: "montoRecaudado", encabezado: "Monto registrado", render: (x: ReporteFila) => `S/ ${x.montoRecaudado}` },
  ];
  return <main className="admin-content"><h1>Tesorería · pagos</h1><p role="status" aria-live="polite">{mensaje}</p>
    <section className="panel" aria-labelledby="filtros-pagos"><h2 id="filtros-pagos">Buscar y filtrar</h2><div className="form-grid">
      <Campo id="buscar-pagos" label="Buscar estudiante, trámite u operación" value={buscar} onChange={(e) => { setBuscar(e.target.value); setPagina(1); }} />
      <label>Estado<select aria-label="Filtrar por estado" value={estado} onChange={(e) => { setEstado(e.target.value); setPagina(1); }}><option value="">Todos</option>{estados.map((x) => <option key={x} value={x}>{x.replaceAll("_", " ")}</option>)}</select></label>
      <label>Modalidad<select aria-label="Filtrar por modalidad" value={modalidad} onChange={(e) => { setModalidad(e.target.value); setPagina(1); }}><option value="">Todas</option>{modalidades.map((x) => <option key={x} value={x}>{x.replaceAll("_", " ")}</option>)}</select></label>
      <label>Desde<input type="date" value={desde} onChange={(e) => { setDesde(e.target.value); setPagina(1); setPaginaReporte(1); }} /></label>
      <label>Hasta<input type="date" value={hasta} onChange={(e) => { setHasta(e.target.value); setPagina(1); setPaginaReporte(1); }} /></label>
    </div><Boton type="button" onClick={() => void cargar()}>Actualizar</Boton></section>
    <section className="panel" aria-labelledby="lista-pagos"><h2 id="lista-pagos">Pagos ({lista.total})</h2><Tabla columnas={columnas} datos={lista.datos} etiqueta="Pagos para revisión" sinDatos="No hay pagos que coincidan con los filtros"/><Paginacion paginaActual={pagina} total={lista.total} porPagina={lista.limite} onChange={setPagina}/></section>
    <section className="panel" aria-labelledby="reporte-pagos"><h2 id="reporte-pagos">Reporte por periodo, estado y modalidad</h2><Tabla columnas={columnasReporte} datos={reporte.datos.map((x, i) => ({ ...x, id: i + 1 }))} etiqueta="Reporte de pagos" sinDatos="No hay resultados para el periodo"/><Paginacion paginaActual={paginaReporte} total={reporte.total} porPagina={reporte.limite} onChange={setPaginaReporte}/></section>
  </main>;
}
