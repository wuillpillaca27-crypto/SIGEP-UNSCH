# Contrato de interfaz: catálogo y pago

## Catálogo “Tramitar y pagar”

- Página autenticada enlazada desde menú e inicio; usa catálogo API y solo muestra programas propios.
- Cada ficha presenta programa, nombre, datos publicados, requisitos, plazo y monto oficial o “Sin costo”. Búsqueda por nombre, filtro por tipo, limpieza y vacío accesible.
- “Tramitar” envía referencia de configuración al flujo existente; la API crea/retoma expediente y resuelve requisitos/monto.

## “Medios de Pago”

- Cuatro tarjetas para Yape, Plin, transferencia y Caja. Disponibilidad viene del backend. Selección con teclado, foco visible y `aria-pressed`.
- Detalle y QR solo con datos del administrador. Copiar/descargar anuncia su resultado accesiblemente.
- Mostrar monto exacto del servidor, nombre real de sesión y estado persistido. “Continuar” requiere medio disponible.
- Registro de operación y comprobante usan el ciclo existente; confirmar solo después de respuesta exitosa del servidor.
- Móvil: tarjetas 2×2 y luego una columna; resumen bajo el detalle, sin desplazamiento horizontal.

## Mis Trámites y accesibilidad

Estado actual y botones “Pagar”/“Ver pago” ligados al expediente propio. La compuerta 036 permanece igual; sin importe se mantiene flujo actual. Controles semánticos etiquetados, orden de tabulación lógico, foco visible, mensajes anunciados, estado expresado en texto además de color y textos alternativos pertinentes.
