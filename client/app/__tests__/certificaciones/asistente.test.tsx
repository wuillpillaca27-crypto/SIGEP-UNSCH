import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { File as NodeFile } from "node:buffer";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { server } from "@/jest.setup";
import AsistenteCertificacion from "@/app/grados-titulos/iniciar-solicitud/asistente";
import { solicitudes, type Matricula, type OpcionesSolicitud } from "@/app/grados-titulos/solicitudes-api";
import { esTramite } from "@/app/grados-titulos/tramites";
import Login from "@/app/login/page";
import { authService } from "@/app/services/auth.service";

const mockReplace = jest.fn();

const perfil = {
  nombres: "Ana", apellidos: "Estudiante", dni: "12345678", email: "ana@test.invalid", rol: "estudiante",
  estudiante: { codigoUniv: "TEST-1", programa: { id: 7, nombre: "Diplomado de prueba", tipo: "diplomado" } },
};
const opciones = {
  programas: [{
    id: 7, nombre: "Diplomado de prueba", tipo: "diplomado", activo: true,
    tramites: [{ clave: "diplomados", nombre: "Diplomados de Posgrado", tipoTramite: "certificado_diplomado", requisitos: [
      { id: 11, nombre: "PDF de prueba", descripcion: "Fixture local.", tipo: "documental", obligatorio: true, versionNorm: "TEST" },
    ] }],
  }],
  programaRegistrado: { id: 7, nombre: "Diplomado de prueba", tipo: "diplomado", activo: true },
  motivo: null,
};

