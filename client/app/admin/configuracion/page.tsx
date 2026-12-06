"use client";

import Link from "next/link";
import { useContext, useEffect, useState, type FormEvent } from "react";
import { api } from "../../lib/api";
import styles from "../../grados-titulos/orientacion.module.css";
import { PerfilAdministrativo } from "../perfil";
import Gestion from "../gestion";

const normativa = { fuente: "Fuente institucional", costos: "Costos autorizados", plazos: "Plazo oficial", procedimiento: "Procedimiento oficial" };
const tipos = [
  ["grado_maestro", "Grado de Maestro"], ["grado_doctor", "Grado de Doctor"],
  ["titulo_segunda_especialidad", "Título de Segunda Especialidad"], ["certificado_diplomado", "Certificado de Diplomado"],
  ["certificacion_modulos", "Certificación por Módulos"], ["constancia", "Constancia"],
  ["certificado", "Certificado"], ["duplicado", "Duplicado"], ["otro", "Otro trámite"],
];
type Programa = { id: number; nombre: string; facultad: string; activo: boolean };
type Tramite = { id: number; programaId: number; tipoTramite: string; nombre: string; descripcion: string | null; habilitado: boolean; monto: string | number | null } & Record<keyof typeof normativa, string | null>;
type Requisito = { id: number; nombre: string; codigo: string; activo: boolean; obligatorio: boolean; versionNorm: string; configuracionTramiteId: number | null };
type Configuracion = Programa & { configuracionesTramite: Tramite[]; plantillasRequisito: Requisito[]; cambiosAcademicos: { id: number; accion: string; creadoEn: string; usuario: { nombres: string; apellidos: string } }[] };

export default function Pagina() {
  const perfil = useContext(PerfilAdministrativo);
  return perfil?.rol === "administrador" ? <ConfiguracionAcademica /> : <Gestion seccion="configuracion" />;
}

