# Feature Specification: Rediseño visual de Medios de Pago

**Feature Branch**: `039-tramitar-pagar-037`  
**Created**: 2026-12-10  
**Status**: Approved for local implementation  
**Actualizada**: 2026-12-14, al integrarla con las specs 037 y 038: cuatro tarjetas siempre visibles (037 FR-009), íconos genéricos y pago enviado en modo consulta.  
**Input**: Rediseñar visualmente `/mis-tramites/pagos` según las imágenes, manteniendo los datos, componentes y flujo actuales.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Elegir un medio configurado (Priority: P1)

Como estudiante con una solicitud que requiere pago, quiero comparar los medios activos en tarjetas consistentes para reconocer y elegir cómo pagar.

**Why this priority**: La selección del medio es la entrada al pago y el cambio visual principal solicitado.

**Independent Test**: Cargar la pantalla con configuración de medios de prueba y confirmar que las cuatro modalidades aparecen una vez, que las activas se seleccionan y muestran sus datos, y que las demás están deshabilitadas.

**Acceptance Scenarios**:

1. **Given** que hay medios activos configurados, **When** abro la página, **Then** veo cuatro tarjetas (Yape, Plin, Transferencia y Caja UNSCH) y la selección se distingue con borde guinda y check.
2. **Given** un medio inactivo, **When** abro la página, **Then** su tarjeta está deshabilitada, dice “No disponible” y no se puede seleccionar.
3. **Given** que falta un dato necesario, **When** abro la página, **Then** el medio se trata como no disponible, sin inventar valores.

### User Story 2 - Revisar datos y continuar (Priority: P1)

Como estudiante, quiero revisar instrucciones y un resumen real de mi solicitud antes de adjuntar el comprobante.

**Why this priority**: Evita errores de pago y mantiene visible el paso siguiente sin cambiar el flujo vigente.

**Independent Test**: Comparar los datos visibles con los servicios actuales; verificar que Continuar presenta el paso existente de comprobante y que Cancelar vuelve a Mis Trámites sin crear un pago.

**Acceptance Scenarios**:

1. **Given** un medio seleccionado, **When** reviso el panel, **Then** veo QR, número o cuenta e instrucciones configuradas, además de estudiante, trámite, programa, monto, medio y estado reales.
2. **Given** un monto configurado, **When** reviso el resumen, **Then** el aviso muestra el monto definido por el servidor y el estado aparece en etiqueta dorada cuando corresponda.
3. **Given** que no he continuado, **When** elijo Cancelar, **Then** vuelvo a Mis Trámites sin registrar un pago.
4. **Given** que elijo Continuar, **When** avanzo, **Then** se muestra la carga de comprobante actual y la aprobación permanece en Tesorería.

### User Story 3 - Usar la pantalla en escritorio y celular (Priority: P2)

Como estudiante, quiero reconocer mi ubicación y usar los controles con comodidad en escritorio o celular.

**Why this priority**: El rediseño necesita navegación clara y legibilidad en pantallas pequeñas.

**Independent Test**: Comparar captura de escritorio y móvil, revisar menú activo, migas, foco de teclado y ausencia de desbordamiento horizontal.

**Acceptance Scenarios**:

1. **Given** que estoy en `/mis-tramites/pagos`, **When** veo el menú lateral, **Then** “Medios de Pago” aparece activo y las migas indican Inicio, Mis Trámites y Medios de Pago.
2. **Given** una pantalla móvil, **When** abro el pago, **Then** menú, tarjetas, detalle, resumen y acciones se disponen en una columna.

### Edge Cases

- Mientras se cargan los datos o no hay medios activos, mostrar un estado entendible sin datos ficticios.
- Si faltan QR, número, cuenta o instrucciones, indicarlo como “No disponible”.
- Si el pago ya se envió o está aprobado, mostrar su estado y el comprobante en modo consulta, sin tarjetas ni Continuar.
- Si Tesorería lo observó, mostrar el motivo y permitir corregirlo.
- Si se abre la página sin una solicitud, listar las solicitudes propias con pago.
- Si aún no se cargaron perfil, solicitud o monto, no sustituirlos por valores de ejemplo.
- Con varios medios activos, mantener tarjetas de altura equivalente y botones alineados abajo.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La página MUST conservar `/mis-tramites/pagos` y reutilizar el flujo de pago actual.
- **FR-002**: La página MUST mostrar siempre las cuatro modalidades, una tarjeta por medio; las que la configuración vigente no declare disponibles MUST aparecer deshabilitadas con “No disponible”.
- **FR-003**: Cada tarjeta MUST mostrar un icono genérico, nombre del medio, descripción y acción Seleccionar alineada abajo; la selección MUST distinguirse con borde guinda y check.
- **FR-004**: El detalle MUST mostrar instrucciones y QR, número o cuenta solo cuando estén disponibles en configuración; los datos opcionales que falten se omiten y nunca se inventan.
- **FR-005**: El resumen MUST mostrar estudiante, trámite, programa, monto, medio y estado a partir de datos reales; el monto MUST seguir definido por el servidor.
- **FR-006**: Continuar MUST abrir el paso vigente de carga de comprobante; la aprobación del pago MUST continuar exclusiva de Tesorería.
- **FR-007**: Cancelar antes de registrar el pago MUST volver a Mis Trámites sin crear un pago.
- **FR-008**: La página MUST incluir migas, banner guinda “Medios de Pago” con icono y nombre del trámite, aviso rosado de monto exacto, etiqueta dorada de estado y acciones al pie alineadas a izquierda y derecha.
- **FR-009**: La navegación lateral MUST identificar “Medios de Pago” como sección activa y usar iconos accesibles.
- **FR-010**: En móvil, menú, tarjetas, detalle, resumen y acciones MUST disponerse en una columna sin desbordamiento horizontal.
- **FR-011**: La pantalla MUST mantener contraste, foco visible y etiquetas accesibles con colores y componentes existentes.
- **FR-012**: El cambio MUST limitarse a presentación y navegación visual: no cambiar API, base de datos ni reglas de pago. No inventar datos o logos; sin logos oficiales entregados, usar el nombre y un icono genérico.

### Key Entities *(include if feature involves data)*

- **Solicitud**: expediente actual del estudiante con trámite, programa, monto y estado.
- **Medio de pago configurado**: opción institucional activa y sus instrucciones/datos actuales.
- **Pago**: intento actual cuya creación, comprobante y revisión permanecen en los servicios existentes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Las cuatro modalidades aparecen una sola vez y el 100 % de las seleccionables corresponde a medios activos.
- **SC-002**: El resumen muestra los seis datos requeridos y coincide con los servicios actuales.
- **SC-003**: La vista de escritorio muestra migas, banner, cuatro tarjetas iguales, panel de tres áreas y acciones en extremos opuestos.
- **SC-004**: A 390 px, el contenido se dispone en una columna sin desbordamiento ni controles cortados.
- **SC-005**: Continuar, carga de comprobante, revisión de Tesorería y Cancelar conservan el comportamiento vigente, sin nuevos endpoints ni reglas.

## Assumptions

- Se conservan autenticación, solicitudes, configuración de medios, pagos, comprobantes y revisión de Tesorería actuales.
- Se usan iconos genéricos mientras la universidad no entregue un kit oficial de marca de los medios.
- No se requieren migraciones, cambios de API ni cambios de base de datos.
