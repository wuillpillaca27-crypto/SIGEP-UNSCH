"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { solicitudes, type Solicitud } from "../../grados-titulos/solicitudes-api";
import MediosPago from "../../components/MediosPago";
import EstadoPago, { requierePago } from "../estado-pago";
import styles from "./pagos.module.css";

const enlaces = [
  { href: "/mis-tramites", label: "Inicio", icono: "inicio" },
  { href: "/mis-tramites/nueva-solicitud", label: "Nueva solicitud", icono: "nueva" },
  { href: "/mis-tramites/solicitudes", label: "Mis solicitudes", icono: "solicitudes" },
  { href: "/mis-tramites/pagos", label: "Medios de Pago", icono: "pagos" },
  { href: "/mis-tramites/expedientes", label: "Expedientes", icono: "expedientes" },
];

function IconoMenu({ nombre }: { nombre: string }) {
  const paths: Record<string, React.ReactNode> = {
    inicio: <><path d="m3 9 9-7 9 7"/><path d="M5 8v13h14V8M9 21v-8h6v8"/></>,
    nueva: <><path d="M12 5v14m-7-7h14"/><circle cx="12" cy="12" r="9"/></>,
    solicitudes: <><path d="M7 3h8l4 4v14H7z"/><path d="M15 3v5h5M10 13h6m-6 4h6"/></>,
    pagos: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-13 5h4"/></>,
    expedientes: <><path d="M3 6h7l2 2h9v11H3z"/><path d="M3 10h18"/></>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[nombre]}</g></svg>;
}

function ContenidoPagos() {
  const [items, setItems] = useState<Solicitud[]>();
  const [error, setError] = useState("");
  const id = Number(useSearchParams()?.get("solicitudId"));
  const seleccion = Number.isSafeInteger(id) && id > 0 ? id : null;
  useEffect(() => {
    let vigente = true;
    void solicitudes.listar().then((respuesta) => {
      if (!vigente) return;
      if (respuesta.datos) setItems(respuesta.datos);
      else setError(respuesta.error ?? "No se pudieron consultar tus solicitudes.");
    });
    return () => { vigente = false; };
  }, []);
  if (error) return <p role="alert" className={styles.sinSolicitud}>{error}</p>;
  if (!items) return <p role="status" className={styles.sinSolicitud}>Consultando tus solicitudes…</p>;
  if (seleccion !== null) return items.some((item) => item.id === seleccion)
    ? <MediosPago key={seleccion} solicitudId={seleccion} />
    : <p role="status" className={styles.sinSolicitud}>No se encontró esa solicitud en tu cuenta.</p>;
  const pagables = items.filter(requierePago);
  return <section className={styles.lista} aria-labelledby="titulo-pagos">
    <h1 id="titulo-pagos">Medios de Pago</h1>
    {pagables.length ? <>
      <p>Elige la solicitud que quieres pagar o consultar.</p>
      <ul>{pagables.map((item) => <li key={item.id}>
        <strong>{item.configuracionTramite?.nombre}</strong><span>{item.programa.nombre}</span><EstadoPago solicitud={item} />
      </li>)}</ul>
    </> : <p role="status">No tienes solicitudes con pago. <Link href="/tramitar-y-pagar">Consulta el catálogo de trámites</Link>.</p>}
  </section>;
}

export default function PagosPage() {
  return <div className={styles.shell}>
    <aside className={styles.sidebar} aria-label="Menú de Mis Trámites">
      <div className={styles.tituloMenu}><span className={styles.marcaMenu}><IconoMenu nombre="expedientes" /></span><div><strong>Mis Trámites</strong><span>Gestión de solicitudes</span></div></div>
      <nav className={styles.enlaces} aria-label="Secciones de Mis Trámites">
        {enlaces.map((enlace) => <Link key={enlace.href} href={enlace.href} className={`${styles.enlace} ${enlace.icono === "pagos" ? styles.activo : ""}`} aria-current={enlace.icono === "pagos" ? "page" : undefined}>
          <IconoMenu nombre={enlace.icono} /><span>{enlace.label}</span>
        </Link>)}
      </nav>
    </aside>
    <div className={styles.main}>
      <nav className={styles.migas} aria-label="Migas de pan">
        <Link href="/" aria-label="Inicio"><IconoMenu nombre="inicio" /></Link><span aria-hidden="true">/</span><Link href="/mis-tramites">Mis Trámites</Link><span aria-hidden="true">/</span><span aria-current="page">Medios de Pago</span>
      </nav>
      <main className={styles.contenido}>
        <Suspense fallback={<p role="status" className={styles.sinSolicitud}>Consultando tus solicitudes…</p>}><ContenidoPagos /></Suspense>
      </main>
    </div>
  </div>;
}