function ConfiguracionAcademica() {
  const [programas, setProgramas] = useState<Programa[]>([]);
  const [programaId, setProgramaId] = useState("");
  const [configuracion, setConfiguracion] = useState<Configuracion>();
  const [tramiteId, setTramiteId] = useState("");
  const [revision, setRevision] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  useEffect(() => { api.get<Programa[]>("/administracion/programas").then((r) => { if (r.datos) setProgramas(r.datos); else setError(r.error ?? "No se pudieron consultar los programas."); }); }, []);
  useEffect(() => {
    let vigente = true;
    if (programaId) api.get<Configuracion>(`/administracion/configuracion-academica/${programaId}`).then((r) => {
      if (!vigente) return;
      if (!r.datos) { setError(r.error ?? "No se pudo consultar la configuración."); return; }
      setConfiguracion(r.datos);
      setTramiteId((actual) => actual && r.datos?.configuracionesTramite.some((item) => String(item.id) === actual) ? actual : "");
      setError("");
    });
    return () => { vigente = false; };
  }, [programaId, revision]);

  const seleccionado = configuracion?.configuracionesTramite.find((item) => String(item.id) === tramiteId);
  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!programaId) return;
    const form = evento.currentTarget;
    const campos = new FormData(form);
    const datos = { ...Object.fromEntries(campos), habilitado: campos.has("habilitado"), tipoTramite: String(campos.get("tipoTramite")) };
    setOcupado(true); setError(""); setMensaje("");
    try {
      const respuesta = seleccionado
        ? await api.patch<Tramite>(`/administracion/configuracion-academica/tramites/${seleccionado.id}`, datos)
        : await api.post<Tramite>(`/administracion/configuracion-academica/${programaId}/tramites`, { ...datos, habilitado: false });
      if (!respuesta.ok) { setError(respuesta.error ?? "No se pudo guardar el trámite."); return; }
      if (!seleccionado && respuesta.datos) setTramiteId(String(respuesta.datos.id));
      setRevision((n) => n + 1); setMensaje(seleccionado ? "Configuración guardada." : "Trámite creado sin publicar. Asocia sus requisitos antes de habilitarlo.");
    } finally { setOcupado(false); }
  }

  return <main className={styles.pagina}>
    <h1 className="serif">Configuración académica y trámites</h1>
    <div className={styles.controles}>
      <Link href="/admin/configuracion/medios-pago">Configurar medios de pago institucionales</Link>
      <Link href="/admin/programas">Registrar programa</Link>
      {seleccionado && <Link href={`/admin/validacion-requisitos/plantillas?programaId=${programaId}&configuracionTramiteId=${seleccionado.id}`}>Crear requisito para este trámite</Link>}
    </div>
    {error && <p role="alert">{error}</p>}{mensaje && <p role="status">{mensaje}</p>}
    <label>Programa académico{" "}<select value={programaId} disabled={ocupado} onChange={(e) => { setProgramaId(e.target.value); setConfiguracion(undefined); setTramiteId(""); setError(""); setMensaje(""); }}>
      <option value="">Selecciona un programa</option>{programas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
    </select></label>
    {configuracion && <section className={styles.panel}>
      <label>Trámite configurado{" "}<select value={tramiteId} onChange={(e) => setTramiteId(e.target.value)}>
        <option value="">Crear un nuevo trámite</option>{configuracion.configuracionesTramite.map((item) => <option key={item.id} value={item.id}>{item.nombre} · {item.habilitado ? "Publicado" : "Borrador"}</option>)}
      </select></label>
      <form key={`${tramiteId || "nuevo"}/${revision}`} className={styles.formulario} onSubmit={(e) => void guardar(e)}>
        <label>Nombre del trámite<input name="nombre" defaultValue={seleccionado?.nombre ?? ""} maxLength={160} required /></label>
        <label>Descripción breve<textarea name="descripcion" defaultValue={seleccionado?.descripcion ?? ""} maxLength={2000} /></label>
        <label>Tipo<select name="tipoTramite" defaultValue={seleccionado?.tipoTramite ?? "grado_maestro"}>{tipos.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Monto oficial (PEN; vacío si es sin costo)<input name="monto" type="number" min="0.01" max="9999999999.99" step="0.01" defaultValue={seleccionado?.monto ?? ""} /></label>
        {(Object.keys(normativa) as (keyof typeof normativa)[]).map((campo) => <label key={campo}>{normativa[campo]}<textarea name={campo} maxLength={2000} defaultValue={seleccionado?.[campo] ?? ""} /></label>)}
        {seleccionado && <label><span><input name="habilitado" type="checkbox" defaultChecked={seleccionado.habilitado} /> Publicar en el catálogo</span></label>}
        <button type="submit" disabled={ocupado}>{ocupado ? "Guardando…" : seleccionado ? "Guardar trámite" : "Crear trámite"}</button>
      </form>
      {seleccionado && <>
        <h2>Requisitos de {seleccionado.nombre}</h2>
        {!configuracion.plantillasRequisito.some((r) => r.configuracionTramiteId === seleccionado.id && r.activo) && <p>Asocia y publica requisitos antes de habilitar el trámite.</p>}
        <ul className={styles.lista}>{configuracion.plantillasRequisito.filter((r) => r.configuracionTramiteId === seleccionado.id).map((r) => <li key={r.id}>
          <p>{r.nombre} · {r.versionNorm} · {r.obligatorio ? "Obligatorio" : "Opcional"} · {r.activo ? "Publicado" : "Sin publicar"}</p>
          <button type="button" disabled={ocupado} onClick={async () => {
            const respuesta = await api.patch(`/administracion/requisitos/${r.id}/publicacion`, { activo: !r.activo });
            if (respuesta.ok) { setRevision((n) => n + 1); setMensaje("Publicación de requisito actualizada."); } else setError(respuesta.error ?? "No se pudo cambiar la publicación.");
          }}>{r.activo ? "Retirar publicación" : "Publicar"}</button>
        </li>)}</ul>
      </>}
      <h2>Historial de cambios</h2><ul className={styles.lista}>{configuracion.cambiosAcademicos.map((c) => <li key={c.id}>{new Date(c.creadoEn).toLocaleString("es-PE")} · {c.accion} · {c.usuario.nombres} {c.usuario.apellidos}</li>)}</ul>
    </section>}
  </main>;
}
