import { API_URL } from "../lib/constants";

const opciones = { credentials: "same-origin" as RequestCredentials };

export async function consultarMediosPago() {
  const respuesta = await fetch(`${API_URL}/pagos/medios`, opciones);
  if (!respuesta.ok) throw new Error("No se pudieron consultar los medios de pago");
  return respuesta.json();
}

export async function consultarPagosSolicitud(solicitudId: number) {
  const respuesta = await fetch(`${API_URL}/solicitudes/${solicitudId}/pagos`, opciones);
  if (!respuesta.ok) throw new Error("No se pudieron consultar los pagos de la solicitud");
  return respuesta.json();
}

export async function crearPago(solicitudId: number) {
  const respuesta = await fetch(`${API_URL}/solicitudes/${solicitudId}/pagos`, {
    ...opciones, method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
  });
  const cuerpo = await respuesta.json();
  if (!respuesta.ok) throw new Error(cuerpo.error || "No se pudo crear el pago");
  return cuerpo;
}

export async function registrarOperacion(pagoId: number, modalidad: string, numeroOperacion: string) {
  const respuesta = await fetch(`${API_URL}/pagos/${pagoId}/operacion`, {
    ...opciones, method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ modalidad, numeroOperacion }),
  });
  const cuerpo = await respuesta.json();
  if (!respuesta.ok) throw new Error(cuerpo.error || "No se pudo registrar la operación");
  return cuerpo;
}

export async function cargarComprobante(pagoId: number, archivo: File) {
  const respuesta = await fetch(`${API_URL}/pagos/${pagoId}/comprobante`, {
    ...opciones, method: "PUT", headers: { "Content-Type": archivo.type, "X-File-Name": archivo.name }, body: archivo,
  });
  const cuerpo = await respuesta.json();
  if (!respuesta.ok) throw new Error(cuerpo.error || "No se pudo cargar el comprobante");
  return cuerpo;
}
