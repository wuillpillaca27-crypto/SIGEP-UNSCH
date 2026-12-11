"use client";

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { API_URL } from "../lib/constants";
import { estadoVisible, solicitudes, type Perfil, type Solicitud } from "../grados-titulos/solicitudes-api";
import Boton from "./ui/Boton";
import styles from "./MediosPago.module.css";

type Pago = { id: number; monto: string; modalidad: string | null; numeroOperacion: string | null; estado: string; comprobanteNombre: string | null; historial?: { estadoDespues: string; motivo: string | null; creadoEn: string }[] };
type Medio = { modalidad: string; disponible: boolean; mensaje?: string; qrDisponible?: boolean; titular?: string | null; telefono?: string | null; alias?: string | null; banco?: string | null; numeroCuenta?: string | null; cci?: string | null; instrucciones?: string | null };
type Configuracion = { requerido: boolean; monto: string | null; nombreTramite?: string; programa?: string };
const medios = [
  { id: "yape", nombre: "Yape", icono: "▣", descripcion: "Pago con billetera móvil" },
  { id: "plin", nombre: "Plin", icono: "▣", descripcion: "Pago con billetera móvil" },
  { id: "transferencia_bancaria", nombre: "Transferencia bancaria", icono: "▤", descripcion: "Transferencia a cuenta institucional" },
  { id: "caja_unsch", nombre: "Pago en Caja UNSCH", icono: "▥", descripcion: "Pago según instrucciones de Caja" },
];
const estados: Record<string, string> = { pendiente_pago: "Pendiente de pago", pendiente_validacion: "Pendiente de validación", en_revision: "Pendiente de validación", observado: "Observado", aprobado: "Aprobado", rechazado: "Rechazado", anulado: "Anulado", reembolsado: "Reembolsado" };
const nombres = Object.fromEntries(medios.map((m) => [m.id, m.nombre]));

