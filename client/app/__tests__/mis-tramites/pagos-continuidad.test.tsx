import { beforeEach, expect, jest, test } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { File as NodeFile } from "node:buffer";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import MediosPago from "../../components/MediosPago";
import { solicitudes } from "../../grados-titulos/solicitudes-api";

const pago = { id: 9, monto: "125.50", modalidad: "caja_unsch", numeroOperacion: "OP-OBS", estado: "observado", comprobanteNombre: "pago.pdf", historial: [] };
const perfil = { nombres: "Ana", apellidos: "Estudiante", email: "ana@example.test", dni: "00000001", rol: "estudiante", estudiante: null };
const solicitud = { id: 4, codigo: "SOL-4", estado: "borrador", tipoTramite: "constancia", presentadoEn: null, observaciones: null, programa: { id: 1, nombre: "Maestría" }, documentos: [], validaciones: [], historial: [], configuracionTramite: { id: 1, nombre: "Constancia", monto: "125.50", descripcion: null, plazos: null } };
const mockPush = jest.fn();

function renderPago() {
  return render(<AppRouterContext.Provider value={{ push: mockPush } as never}><MediosPago solicitudId={4} /></AppRouterContext.Provider>);
}
function fetchPago({ estado = "observado", requerido = true, crear = false, historial = [] as object[] } = {}) {
  let iniciados = crear;
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("/medios")) return { ok: true, json: async () => [{ modalidad: "caja_unsch", habilitado: true, disponible: true, instrucciones: "Paga en caja" }] } as Response;
    if (url.includes("/configuracion")) return { ok: true, json: async () => ({ requerido, monto: requerido ? "125.50" : null, nombreTramite: "Constancia", programa: "Maestría" }) } as Response;
    if (init?.method === "POST" && url.includes("/solicitudes/4/pagos")) { iniciados = true; return { ok: true, json: async () => ({ id: 10 }) } as Response; }
    if (url.endsWith("/solicitudes/4/pagos")) return { ok: true, json: async () => iniciados ? [{ ...pago, id: 10, estado: "pendiente_pago" }] : [{ ...pago, estado, historial }] } as Response;
    return { ok: true, json: async () => ({}) } as Response;
  }) as typeof fetch;
}

beforeEach(() => {
  mockPush.mockClear();
  jest.spyOn(solicitudes, "listar").mockResolvedValue({ ok: true, datos: [solicitud] } as never);
  jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: perfil } as never);
});

test("permite reenviar pago observado, subir comprobante y confirma solo tras éxito", async () => {
  fetchPago();
  const user = userEvent.setup();
  renderPago();
  expect(await screen.findByRole("button", { name: /Pago en Caja UNSCH/ })).toBeInTheDocument();
  expect(await screen.findByText("Observado")).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("button", { name: /Pago en Caja UNSCH/ })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: /Pago en Caja UNSCH/ }));
  expect(screen.getByRole("button", { name: /Pago en Caja UNSCH/ })).toHaveAttribute("aria-pressed", "true");
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  const input = screen.getByLabelText("Número de operación");
  await user.clear(input);
  await user.type(input, "OP-REENVIADA");
  const archivo = new NodeFile(["fixture PDF"], "nuevo.pdf", { type: "application/pdf" }) as unknown as File;
  await user.upload(screen.getByLabelText(/Comprobante/), archivo);
  const enviar = screen.getByRole("button", { name: "Enviar a Tesorería" });
  await waitFor(() => expect(enviar).toBeEnabled());
  fireEvent.submit(enviar.closest("form")!);
  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/pagos/9/operacion"), expect.objectContaining({ method: "PATCH" }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/pagos/9/comprobante"), expect.objectContaining({ method: "PUT" })));
  expect(await screen.findByText(/Pago enviado a validación de Tesorería/)).toBeInTheDocument();
});

test("un pago observado muestra el motivo y la acción siguiente", async () => {
  fetchPago({ historial: [
    { estadoDespues: "observado", motivo: "Motivo anterior", creadoEn: "2026-12-01T10:00:00.000Z" },
    { estadoDespues: "observado", motivo: "El comprobante no es legible", creadoEn: "2026-12-02T10:00:00.000Z" },
  ] });
  renderPago();
  const estado = await screen.findByRole("region", { name: "Estado del pago" });
  expect(estado).toHaveTextContent("Motivo de Tesorería: El comprobante no es legible");
  expect(estado).not.toHaveTextContent("Motivo anterior");
  expect(estado).toHaveTextContent("vuelve a enviar el comprobante");
  expect(screen.getByRole("link", { name: "Ver comprobante enviado" })).toHaveAttribute("href", expect.stringContaining("/pagos/9/comprobante"));
});

test.each(["pendiente_validacion", "en_revision", "aprobado"])("un pago %s es de solo consulta y permite completar los requisitos", async (estado) => {
  fetchPago({ estado });
  const user = userEvent.setup();
  renderPago();
  expect(await screen.findByRole("region", { name: "Estado del pago" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Continuar" })).not.toBeInTheDocument();
  expect(screen.queryByRole("list", { name: "Medios de pago" })).not.toBeInTheDocument();
  expect(screen.getByRole("complementary", { name: "Resumen del pago" })).toHaveTextContent("Pago en Caja UNSCH");
  await user.click(await screen.findByRole("button", { name: "Completar requisitos" }));
  expect(mockPush).toHaveBeenCalledWith("/mis-tramites/solicitudes/continuar?solicitudId=4");
});

test("un pago rechazado puede iniciar un nuevo intento desde la solicitud", async () => {
  fetchPago({ estado: "rechazado" });
  renderPago();
  const user = userEvent.setup();
  await screen.findByRole("button", { name: /Pago en Caja UNSCH/ });
  await waitFor(() => expect(screen.getByRole("button", { name: /Pago en Caja UNSCH/ })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: /Pago en Caja UNSCH/ }));
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/solicitudes/4/pagos"), expect.objectContaining({ method: "POST" })));
});

test("una solicitud gratuita no presenta controles de pago", async () => {
  fetchPago({ requerido: false });
  const { container } = renderPago();
  expect(await screen.findByText("Este trámite no tiene costo")).toBeInTheDocument();
  expect(container.querySelector("form")).toBeNull();
});
