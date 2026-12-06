import { beforeEach, expect, jest, test } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MediosPago from "../../components/MediosPago";

const pago = { id: 9, monto: "125.50", modalidad: "caja_unsch", numeroOperacion: null, estado: "observado", comprobanteNombre: "pago.pdf", historial: [{ estadoDespues: "observado", motivo: "Verificar operación", creadoEn: "2026-12-05" }] };
function fetchInicial(): typeof fetch {
  return jest.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const body = url.includes("/configuracion") ? { requerido: true, monto: "125.50" } : url.includes("/medios") ? [{ modalidad: "caja_unsch", disponible: true, instrucciones: "Fixture" }] : [pago];
    return { ok: true, json: async () => body } as Response;
  }) as typeof fetch;
}

beforeEach(() => { global.fetch = fetchInicial(); });

test("permite reenviar un pago observado y presenta los mensajes de estado", async () => {
  const user = userEvent.setup();
  render(<MediosPago solicitudId={4} />);
  expect(await screen.findByText(/Observación: Verificar operación/)).toBeInTheDocument();
  const input = screen.getByLabelText("Número de operación");
  await user.selectOptions(screen.getByLabelText("Modalidad"), "caja_unsch");
  await user.type(input, "OP-REVISADA");
  const archivo = { name: "nuevo.pdf", type: "application/pdf", size: 16 } as File;
  fireEvent.change(screen.getByLabelText(/Comprobante/), { target: { files: [archivo] } });
  fireEvent.submit(input.closest("form")!);
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/pagos/9/operacion"), expect.objectContaining({ method: "PATCH" })));
  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/pagos/9/comprobante"), expect.objectContaining({ method: "PUT" }));
  expect(screen.getByRole("heading", { name: /Pago 9/ })).toBeInTheDocument();
});

test("permite iniciar un nuevo intento después de rechazo", async () => {
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("/configuracion")) return { ok: true, json: async () => ({ requerido: true, monto: "125.50" }) } as Response;
    if (url.includes("/medios")) return { ok: true, json: async () => [] } as Response;
    if (url.includes("/solicitudes/4/pagos") && init?.method === "POST") return { ok: true, json: async () => ({ id: 10 }) } as Response;
    return { ok: true, json: async () => [{ ...pago, estado: "rechazado" }] } as Response;
  }) as typeof fetch;
  render(<MediosPago solicitudId={4} />);
  const boton = await screen.findByRole("button", { name: "Registrar un pago nuevo" });
  await userEvent.setup().click(boton);
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/solicitudes/4/pagos"), expect.objectContaining({ method: "POST" })));
});

test("oculta el formulario cuando el trámite no requiere pago", async () => {
  global.fetch = jest.fn(async (input: RequestInfo | URL) => ({ ok: true, json: async () => String(input).includes("/configuracion") ? { requerido: false, monto: null } : [] }) as Response) as typeof fetch;
  const { container } = render(<MediosPago solicitudId={4} />);
  await waitFor(() => expect(container.querySelector("section")).toBeNull());
});