export default function MediosPago({ solicitudId }: { solicitudId: number }) {
  const router = useRouter();
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [disponibles, setDisponibles] = useState<Medio[]>([]);
  const [configurado, setConfigurado] = useState<Configuracion>();
  const [solicitud, setSolicitud] = useState<Solicitud>();
  const [perfil, setPerfil] = useState<Perfil>();
  const [modalidad, setModalidad] = useState("");
  const [operacion, setOperacion] = useState("");
  const [archivo, setArchivo] = useState<File>();
  const [paso, setPaso] = useState<1 | 2>(1);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [anuncio, setAnuncio] = useState("");
  const pago = pagos[0];
  const medioSeleccionado = disponibles.find((m) => m.modalidad === modalidad);
  const estadoPago = pago?.estado ?? "pendiente_pago";

  const cargar = useCallback(async () => {
    const [p, m, c, s, u] = await Promise.all([
      fetch(`${API_URL}/solicitudes/${solicitudId}/pagos`, { credentials: "same-origin" }),
      fetch(`${API_URL}/pagos/medios`, { credentials: "same-origin" }),
      fetch(`${API_URL}/solicitudes/${solicitudId}/pagos/configuracion`, { credentials: "same-origin" }),
      solicitudes.listar(), solicitudes.perfil(),
    ]);
    if (p.ok) setPagos(await p.json());
    if (m.ok) setDisponibles(await m.json());
    if (c.ok) setConfigurado(await c.json());
    if (s.ok) setSolicitud(s.datos?.find((item) => item.id === solicitudId));
    if (u.ok) setPerfil(u.datos);
  }, [solicitudId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void cargar(); }, [cargar]);

  async function continuar() {
    if (!medioSeleccionado?.disponible) { setError("Selecciona un medio de pago disponible."); return; }
    setError(""); setMensaje(""); setModalidad(medioSeleccionado.modalidad); setOcupado(true);
    if (pago && ["pendiente_pago", "observado"].includes(pago.estado)) {
      setOperacion(pago.numeroOperacion ?? ""); setPaso(2); setOcupado(false); return;
    }
    const respuesta = await fetch(`${API_URL}/solicitudes/${solicitudId}/pagos`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" });
    const datos = await respuesta.json();
    setOcupado(false);
    if (!respuesta.ok) { setError(datos.error ?? "No se pudo iniciar el pago."); return; }
    await cargar(); setPaso(2);
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!pago || !archivo) { setError("Registra la operación y adjunta el comprobante."); return; }
    setOcupado(true); setError(""); setMensaje("");
    let respuesta = await fetch(`${API_URL}/pagos/${pago.id}/operacion`, { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ modalidad, numeroOperacion: operacion }) });
    if (!respuesta.ok) { const datos = await respuesta.json().catch(() => null); setError(datos?.error ?? "No se pudo registrar la operación."); setOcupado(false); return; }
    respuesta = await fetch(`${API_URL}/pagos/${pago.id}/comprobante`, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": archivo.type, "X-File-Name": archivo.name }, body: archivo });
    if (!respuesta.ok) { const datos = await respuesta.json().catch(() => null); setError(datos?.error ?? "No se pudo cargar el comprobante."); setOcupado(false); return; }
    await cargar(); setOcupado(false); setMensaje("Pago enviado a validación de Tesorería."); setAnuncio("Pago enviado a validación de Tesorería");
  }

  async function copiar(valor: string, etiqueta: string) {
    try { await navigator.clipboard.writeText(valor); setAnuncio(`${etiqueta} copiado.`); }
    catch { setAnuncio("No se pudo copiar. Selecciona el dato y cópialo manualmente."); }
  }
  async function descargarQr(id: string) {
    const respuesta = await fetch(`${API_URL}/pagos/medios/${id}/qr`, { credentials: "same-origin" });
    if (!respuesta.ok) { setError("El QR oficial no está disponible para descargar."); return; }
    const url = URL.createObjectURL(await respuesta.blob()); const enlace = document.createElement("a"); enlace.href = url; enlace.download = `qr-${id}`; enlace.click(); URL.revokeObjectURL(url);
  }

  if (configurado?.requerido === false) return <section className={styles.panel}><h2>Este trámite no tiene costo</h2><p>No se requiere pago. Continúa con tus requisitos desde Mis Trámites.</p><Boton type="button" onClick={() => router.push("/mis-tramites/solicitudes")}>Volver al trámite</Boton></section>;
  const nombreTramite = solicitud?.configuracionTramite?.nombre ?? configurado?.nombreTramite ?? solicitud?.tipoTramite ?? "Trámite";
  const nombreEstudiante = perfil ? `${perfil.nombres} ${perfil.apellidos}` : "Consultando sesión";
  const monto = configurado?.monto ?? pago?.monto ?? solicitud?.configuracionTramite?.monto;
  const estadoClass = `estado estado-${estadoPago}`;

  return <section className={styles.pagina} aria-labelledby={`medios-${solicitudId}`}>
    <header className={styles.cabecera}>
      <div className={styles.silueta} aria-hidden="true">⌂</div>
      <div><span aria-hidden="true" className={styles.iconoTitulo}>▣</span><h1 id={`medios-${solicitudId}`}>Medios de Pago</h1><p>Selecciona el método de pago para tu trámite de {nombreTramite}</p></div>
    </header>
    <div className={styles.cuerpo}>
      <div className={styles.contenido}>
        <ol className={styles.tarjetas} aria-label="Medios de pago disponibles">{medios.map((medio) => {
          const info = disponibles.find((item) => item.modalidad === medio.id);
          const seleccionado = modalidad === medio.id;
          return <li key={medio.id}><button type="button" className={`${styles.tarjeta} ${seleccionado ? styles.seleccionada : ""}`} aria-pressed={seleccionado} disabled={!info?.disponible} onClick={() => { setModalidad(medio.id); setError(""); }}>
            <span className={styles.iconoMedio} aria-hidden="true">{medio.icono}</span><strong>{medio.nombre}</strong><span>{info?.disponible ? medio.descripcion : "No disponible"}</span>
            {seleccionado && <span className={styles.check} aria-label="Seleccionado">✓</span>}{info?.disponible && !seleccionado && <span>Seleccionar</span>}
          </button></li>;
        })}</ol>

        <div className={styles.detalleResumen}>
          <div className={styles.detalle}>
            <h2>Detalles del medio</h2>
            {!medioSeleccionado && <p>Selecciona un medio disponible para consultar sus datos oficiales.</p>}
            {medioSeleccionado && <>
              <h3>{nombres[medioSeleccionado.modalidad]}</h3>
              {medioSeleccionado.qrDisponible && ["yape", "plin"].includes(medioSeleccionado.modalidad) && <div className={styles.qr}>
                {/* El QR requiere la cookie de sesión en esta ruta privada. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${API_URL}/pagos/medios/${medioSeleccionado.modalidad}/qr`} alt={`Código QR oficial de ${nombres[medioSeleccionado.modalidad]}`} width={190} height={190} />
                <Boton variante="secundario" type="button" onClick={() => void descargarQr(medioSeleccionado.modalidad)}>Descargar QR</Boton>
              </div>}
              {medioSeleccionado.modalidad === "transferencia_bancaria" && <dl className={styles.datosCuenta}>
                {[["Banco", medioSeleccionado.banco], ["Cuenta", medioSeleccionado.numeroCuenta], ["CCI", medioSeleccionado.cci], ["Titular", medioSeleccionado.titular]].map(([k, v]) => {
                  const valor = typeof v === "string" ? v : "";
                  const etiqueta = String(k);
                  return <div key={etiqueta}><dt>{etiqueta}</dt><dd>{valor || "No disponible"}</dd>{valor && <button type="button" onClick={() => void copiar(valor, etiqueta)}>Copiar {etiqueta}</button>}</div>;
                })}
              </dl>}
              {["yape", "plin"].includes(medioSeleccionado.modalidad) && <dl className={styles.datosCuenta}>{[["Titular", medioSeleccionado.titular], ["Número", medioSeleccionado.telefono], ["Alias", medioSeleccionado.alias]].map(([k, v]) => {
                const valor = typeof v === "string" ? v : "";
                const etiqueta = String(k);
                return <div key={etiqueta}><dt>{etiqueta}</dt><dd>{valor || "No disponible"}</dd>{valor && <button type="button" onClick={() => void copiar(valor, etiqueta)}>Copiar {etiqueta}</button>}</div>;
              })}</dl>}
              {medioSeleccionado.modalidad === "caja_unsch" && <p>{medioSeleccionado.instrucciones || "No disponible"}</p>}
              <ol className={styles.instrucciones}><li>Realiza el pago usando solo los datos oficiales mostrados.</li><li>Guarda el número de operación entregado por el medio.</li><li>Continúa para registrar la operación y adjuntar el comprobante.</li></ol>
              {monto != null && <p className={styles.aviso}>El pago debe realizarse por el monto exacto de S/ {new Intl.NumberFormat("es-PE", { minimumFractionDigits: 2 }).format(Number(monto))}.</p>}
            </>}
            {error && <p role="alert" className={styles.error}>{error}</p>}
            {mensaje && <p role="status" className={styles.exito}>{mensaje}</p>}
            <div className={styles.acciones}><Boton type="button" variante="secundario" onClick={() => router.push("/mis-tramites/solicitudes")}>Cancelar</Boton><Boton type="button" cargando={ocupado} disabled={!medioSeleccionado?.disponible || estadoPago === "aprobado"} onClick={() => void continuar()}>Continuar</Boton></div>
          </div>
          <aside className={styles.resumen} aria-label="Resumen del pago">
            <h2>Resumen del pago</h2><dl><dt>Estudiante</dt><dd>{nombreEstudiante}</dd><dt>Trámite</dt><dd>{nombreTramite}</dd><dt>Programa</dt><dd>{configurado?.programa ?? solicitud?.programa.nombre ?? "Consultando"}</dd><dt>Monto</dt><dd>{monto == null ? "No disponible" : `S/ ${new Intl.NumberFormat("es-PE", { minimumFractionDigits: 2 }).format(Number(monto))}`}</dd><dt>Medio de pago</dt><dd>{medioSeleccionado ? nombres[medioSeleccionado.modalidad] : pago?.modalidad ? nombres[pago.modalidad] : "Por seleccionar"}</dd><dt>Estado</dt><dd><span className={estadoClass}>{estados[estadoPago] ?? estadoVisible(estadoPago)}</span></dd></dl>
          </aside>
        </div>

        {paso === 2 && pago && ["pendiente_pago", "observado"].includes(pago.estado) && <form className={styles.formulario} onSubmit={(e) => void enviar(e)}>
          <h2>Registrar operación y comprobante</h2>
          <label>Número de operación<input value={operacion} onChange={(e) => setOperacion(e.target.value)} maxLength={100} required /></label>
          <label>Comprobante (PDF, JPG o PNG, hasta 10 MB)<input type="file" accept="application/pdf,image/jpeg,image/png" required onChange={(e: ChangeEvent<HTMLInputElement>) => setArchivo(e.target.files?.[0])} /></label>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <Boton type="submit" cargando={ocupado} disabled={!archivo || !operacion.trim()}>Enviar a Tesorería</Boton>
        </form>}
      </div>
    </div>
    <p className={styles.srOnly} role="status" aria-live="polite">{anuncio}</p>
  </section>;
}
