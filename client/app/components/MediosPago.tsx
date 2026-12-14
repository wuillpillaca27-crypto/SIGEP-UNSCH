"use client";

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { API_URL } from "../lib/constants";
import { estadoVisible, solicitudes, type Perfil, type Solicitud } from "../grados-titulos/solicitudes-api";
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
const estados: Record<string, string> = { pendiente_pago: "Pendiente de pago", pendiente_validacion: "Pendiente de validación", en_revision: "Pendiente de validación", observado: "Observado", aprobado: "Aprobado", rechazado: "Rechazado", anulado: "Anulado", reembolsado: "Reembolsado" };
const nombres = Object.fromEntries(medios.map((m) => [m.id, m.nombre]));
const dinero = (monto: string | number) => new Intl.NumberFormat("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(monto));

function IconoMedio({ tipo, className = "" }: { tipo: string; className?: string }) {
  const banco = tipo === "transferencia_bancaria";
  const caja = tipo === "caja_unsch";
  return <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
    {banco ? <><path d="m8 21 24-13 24 13v5H8v-5Z" fill="currentColor"/><path d="M12 30h40M11 54h42M16 31v19m11-19v19m10-19v19m11-19v19" stroke="currentColor" strokeWidth="5" strokeLinecap="round"/></>
      : caja ? <><rect x="8" y="17" width="48" height="31" rx="4" stroke="currentColor" strokeWidth="5"/><path d="M14 24h36M15 41h10m14-8h12" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/><circle cx="44" cy="35" r="4" fill="currentColor"/></>
        : <><path d="M13 22h38a5 5 0 0 1 5 5v22a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5V27a5 5 0 0 1 5-5Z" stroke="currentColor" strokeWidth="5"/><path d="M9 31h46m-12 10h7" stroke="currentColor" strokeWidth="5" strokeLinecap="round"/><path d="m23 13 9-6 9 6" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/></>}
  </svg>;
}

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
  const mediosActivos = medios.filter(({ id }) => disponibles.some(({ modalidad: clave, habilitado }) => clave === id && habilitado));
  const medioSeleccionado = disponibles.find((m) => m.modalidad === modalidad && m.habilitado);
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
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    if (!modalidad) {
      const primeroActivo = medios.find(({ id }) => disponibles.some((medio) => medio.modalidad === id && medio.habilitado));
      if (primeroActivo) setModalidad(primeroActivo.id);
    }
  }, [disponibles, modalidad]);
  useEffect(() => {
    if (paso === 2) document.getElementById(`comprobante-${solicitudId}`)?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  }, [paso, solicitudId]);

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
      <span className={styles.iconoTitulo}><IconoMedio tipo="caja_unsch" /></span>
      <div><h1 id={`medios-${solicitudId}`}>Medios de Pago</h1><p>Selecciona el método de pago para tu trámite de <strong>{nombreTramite}</strong>.</p></div>
      <svg className={styles.silueta} viewBox="0 0 260 90" aria-hidden="true"><path d="M12 75h236M24 75V43h16v32m8-32h20v32m10-32h20v32m10-32h20v32m10-32h20v32m10-32h20v32m10-32h16v32M16 43l104-30 104 30M96 13V5h48v8m-24-1V0m-8 5h16M32 39h185" fill="none" stroke="currentColor" strokeWidth="2"/><path d="m116 14-12 22h26l-12-22Zm0 4v14m-6-7h13" fill="none" stroke="currentColor" strokeWidth="2"/></svg>
    </header>

    {mediosActivos.length === 0 ? <div className={styles.vacio} role="status">No hay medios de pago activos configurados.</div> : <ul className={styles.tarjetas} aria-label="Medios de pago disponibles">{mediosActivos.map((medio) => {
      const info = disponibles.find((item) => item.modalidad === medio.id && item.habilitado)!;
      const seleccionado = modalidad === medio.id;
      return <li key={medio.id}><button type="button" className={`${styles.tarjeta} ${seleccionado ? styles.seleccionada : ""}`} aria-pressed={seleccionado} onClick={() => { setModalidad(medio.id); setError(""); }}>
        {seleccionado && <span className={styles.check} aria-label="Seleccionado">✓</span>}
        <IconoMedio tipo={medio.id} className={`${styles.iconoMedio} ${styles[`icono-${medio.id}`]}`} />
        <strong>{medio.nombre}</strong><span className={styles.descripcion}>{medio.descripcion}</span>
        {!info.disponible && <span className={styles.datoFaltante}>Medio no disponible</span>}
        <span className={`${styles.botonSeleccionar} ${seleccionado ? styles.botonSeleccionado : ""}`}><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="4" width="16" height="12" rx="2"/><path d="M3 8h14m-11 4h3"/></svg>Seleccionar</span>
      </button></li>;
    })}</ul>}

    {medioSeleccionado && <div className={styles.panelPago}>
      <header className={styles.detalleCabecera}><span className={styles.miniIcono}><IconoMedio tipo={medioSeleccionado.modalidad} /></span><h2>Pago con {nombres[medioSeleccionado.modalidad]}</h2></header>
      <div className={styles.detalleResumen}>
        <div className={styles.detalle}>
          <div className={styles.recursoMedio}>
            <div className={styles.qrColumna}>
              {medioSeleccionado.qrDisponible && ["yape", "plin"].includes(medioSeleccionado.modalidad) ? <>
                <div className={styles.qr}>
                  {/* El QR requiere la cookie de sesión en esta ruta privada. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${API_URL}/pagos/medios/${medioSeleccionado.modalidad}/qr`} alt={`Código QR oficial de ${nombres[medioSeleccionado.modalidad]}`} width={190} height={190} />
                </div>
                <Boton variante="secundario" type="button" className={styles.descargar} onClick={() => void descargarQr(medioSeleccionado.modalidad)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2v10m-4-4 4 4 4-4M3 14v3h14v-3"/></svg>Descargar QR</Boton>
              </> : ["yape", "plin"].includes(medioSeleccionado.modalidad) && !medioSeleccionado.telefono ? <p className={styles.datoFaltante}>Medio no disponible</p> : null}
              {medioSeleccionado.modalidad === "transferencia_bancaria" && <dl className={styles.datosCuenta}>
                {[ ["Banco", medioSeleccionado.banco], ["Cuenta", medioSeleccionado.numeroCuenta], ["CCI", medioSeleccionado.cci], ["Titular", medioSeleccionado.titular] ].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || <span className={styles.datoFaltante}>Medio no disponible</span>}</dd>{v && <button type="button" onClick={() => void copiar(String(v), String(k))}>Copiar {k}</button>}</div>)}
              </dl>}
              {["yape", "plin"].includes(medioSeleccionado.modalidad) && <dl className={styles.datosCuenta}>
                {[ ["Titular", medioSeleccionado.titular], ["Número", medioSeleccionado.telefono], ["Alias", medioSeleccionado.alias] ].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || <span className={styles.datoFaltante}>Medio no disponible</span>}</dd>{v && <button type="button" onClick={() => void copiar(String(v), String(k))}>Copiar {k}</button>}</div>)}
              </dl>}
              {medioSeleccionado.modalidad === "caja_unsch" && <p className={styles.datosCaja}>{medioSeleccionado.instrucciones || <span className={styles.datoFaltante}>Medio no disponible</span>}</p>}
            </div>
            <div className={styles.instruccionColumna}>
              <h3><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="M10 9v5m0-8h.01"/></svg>Instrucciones</h3>
              {medioSeleccionado.instrucciones && medioSeleccionado.modalidad !== "caja_unsch" && <p className={styles.instruccionConfigurada}>{medioSeleccionado.instrucciones}</p>}
              <ol className={styles.instrucciones}><li>Abre {medioSeleccionado.modalidad === "transferencia_bancaria" ? "la aplicación o banca digital de tu entidad" : medioSeleccionado.modalidad === "caja_unsch" ? "la caja de la Universidad" : `tu aplicación de ${nombres[medioSeleccionado.modalidad]}`}.</li><li>Usa únicamente el dato oficial configurado en este medio y realiza el pago por el monto indicado.</li><li>Confirma la operación y conserva el comprobante para adjuntarlo.</li></ol>
              {monto != null && <p className={styles.aviso}><span aria-hidden="true">!</span><span><strong>Importante:</strong> El pago debe realizarse por el monto exacto de S/ {dinero(monto)}.</span></p>}
            </div>
          </div>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          {mensaje && <p role="status" className={styles.exito}>{mensaje}</p>}
        </div>
        <aside className={styles.resumen} aria-label="Resumen del pago">
          <h2>Resumen del Pago</h2><dl>
            <div><dt><span aria-hidden="true">♟</span>Estudiante</dt><dd>{nombreEstudiante}</dd></div>
            <div><dt><span aria-hidden="true">▤</span>Trámite</dt><dd>{nombreTramite}</dd></div>
            <div><dt><span aria-hidden="true">▣</span>Programa</dt><dd>{configurado?.programa ?? solicitud?.programa.nombre ?? "Consultando"}</dd></div>
            <div><dt><span aria-hidden="true">S/</span>Monto</dt><dd>{monto == null ? "No disponible" : `S/ ${dinero(monto)}`}</dd></div>
            <div><dt><span aria-hidden="true">◉</span>Medio de pago</dt><dd>{nombres[medioSeleccionado.modalidad]}</dd></div>
            <div className={styles.estadoFila}><dt><span aria-hidden="true">⌛</span>Estado</dt><dd><span className={`${styles.estado} ${styles[`estado-${estadoPago}`]}`}>{estados[estadoPago] ?? estadoVisible(estadoPago)}</span></dd></div>
          </dl>
        </aside>
      </div>
    </div>}

    {paso === 2 && pago && ["pendiente_pago", "observado"].includes(pago.estado) && <form id={`comprobante-${solicitudId}`} className={styles.formulario} onSubmit={(e) => void enviar(e)}>
      <h2>Subir comprobante</h2>
      <label>Número de operación<input value={operacion} onChange={(e) => setOperacion(e.target.value)} maxLength={100} required /></label>
      <label>Comprobante (PDF, JPG o PNG, hasta 10 MB)<input type="file" accept="application/pdf,image/jpeg,image/png" required onChange={(e: ChangeEvent<HTMLInputElement>) => setArchivo(e.target.files?.[0])} /></label>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <Boton type="submit" cargando={ocupado} disabled={!archivo || !operacion.trim()}>Enviar a Tesorería</Boton>
    </form>}

    <div className={styles.acciones}>
      <Boton type="button" variante="secundario" className={styles.cancelar} onClick={() => router.push("/mis-tramites/solicitudes")}>‹ <span>Cancelar</span></Boton>
      <Boton type="button" aria-label="Continuar" cargando={ocupado} disabled={!medioSeleccionado?.disponible || estadoPago === "aprobado"} onClick={() => {
        if (paso === 2) document.getElementById(`comprobante-${solicitudId}`)?.scrollIntoView?.({ behavior: "smooth", block: "center" });
        else void continuar();
      }}><span>Continuar</span> →</Boton>
    </div>
    <p className={styles.srOnly} role="status" aria-live="polite">{anuncio}</p>
  </section>;
}
