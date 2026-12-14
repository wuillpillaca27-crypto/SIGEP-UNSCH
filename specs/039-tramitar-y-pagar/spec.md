# Especificación: Acceso «TRAMITAR Y PAGAR»

**Rama de funcionalidad**: `039-tramitar-y-pagar`  
**Creada**: 2026-12-10  
**Estado**: En implementación
**Entrada**: Integrar el catálogo público existente `/tramitar-y-pagar` como acceso principal desde menú, inicio y Mis Trámites, y conectarlo con la creación de solicitudes y el pago institucional mediante comprobante y validación manual.

## Escenarios de usuario y pruebas

### Historia 1: Iniciar un trámite desde el panel (Prioridad: P1)

Como egresado o graduado con sesión, quiero encontrar «TRAMITAR Y PAGAR» en mi panel y continuar con el asistente existente, para iniciar el trámite sin buscar enlaces alternativos.

**Prioridad**: Es el acceso principal solicitado y entrega valor sin reemplazar los recorridos existentes.

**Prueba independiente**: Una cuenta elegible ve la acción en el panel; al activarla llega a Nueva solicitud y puede continuar con las opciones que ya tiene habilitadas.

**Escenarios de aceptación**:

1. **Dado** que una persona abre el inicio o cualquier página con el menú público, **cuando** busca iniciar un trámite, **entonces** ve «TRAMITAR Y PAGAR» y llega a `/tramitar-y-pagar`.
2. **Dado** un usuario con rol estudiante que abre Mis Trámites, **cuando** el panel termina de cargar o su resumen falla, **entonces** ve una sola acción «TRAMITAR Y PAGAR» que lleva al catálogo.
3. **Dado** el catálogo, **cuando** el usuario elige una opción habilitada, **entonces** se crea la solicitud con la configuración seleccionada y se continúa en el flujo vigente de pago o solicitud sin costo.
4. **Dado** que la solicitud ya tiene un borrador, **cuando** el usuario vuelve a iniciar el flujo, **entonces** puede continuar ese borrador y no se duplica.

### Historia 2: Entender por qué no puede tramitar (Prioridad: P1)

Como usuario cuya cuenta no tiene un trámite disponible, quiero ver la causa y el siguiente paso, para corregir el registro o pedir ayuda sin quedar ante una lista vacía.

**Prioridad**: Resuelve la falla de orientación que puede hacer parecer que el módulo no existe.

**Prueba independiente**: Para cada condición de inelegibilidad recibida del servidor, el flujo muestra un mensaje comprensible y una acción institucional cuando aplique; no presenta una causa inventada ante errores técnicos.

**Escenarios de aceptación**:

1. **Dado** que no hay matrícula vinculada, **cuando** se carga la disponibilidad, **entonces** se explica que la Escuela de Posgrado debe revisar el registro.
2. **Dado** un programa inactivo, matrícula no habilitada, inicio futuro, trámite deshabilitado o requisitos no publicados, **cuando** se consultan las opciones, **entonces** se identifica el motivo correspondiente y se indica consultar o solicitar corrección a la Escuela de Posgrado.
3. **Dado** que la consulta de opciones falla por sesión, red o servicio, **cuando** el usuario abre el flujo, **entonces** ve un estado de error y opción para reintentar o volver a iniciar sesión, diferenciado de «no eres elegible».
4. **Dado** que existen varias matrículas, **cuando** algunas permiten tramitar y otras no, **entonces** el usuario puede elegir las disponibles y ve motivos junto a las no disponibles sin que estas bloqueen las válidas.

### Historia 3: Pagar con comprobante y continuar a revisión (Prioridad: P1)

Como egresado o graduado con trámite elegible, quiero consultar el importe y medios institucionales configurados, cargar el comprobante y esperar la validación manual, para presentar la solicitud cuando Tesorería apruebe el pago.

**Prioridad**: Conserva el control financiero institucional ya implementado y completa el recorrido del botón.

**Prueba independiente**: Un pago se calcula y registra conforme al flujo actual del servidor; un pago no aprobado no permite presentar un trámite que lo requiere, y una aprobación permite continuar.

**Escenarios de aceptación**:

1. **Dado** un borrador de trámite que requiere pago, **cuando** el usuario llega al paso de pago, **entonces** ve el monto oficial servido por el sistema, las instrucciones configuradas y la carga de comprobante disponible.
2. **Dado** un medio sin datos institucionales configurados, **cuando** el usuario consulta las opciones, **entonces** se identifica como no disponible sin mostrar información ficticia.
3. **Dado** un comprobante presentado, **cuando** se registra correctamente, **entonces** el pago queda pendiente de validación manual y la solicitud no se presenta aún a revisión académica.
4. **Dado** un pago observado, **cuando** el usuario corrige y reenvía el mismo pago, **entonces** conserva el mismo trámite e historial; no reinicia el expediente.
5. **Dado** un pago rechazado, **cuando** el usuario decide continuar, **entonces** puede registrar un nuevo intento asociado al mismo trámite conforme a las reglas existentes.
6. **Dado** un pago aprobado por Tesorería, **cuando** el usuario continúa, **entonces** puede enviar la solicitud a revisión sin crear otro expediente.
7. **Dado** un trámite sin importe configurado, **cuando** el usuario lo presenta, **entonces** se conserva el recorrido actual sin exigir un pago ni mostrar una sección de pago innecesaria.

