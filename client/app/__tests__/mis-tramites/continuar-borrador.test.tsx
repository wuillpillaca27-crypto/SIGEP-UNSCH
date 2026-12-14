import { beforeEach, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Asistente from "@/app/grados-titulos/iniciar-solicitud/asistente";
import { solicitudes, type Solicitud } from "@/app/grados-titulos/solicitudes-api";
import Seguimiento from "@/app/mis-tramites/expedientes/seguimiento";

const requisito = { id: 31, nombre: "Requisito de la constancia", descripcion: "Fixture local.", tipo: "documental", obligatorio: true };
// Trámite del catálogo que no es el principal del programa: antes no se podía retomar.
const borrador = {
  id: 44, codigo: "SOL-44", estado: "borrador", tipoTramite: "constancia", presentadoEn: null, observaciones: null,
  programa: { id: 2, nombre: "Maestría A" }, configuracionTramiteId: 7,
  configuracionTramite: { id: 7, nombre: "Constancia de egreso", descripcion: null, monto: "85.00", plazos: null },
  documentos: [], validaciones: [{ id: 1, estado: "pendiente", observacion: null, plantilla: requisito }], historial: [], pagos: [],
} as Solicitud;

beforeEach(() => {
  jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: { nombres: "Ana", apellidos: "Prueba", dni: "00000001", email: "ana@test.invalid", rol: "estudiante", estudiante: null } });
  jest.spyOn(solicitudes, "opciones").mockResolvedValue({ ok: true, datos: { programas: [], programaRegistrado: null, motivo: "sin_requisitos_activos" } });
  jest.spyOn(solicitudes, "listar").mockResolvedValue({ ok: true, datos: [borrador] });
});

it("Mis solicitudes enlaza al borrador exacto del catálogo y a su pago", async () => {
  render(<Seguimiento vista="solicitudes" />);
  expect(await screen.findByRole("heading", { name: "Constancia de egreso" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Continuar borrador" })).toHaveAttribute("href", "/mis-tramites/solicitudes/continuar?solicitudId=44");
  expect(screen.getByRole("link", { name: "Pagar: Constancia de egreso · Maestría A" })).toHaveAttribute("href", "/mis-tramites/pagos?solicitudId=44");
  expect(screen.getByText("Pendiente de pago")).toBeInTheDocument();
});

it("el asistente retoma ese borrador con sus requisitos y guarda la misma configuración", async () => {
  const crear = jest.spyOn(solicitudes, "crear").mockResolvedValue({ ok: true, datos: borrador });
  render(<Asistente solicitudInicial={44} />);
  expect(await screen.findByText("Requisito de la constancia")).toBeInTheDocument();
  expect(screen.getByText(/Maestría A · Constancia de egreso/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
  expect(screen.getByLabelText(/Requisito de la constancia · Pendiente/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Guardar borrador" }));
  await waitFor(() => expect(crear).toHaveBeenCalledWith("constancia", 2, 7));
});

it("no abre un borrador ajeno o ya presentado", async () => {
  render(<Asistente solicitudInicial={99} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("No se encontró ese borrador en tu cuenta.");
  expect(screen.queryByRole("list", { name: "Pasos de la solicitud" })).not.toBeInTheDocument();
});
