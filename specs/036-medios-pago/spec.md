# Feature Specification: Módulo de Medios de Pago de SIGEP-UNSCH

**Feature Branch**: `[036-medios-pago]`
**Created**: 2026-12-05
**Status**: Draft
**Input**: Solicitud del responsable del proyecto para integrar los medios de pago institucionales al flujo de solicitudes de SIGEP-UNSCH.

## Clarifications

### Session 2026-12-05

- Q: ¿Cómo se autoriza a Tesorería para revisar pagos? → A: Se crea un rol institucional de Tesorería; sus usuarios no pueden validar pagos asociados a solicitudes propias.
- Q: ¿En qué momento se exige el pago y qué ocurre si es observado o rechazado? → A: El pago se registra antes de presentar la solicitud a revisión; esta pasa a revisión solo cuando Tesorería aprueba el pago. Si se observa, el estudiante corrige y reenvía el mismo pago; si se rechaza, registra un pago nuevo.
- Q: ¿Quién administra los datos institucionales de los medios de pago? → A: Solo el rol administrador los configura desde `/admin`; Tesorería puede consultarlos, pero no editarlos. Los medios sin datos oficiales aparecen como “no disponible”.
- Q: ¿Cómo se representa el flujo solicitado de 13 pasos? → A: Como trece escenarios de aceptación en lenguaje de negocio, con el pago antes de presentar la solicitud a revisión.
- Q: ¿Dónde se conservan los detalles técnicos proporcionados para guiar la implementación? → A: Se retiran del cuerpo de esta especificación y se trasladan sin perderlos a los insumos de planificación.

## User Scenarios & Testing

### User Story 1 - Registrar el pago de un trámite (Priority: P1)

El estudiante inicia una solicitud que requiere pago, consulta el monto y los medios oficiales disponibles, realiza el pago, registra su operación y adjunta el comprobante antes de presentar la solicitud a revisión.

**Why this priority**: La solicitud no puede ingresar a revisión institucional hasta que el pago esté aprobado.
**Independent Test**: Un estudiante puede identificar el monto y los medios disponibles, registrar su pago y consultar su propio estado sin ver pagos de otras personas.

**Acceptance Scenarios — pasos 1 a 6**:

1. **Given** que el estudiante elige un trámite, **When** el trámite requiere pago, **Then** el sistema informa que debe registrar el pago antes de presentar la solicitud a revisión.
2. **Given** un trámite con monto oficial configurado, **When** el estudiante consulta sus requisitos, **Then** ve el monto oficial asociado a ese trámite.
3. **Given** las modalidades Yape, Plin, transferencia bancaria y caja UNSCH, **When** el estudiante consulta los medios, **Then** ve instrucciones oficiales solo para los medios configurados y los demás aparecen como “no disponible”.
4. **Given** un medio disponible, **When** el estudiante decide cómo pagar, **Then** recibe las instrucciones institucionales y realiza la operación por ese medio.
5. **Given** que realizó un pago, **When** registra su modalidad, número de operación y comprobante, **Then** el pago queda vinculado a su solicitud y pasa a “pendiente de validación”.
6. **Given** que el registro fue recibido, **When** el estudiante consulta la solicitud, **Then** ve el estado del pago y sabe que todavía no puede presentarla a revisión.

### User Story 2 - Revisar pagos y administrar medios institucionales (Priority: P1)

Tesorería encuentra el pago, revisa la operación y el comprobante, y decide si lo aprueba, observa o rechaza. El administrador configura los datos institucionales de los medios; Tesorería puede consultarlos sin editarlos.

**Why this priority**: Una decisión verificable de Tesorería permite que la solicitud avance sin exponer datos de otros estudiantes.
**Independent Test**: Tesorería puede revisar un pago ajeno y registrar su decisión; la configuración solo puede cambiarla un administrador.

**Acceptance Scenarios — pasos 7 a 10**:

7. **Given** un pago pendiente de validación, **When** Tesorería lo busca por DNI, estudiante, trámite u operación, **Then** puede abrir el pago, consultar el comprobante y ver el historial.
8. **Given** un pago que Tesorería debe revisar, **When** un usuario con rol de Tesorería es titular de la solicitud asociada, **Then** el sistema le impide validar ese pago.
9. **Given** un pago revisado, **When** Tesorería lo aprueba, **Then** el pago queda “aprobado”, el estudiante recibe una notificación y puede presentar la solicitud a revisión.
10. **Given** un cambio de estado, **When** se completa, **Then** el historial conserva quién decidió, qué cambió y cuándo; se informa al estudiante y queda evidencia de auditoría.

