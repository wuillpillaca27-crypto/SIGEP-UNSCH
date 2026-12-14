"use client";

import { useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Boton from "../components/ui/Boton";
import { PerfilEstudiante } from "../mis-tramites/sesion";
import { solicitudes, type OpcionCatalogo } from "../grados-titulos/solicitudes-api";
import styles from "./tramitar-y-pagar.module.css";

const etiquetas: Record<string, string> = {
  grado_maestro: "Grado de Maestro", grado_doctor: "Grado de Doctor",
  titulo_segunda_especialidad: "Título de Segunda Especialidad", certificado_diplomado: "Diplomado",
  certificacion_modulos: "Certificación por módulos", constancia: "Constancia", certificado: "Certificado",
  duplicado: "Duplicado", otro: "Otro trámite",
};
const dinero = (valor: string | number) => new Intl.NumberFormat("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(valor));

export default function CatalogoTramites() {
  const perfil = useContext(PerfilEstudiante);
  const router = useRouter();
  const [opciones, setOpciones] = useState<OpcionCatalogo[]>();
  const [busqueda, setBusqueda] = useState("");
  const [tipo, setTipo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState<number | null>(null);

  useEffect(() => {
    let vigente = true;
    solicitudes.catalogo().then((r) => {
      if (!vigente) return;
      if (r.ok) setOpciones(r.datos?.datos ?? []);
      else setError(r.error ?? "No se pudo consultar el catálogo.");
    });
    return () => { vigente = false; };
  }, []);

  const tipos = useMemo(() => [...new Set((opciones ?? []).map((item) => item.tipoTramite))].sort(), [opciones]);
  const visibles = (opciones ?? []).filter((item) => item.nombre.toLocaleLowerCase("es-PE").includes(busqueda.trim().toLocaleLowerCase("es-PE")) && (!tipo || item.tipoTramite === tipo));
  async function tramitar(opcion: OpcionCatalogo) {
    setOcupado(opcion.configuracionTramiteId); setError("");
    const r = await solicitudes.crear(opcion.tipoTramite, opcion.programa.id, opcion.configuracionTramiteId);
    setOcupado(null);
    if (!r.ok || !r.datos) { setError(r.error ?? "No se pudo iniciar el trámite."); return; }
    router.push(opcion.monto === null ? "/mis-tramites/solicitudes" : `/mis-tramites/pagos?solicitudId=${r.datos.id}`);
  }

  return <main className={styles.pagina}>
    <header className={styles.cabecera}><p className={styles.eyebrow}>ESCUELA DE POSGRADO · UNSCH</p><h1 className="serif">Tramitar y pagar</h1><p>Opciones disponibles para tus programas académicos{perfil ? `, ${perfil.nombres}` : ""}.</p></header>
    <section className={styles.catalogo} aria-labelledby="titulo-catalogo">
      <h2 id="titulo-catalogo">Catálogo de trámites</h2>
      <div className={styles.filtros}>
        <label>Buscar por nombre<input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Ej. constancia" /></label>
        <label>Filtrar por tipo<select value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">Todos los tipos</option>{tipos.map((valor) => <option value={valor} key={valor}>{etiquetas[valor] ?? valor}</option>)}</select></label>
        {(busqueda || tipo) && <button type="button" className={styles.limpiar} onClick={() => { setBusqueda(""); setTipo(""); }}>Limpiar filtros</button>}
      </div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {!error && !opciones && <p role="status">Consultando los trámites de tus programas…</p>}
      {!error && opciones?.length === 0 && <p role="status">No hay trámites publicados para tus matrículas activas.</p>}
      {opciones && opciones.length > 0 && visibles.length === 0 && <p role="status">No se encontraron trámites. Cambia o limpia la búsqueda y el filtro.</p>}
      <div className={styles.tarjetas}>{visibles.map((item) => <article className={styles.tarjeta} key={item.configuracionTramiteId}>
        <div><span className={styles.tipo}>{etiquetas[item.tipoTramite] ?? item.tipoTramite}</span><h3>{item.nombre}</h3><p className={styles.programa}>{item.programa.nombre}</p></div>
        {item.descripcion && <p>{item.descripcion}</p>}
        <div className={styles.detalle}><div><strong>Requisitos</strong>{item.requisitos.length ? <ul>{item.requisitos.map((r) => <li key={r.id}>{r.nombre}{r.obligatorio ? " · Obligatorio" : " · Opcional"}</li>)}</ul> : <p>Requisitos no disponibles</p>}</div>
          <p><strong>Plazo:</strong> {item.plazo || "No disponible"}</p><p className={styles.monto}><strong>Monto oficial:</strong> {item.monto === null ? "Sin costo" : `S/ ${dinero(item.monto)}`}</p></div>
        <Boton type="button" cargando={ocupado === item.configuracionTramiteId} disabled={ocupado !== null} aria-label={`Tramitar ${item.nombre} · ${item.programa.nombre}`} onClick={() => void tramitar(item)}>Tramitar</Boton>
      </article>)}</div>
    </section>
  </main>;
}
