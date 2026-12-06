"use client";

import { useEffect, useState } from "react";
import { solicitudes, type Solicitud } from "../../grados-titulos/solicitudes-api";
import MediosPago from "../../components/MediosPago";

function solicitudDeQuery(): number | null {
  if (typeof window === "undefined") return null;
  const id = Number(new URLSearchParams(window.location.search).get("solicitudId"));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export default function PagosPage() {
  const [items, setItems] = useState<Solicitud[]>([]);
  const [seleccion] = useState<number | null>(solicitudDeQuery);
  useEffect(() => {
    void solicitudes.listar().then((respuesta) => setItems(respuesta.datos ?? []));
  }, []);
  const visibles = seleccion === null ? items : items.filter(({ id }) => id === seleccion);
  return <main className="content">
    <h1>Medios de pago</h1>
    {seleccion !== null && !visibles.length && <p role="status">No se encontró esa solicitud en tu cuenta.</p>}
    {visibles.map((solicitud) => <MediosPago key={solicitud.id} solicitudId={solicitud.id} />)}
  </main>;
}