### User Story 3 - Resolver observaciones y continuar la solicitud (Priority: P1)

El estudiante corrige un pago observado o registra otro pago tras un rechazo. La solicitud solo se presenta a revisión después de la aprobación de Tesorería; los comprobantes permanecen protegidos.

**Why this priority**: El trámite debe avanzar únicamente con un pago aprobado y mantener un camino claro para corregir errores.
**Independent Test**: El pago observado puede corregirse y reenviarse; el rechazado permanece en el historial y requiere un pago nuevo; solo una aprobación habilita la presentación a revisión.

**Acceptance Scenarios — pasos 11 a 13**:

11. **Given** que Tesorería observa un pago y explica el motivo, **When** el estudiante corrige los datos o reemplaza el comprobante y reenvía, **Then** el mismo pago vuelve a “pendiente de validación” y la solicitud sigue sin presentarse a revisión.
12. **Given** que Tesorería rechaza un pago y comunica el motivo, **When** el estudiante decide continuar el trámite, **Then** registra un pago nuevo asociado a la misma solicitud y el pago rechazado permanece en el historial.
13. **Given** una solicitud con pago requerido no aprobado o una solicitud que no requiere pago, **When** el estudiante intenta presentarla a revisión, **Then** la primera no avanza y la segunda conserva su flujo actual; al aprobarse el pago requerido, la solicitud sí puede presentarse a revisión.

### Edge Cases

- Número de operación repetido dentro de una modalidad, incluidas solicitudes concurrentes: rechazar el duplicado sin crear otro pago.
- Número repetido en modalidades distintas: la unicidad exigida es por modalidad.
- Monto ausente o configuración no oficial: no aceptar un monto enviado por el estudiante ni mostrar datos de ejemplo como oficiales.
- Reintento de una transición por doble envío: conservar un resultado e historial coherentes.
- Archivo con extensión permitida cuyo contenido no coincide, formato no admitido o tamaño mayor de 10 MB: rechazarlo.
- Estudiante que intenta consultar pagos ajenos, usuario no autorizado o tesorero titular del pago: denegar acceso o acción.
- Pago aprobado no se edita. Un pago observado se corrige y reenvía; uno rechazado no se modifica y requiere crear otro pago.
- Trámite sin obligación de pago: omitir el módulo y mantener el flujo actual.
- Medio sin información oficial: mostrar “no disponible”; solo administrador puede cambiar la configuración institucional.

## Requirements

### Functional Requirements

