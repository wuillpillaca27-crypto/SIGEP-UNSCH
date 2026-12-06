import { beforeEach, expect, jest, test } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import TesoreriaPage from "../../admin/tesoreria/page";

const pago = { id: 1, solicitudId: 8, monto: "125.50", modalidad: "caja_unsch", numeroOperacion: "FIXTURE-1", estado: "en_revision", comprobanteNombre: "fixture.pdf", solicitud: { codigo: "SOL-8", tipoTramite: "grado_doctor", usuario: { dni: "00000001", nombres: "Ada", apellidos: "Prueba" } } };
beforeEach(() => {
  global.fetch = jest.fn(async (input: RequestInfo | URL) => String(input).includes("/reporte")
    ? { ok: true, json: async () => ({ datos: [{ id: 1, estado: "en_revision", modalidad: "caja_unsch", cantidad: 1, montoRecaudado: "125.50" }], pagina: 1, limite: 25, total: 1 }) } as Response
    : { ok: true, json: async () => ({ datos: [pago], pagina: 1, limite: 25, total: 1 }) } as Response) as typeof fetch;
});

test("muestra pagos, filtros accesibles y reporte; permite acciones de revisión", async () => {
  render(<TesoreriaPage />);
  expect(await screen.findByText("SOL-8")).toBeInTheDocument();
  expect(screen.getByText("Ada Prueba (00000001)")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Pagos para revisión" })).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Reporte de pagos" })).toBeInTheDocument();
  expect(screen.getByLabelText("Filtrar por estado")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Filtrar por modalidad"), { target: { value: "caja_unsch" } });
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("modalidad=caja_unsch"), expect.anything()));
  expect(screen.getByRole("link", { name: "Ver comprobante" })).toHaveAttribute("href", expect.stringContaining("/pagos/1/comprobante"));
  expect(screen.getByRole("button", { name: "Aprobar" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Observar" })).toBeInTheDocument();
  const buscar = screen.getByLabelText("Buscar estudiante, trámite u operación");
  buscar.focus();
  expect(buscar).toHaveFocus();
  expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
});
