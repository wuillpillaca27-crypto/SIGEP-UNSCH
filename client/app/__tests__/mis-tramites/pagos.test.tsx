import { beforeEach, expect, jest, test } from "@jest/globals";
import { File as NodeFile } from "node:buffer";
import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import MediosPago from "../../components/MediosPago";
import { solicitudes } from "../../grados-titulos/solicitudes-api";
import PagosPage from "../../mis-tramites/pagos/page";

const mockPush = jest.fn();
const perfil = { nombres: "Ana", apellidos: "Estudiante", email: "ana@example.test", dni: "00000001", rol: "estudiante", estudiante: null };
const solicitud = { id: 4, codigo: "SOL-4", estado: "borrador", tipoTramite: "constancia", presentadoEn: null, observaciones: null, programa: { id: 1, nombre: "Maestría" }, documentos: [], validaciones: [], historial: [], configuracionTramiteId: 1, configuracionTramite: { id: 1, nombre: "Constancia", monto: "85.00", descripcion: null, plazos: null } };
// Valores de prueba: no son datos institucionales.
const mediosPrueba = [
  { modalidad: "yape", disponible: true, qrDisponible: true, titular: "Titular de prueba", telefono: null, alias: null, instrucciones: "Indicación publicada" },
  { modalidad: "plin", disponible: false, mensaje: "no disponible" },
  { modalidad: "transferencia_bancaria", disponible: true, banco: "Banco de prueba", numeroCuenta: "CUENTA-PRUEBA", cci: "CCI-PRUEBA", titular: "Titular de prueba" },
  { modalidad: "caja_unsch", disponible: true, instrucciones: "Indicaciones de caja de prueba" },
];
type Pago = { id: number; monto: string; modalidad?: string | null; numeroOperacion?: string | null; estado: string; comprobanteNombre?: string | null; historial?: unknown[] };
const respuesta = (datos: unknown, ok = true) => ({ ok, json: async () => datos }) as Response;

function servidor({ pagos = [] as Pago[], medios = mediosPrueba as object[], crear, comprobante }: {
  pagos?: Pago[]; medios?: object[]; crear?: () => Response; comprobante?: () => Promise<Response>;
} = {}) {
  let actuales = pagos;
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (init?.method === "POST") {
      if (crear) return crear();
      actuales = [{ id: 12, monto: "85.00", estado: "pendiente_pago" }];
      return respuesta(actuales[0]);
    }
    if (init?.method === "PATCH") return respuesta({});
    if (init?.method === "PUT") {
      if (comprobante) return comprobante();
      actuales = [{ ...actuales[0], modalidad: "caja_unsch", numeroOperacion: "OP-1", comprobanteNombre: "pago.pdf", estado: "pendiente_validacion" }];
      return respuesta({});
    }
    if (url.includes("/medios")) return respuesta(medios);
    if (url.includes("/configuracion")) return respuesta({ requerido: true, monto: "85.00", nombreTramite: "Constancia", programa: "Maestría" });
    return respuesta(actuales);
  }) as typeof fetch;
}
const renderPago = () => render(<AppRouterContext.Provider value={{ push: mockPush } as never}><MediosPago solicitudId={4} /></AppRouterContext.Provider>);
const renderPagina = (query: string) => render(<AppRouterContext.Provider value={{ push: mockPush } as never}>
  <SearchParamsContext.Provider value={new URLSearchParams(query)}><PagosPage /></SearchParamsContext.Provider>
</AppRouterContext.Provider>);
const tarjeta = (nombre: RegExp) => within(screen.getByRole("list", { name: "Medios de pago" })).getByRole("button", { name: nombre });
const pdf = (nombre = "pago.pdf") => new NodeFile(["%PDF prueba"], nombre, { type: "application/pdf" }) as unknown as File;

beforeEach(() => {
  mockPush.mockClear();
  jest.spyOn(solicitudes, "listar").mockResolvedValue({ ok: true, datos: [solicitud] } as never);
  jest.spyOn(solicitudes, "perfil").mockResolvedValue({ ok: true, datos: perfil } as never);
  servidor();
});

