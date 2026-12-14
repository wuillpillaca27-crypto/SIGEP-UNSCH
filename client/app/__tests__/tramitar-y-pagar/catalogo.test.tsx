import { beforeEach, expect, jest, test } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import CatalogoTramites from "../../tramitar-y-pagar/page";
import { solicitudes, type Solicitud } from "../../grados-titulos/solicitudes-api";
const mockPush = jest.fn();

function renderCatalogo() {
  return render(<AppRouterContext.Provider value={{ push: mockPush } as never}><CatalogoTramites /></AppRouterContext.Provider>);
}

const opciones = [
  { configuracionTramiteId: 1, matriculaId: 10, tipoTramite: "grado_maestro", nombre: "Grado de Maestro", descripcion: "Obtención del grado", plazo: "20 días", monto: "250.00", sinCosto: false, programa: { id: 2, nombre: "Maestría A" }, requisitos: [{ id: 1, nombre: "Certificado", descripcion: "", obligatorio: true, versionNorm: "1" }] },
  { configuracionTramiteId: 2, matriculaId: 10, tipoTramite: "constancia", nombre: "Constancia de egreso", descripcion: null, plazo: null, monto: null, sinCosto: true, programa: { id: 2, nombre: "Maestría A" }, requisitos: [] },
];

beforeEach(() => {
  mockPush.mockClear();
  jest.spyOn(solicitudes, "catalogo").mockResolvedValue({ ok: true, datos: { datos: opciones } });
  jest.spyOn(solicitudes, "crear").mockResolvedValue({ ok: true, datos: { id: 44 } as Solicitud });
});

test("lista trámites configurados con sus requisitos, plazo y monto o Sin costo", async () => {
  renderCatalogo();
  expect(await screen.findByRole("heading", { name: "Grado de Maestro" })).toBeInTheDocument();
  expect(screen.getByText(/Certificado/)).toBeInTheDocument();
  expect(screen.getAllByText("Plazo:")[0].parentElement).toHaveTextContent("20 días");
  expect(screen.getByText("S/ 250.00")).toBeInTheDocument();
  expect(screen.getByText("Sin costo")).toBeInTheDocument();
});

test("busca y filtra trámites, limpia filtros y encamina opciones pagables y gratuitas", async () => {
  renderCatalogo();
  await screen.findByRole("heading", { name: "Grado de Maestro" });
  fireEvent.change(screen.getByLabelText("Buscar por nombre"), { target: { value: "constancia" } });
  expect(screen.getByText("Constancia de egreso")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Grado de Maestro" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
  fireEvent.change(screen.getByLabelText("Filtrar por tipo"), { target: { value: "grado_maestro" } });
  expect(screen.getByRole("heading", { name: "Grado de Maestro" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Constancia de egreso" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Tramitar Grado de Maestro · Maestría A" }));
  await waitFor(() => expect(solicitudes.crear).toHaveBeenCalledWith("grado_maestro", 2, 1));
  expect(mockPush).toHaveBeenCalledWith("/mis-tramites/pagos?solicitudId=44");
});

test("una opción sin costo conserva el flujo actual de solicitudes", async () => {
  renderCatalogo();
  await screen.findByText("Constancia de egreso");
  fireEvent.click(screen.getByRole("button", { name: "Tramitar Constancia de egreso · Maestría A" }));
  await waitFor(() => expect(solicitudes.crear).toHaveBeenCalledWith("constancia", 2, 2));
  expect(mockPush).toHaveBeenCalledWith("/mis-tramites/solicitudes");
});


test("distingue la consulta en curso, la búsqueda sin resultados y el catálogo vacío", async () => {
  jest.spyOn(solicitudes, "catalogo").mockResolvedValueOnce({ ok: true, datos: { datos: [] } });
  const vacio = renderCatalogo();
  expect(screen.getByRole("status")).toHaveTextContent("Consultando los trámites");
  expect(await screen.findByText(/No hay trámites publicados/)).toBeInTheDocument();
  vacio.unmount();
  renderCatalogo();
  await screen.findByRole("heading", { name: "Grado de Maestro" });
  fireEvent.change(screen.getByLabelText("Buscar por nombre"), { target: { value: "inexistente" } });
  expect(screen.getByRole("status")).toHaveTextContent("No se encontraron trámites");
});

test("muestra el motivo cuando el servidor no permite iniciar el trámite", async () => {
  jest.spyOn(solicitudes, "crear").mockResolvedValue({ ok: false, error: "Tu programa aún no tiene un catálogo de requisitos activo" });
  renderCatalogo();
  fireEvent.click(await screen.findByRole("button", { name: /^Tramitar Grado de Maestro/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent("catálogo de requisitos activo");
  expect(mockPush).not.toHaveBeenCalled();
});
