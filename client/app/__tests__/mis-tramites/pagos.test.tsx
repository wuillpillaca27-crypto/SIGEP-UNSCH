import { beforeEach, expect, jest, test } from "@jest/globals";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MediosPago from "../../components/MediosPago";

const pago = { id: 12, monto: "85.00", modalidad: "caja_unsch", numeroOperacion: "FIXTURE-12", estado: "pendiente_validacion", comprobanteNombre: "fixture.pdf" };

beforeEach(() => {
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "POST") return { ok: false, json: async () => ({ error: "No se pudo crear el pago: monto no disponible" }) } as Response;
    const url = String(input);
    const body = url.includes("/medios") ? [{ modalidad: "yape", disponible: false, mensaje: "no disponible" }] : url.includes("/configuracion") ? { requerido: true, monto: "85.00" } : [pago];
    return { ok: true, json: async () => body } as Response;
  }) as typeof fetch;
});

test("muestra el importe oficial, un medio no disponible y el estado del pago", async () => {
  render(<MediosPago solicitudId={4} />);
  expect(await screen.findByText(/Yape:/)).toBeInTheDocument();
  expect(screen.getByText(/no disponible/)).toBeInTheDocument();
  expect(screen.getByText(/Monto oficial: S\/ 85.00/)).toBeInTheDocument();
  expect(screen.getByText("Estado: pendiente validacion")).toBeInTheDocument();
});

test("expone el error del servidor al intentar crear un pago", async () => {
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "POST") return { ok: false, json: async () => ({ error: "No se pudo crear el pago: monto no disponible" }) } as Response;
    const url = String(input);
    const data = url.includes("/configuracion") ? { requerido: true, monto: "85.00" } : url.includes("/medios") ? [] : [];
    return { ok: true, json: async () => data } as Response;
  }) as typeof fetch;
  const user = userEvent.setup();
  render(<MediosPago solicitudId={4} />);
  await user.click(await screen.findByRole("button", { name: "Registrar pago" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("monto no disponible");
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/solicitudes/4/pagos"), expect.objectContaining({ method: "POST" })));
});
