import Link from "next/link";
import { Suspense } from "react";
import Asistente from "../../../grados-titulos/iniciar-solicitud/asistente";
import styles from "../../../grados-titulos/orientacion.module.css";

type Props = { searchParams: Promise<{ solicitudId?: string | string[] }> };

export default function ContinuarSolicitud(props: Props) {
  return <Suspense fallback={<main className={styles.pagina}>Cargando solicitud…</main>}><Contenido {...props} /></Suspense>;
}

async function Contenido({ searchParams }: Props) {
  const { solicitudId } = await searchParams;
  const id = typeof solicitudId === "string" && /^[1-9]\d{0,8}$/.test(solicitudId) ? Number(solicitudId) : undefined;
  return (
    <main className={styles.pagina}>
      <nav className={styles.ruta} aria-label="Ruta de navegación">
        <Link href="/mis-tramites">Mis Trámites</Link><span aria-hidden="true">/</span>
        <Link href="/mis-tramites/solicitudes">Mis solicitudes</Link><span aria-hidden="true">/</span>
        <span aria-current="page">Continuar solicitud</span>
      </nav>
      <header className={styles.hero}>
        <h1>Continuar solicitud</h1>
        <p>Adjunta los requisitos, revisa el pago y presenta tu solicitud.</p>
      </header>
      {id ? <Asistente key={id} solicitudInicial={id} />
        : <p role="alert">Elige un borrador desde <Link href="/mis-tramites/solicitudes">Mis solicitudes</Link>.</p>}
    </main>
  );
}