## Casos límite

- La lista de trámites vacía por motivos de matrícula/configuración debe mostrar el motivo recibido del servidor.
- Si el endpoint no proporciona un motivo estructurado, el sistema muestra un mensaje general de configuración y contacto institucional, sin inferir una causa específica.
- Una respuesta de error o sesión vencida no se traduce como falta de elegibilidad.
- Doble activación del botón no debe duplicar borradores, pagos ni solicitudes.
- El botón de acceso no reemplaza ni expone las rutas protegidas del backend.
- El cambio no debe habilitar por interfaz un trámite que el servidor rechaza.

## Requisitos

### Requisitos funcionales

- **FR-001**: El panel de estudiante debe mostrar «TRAMITAR Y PAGAR» como acceso destacado al catálogo `/tramitar-y-pagar`.
- **FR-015**: El menú público, el botón del inicio y el acceso destacado del panel deben converger a `/tramitar-y-pagar`; no se deben mostrar accesos duplicados al mismo catálogo en una misma superficie.
- **FR-016**: El catálogo debe crear la solicitud con la configuración autorizada del servidor y continuar el flujo actual: pagos vigentes para trámites con monto y solicitudes para trámites sin costo.
- **FR-002**: La acción debe navegar al flujo existente sin crear por sí sola un borrador, pago o expediente.
- **FR-003**: La consulta de elegibilidad debe diferenciar lista disponible, inelegibilidad y error técnico/autenticación.
- **FR-004**: Para cada matrícula no elegible, debe explicarse el motivo que entregue el servidor y el siguiente paso institucional conocido.
- **FR-005**: Si hay matrículas elegibles y no elegibles, el usuario debe poder tramitar con las elegibles y revisar los motivos de las demás.
- **FR-006**: El sistema debe conservar las validaciones de elegibilidad y titularidad en el servidor; la interfaz no puede anularlas.
- **FR-007**: El proceso de pago de esta etapa debe usar exclusivamente la funcionalidad actual de medios institucionales, carga de comprobante y validación manual de Tesorería.
- **FR-008**: Un pago requerido solo habilita presentar la solicitud después de aprobación manual, conforme a las reglas existentes.
- **FR-009**: Una observación debe permitir subsanar y reenviar el mismo pago y expediente; un rechazo debe conservar el intento anterior y permitir otro según el flujo actual.
- **FR-010**: Los trámites sin monto configurado deben conservar su flujo actual.
- **FR-011**: El importe mostrado y persistido debe provenir del servidor; no se aceptará un importe confiado al navegador.
- **FR-012**: Las claves y secretos existentes permanecen en variables de entorno; el módulo no debe capturar ni almacenar datos de tarjetas.
- **FR-013**: El backend debe continuar autorizando cada consulta/descarga por titularidad y rol.
- **FR-014**: Integraciones de pasarela en línea quedan fuera de esta etapa y no se simularán.

### Entidades clave

- **Matrícula**: relación entre cuenta estudiante y programa, con estado académico, fechas y habilitación de trámites.
- **Opción de trámite**: trámite y requisitos disponibles para una matrícula junto con motivo de indisponibilidad.
- **Solicitud**: expediente del estudiante, incluido borrador que puede continuarse.
- **Pago**: intento vinculado a la solicitud, revisado manualmente por Tesorería mediante el módulo ya existente.

## Criterios de éxito

- **SC-001**: Todo usuario estudiante que abre el panel identifica la acción «TRAMITAR Y PAGAR» sin depender de que exista una solicitud previa.
- **SC-002**: Para el 100 % de los motivos de elegibilidad definidos por el servidor, el flujo muestra explicación legible; los errores técnicos se presentan como errores y permiten reintento.
- **SC-003**: Un usuario elegible puede pasar del panel a Nueva solicitud en una acción y completar el flujo de comprobante vigente sin crear duplicados.
- **SC-004**: Ninguna solicitud con pago requerido pendiente, observado o rechazado puede enviarse a revisión académica.
- **SC-005**: El flujo anterior de los trámites sin pago conserva su comportamiento.

## Supuestos

- Se reutiliza el inicio institucional y la identidad de estudiante actuales; esta mejora no crea un método de acceso por DNI nuevo.
- El endpoint vigente de opciones y sus motivos constituyen la fuente de elegibilidad. Se ajustarán solo si la revisión funcional confirma huecos necesarios para explicar el motivo.
- Los montos y medios oficiales ya configurados por la institución son responsabilidad de administración; no se inventan valores.
- El pago online, webhooks, conciliación bancaria y almacenamiento de tarjeta no pertenecen a esta fase.
- La rama y el hosting productivos se deben confirmar en el panel antes de atribuir la ausencia a un commit o planificar despliegue.
