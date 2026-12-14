import { beforeEach, expect, jest, test } from "@jest/globals";
import { readFileSync } from "node:fs";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import MediosPago from "../../components/MediosPago";
import PagosPage from "../../mis-tramites/pagos/page";
import { solicitudes } from "../../grados-titulos/solicitudes-api";

const mockPush = jest.fn();
const perfil = { nombres: "Ana", apellidos: "Estudiante", email: "ana@example.test", dni: "00000001", rol: "estudiante", estudiante: null };
const solicitud = { id: 4, codigo: "SOL-4", estado: "borrador", tipoTramite: "constancia", presentadoEn: null, observaciones: null, programa: { id: 1, nombre: "Maestría" }, documentos: [], validaciones: [], historial: [], configuracionTramite: { id: 1, nombre: "Constancia", monto: "85.00", descripcion: null, plazos: null } };
function renderPago() { return render(<AppRouterContext.Provider value={{ push: mockPush } as never}><MediosPago solicitudId={4} /></AppRouterContext.Provider>); }

beforeEach(() => {
  mockPush.mockClear();
  jest.spyOn(solicitudes, "listar").mockResolvedValue({ ok: true, datos: [solicitud] } as never);
  jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: perfil } as never);
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (init?.method === "POST") return { ok: false, json: async () => ({ error: "No se pudo crear el pago: monto no disponible" }) } as Response;
    const body = url.includes("/configuracion") ? { requerido: true, monto: "85.00", nombreTramite: "Constancia", programa: "Maestría" }
      : url.includes("/medios") ? [{ modalidad: "yape", habilitado: false, disponible: false }, { modalidad: "caja_unsch", habilitado: true, disponible: true, instrucciones: "Paga en caja" }]
        : [{ id: 12, monto: "85.00", modalidad: "caja_unsch", estado: "pendiente_validacion" }];
    return { ok: true, json: async () => body } as Response;
  }) as typeof fetch;
});

test("muestra solo medios activos, importe oficial y estado; selección usa aria-pressed", async () => {
  const user = userEvent.setup();
  renderPago();
  expect(await screen.findAllByText(/85\.00/)).not.toHaveLength(0);
  expect(screen.queryByRole("button", { name: /Yape/ })).not.toBeInTheDocument();
  const caja = screen.getByRole("button", { name: /Pago en Caja UNSCH/ });
  await waitFor(() => expect(caja).toBeEnabled());
  await user.click(caja);
  expect(caja).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("complementary", { name: "Resumen del pago" })).toHaveTextContent("Ana Estudiante");
  expect(screen.getByText("Pendiente de validación")).toBeInTheDocument();
});

test("muestra errores del servidor cuando iniciar pago no está permitido", async () => {
  const user = userEvent.setup();
  renderPago();
  const caja = await screen.findByRole("button", { name: /Pago en Caja UNSCH/ });
  await waitFor(() => expect(caja).toBeEnabled());
  await user.click(caja);
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("monto no disponible");
  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/solicitudes/4/pagos"), expect.objectContaining({ method: "POST" }));
});

test("muestra QR oficial e instrucciones, y copia datos de cuenta por teclado", async () => {
  const user = userEvent.setup();
  const escribir = jest.fn<(texto: string) => Promise<void>>().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: escribir } });
  global.fetch = jest.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/medios")) return { ok: true, json: async () => [
      { modalidad: "yape", habilitado: true, disponible: true, qrDisponible: true, titular: "Titular oficial" },
      { modalidad: "plin", habilitado: false, disponible: false },
      { modalidad: "transferencia_bancaria", habilitado: true, disponible: true, banco: "Banco oficial", numeroCuenta: "Cuenta oficial", cci: "CCI oficial", titular: "Titular oficial" },
      { modalidad: "caja_unsch", habilitado: true, disponible: true, instrucciones: "Paga en la caja institucional" },
    ] } as Response;
    if (url.includes("/configuracion")) return { ok: true, json: async () => ({ requerido: true, monto: "85.00", nombreTramite: "Constancia", programa: "Maestría" }) } as Response;
    return { ok: true, json: async () => [{ id: 12, monto: "85.00", estado: "pendiente_pago" }] } as Response;
  }) as typeof fetch;
  renderPago();
  const yape = await screen.findByRole("button", { name: /Yape/ });
  await waitFor(() => expect(yape).toBeEnabled());
  await user.click(yape);
  expect(screen.getByRole("img", { name: /QR oficial de Yape/ })).toBeInTheDocument();
  expect(screen.getByText(/El pago debe realizarse por el monto exacto/)).toBeInTheDocument();
  const transferencia = screen.getByRole("button", { name: /Transferencia Bancaria/ });
  transferencia.focus();
  await user.keyboard("{Enter}");
  expect(transferencia).toHaveFocus();
  expect(transferencia).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText("CCI oficial")).toBeInTheDocument();
  const detalle = screen.getByRole("heading", { name: "Instrucciones" });
  const resumen = screen.getByRole("complementary", { name: "Resumen del pago" });
  expect(detalle.compareDocumentPosition(resumen) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  await user.click(screen.getByRole("button", { name: "Copiar CCI" }));
  expect(escribir).toHaveBeenCalledWith("CCI oficial");
  expect(await screen.findByText(/CCI copiado/)).toBeInTheDocument();
  const css = readFileSync("app/components/MediosPago.module.css", "utf8");
  expect(css).toContain("@media (max-width: 1100px)");
  expect(css).toContain("@media (max-width: 560px)");
  expect(css).toContain(".pagina :focus-visible { outline: 3px solid");
});

test("muestra un medio activo incompleto con aviso y no permite continuar", async () => {
  const user = userEvent.setup();
  global.fetch = jest.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/medios")) return { ok: true, json: async () => [{ modalidad: "yape", habilitado: true, disponible: false }] } as Response;
    if (url.includes("/configuracion")) return { ok: true, json: async () => ({ requerido: true, monto: "85.00", nombreTramite: "Constancia", programa: "Maestría" }) } as Response;
    return { ok: true, json: async () => [] } as Response;
  }) as typeof fetch;
  renderPago();
  const yape = await screen.findByRole("button", { name: /Yape/ });
  await user.click(yape);
  expect(screen.getAllByText("Medio no disponible").length).toBeGreaterThan(0);
  expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
});

test("marca Medios de Pago en el menú y conserva las migas de pan", async () => {
  window.history.pushState({}, "", "/mis-tramites/pagos?solicitudId=4");
  render(<AppRouterContext.Provider value={{ push: mockPush } as never}><PagosPage /></AppRouterContext.Provider>);
  const activo = await screen.findByRole("link", { name: "Medios de Pago" });
  expect(activo).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("navigation", { name: "Migas de pan" })).toHaveTextContent("Mis Trámites/Medios de Pago");
  expect(within(screen.getByRole("navigation", { name: "Migas de pan" })).getByRole("link", { name: "Inicio" })).toBeInTheDocument();
});
