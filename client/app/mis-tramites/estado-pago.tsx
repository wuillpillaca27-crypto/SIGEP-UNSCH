import Link from "next/link";
import type { Solicitud } from "../grados-titulos/solicitudes-api";

const estados: Record<string, { texto: string; clase: string }> = {
  pendiente_pago: { texto: "Pendiente de pago", clase: "badge-pendiente" },
  pendiente_validacion: { texto: "Pendiente de validación", clase: "badge-revision" },
  en_revision: { texto: "En revisión de Tesorería", clase: "badge-revision" },
  observado: { texto: "Observado", clase: "badge-observado" },
  aprobado: { texto: "Aprobado", clase: "badge-aprobado" },
  rechazado: { texto: "Rechazado", clase: "badge-rechazado" },
  anulado: { texto: "Anulado", clase: "badge-rechazado" },
  reembolsado: { texto: "Reembolsado", clase: "badge-pendiente" },
};

export const textoEstadoPago = (estado: string) => estados[estado]?.texto ?? estado.replaceAll("_", " ");

// Estados en los que la persona todavía tiene que pagar: sin intento enviado o con un intento cerrado sin aprobar.
const porPagar = ["pendiente_pago", "rechazado", "anulado"];

// Sin pago registrado, solo un borrador puede iniciar uno (misma regla del servidor).
export const requierePago = (solicitud: Solicitud) => solicitud.configuracionTramite?.monto != null &&
  (solicitud.estado === "borrador" || Boolean(solicitud.pagos?.length));

export default function EstadoPago({ solicitud }: { solicitud: Solicitud }) {
  if (!requierePago(solicitud)) return null;
  const pago = solicitud.pagos?.[0];
  const estado = pago?.estado ?? "pendiente_pago";
  const pagar = solicitud.estado === "borrador" && porPagar.includes(estado);
  const nombre = solicitud.configuracionTramite?.nombre ?? solicitud.codigo;
  return <span>
    Pago: <span className={`badge ${estados[estado]?.clase ?? "badge-pendiente"}`}>{textoEstadoPago(estado)}</span>{" "}
    <Link href={`/mis-tramites/pagos?solicitudId=${solicitud.id}`}
      aria-label={`${pagar ? "Pagar" : "Ver pago"}: ${nombre} · ${solicitud.programa.nombre}`}>{pagar ? "Pagar" : "Ver pago"}</Link>
  </span>;
}