describe("Asistente de certificación", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.history.replaceState({}, "", "/certificaciones/iniciar-solicitud?tramite=diplomados");
  });

  it("redirige al login preservando la solicitud si la sesión venció", async () => {
    jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: false, estadoHttp: 401, error: "Inicia sesión nuevamente" });
    jest.spyOn(solicitudes, "opciones");
    render(<AsistenteCertificacion seleccion="diplomados" navegar={mockReplace} />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(
      "/login?continuar=%2Fcertificaciones%2Finiciar-solicitud%3Ftramite%3Ddiplomados",
    ));
    expect(solicitudes.opciones).not.toHaveBeenCalled();
  });

  it("conserva el trámite de Doctorado al enviar al visitante al login", async () => {
    window.history.replaceState({}, "", "/grados-titulos/iniciar-solicitud?tramite=doctor");
    jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: false, estadoHttp: 401, codigo: "SESION_AUSENTE" });
    render(<AsistenteCertificacion seleccion="doctor" navegar={mockReplace} />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(
      "/login?continuar=%2Fgrados-titulos%2Finiciar-solicitud%3Ftramite%3Ddoctor",
    ));
  });

  it("busca Doctorado entre todas las matrículas y ofrece solo programas compatibles", async () => {
    const requisito = opciones.programas[0].tramites[0].requisitos;
    jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: perfil });
    jest.spyOn(solicitudes, "opciones").mockResolvedValue({ ok: true, datos: {
      ...opciones,
      programas: [
        ...opciones.programas,
        { id: 8, nombre: "Doctorado A", tipo: "doctorado", activo: true,
          tramites: [{ clave: "doctor", nombre: "Grado de Doctor", tipoTramite: "grado_doctor", requisitos: requisito }] },
        { id: 9, nombre: "Doctorado B", tipo: "doctorado", activo: true,
          tramites: [{ clave: "doctor", nombre: "Grado de Doctor", tipoTramite: "grado_doctor", requisitos: requisito }] },
      ],
    } });
    render(<AsistenteCertificacion seleccion="doctor" programaInicial="9" navegar={mockReplace} />);
    await screen.findByRole("heading", { name: "Datos personales" });
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    const selector = screen.getByLabelText("Programa académico");
    expect(selector).toHaveValue("9");
    expect(screen.getByRole("option", { name: "Doctorado A" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: opciones.programas[0].nombre })).not.toBeInTheDocument();
  });

  it("exige seleccionar explícitamente cuando hay varias matrículas compatibles", async () => {
    const requisito = opciones.programas[0].tramites[0].requisitos;
    const doctorados = [8, 9].map((id) => ({
      id, nombre: `Doctorado ${id}`, tipo: "doctorado", activo: true,
      tramites: [{ clave: "doctor", nombre: "Grado de Doctor", tipoTramite: "grado_doctor", requisitos: requisito }],
    }));
    jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: perfil });
    jest.spyOn(solicitudes, "opciones").mockResolvedValue({ ok: true, datos: { ...opciones, programas: doctorados } });
    render(<AsistenteCertificacion seleccion="doctor" navegar={mockReplace} />);
    await screen.findByRole("heading", { name: "Datos personales" });
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    const selector = screen.getByLabelText("Programa académico");
    expect(selector).toHaveValue("");
    expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
    fireEvent.change(selector, { target: { value: "9" } });
    expect(screen.getByRole("button", { name: "Continuar" })).toBeEnabled();
  });

  it("identifica cada programa bloqueado aunque otra matrícula permita tramitar", async () => {
    const requisitos = opciones.programas[0].tramites[0].requisitos;
    jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: perfil });
    jest.spyOn(solicitudes, "opciones").mockResolvedValue({ ok: true, datos: {
      ...opciones,
      programas: [{ id: 8, nombre: "Doctorado habilitado", tipo: "doctorado", activo: true,
        tramites: [{ clave: "doctor", nombre: "Grado de Doctor", tipoTramite: "grado_doctor", requisitos }] }],
      matriculas: [
        { id: 8, matriculaId: 80, nombre: "Doctorado habilitado", tipo: "doctorado", activo: true, codigoUniv: "A-80", estadoAcad: "egresado", fechaInicio: "2020-01-01", fechaFin: null, claveTramite: "doctor", motivo: null,
          tramites: [{ clave: "doctor", nombre: "Grado de Doctor", tipoTramite: "grado_doctor", requisitos }] },
        { id: 9, matriculaId: 90, nombre: "Maestría bloqueada", tipo: "maestria", activo: true, codigoUniv: "B-90", estadoAcad: "suspendido", fechaInicio: "2020-01-01", fechaFin: null, claveTramite: "maestro", motivo: "matricula_no_habilitada", tramites: [] },
      ],
      motivo: null,
    } });

    render(<AsistenteCertificacion seleccion="doctor" navegar={mockReplace} />);
    expect(await screen.findByRole("heading", { name: "Datos personales" })).toBeInTheDocument();
    const bloqueo = within(screen.getByRole("region", { name: "Programas que requieren revisión" })).getByRole("listitem");
    expect(bloqueo).toHaveTextContent(/Maestría bloqueada/);
    expect(bloqueo).toHaveTextContent(/no está habilitada para solicitar este trámite/i);
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(screen.getByLabelText("Programa académico")).toHaveValue("8");
  });

  it("permite reintentar cuando falla la consulta de elegibilidad", async () => {
    jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: perfil });
    jest.spyOn(solicitudes, "opciones")
      .mockResolvedValueOnce({ ok: false, error: "No se pudo consultar la disponibilidad" })
      .mockResolvedValueOnce({ ok: true, datos: opciones });

    render(<AsistenteCertificacion seleccion="diplomados" navegar={mockReplace} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo consultar la disponibilidad");
    fireEvent.click(screen.getByRole("button", { name: "Reintentar conexión" }));
    expect(await screen.findByRole("heading", { name: "Datos personales" })).toBeInTheDocument();
    expect(solicitudes.opciones).toHaveBeenCalledTimes(2);
  });

  it("reintenta una conexión fallida y vuelve al login si no hay sesión", async () => {
    jest.spyOn(solicitudes, "perfil")
      .mockResolvedValueOnce({ ok: false, error: "No se pudo conectar con el servidor" })
      .mockResolvedValueOnce({ ok: false, estadoHttp: 401 });
    render(<AsistenteCertificacion seleccion="diplomados" navegar={mockReplace} />);
    fireEvent.click(await screen.findByRole("button", { name: "Reintentar conexión" }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(
      "/login?continuar=%2Fcertificaciones%2Finiciar-solicitud%3Ftramite%3Ddiplomados",
    ));
  });

  it("distingue una sesión válida sin matrícula de una sesión ausente", async () => {
    jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: { ...perfil, estudiante: null } });
    jest.spyOn(solicitudes, "opciones").mockResolvedValue({ ok: true, datos: {
      programas: [], programaRegistrado: null, motivo: "sin_matricula",
    } });
    render(<AsistenteCertificacion seleccion="maestro" navegar={mockReplace} />);
    expect(await screen.findByText(/no tiene una matrícula de estudiante vinculada/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Solicitar orientación" })).toHaveAttribute("href", "/ayuda");
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it.each([
    ["maestro", "maestria", "grado_maestro", "Grado de Maestro"],
    ["doctor", "doctorado", "grado_doctor", "Grado de Doctor"],
    ["segunda-especialidad", "segunda_especialidad", "titulo_segunda_especialidad", "Título de Segunda Especialidad"],
    ["modulos", "certificacion_modulos", "certificacion_modulos", "Certificaciones por Módulos"],
  ])("muestra el trámite %s y los datos del titular", async (clave, tipo, tipoTramite, nombre) => {
    const programa = { id: 7, nombre: "Programa de prueba", tipo, activo: true };
    jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: {
      ...perfil, estudiante: { ...perfil.estudiante, programa },
    } });
    jest.spyOn(solicitudes, "opciones").mockResolvedValue({ ok: true, datos: {
      programas: [{ ...programa, tramites: [{ clave, nombre, tipoTramite, requisitos: opciones.programas[0].tramites[0].requisitos }] }],
      programaRegistrado: programa, motivo: null,
    } });
    render(<AsistenteCertificacion seleccion={clave} navegar={mockReplace} />);
    expect(await screen.findByRole("heading", { name: "Datos personales" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(screen.getByLabelText("Trámite disponible")).toHaveValue(tipoTramite);
  });

  it("explica que la matrícula no corresponde a un programa certificable y ofrece ayuda", async () => {
    jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: perfil });
    jest.spyOn(solicitudes, "opciones").mockResolvedValue({ ok: true, datos: {
      programas: [{ id: 7, nombre: "Maestría de prueba", tipo: "maestria", activo: true, tramites: [{ clave: "maestro", nombre: "Grado de Maestro", tipoTramite: "grado_maestro", requisitos: [] }] }], programaRegistrado: { id: 7, nombre: "Maestría de prueba", tipo: "maestria", activo: true }, motivo: null,
    } });
    render(<AsistenteCertificacion seleccion="diplomados" navegar={mockReplace} />);
    expect(await screen.findByText(/Tu programa registrado es Maestría de prueba/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Solicitar orientación" })).toHaveAttribute("href", "/ayuda");
  });

  it("presenta los cinco pasos y crea un borrador del programa seleccionado", async () => {
    server.use(
      http.get("*/api/sigep/solicitudes/33/pagos", () => HttpResponse.json([])),
      http.get("*/api/sigep/pagos/medios", () => HttpResponse.json([])),
      http.get("*/api/sigep/solicitudes/33/pagos/configuracion", () => HttpResponse.json({ requerido: false, monto: null })),
    );
    jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: perfil });
    jest.spyOn(solicitudes, "opciones").mockResolvedValue({ ok: true, datos: opciones });
    const borrador = {
      id: 33, codigo: "SIGEP-TEST", estado: "borrador", tipoTramite: "certificado_diplomado", presentadoEn: null,
      observaciones: null, programa: { nombre: "Diplomado de prueba" }, documentos: [],
      validaciones: [{ id: 44, estado: "pendiente", observacion: null, plantilla: opciones.programas[0].tramites[0].requisitos[0] }], historial: [],
    };
    jest.spyOn(solicitudes, "crear").mockResolvedValue({ ok: true, datos: borrador });
    render(<AppRouterContext.Provider value={{ push: mockReplace } as never}><AsistenteCertificacion seleccion="diplomados" navegar={mockReplace} /></AppRouterContext.Provider>);
    expect(await screen.findByRole("heading", { name: "Datos personales" })).toBeInTheDocument();
    expect(screen.getByText(perfil.dni)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(screen.getByLabelText("Programa académico")).toHaveValue("7");
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    await waitFor(() => expect(solicitudes.crear).toHaveBeenCalledWith("certificado_diplomado", 7));
    expect(await screen.findByRole("heading", { name: "Requisitos académicos" })).toBeInTheDocument();
    expect(screen.getByText("PDF de prueba")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Guardar borrador" }));
    expect(await screen.findByText(/Borrador guardado/)).toBeInTheDocument();
    const conDocumento = { ...borrador, documentos: [{ id: 50, nombre: "PDF de prueba", tipoDoc: "11" }] };
    server.use(http.put("*/api/sigep/solicitudes/33/documentos/11", () => HttpResponse.json(conDocumento)));
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText(/Adjunta los PDF solicitados/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/PDF de prueba · Pendiente/), {
      target: { files: [new NodeFile(["%PDF-1.7\n%%EOF"], "requisito.pdf", { type: "application/pdf" })] },
    });
    await waitFor(() => expect(screen.getByText(/PDF de prueba · Adjunto/)).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText("Confirma tu solicitud")).toBeInTheDocument();
    jest.spyOn(solicitudes, "presentar").mockResolvedValue({ ok: true, datos: { ...conDocumento, estado: "presentado", presentadoEn: "2026-11-26T12:00:00.000Z" } });
    fireEvent.click(screen.getByRole("button", { name: "Presentar solicitud" }));
    expect(await screen.findByText(/Solicitud presentada\. Expediente/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Consultar expediente en Mis Trámites" })).toHaveAttribute("href", "/mis-tramites/expedientes#expediente-33");
  });
});

describe("Ingresar con otra cuenta", () => {
  const nombreBoton = "Ingresar con otra cuenta";
  const avisoNoCorresponde = "El trámite solicitado no corresponde a tu matrícula";
  const rutaDoctor = "/grados-titulos/iniciar-solicitud?tramite=doctor";
  const loginDoctor = `/login?continuar=${encodeURIComponent(rutaDoctor)}`;
  const requisitos = opciones.programas[0].tramites[0].requisitos;
  const formDataOriginal = globalThis.FormData;
  const maestria = {
    id: 7, nombre: "Maestría de prueba", tipo: "maestria", activo: true,
    tramites: [{ clave: "maestro", nombre: "Grado de Maestro", tipoTramite: "grado_maestro", requisitos }],
  };
  const doctorado = {
    id: 8, nombre: "Doctorado de prueba", tipo: "doctorado", activo: true,
    tramites: [{ clave: "doctor", nombre: "Grado de Doctor", tipoTramite: "grado_doctor", requisitos }],
  };
  const soloMaestria: OpcionesSolicitud = { programas: [maestria], programaRegistrado: maestria, motivo: null };

  function simularCuenta(datos: OpcionesSolicitud = soloMaestria) {
    jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: perfil });
    jest.spyOn(solicitudes, "opciones").mockResolvedValue({ ok: true, datos });
  }

  async function abrirAviso() {
    simularCuenta();
    const vista = render(<AsistenteCertificacion seleccion="doctor" navegar={mockReplace} />);
    return { ...vista, boton: await screen.findByRole("button", { name: nombreBoton }) };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    window.history.replaceState({}, "", rutaDoctor);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    globalThis.FormData = formDataOriginal;
    window.history.replaceState({}, "", "/");
  });

  describe("cambio de cuenta", () => {
    it.each([
      ["Grados y Títulos", "doctor", false],
      ["Certificaciones", "diplomados", true],
      ["Grados y Títulos sin trámite concreto", undefined, true],
    ])("aparece en %s y conserva el contenido del aviso", async (_caso, seleccion, certificaciones) => {
      simularCuenta();
      render(<AsistenteCertificacion seleccion={seleccion} certificaciones={certificaciones} navegar={mockReplace} />);
      const boton = await screen.findByRole("button", { name: nombreBoton });
      expect(boton.tagName).toBe("BUTTON");
      expect(boton).toHaveAttribute("type", "button");
      expect(screen.getByRole("heading", { name: avisoNoCorresponde })).toBeInTheDocument();
      expect(screen.getByText("Tu programa registrado es Maestría de prueba.")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Grado de Maestro · Maestría de prueba" }))
        .toHaveAttribute("href", "/grados-titulos/iniciar-solicitud?tramite=maestro&programa=7");
      expect(screen.getByRole("link", { name: "Solicitar orientación" })).toHaveAttribute("href", "/ayuda");
    });

    it.each([["Enter", "{Enter}"], ["Espacio", " "]])("se activa con %s desde el teclado", async (_tecla, entrada) => {
      const logout = jest.spyOn(authService, "logout").mockResolvedValue({ ok: true, datos: { ok: true } });
      const usuario = userEvent.setup();
      const { boton } = await abrirAviso();
      while (document.activeElement !== boton) {
        await usuario.tab();
        expect(document.activeElement).not.toBe(document.body);
      }
      await usuario.keyboard(entrada);
      expect(logout).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(loginDoctor));
    });

    it("cierra la sesión una vez y después navega con el trámite y el programa fijados al pulsar", async () => {
      const ruta = `${rutaDoctor}&programa=9`;
      window.history.replaceState({}, "", ruta);
      let resolver!: (valor: { ok: boolean; datos: { ok: boolean } }) => void;
      const logout = jest.spyOn(authService, "logout").mockReturnValue(new Promise((listo) => { resolver = listo; }));
      const { boton, container } = await abrirAviso();

      fireEvent.click(boton);
      fireEvent.click(boton);
      expect(logout).toHaveBeenCalledTimes(1);
      expect(boton).toBeDisabled();
      expect(container.querySelector("section")).toHaveAttribute("aria-busy", "true");
      expect(mockReplace).not.toHaveBeenCalled();
      expect(screen.getByText("Grado de Maestro · Maestría de prueba")).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /Grado de Maestro/ })).not.toBeInTheDocument();

      window.history.replaceState({}, "", "/ayuda");
      await act(async () => resolver({ ok: true, datos: { ok: true } }));
      expect(mockReplace).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith(`/login?continuar=${encodeURIComponent(ruta)}`);
      expect(boton).toBeDisabled();
    });

    it.each([
      ["compatible", { programas: [doctorado], programaRegistrado: doctorado, motivo: null }],
      ["tampoco compatible", soloMaestria],
    ] as [string, OpcionesSolicitud][])("vuelve al asistente de Doctorado tras el login con una cuenta %s", async (caso, nuevas) => {
      window.history.replaceState({}, "", `${rutaDoctor}&programa=9`);
      jest.spyOn(authService, "logout").mockResolvedValue({ ok: true, datos: { ok: true } });
      const ingresar = jest.spyOn(solicitudes, "ingresar").mockResolvedValue({ ok: true, datos: { usuario: perfil } });
      const aviso = await abrirAviso();
      fireEvent.click(aviso.boton);
      await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
      const destino = new URL(String(mockReplace.mock.calls[0][0]), window.location.origin);
      expect(destino.pathname).toBe("/login");
      aviso.unmount();

      // Location.replace no es configurable en jsdom; se observa en su implementación interna.
      const interno = Object.getOwnPropertySymbols(window.location).find(({ description }) => description === "impl")!;
      const prototipo = Object.getPrototypeOf(Reflect.get(window.location, interno)) as { replace(url: string): void };
      const reemplazar = jest.spyOn(prototipo, "replace").mockImplementation(() => undefined);
      // jest.setup usa el FormData de undici, que no admite formularios del DOM.
      class FormDataDom {
        constructor(private formulario: HTMLFormElement) {}
        get(nombre: string) { return (this.formulario.elements.namedItem(nombre) as HTMLInputElement).value; }
      }
      globalThis.FormData = FormDataDom as unknown as typeof FormData;
      server.use(http.get("*/api/sigep/auth/google/estado", () => HttpResponse.json({ habilitado: false })));

      const login = render(<SearchParamsContext.Provider value={destino.searchParams}><Login /></SearchParamsContext.Provider>);
      expect(await screen.findByText(/Google aún no está habilitado/)).toBeInTheDocument();
      expect(screen.queryByText(/Tu sesión expiró/)).not.toBeInTheDocument();
      expect(screen.getByLabelText("Contraseña")).toHaveValue("");
      expect(ingresar).not.toHaveBeenCalled();
      expect(reemplazar).not.toHaveBeenCalled();
      fireEvent.change(screen.getByLabelText("DNI"), { target: { value: "99008001" } });
      fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "clave-sintetica" } });
      fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
      await waitFor(() => expect(reemplazar).toHaveBeenCalledWith(`${rutaDoctor}&programa=9`));
      expect(ingresar).toHaveBeenCalledWith("99008001", "clave-sintetica");
      login.unmount();

      const final = new URL(reemplazar.mock.calls[0][0], window.location.origin);
      window.history.replaceState({}, "", final.pathname + final.search);
      const tramite = final.searchParams.get("tramite")!;
      expect(esTramite(tramite)).toBe(true);
      simularCuenta(nuevas);
      render(<AsistenteCertificacion seleccion={tramite} programaInicial={final.searchParams.get("programa")!} navegar={mockReplace} />);
      if (caso === "compatible") {
        expect(await screen.findByRole("heading", { name: "Datos personales" })).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
        expect(screen.getByLabelText("Trámite disponible")).toHaveValue("grado_doctor");
        expect(screen.getByLabelText("Programa académico")).toHaveValue("8");
        expect(screen.queryByRole("button", { name: nombreBoton })).not.toBeInTheDocument();
      } else {
        expect(await screen.findByRole("button", { name: nombreBoton })).toBeEnabled();
      }
    });
  });

  describe("cierre fallido", () => {
    it.each([
      ["la red", () => Promise.resolve({ ok: false, error: "No se pudo conectar con el servidor" })],
      ["la API", () => Promise.resolve({ ok: false, estadoHttp: 500, error: "Error del servidor" })],
      ["una sesión ya vencida", () => Promise.resolve({ ok: false, estadoHttp: 401, codigo: "SESION_EXPIRADA" })],
      ["una promesa rechazada", () => Promise.reject(new Error("fallo"))],
    ])("redirige con el trámite preservado si falla por %s", async (_caso, respuesta) => {
      jest.spyOn(authService, "logout").mockImplementation(respuesta);
      const { boton, container } = await abrirAviso();
      fireEvent.click(boton);
      await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(loginDoctor));
      expect(mockReplace).toHaveBeenCalledTimes(1);
      expect(boton).toBeDisabled();
      expect(container.querySelector("section")).toHaveAttribute("aria-busy", "true");
      expect(screen.queryByRole("link", { name: /Grado de Maestro/ })).not.toBeInTheDocument();
    });

    it.each(["resuelta", "rechazada"])("redirige a los 5 segundos e ignora una respuesta tardía %s", async (tipo) => {
      let resolver!: (valor: { ok: boolean }) => void;
      let rechazar!: (problema: Error) => void;
      jest.spyOn(authService, "logout").mockReturnValue(new Promise((listo, fallo) => { resolver = listo; rechazar = fallo; }));
      const { boton } = await abrirAviso();
      jest.useFakeTimers();
      fireEvent.click(boton);
      await act(() => jest.advanceTimersByTimeAsync(4_999));
      expect(mockReplace).not.toHaveBeenCalled();
      await act(() => jest.advanceTimersByTimeAsync(1));
      expect(mockReplace).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith(loginDoctor);
      await act(async () => {
        if (tipo === "resuelta") resolver({ ok: true });
        else rechazar(new Error("tardío"));
      });
      expect(mockReplace).toHaveBeenCalledTimes(1);
      expect(boton).toBeDisabled();
    });

    it("no deja temporizadores pendientes ni repite la navegación tras un cierre correcto", async () => {
      jest.spyOn(authService, "logout").mockResolvedValue({ ok: true, datos: { ok: true } });
      const { boton } = await abrirAviso();
      jest.useFakeTimers();
      const programar = jest.spyOn(globalThis, "setTimeout");
      const cancelar = jest.spyOn(globalThis, "clearTimeout");
      fireEvent.click(boton);
      await act(() => jest.advanceTimersByTimeAsync(0));
      expect(mockReplace).toHaveBeenCalledTimes(1);
      const espera = programar.mock.calls.findIndex(([, demora]) => demora === 5_000);
      expect(espera).toBeGreaterThanOrEqual(0);
      expect(cancelar).toHaveBeenCalledWith(programar.mock.results[espera].value as ReturnType<typeof setTimeout>);
      await act(() => jest.advanceTimersByTimeAsync(10_000));
      expect(mockReplace).toHaveBeenCalledTimes(1);
    });
  });

  describe("ausencia del botón", () => {
    const sinBoton = () => expect(screen.queryByRole("button", { name: nombreBoton })).not.toBeInTheDocument();
    const avisoBloqueo = "No hay un trámite habilitado para tu matrícula";
    const bloqueada: Matricula = {
      ...doctorado, tramites: [], matriculaId: 80, codigoUniv: "TEST-8", estadoAcad: "suspendido", fechaInicio: "2026-01-01",
      fechaFin: null, claveTramite: "doctor", motivo: "matricula_no_habilitada",
    };
    const habilitada: Matricula = {
      ...maestria, matriculaId: 70, codigoUniv: "TEST-7", estadoAcad: "activo", fechaInicio: "2026-01-01",
      fechaFin: null, claveTramite: "maestro", motivo: null,
    };

    it("no aparece con un trámite compatible", async () => {
      simularCuenta({ programas: [doctorado], programaRegistrado: doctorado, motivo: null });
      render(<AsistenteCertificacion seleccion="doctor" navegar={mockReplace} />);
      expect(await screen.findByRole("heading", { name: "Datos personales" })).toBeInTheDocument();
      sinBoton();
    });

    it.each(["perfil", "opciones"] as const)("no aparece sin sesión detectada en %s y conserva la redirección", async (origen) => {
      simularCuenta();
      jest.spyOn(solicitudes, origen).mockResolvedValue({ ok: false, estadoHttp: 401, codigo: "SESION_EXPIRADA" });
      render(<AsistenteCertificacion seleccion="doctor" navegar={mockReplace} />);
      await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`${loginDoctor}&sesion=expirada`));
      expect(await screen.findByRole("heading", { name: "Asistente de solicitud" })).toBeInTheDocument();
      sinBoton();
    });

    it("no aparece durante la carga", () => {
      jest.spyOn(solicitudes, "perfil").mockReturnValue(new Promise(() => undefined));
      render(<AsistenteCertificacion seleccion="doctor" navegar={mockReplace} />);
      expect(screen.getByRole("status")).toHaveTextContent("Verificando sesión");
      sinBoton();
    });

    it.each(["perfil", "opciones"] as const)("no aparece ante un error de conexión en %s", async (origen) => {
      simularCuenta();
      jest.spyOn(solicitudes, origen).mockResolvedValue({ ok: false, error: "Sin conexión" });
      render(<AsistenteCertificacion seleccion="doctor" navegar={mockReplace} />);
      expect(await screen.findByRole("alert")).toHaveTextContent("Sin conexión");
      sinBoton();
    });

    it("no aparece con un rol distinto de estudiante", async () => {
      simularCuenta();
      jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: { ...perfil, rol: "operador" } });
      render(<AsistenteCertificacion seleccion="doctor" navegar={mockReplace} />);
      expect(await screen.findByRole("alert")).toHaveTextContent("requiere una cuenta con rol de estudiante");
      sinBoton();
    });

    it.each([
      "sin_matricula", "programa_inactivo", "sin_requisitos_activos", "tramite_deshabilitado",
      "plantilla_no_publicada", "matricula_no_habilitada",
    ] as const)("no aparece con el motivo %s", async (motivo) => {
      simularCuenta({ programas: [], programaRegistrado: motivo === "sin_matricula" ? null : doctorado, motivo });
      render(<AsistenteCertificacion seleccion="doctor" navegar={mockReplace} />);
      expect(await screen.findByRole("heading", { name: avisoBloqueo })).toBeInTheDocument();
      sinBoton();
    });

    it.each([
      ["sin programa en la dirección", undefined],
      ["con el programa bloqueado", "8"],
      ["con un programa ajeno a la cuenta", "9"],
    ])("no aparece si la matrícula del trámite está bloqueada, %s", async (_caso, programaInicial) => {
      simularCuenta({ ...soloMaestria, matriculas: [habilitada, bloqueada] });
      render(<AsistenteCertificacion seleccion="doctor" programaInicial={programaInicial} navegar={mockReplace} />);
      expect(await screen.findByRole("heading", { name: avisoBloqueo })).toBeInTheDocument();
      expect(screen.getByText(/La matrícula de Doctorado de prueba no está habilitada/)).toBeInTheDocument();
      sinBoton();
    });
  });
});
