"use client";

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { API_URL } from "../lib/constants";
import { solicitudes, type Perfil, type Solicitud } from "../grados-titulos/solicitudes-api";
import { textoEstadoPago } from "../mis-tramites/estado-pago";
import Boton from "./ui/Boton";
import styles from "./MediosPago.module.css";

type Pago = { id: number; monto: string; modalidad: string | null; numeroOperacion: string | null; estado: string; comprobanteNombre: string | null; historial?: { estadoDespues: string; motivo: string | null; creadoEn: string }[] };
type Medio = { modalidad: string; habilitado?: boolean; disponible: boolean; mensaje?: string; qrDisponible?: boolean; titular?: string | null; telefono?: string | null; alias?: string | null; banco?: string | null; numeroCuenta?: string | null; cci?: string | null; instrucciones?: string | null };
type Configuracion = { requerido: boolean; monto: string | null; nombreTramite?: string; programa?: string };

const medios = [
  { id: "yape", nombre: "Yape", descripcion: "Paga fácilmente desde tu celular." },
  { id: "plin", nombre: "Plin", descripcion: "Realiza tu pago de forma rápida y segura." },
  { id: "transferencia_bancaria", nombre: "Transferencia Bancaria", descripcion: "Desde tu banco favorito." },
  { id: "caja_unsch", nombre: "Pago en Caja UNSCH", descripcion: "En la caja de la Universidad." },
];
const nombres: Record<string, string> = Object.fromEntries(medios.map((m) => [m.id, m.nombre]));
const dinero = (monto: string | number) => new Intl.NumberFormat("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(monto));

const MAXIMO_BYTES = 10 * 1024 * 1024;
const tiposComprobante = ["application/pdf", "image/jpeg", "image/png"];

// Con el comprobante enviado o el pago cerrado ya no se elige medio: la decisión es de Tesorería.
const mensajesEstado: Record<string, string> = {
  pendiente_validacion: "Tesorería recibió tu comprobante y todavía debe revisarlo.",
  en_revision: "Tesorería está revisando tu comprobante.",
  aprobado: "Tesorería aprobó tu pago. Ya puedes completar los requisitos y presentar la solicitud.",
  reembolsado: "Tesorería registró la devolución de este pago.",
  observado: "Corrige lo indicado por Tesorería y vuelve a enviar el comprobante.",
  rechazado: "Este pago no fue aceptado. Puedes registrar un nuevo pago.",
  anulado: "Este pago fue anulado. Puedes registrar un nuevo pago.",
};
const soloConsulta = ["pendiente_validacion", "en_revision", "aprobado", "reembolsado"];
const editables = ["pendiente_pago", "observado"];

function pasosDe(modalidad: string) {
  const final = "Pulsa Continuar, escribe el número de operación y adjunta el comprobante.";
  if (modalidad === "transferencia_bancaria") return [
    "Ingresa a la banca por internet o a la aplicación de tu banco.",
    "Transfiere el monto exacto a la cuenta o al CCI publicados y verifica el titular antes de confirmar.",
    "Guarda la constancia con el número de operación.", final];
  if (modalidad === "caja_unsch") return [
    "Sigue las indicaciones publicadas para pagar en la caja de la Universidad.",
    "Paga el monto exacto de tu trámite.",
    "Conserva el recibo con su número de operación.", final];
  return [
    `Abre ${nombres[modalidad]} en tu celular.`,
    "Usa el QR o el número publicado, verifica el titular y paga el monto exacto.",
    "Guarda la constancia con el número de operación.", final];
}

// Íconos genéricos: no se usan logotipos de Yape ni Plin mientras la UNSCH no entregue un kit oficial de marca.
function IconoMedio({ tipo, className = "" }: { tipo: string; className?: string }) {
  const trazo = { stroke: "currentColor", strokeWidth: 4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
    {tipo === "yape" && <><rect x="17" y="5" width="30" height="54" rx="6" {...trazo}/><path d="M28 51h8" {...trazo}/><path d="M25 17h5v5h-5zm9 0h5v5h-5zm-9 9h5v5h-5zm10 1h4v4h-4zm-10 8h14" stroke="currentColor" strokeWidth="3"/></>}
    {tipo === "plin" && <><rect x="17" y="5" width="30" height="54" rx="6" {...trazo}/><path d="M28 51h8M25 22h13m-4-5 5 5-5 5M39 35H26m4-5-5 5 5 5" {...trazo}/></>}
    {tipo === "transferencia_bancaria" && <><path d="m8 21 24-13 24 13v5H8v-5Z" fill="currentColor"/><path d="M12 30h40M11 54h42M16 31v19m11-19v19m10-19v19m11-19v19" stroke="currentColor" strokeWidth="5" strokeLinecap="round"/></>}
    {tipo === "caja_unsch" && <><rect x="6" y="16" width="52" height="33" rx="3" stroke="currentColor" strokeWidth="5"/><path d="M11 23h42M12 42h9m22 0h9" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/><circle cx="32" cy="33" r="8" stroke="currentColor" strokeWidth="4"/></>}
  </svg>;
}

const errorDe = async (respuesta: Response, predeterminado: string) =>
  (await respuesta.json().catch(() => null))?.error ?? predeterminado;

// integrado: la pantalla se muestra dentro del asistente, que ya ofrece los pasos para presentar la solicitud.
export default function MediosPago({ solicitudId, integrado = false }: { solicitudId: number; integrado?: boolean }) {
  const router = useRouter();
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [disponibles, setDisponibles] = useState<Medio[]>([]);
  const [configurado, setConfigurado] = useState<Configuracion>();
  const [solicitud, setSolicitud] = useState<Solicitud>();
  const [perfil, setPerfil] = useState<Perfil>();
  const [cargado, setCargado] = useState(false);
  const [modalidad, setModalidad] = useState("");
  const [operacion, setOperacion] = useState("");
  const [archivo, setArchivo] = useState<File>();
  const [paso, setPaso] = useState<1 | 2>(1);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [errorCarga, setErrorCarga] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [anuncio, setAnuncio] = useState("");
  const [qrFallido, setQrFallido] = useState("");

  const pago = pagos[0];
  const estadoPago = pago?.estado ?? "pendiente_pago";
  const consulta = soloConsulta.includes(estadoPago);
  const formularioVisible = paso === 2 && Boolean(pago && editables.includes(pago.estado));
  const activo = (id?: string | null) => disponibles.find((m) => m.modalidad === id && m.disponible);
  // Elección de la persona; si aún no eligió, el medio ya registrado en el pago o el primero disponible.
  const medioSeleccionado = activo(modalidad) ?? activo(pago?.modalidad) ?? medios.map(({ id }) => activo(id)).find(Boolean);
  const formularioId = `comprobante-${solicitudId}`;

  const cargar = useCallback(async () => {
    try {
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
      setErrorCarga(p.ok && m.ok && c.ok ? "" : "No se pudieron consultar los datos del pago. Intenta nuevamente.");
    } catch {
      setErrorCarga("No se pudieron consultar los datos del pago. Revisa tu conexión e intenta nuevamente.");
    }
    setCargado(true);
  }, [solicitudId]);
  useEffect(() => { void Promise.resolve().then(cargar); }, [cargar]);

  useEffect(() => {
    if (paso !== 2) return;
    const formulario = document.getElementById(formularioId);
    formulario?.scrollIntoView?.({ behavior: "smooth", block: "center" });
    formulario?.querySelector("input")?.focus({ preventScroll: true });
  }, [paso, formularioId]);

  async function continuar() {
    if (!medioSeleccionado) { setError("Selecciona un medio de pago disponible."); return; }
    setError(""); setMensaje("");
    if (pago && editables.includes(pago.estado)) {
      setOperacion(pago.numeroOperacion ?? ""); setPaso(2); return;
    }
    setOcupado(true);
    try {
      const respuesta = await fetch(`${API_URL}/solicitudes/${solicitudId}/pagos`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" });
      if (!respuesta.ok) { setError(await errorDe(respuesta, "No se pudo iniciar el pago.")); return; }
      await cargar(); setPaso(2);
    } catch { setError("No se pudo iniciar el pago. Revisa tu conexión e intenta nuevamente."); }
    finally { setOcupado(false); }
  }

  function elegirArchivo(evento: ChangeEvent<HTMLInputElement>) {
    const elegido = evento.target.files?.[0];
    setError("");
    if (elegido && (!tiposComprobante.includes(elegido.type) || elegido.size > MAXIMO_BYTES)) {
      setArchivo(undefined);
      setError("Adjunta un PDF, JPG o PNG de hasta 10 MB.");
      return;
    }
    setArchivo(elegido);
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!pago || !archivo || !medioSeleccionado) { setError("Registra la operación y adjunta el comprobante."); return; }
    setOcupado(true); setError(""); setMensaje("");
    try {
      let respuesta = await fetch(`${API_URL}/pagos/${pago.id}/operacion`, { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ modalidad: medioSeleccionado.modalidad, numeroOperacion: operacion.trim() }) });
      if (!respuesta.ok) { setError(await errorDe(respuesta, "No se pudo registrar la operación.")); return; }
      // Las cabeceras HTTP solo admiten Latin-1: un nombre con otros caracteres impediría el envío.
      const nombre = archivo.name.replace(/[^\x20-\x7e\xa0-\xff]/g, "_");
      respuesta = await fetch(`${API_URL}/pagos/${pago.id}/comprobante`, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": archivo.type, "X-File-Name": nombre }, body: archivo });
      if (!respuesta.ok) { setError(await errorDe(respuesta, "No se pudo cargar el comprobante.")); return; }
      setPaso(1); setArchivo(undefined);
      setMensaje("Pago enviado a validación de Tesorería.");
      await cargar();
    } catch { setError("No se confirmó el envío. Revisa tu conexión e intenta nuevamente."); }
    finally { setOcupado(false); }
  }

  async function copiar(valor: string, etiqueta: string) {
    try { await navigator.clipboard.writeText(valor); setAnuncio(`${etiqueta} copiado.`); }
    catch { setAnuncio("No se pudo copiar. Selecciona el dato y cópialo manualmente."); }
  }

  async function descargarQr(id: string) {
    setError("");
    try {
      const respuesta = await fetch(`${API_URL}/pagos/medios/${id}/qr`, { credentials: "same-origin" });
      if (!respuesta.ok) throw new Error();
      const url = URL.createObjectURL(await respuesta.blob());
      const enlace = document.createElement("a");
      enlace.href = url; enlace.download = `qr-${id}`; enlace.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch { setError("El QR oficial no está disponible para descargar."); }
  }

  if (configurado?.requerido === false) return <section className={styles.panel}><h2>Este trámite no tiene costo</h2><p>No se requiere pago. Continúa con tus requisitos desde Mis Trámites.</p>{!integrado && <Boton type="button" onClick={() => router.push("/mis-tramites/solicitudes")}>Volver al trámite</Boton>}</section>;

  const nombreTramite = solicitud?.configuracionTramite?.nombre ?? configurado?.nombreTramite ?? "Trámite";
  const nombreEstudiante = perfil ? `${perfil.nombres} ${perfil.apellidos}` : "Consultando sesión";
  // En un pago enviado vale el importe con el que se registró, aunque la tarifa cambie después.
  const monto = consulta ? pago?.monto : configurado?.monto ?? pago?.monto;
  const medioResumen = consulta ? pago?.modalidad : medioSeleccionado?.modalidad;
  const motivo = pago?.historial?.filter((h) => h.estadoDespues === estadoPago && h.motivo).at(-1)?.motivo;
  const esBilletera = medioSeleccionado ? ["yape", "plin"].includes(medioSeleccionado.modalidad) : false;
  const datos: [string, string | null | undefined][] = !medioSeleccionado || medioSeleccionado.modalidad === "caja_unsch" ? []
    : esBilletera
      ? [["Titular", medioSeleccionado.titular], ["Número", medioSeleccionado.telefono], ["Alias", medioSeleccionado.alias]]
      : [["Banco", medioSeleccionado.banco], ["Cuenta", medioSeleccionado.numeroCuenta], ["CCI", medioSeleccionado.cci], ["Titular", medioSeleccionado.titular]];
  // El alias es opcional: si no está configurado no se menciona.
  const datosVisibles = datos.filter(([etiqueta, valor]) => valor || etiqueta !== "Alias");

  const resumen = <aside className={styles.resumen} aria-label="Resumen del pago">
    <h2>Resumen del Pago</h2><dl>
      <div><dt><span aria-hidden="true">♟</span>Estudiante</dt><dd>{nombreEstudiante}</dd></div>
      <div><dt><span aria-hidden="true">▤</span>Trámite</dt><dd>{nombreTramite}</dd></div>
      <div><dt><span aria-hidden="true">▣</span>Programa</dt><dd>{configurado?.programa ?? solicitud?.programa.nombre ?? "Consultando"}</dd></div>
      <div><dt><span aria-hidden="true">S/</span>Monto</dt><dd>{monto == null ? "No disponible" : `S/ ${dinero(monto)}`}</dd></div>
      <div><dt><span aria-hidden="true">◉</span>Medio de pago</dt><dd>{medioResumen ? nombres[medioResumen] : "Sin elegir"}</dd></div>
      <div className={styles.estadoFila}><dt><span aria-hidden="true">⌛</span>Estado</dt><dd><span className={`${styles.estado} ${styles[`estado-${estadoPago}`] ?? ""}`}>{textoEstadoPago(estadoPago)}</span></dd></div>
    </dl>
  </aside>;

  return <section className={styles.pagina} aria-labelledby={`medios-${solicitudId}`}>
    <header className={styles.cabecera}>
      <span className={styles.iconoTitulo}><IconoMedio tipo="caja_unsch" /></span>
      <div><h1 id={`medios-${solicitudId}`}>Medios de Pago</h1><p>{consulta ? "Estado del pago de tu trámite de" : "Selecciona el método de pago para tu trámite de"} <strong>{nombreTramite}</strong>.</p></div>
      <svg className={styles.silueta} viewBox="0 0 260 90" aria-hidden="true"><path d="M12 75h236M24 75V43h16v32m8-32h20v32m10-32h20v32m10-32h20v32m10-32h20v32m10-32h20v32m10-32h16v32M16 43l104-30 104 30M96 13V5h48v8m-24-1V0m-8 5h16M32 39h185" fill="none" stroke="currentColor" strokeWidth="2"/><path d="m116 14-12 22h26l-12-22Zm0 4v14m-6-7h13" fill="none" stroke="currentColor" strokeWidth="2"/></svg>
    </header>

    {errorCarga && <div className={styles.panel}><p role="alert" className={styles.error}>{errorCarga}</p><Boton type="button" variante="borde" onClick={() => void cargar()}>Reintentar</Boton></div>}
    {!cargado && <p role="status">Consultando los datos del pago…</p>}
    {mensaje && <p role="status" className={styles.exito}>{mensaje}</p>}

    {pago && mensajesEstado[estadoPago] && <section className={styles.panel} aria-label="Estado del pago">
      <h2>Pago {textoEstadoPago(estadoPago).toLocaleLowerCase("es-PE")}</h2>
      <p>{mensajesEstado[estadoPago]}</p>
      {motivo && <p><strong>Motivo de Tesorería:</strong> {motivo}</p>}
      {pago.numeroOperacion && <p><strong>Número de operación:</strong> {pago.numeroOperacion}</p>}
      {pago.comprobanteNombre && <p><a href={`${API_URL}/pagos/${pago.id}/comprobante`} target="_blank" rel="noreferrer">Ver comprobante enviado</a></p>}
    </section>}

    {consulta && <div className={styles.panelPago}>{resumen}</div>}

    {!consulta && <ul className={styles.tarjetas} aria-label="Medios de pago">{medios.map((medio) => {
      const disponible = Boolean(activo(medio.id));
      const seleccionado = medioSeleccionado?.modalidad === medio.id;
      return <li key={medio.id}><button type="button" className={`${styles.tarjeta} ${seleccionado ? styles.seleccionada : ""}`} aria-pressed={seleccionado} disabled={!disponible} onClick={() => { setModalidad(medio.id); setError(""); }}>
        {seleccionado && <span className={styles.check} aria-hidden="true">✓</span>}
        <IconoMedio tipo={medio.id} className={styles.iconoMedio} />
        <strong>{medio.nombre}</strong><span className={styles.descripcion}>{medio.descripcion}</span>
        {cargado && !disponible ? <span className={`${styles.datoFaltante} ${styles.noDisponible}`}>No disponible</span>
          : <span className={styles.botonSeleccionar}><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="4" width="16" height="12" rx="2"/><path d="M3 8h14m-11 4h3"/></svg>{seleccionado ? "Seleccionado" : "Seleccionar"}</span>}
      </button></li>;
    })}</ul>}

    {!consulta && cargado && !errorCarga && !medioSeleccionado && <p role="status" className={styles.vacio}>Por ahora no hay medios de pago disponibles: faltan los datos oficiales de la Universidad. Tu solicitud queda guardada como borrador.</p>}

    {!consulta && medioSeleccionado && <div className={styles.panelPago}>
      <header className={styles.detalleCabecera}><span className={styles.miniIcono}><IconoMedio tipo={medioSeleccionado.modalidad} /></span><h2>{medioSeleccionado.modalidad === "caja_unsch" ? nombres.caja_unsch : `Pago con ${nombres[medioSeleccionado.modalidad]}`}</h2></header>
      <div className={styles.detalleResumen}>
        <div className={styles.detalle}>
          <div className={styles.recursoMedio}>
            <div className={styles.qrColumna}>
              {esBilletera && medioSeleccionado.qrDisponible && (qrFallido === medioSeleccionado.modalidad
                ? <p className={styles.datoFaltante}>No se pudo mostrar el QR oficial. Usa los demás datos publicados o intenta más tarde.</p>
                : <>
                  <div className={styles.qr}>
                    {/* El QR requiere la cookie de sesión en esta ruta privada. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`${API_URL}/pagos/medios/${medioSeleccionado.modalidad}/qr`} alt={`Código QR oficial de ${nombres[medioSeleccionado.modalidad]}`} width={190} height={190} onError={() => setQrFallido(medioSeleccionado.modalidad)} />
                  </div>
                  <Boton variante="secundario" type="button" className={styles.descargar} onClick={() => void descargarQr(medioSeleccionado.modalidad)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2v10m-4-4 4 4 4-4M3 14v3h14v-3"/></svg>Descargar QR</Boton>
                </>)}
              {datosVisibles.length > 0 && <dl className={styles.datosCuenta}>
                {datosVisibles.map(([etiqueta, valor]) => <div key={etiqueta}><dt>{etiqueta}</dt><dd>{valor || <span className={styles.datoFaltante}>No disponible</span>}</dd>{valor && <button type="button" onClick={() => void copiar(valor, etiqueta)}>Copiar {etiqueta}</button>}</div>)}
              </dl>}
              {medioSeleccionado.modalidad === "caja_unsch" && <p className={styles.datosCaja}>{medioSeleccionado.instrucciones}</p>}
            </div>
            <div className={styles.instruccionColumna}>
              <h3><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="M10 9v5m0-8h.01"/></svg>Instrucciones</h3>
              {medioSeleccionado.instrucciones && medioSeleccionado.modalidad !== "caja_unsch" && <p className={styles.instruccionConfigurada}>{medioSeleccionado.instrucciones}</p>}
              <ol className={styles.instrucciones}>{pasosDe(medioSeleccionado.modalidad).map((texto) => <li key={texto}>{texto}</li>)}</ol>
              {monto != null && <p className={styles.aviso}><span aria-hidden="true">!</span><span><strong>Importante:</strong> El pago debe realizarse por el monto exacto de S/ {dinero(monto)}.</span></p>}
            </div>
          </div>
        </div>
        {resumen}
      </div>
    </div>}

    {formularioVisible && <form id={formularioId} className={styles.formulario} onSubmit={(e) => void enviar(e)}>
      <h2>Subir comprobante</h2>
      <label>Número de operación<input value={operacion} onChange={(e) => setOperacion(e.target.value)} maxLength={100} required /></label>
      <label>Comprobante (PDF, JPG o PNG, hasta 10 MB)<input type="file" accept={tiposComprobante.join(",")} required onChange={elegirArchivo} /></label>
      <Boton type="submit" cargando={ocupado} disabled={!archivo || !operacion.trim()}>Enviar a Tesorería</Boton>
    </form>}
    {error && <p role="alert" className={styles.error}>{error}</p>}

    <div className={styles.acciones}>
      <Boton type="button" variante="secundario" className={styles.cancelar} onClick={() => router.push("/mis-tramites/solicitudes")}>‹ <span>{consulta ? "Volver a mis solicitudes" : "Cancelar"}</span></Boton>
      {!consulta && !formularioVisible && <Boton type="button" aria-label="Continuar" cargando={ocupado} disabled={!medioSeleccionado} onClick={() => void continuar()}><span>Continuar</span> →</Boton>}
      {consulta && !integrado && solicitud?.estado === "borrador" && <Boton type="button" onClick={() => router.push(`/mis-tramites/solicitudes/continuar?solicitudId=${solicitudId}`)}>Completar requisitos</Boton>}
    </div>
    <p className={styles.srOnly} role="status" aria-live="polite">{anuncio}</p>
  </section>;
}