test("muestra siempre las cuatro tarjetas y deshabilita el medio sin datos oficiales", async () => {
  renderPago();
  await waitFor(() => expect(tarjeta(/Yape/)).toBeEnabled());
  expect(within(screen.getByRole("list", { name: "Medios de pago" })).getAllByRole("button")).toHaveLength(4);
  expect(tarjeta(/Plin/)).toBeDisabled();
  expect(tarjeta(/Plin/)).toHaveTextContent("No disponible");
  expect(tarjeta(/Caja UNSCH/)).not.toHaveTextContent("No disponible");
  fireEvent.click(tarjeta(/Plin/));
  expect(tarjeta(/Plin/)).toHaveAttribute("aria-pressed", "false");
});

test("usa íconos genéricos y no carga logotipos de marca", async () => {
  const { container } = renderPago();
  await waitFor(() => expect(tarjeta(/Yape/)).toBeEnabled());
  expect(container.querySelector('img[src*="/pagos/yape.png"], img[src*="/pagos/plin.png"]')).toBeNull();
  for (const boton of within(screen.getByRole("list", { name: "Medios de pago" })).getAllByRole("button")) {
    expect(boton.querySelector("img")).toBeNull();
    expect(boton.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  }
});

test("la tarjeta elegida se anuncia con aria-pressed y actualiza el resumen y el aviso de monto", async () => {
  const user = userEvent.setup();
  renderPago();
  await waitFor(() => expect(tarjeta(/Caja UNSCH/)).toBeEnabled());
  await user.click(tarjeta(/Caja UNSCH/));
  expect(tarjeta(/Caja UNSCH/)).toHaveAttribute("aria-pressed", "true");
  expect(tarjeta(/Yape/)).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByText("Indicaciones de caja de prueba")).toBeInTheDocument();
  const resumen = screen.getByRole("complementary", { name: "Resumen del pago" });
  for (const dato of ["Ana Estudiante", "Constancia", "Maestría", "S/ 85.00", "Pago en Caja UNSCH", "Pendiente de pago"]) {
    expect(resumen).toHaveTextContent(dato);
  }
  expect(screen.getByText(/El pago debe realizarse por el monto exacto de S\/ 85\.00/)).toBeInTheDocument();
});

test("muestra el QR oficial y copia los datos de la cuenta con el teclado", async () => {
  const user = userEvent.setup();
  const escribir = jest.fn(async (texto: string): Promise<void> => { void texto; });
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: escribir } });
  renderPago();
  await waitFor(() => expect(tarjeta(/Yape/)).toBeEnabled());
  await user.click(tarjeta(/Yape/));
  expect(screen.getByRole("img", { name: "Código QR oficial de Yape" })).toHaveAttribute("src", expect.stringContaining("/pagos/medios/yape/qr"));
  expect(screen.getByRole("button", { name: "Descargar QR" })).toBeInTheDocument();
  expect(screen.getByText("Indicación publicada")).toBeInTheDocument();
  expect(screen.queryByText("Alias")).not.toBeInTheDocument();

  const transferencia = tarjeta(/Transferencia Bancaria/);
  transferencia.focus();
  await user.keyboard("{Enter}");
  expect(transferencia).toHaveFocus();
  expect(transferencia).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByRole("img", { name: /QR oficial/ })).not.toBeInTheDocument();
  const detalle = screen.getByRole("heading", { name: "Instrucciones" });
  const resumen = screen.getByRole("complementary", { name: "Resumen del pago" });
  expect(detalle.compareDocumentPosition(resumen) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  for (const [etiqueta, valor] of [["Banco", "Banco de prueba"], ["Cuenta", "CUENTA-PRUEBA"], ["CCI", "CCI-PRUEBA"], ["Titular", "Titular de prueba"]]) {
    await user.click(screen.getByRole("button", { name: `Copiar ${etiqueta}` }));
    expect(escribir).toHaveBeenLastCalledWith(valor);
    expect(await screen.findByText(`${etiqueta} copiado.`)).toBeInTheDocument();
  }
  escribir.mockRejectedValueOnce(new Error("sin permiso"));
  await user.click(screen.getByRole("button", { name: "Copiar CCI" }));
  expect(await screen.findByText(/No se pudo copiar/)).toBeInTheDocument();
});