- **FR-001**: Ofrecer Yape, Plin, transferencia bancaria y caja UNSCH como modalidades institucionales de pago.
- **FR-002**: Mostrar la sección “Medios de pago” en Mis Trámites y durante la solicitud únicamente si el trámite requiere pago.
- **FR-003**: Mostrar el monto oficial del trámite y las instrucciones de cada medio configurado; indicar “no disponible” cuando falten datos oficiales.
- **FR-004**: Permitir al estudiante registrar número de operación y comprobante para un pago asociado a su solicitud antes de presentarla a revisión.
- **FR-005**: Usar el monto oficial vigente del trámite y rechazar cualquier monto determinado por el estudiante.
- **FR-006**: Impedir números de operación duplicados dentro de una misma modalidad.
- **FR-007**: Aceptar comprobantes PDF, JPG o PNG de hasta 10 MB y validar el contenido real del archivo además de su extensión.
- **FR-008**: Permitir consultar o descargar un comprobante solo a su titular y al personal autorizado de Tesorería.
- **FR-009**: Mantener los estados pendiente de pago, pendiente de validación, en revisión, aprobado, observado, rechazado, anulado y reembolsado, conservando el historial de cada cambio.
- **FR-010**: Impedir a un estudiante consultar pagos que pertenezcan a solicitudes ajenas.
- **FR-011**: Impedir que un usuario con rol de Tesorería valide un pago asociado a una solicitud propia y que cualquier usuario edite un pago aprobado.
- **FR-012**: Permitir a Tesorería buscar pagos por DNI, estudiante, trámite u operación, filtrar resultados, consultar comprobantes e historial.
- **FR-013**: Permitir a Tesorería aprobar, observar, rechazar o anular pagos, o registrar su reembolso, comunicar los motivos al estudiante y aplicar las reglas de corrección o nuevo pago definidas en los escenarios.
- **FR-014**: Presentar a Tesorería reportes de pagos y montos recaudados por periodo y estado.
- **FR-015**: Cada cambio de estado conserva el responsable y genera un registro de historial, informa al estudiante y deja evidencia de auditoría de forma coherente.
- **FR-016**: Exigir pago aprobado antes de presentar a revisión una solicitud que requiere pago; tras la aprobación, permitir que el estudiante la presente.
- **FR-017**: Mantener el flujo actual de los trámites que no requieren pago y no mostrarles el módulo.
- **FR-018**: Representar el flujo en trece escenarios de aceptación numerados en lenguaje de negocio, con el pago ubicado antes de presentar la solicitud a revisión.
- **FR-019**: Permitir únicamente al administrador configurar los datos institucionales de Yape, Plin, cuentas, CCI, titular, QR e instrucciones de caja desde la sección de administración; Tesorería puede consultarlos, pero no modificarlos.
- **FR-020**: Mantener información clara para que estudiante y personal conozcan el estado del pago, el motivo de una observación o rechazo y la acción siguiente.
- **FR-021**: Mantener documentación institucional actualizada sobre el flujo, los datos, la protección de comprobantes, la seguridad y la evidencia de aceptación.
- **FR-022**: Integrar la experiencia de pagos con las solicitudes y la atención institucional, conservando titularidad, continuidad del trámite, notificaciones y coherencia visual.

### Key Entities

- **Pago**: pago de una solicitud, monto oficial, modalidad, número de operación, comprobante, estado y responsable de revisión.
- **Historial del pago**: sucesión de estados, responsable de cada decisión, fecha y motivo.
- **Configuración de medios de pago**: disponibilidad, instrucciones y datos institucionales de cada modalidad, administrados por el administrador.
- **Solicitud**: trámite del estudiante al que se asocian uno o más pagos y cuya presentación a revisión puede depender de la aprobación.
- **Configuración del trámite**: fuente institucional del monto y la obligación de pago.
- **Avisos y auditoría**: comunicación al estudiante y evidencia de las decisiones institucionales.
- **Usuario con rol de Tesorería**: actor que revisa pagos, no puede validar pagos de sus propias solicitudes y puede consultar, pero no editar, datos institucionales de los medios.
- **Usuario administrador**: actor autorizado para configurar los datos institucionales de los medios de pago.

## Success Criteria

### Measurable Outcomes

- **SC-001**: El 100% de los pagos muestra el monto institucional vigente y ninguno acepta un importe determinado por el estudiante.
- **SC-002**: El 100% de intentos probados de consultar un pago ajeno o validar el propio son denegados.
- **SC-003**: Todos los archivos permitidos y válidos de hasta 10 MB se aceptan; archivos inválidos o sobredimensionados se rechazan.
- **SC-004**: Cada cambio completado produce un registro de historial, una notificación al titular y evidencia de auditoría.
- **SC-005**: Ninguna solicitud con pago requerido se presenta a revisión antes de su aprobación; trámites sin pago no agregan etapas.
- **SC-006**: Tesorería encuentra pagos con cada criterio requerido y obtiene reportes filtrados por periodo y estado.
- **SC-007**: Al menos el 90% de participantes en pruebas de aceptación completa el flujo con teclado y en móvil e identifica correctamente el estado del pago y la acción siguiente.

## Assumptions

- La identidad institucional existente determina al estudiante titular y al usuario que realiza cada acción.
- El monto y la obligación de pago proceden de la configuración institucional vigente; no se cobra en trámites sin configuración.
- No se presuponen números, cuentas, QR ni instrucciones oficiales. Los medios sin datos confirmados aparecen como “no disponible”.
- No se consultan proveedores externos ni se confirman transacciones automáticamente.
- “Reembolsado” representa el resultado institucional registrado; el sistema no ejecuta devoluciones bancarias.
- Los trece escenarios de aceptación descritos arriba representan el flujo de negocio acordado para esta especificación.



