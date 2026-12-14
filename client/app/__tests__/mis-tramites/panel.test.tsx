import { expect, it } from "@jest/globals";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { server } from "@/jest.setup";
import Panel from "@/app/mis-tramites/page";
import { PerfilEstudiante } from "@/app/mis-tramites/sesion";

it("calcula indicadores desde solicitudes propias y permite marcar notificaciones", async () => {
  const solicitud = {
    id: 9, codigo: "SIGEP-TEST-9", estado: "observado", tipoTramite: "grado_doctor", presentadoEn: "2026-10-10T12:00:00.000Z",
    observaciones: "Adjuntar corrección", programa: { id: 4, nombre: "Doctorado de prueba" },
    configuracionTramite: { id: 2, nombre: "Grado de Doctor", descripcion: null, monto: "250.00", plazos: "20 días" },
    pagos: [{ id: 5, estado: "observado", modalidad: "caja_unsch", actualizadoEn: "2026-10-12T12:00:00.000Z" }],
    documentos: [{ id: 17, nombre: "Constancia", tipoDoc: "documento_emitido" }],
    validaciones: [{ id: 18, estado: "observado", observacion: "Firma pendiente", plantilla: { id: 2, nombre: "Firma", descripcion: "Firmar", tipo: "documental", obligatorio: true } }],
    historial: [{ id: 21, estadoDespues: "observado", creadoEn: "2026-10-11T12:00:00.000Z", motivo: "Revisar firma" }],
  };
  const solicitudAprobada = { ...solicitud, id: 10, codigo: "SIGEP-TEST-10", validaciones: [], pagos: [{ id: 6, estado: "aprobado", modalidad: "caja_unsch", actualizadoEn: "2026-10-12T12:00:00.000Z" }] };
  const solicitudPorPagar = { ...solicitud, id: 11, codigo: "SIGEP-TEST-11", estado: "borrador", presentadoEn: null, validaciones: [], documentos: [], historial: [], pagos: [] };
  const solicitudGratuita = { ...solicitudPorPagar, id: 12, codigo: "SIGEP-TEST-12", configuracionTramite: { ...solicitud.configuracionTramite, nombre: "Constancia gratuita", monto: null } };
  let marcadasTodas = false;
  server.use(
    http.get("*/api/sigep/solicitudes", () => HttpResponse.json([solicitud, solicitudAprobada, solicitudPorPagar, solicitudGratuita])),
    http.get("*/api/sigep/solicitudes/notificaciones", () => HttpResponse.json({
      datos: [
        { id: 3, solicitudId: 9, tipo: "observacion_registrada", mensaje: "Hay una observación", leida: false, creadoEn: "2026-10-11T12:00:00.000Z", leidaEn: null },
        { id: 4, solicitudId: 9, tipo: "estado_en_revision", mensaje: "Expediente en revisión", leida: false, creadoEn: "2026-10-12T12:00:00.000Z", leidaEn: null },
      ],
      noLeidas: marcadasTodas ? 0 : 2,
    })),
    http.patch("*/api/sigep/solicitudes/notificaciones/:id/leer", () => HttpResponse.json({ ok: true })),
    http.patch("*/api/sigep/solicitudes/notificaciones/leer-todas", () => {
      marcadasTodas = true;
      return HttpResponse.json({ actualizadas: 1 });
    }),
  );

  render(<PerfilEstudiante.Provider value={{ nombres: "Estudiante", apellidos: "Prueba", dni: "00000001", email: "estudiante@test.invalid", rol: "estudiante", estudiante: null }}>
    <Panel />
  </PerfilEstudiante.Provider>);

  expect(await screen.findByText("Actividad reciente")).toBeInTheDocument();
  const pagos = within(screen.getByRole("region", { name: "Pagos por solicitud" }));
  const pagar = pagos.getByRole("link", { name: /^Pagar: Grado de Doctor/ });
  expect(pagar).toHaveAttribute("href", "/mis-tramites/pagos?solicitudId=11");
  expect(pagos.getAllByRole("link", { name: /^Ver pago: Grado de Doctor/ }).map((enlace) => enlace.getAttribute("href")))
    .toEqual(["/mis-tramites/pagos?solicitudId=9", "/mis-tramites/pagos?solicitudId=10"]);
  for (const estado of ["Pendiente de pago", "Observado", "Aprobado"]) expect(pagos.getByText(estado)).toHaveClass("badge");
  expect(pagos.queryByText(/Constancia gratuita/)).not.toBeInTheDocument();
  const indicadorObservado = screen.getAllByText("Observaciones pendientes", { exact: true }).find((elemento) => elemento.closest("a"));
  expect(indicadorObservado?.closest("a")).toHaveTextContent("1");
  expect(screen.getByText("Hay una observación")).toBeInTheDocument();
  const fila = screen.getByText("Hay una observación").closest("li");
  fireEvent.click(within(fila!).getByRole("button", { name: "Marcar notificación como leída" }));
  await waitFor(() => expect(within(fila!).queryByRole("button", { name: "Marcar notificación como leída" })).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: "Marcar todas como leídas" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Marcar todas como leídas" })).not.toBeInTheDocument());
});

it("muestra TRAMITAR Y PAGAR aun cuando falle la carga del resumen", async () => {
  server.use(
    http.get("*/api/sigep/solicitudes", () => HttpResponse.error()),
    http.get("*/api/sigep/solicitudes/notificaciones", () => HttpResponse.json({ datos: [], noLeidas: 0 })),
  );
  render(<PerfilEstudiante.Provider value={{ nombres: "Egresada", apellidos: "Prueba", dni: "00000002", email: "egresada@test.invalid", rol: "estudiante", estudiante: null }}>
    <Panel />
  </PerfilEstudiante.Provider>);

  const tramitar = await screen.findByRole("link", { name: "TRAMITAR Y PAGAR" });
  expect(tramitar).toHaveAttribute("href", "/tramitar-y-pagar");
  expect(screen.getAllByRole("link", { name: "TRAMITAR Y PAGAR" })).toHaveLength(1);
  expect(screen.queryByRole("link", { name: "Nueva solicitud" })).not.toBeInTheDocument();
  expect(await screen.findByRole("alert")).toBeInTheDocument();
});