test("informa si el QR no se puede mostrar ni descargar sin sustituirlo por otro", async () => {
  const user = userEvent.setup();
  renderPago();
  await waitFor(() => expect(tarjeta(/Yape/)).toBeEnabled());
  const original = global.fetch;
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => String(input).endsWith("/qr") ? respuesta({}, false) : original(input, init)) as typeof fetch;
  await user.click(screen.getByRole("button", { name: "Descargar QR" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("El QR oficial no está disponible");
  fireEvent.error(screen.getByRole("img", { name: /QR oficial/ }));
  expect(screen.getByText(/No se pudo mostrar el QR oficial/)).toBeInTheDocument();
});

test("sin medios configurados explica la situación y no permite continuar", async () => {
  servidor({ medios: ["yape", "plin", "transferencia_bancaria", "caja_unsch"].map((modalidad) => ({ modalidad, disponible: false })) });
  renderPago();
  expect(await screen.findByText(/Por ahora no hay medios de pago disponibles/)).toBeInTheDocument();
  expect(screen.getAllByText("No disponible")).toHaveLength(4);
  expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
});

test("Continuar crea el pago, pide la operación y el comprobante y confirma el envío a Tesorería", async () => {
  const user = userEvent.setup();
  renderPago();
  await waitFor(() => expect(tarjeta(/Caja UNSCH/)).toBeEnabled());
  await user.click(tarjeta(/Caja UNSCH/));
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  const operacion = await screen.findByLabelText("Número de operación");
  expect(operacion).toHaveFocus();
  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/solicitudes/4/pagos"), expect.objectContaining({ method: "POST", body: "{}" }));
  const enviar = screen.getByRole("button", { name: "Enviar a Tesorería" });
  expect(enviar).toBeDisabled();
  await user.type(operacion, "OP-1");
  await user.upload(screen.getByLabelText(/Comprobante/), pdf("recibo – caja.pdf"));
  await waitFor(() => expect(enviar).toBeEnabled());
  fireEvent.submit(enviar.closest("form")!);
  expect(await screen.findByText("Pago enviado a validación de Tesorería.")).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/pagos/12/operacion"), expect.objectContaining({
    method: "PATCH", body: JSON.stringify({ modalidad: "caja_unsch", numeroOperacion: "OP-1" }) }));
  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/pagos/12/comprobante"), expect.objectContaining({
    method: "PUT", headers: { "Content-Type": "application/pdf", "X-File-Name": "recibo _ caja.pdf" } }));
  expect(await screen.findByRole("region", { name: "Estado del pago" })).toHaveTextContent("Pago pendiente de validación");
  expect(screen.queryByRole("button", { name: "Continuar" })).not.toBeInTheDocument();
});

test("rechaza archivos no admitidos y conserva los datos si falla el envío", async () => {
  const user = userEvent.setup({ applyAccept: false });
  servidor({ pagos: [{ id: 12, monto: "85.00", estado: "pendiente_pago" }], comprobante: async () => { throw new TypeError("sin red"); } });
  renderPago();
  await waitFor(() => expect(screen.getByRole("button", { name: "Continuar" })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  await user.type(screen.getByLabelText("Número de operación"), "OP-2");
  await user.upload(screen.getByLabelText(/Comprobante/), new NodeFile(["x"], "nota.txt", { type: "text/plain" }) as unknown as File);
  expect(await screen.findByRole("alert")).toHaveTextContent("PDF, JPG o PNG de hasta 10 MB");
  expect(screen.getByRole("button", { name: "Enviar a Tesorería" })).toBeDisabled();
  await user.upload(screen.getByLabelText(/Comprobante/), pdf());
  fireEvent.submit(screen.getByRole("button", { name: "Enviar a Tesorería" }).closest("form")!);
  expect(await screen.findByRole("alert")).toHaveTextContent("No se confirmó el envío");
  expect(screen.getByLabelText("Número de operación")).toHaveValue("OP-2");
  expect(screen.queryByText(/Pago enviado a validación/)).not.toBeInTheDocument();
});

test("muestra el error del servidor cuando no se puede iniciar el pago", async () => {
  const user = userEvent.setup();
  servidor({ crear: () => respuesta({ error: "El trámite no tiene un monto oficial configurado" }, false) });
  renderPago();
  await waitFor(() => expect(screen.getByRole("button", { name: "Continuar" })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("no tiene un monto oficial");
});

test("informa un fallo de consulta y permite reintentar", async () => {
  const user = userEvent.setup();
  global.fetch = jest.fn(async () => { throw new TypeError("sin red"); }) as typeof fetch;
  renderPago();
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudieron consultar los datos del pago");
  servidor();
  await user.click(screen.getByRole("button", { name: "Reintentar" }));
  await waitFor(() => expect(tarjeta(/Yape/)).toBeEnabled());
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("Cancelar vuelve a las solicitudes sin registrar un pago", async () => {
  const user = userEvent.setup();
  renderPago();
  await waitFor(() => expect(tarjeta(/Yape/)).toBeEnabled());
  await user.click(screen.getByRole("button", { name: /Cancelar/ }));
  expect(mockPush).toHaveBeenCalledWith("/mis-tramites/solicitudes");
  expect(global.fetch).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ method: "POST" }));
});

test("la página abre la solicitud del enlace, marca el menú y conserva las migas", async () => {
  renderPagina("solicitudId=4");
  expect(await screen.findByRole("heading", { level: 1, name: "Medios de Pago" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Medios de Pago" })).toHaveAttribute("aria-current", "page");
  const migas = screen.getByRole("navigation", { name: "Migas de pan" });
  expect(migas).toHaveTextContent("Mis Trámites/Medios de Pago");
  expect(within(migas).getByRole("link", { name: "Inicio" })).toBeInTheDocument();
  await waitFor(() => expect(tarjeta(/Yape/)).toBeEnabled());
});

test("la página no abre solicitudes ajenas y sin enlace lista solo las pagables", async () => {
  const ajena = renderPagina("solicitudId=99");
  expect(await screen.findByText("No se encontró esa solicitud en tu cuenta.")).toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
  ajena.unmount();
  jest.spyOn(solicitudes, "listar").mockResolvedValue({ ok: true, datos: [
    solicitud, { ...solicitud, id: 5, configuracionTramite: { ...solicitud.configuracionTramite, nombre: "Trámite gratuito", monto: null } },
  ] } as never);
  renderPagina("");
  expect(await screen.findByRole("link", { name: "Pagar: Constancia · Maestría" })).toHaveAttribute("href", "/mis-tramites/pagos?solicitudId=4");
  expect(screen.queryByText("Trámite gratuito")).not.toBeInTheDocument();
});

test("en móvil las tarjetas pasan a dos columnas y luego a una, con el resumen bajo el detalle", () => {
  const css = readFileSync("app/components/MediosPago.module.css", "utf8").replace(/\r\n/g, "\n");
  const bloque = (ancho: number) => css.split(`@media (max-width: ${ancho}px) {`)[1]?.split("\n}")[0] ?? "";
  expect(bloque(1100)).toContain(".tarjetas { grid-template-columns: repeat(2, minmax(0, 1fr)); }");
  expect(bloque(760)).toContain(".detalleResumen { grid-template-columns: 1fr; }");
  expect(bloque(560)).toContain(".tarjetas { grid-template-columns: 1fr; }");
  expect(bloque(560)).toContain(".recursoMedio { grid-template-columns: 1fr; }");
  expect(css).toContain(".pagina :focus-visible { outline: 3px solid");
  const pagina = readFileSync("app/mis-tramites/pagos/pagos.module.css", "utf8");
  expect(pagina).toContain("@media (max-width: 680px) { .shell { grid-template-columns: 1fr;");
});
