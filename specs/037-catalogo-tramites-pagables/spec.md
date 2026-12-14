# Feature Specification: Catálogo de trámites pagables de SIGEP-UNSCH

**Feature Branch**: `[037-catalogo-tramites-pagables]`
**Created**: 2026-12-05
**Status**: Draft
**Input**: Solicitud del responsable del proyecto para ofrecer el catálogo “Tramitar y pagar” y una pantalla accesible de selección y envío de pagos institucionales.

## Clarifications

### Session 2026-12-05

- Q: ¿El catálogo debe permitir varios trámites configurados de forma independiente para cada programa, o limitarse a una sola tarjeta por programa, como permite hoy la configuración? → A: Sí; cada programa puede tener varios trámites y documentos, con su propio monto (si aplica), requisitos y plazo en ConfiguracionTramite. El catálogo muestra únicamente las opciones de los programas vinculados al usuario autenticado; los trámites sin monto aparecen como “Sin costo”.

## User Scenarios & Testing

### User Story 1 - Encontrar un trámite para mi programa (Priority: P1)

Como estudiante autenticado quiero consultar los trámites y documentos disponibles para los programas asociados a mis matrículas activas, comparar sus requisitos, plazo y costo, y comenzar el trámite adecuado.

**Why this priority**: El catálogo es el acceso principal para conocer y comenzar los servicios institucionales disponibles para la persona.

**Independent Test**: Con dos programas asociados a una cuenta y otro programa ajeno, cada uno con varias configuraciones, comprobar que se muestren una vez las opciones de los programas propios, que se excluyan las opciones ajenas, que búsqueda y filtro reduzcan los resultados y que las opciones sin monto indiquen “Sin costo”.

**Acceptance Scenarios**:

1. **Given** una sesión autenticada con una o más matrículas activas, **When** la persona abre “Tramitar y pagar”, **Then** ve una tarjeta por cada trámite habilitado de los programas asociados a esas matrículas, identificada con su programa y sin opciones de programas ajenos.
2. **Given** un trámite disponible, **When** la persona consulta su tarjeta, **Then** ve el nombre, una descripción breve, los requisitos aplicables, el plazo informado y el monto oficial; si no hay monto configurado ve “Sin costo”.
3. **Given** el catálogo, **When** la persona escribe parte del nombre, **Then** solo quedan los resultados cuyo nombre coincide con la búsqueda.
4. **Given** trámites de distintos tipos, **When** la persona aplica un filtro por tipo, **Then** el catálogo muestra únicamente los trámites de ese tipo y permite quitar el filtro.
5. **Given** que no hay resultados para la búsqueda o el filtro, **When** se actualiza el catálogo, **Then** se informa que no se encontraron trámites y se puede limpiar la búsqueda o el filtro.
6. **Given** una tarjeta elegible, **When** la persona pulsa “Tramitar”, **Then** se crea o retoma su solicitud mediante el flujo vigente asociada a la matrícula del programa de esa tarjeta y se le dirige al paso de pago cuando el trámite tiene monto; si no tiene costo, continúa por el flujo actual sin exigir un pago.

---

### User Story 2 - Elegir un medio y enviar el comprobante (Priority: P1)

Como estudiante quiero elegir un medio institucional disponible, seguir sus instrucciones y enviar la operación y el comprobante desde una pantalla clara para el trámite que inicié.

**Why this priority**: La pantalla reúne los datos oficiales y los pasos que la persona necesita para remitir su pago sin inducirla a usar cuentas o datos no confirmados.

**Independent Test**: Con una solicitud que requiere pago y medios de configuración controlada, seleccionar una modalidad disponible, comprobar el resumen y el monto exacto, continuar, enviar número de operación y un comprobante admitido y recibir la confirmación de envío a Tesorería. Repetir con un medio sin configurar y verificar que no se pueda seleccionar.

**Acceptance Scenarios**:

1. **Given** una solicitud que requiere pago, **When** la persona abre “Medios de Pago”, **Then** ve una cabecera institucional con el título, el nombre del trámite y el monto oficial asociado a la solicitud.
2. **Given** las cuatro modalidades institucionales, **When** la pantalla se muestra, **Then** aparecen tarjetas de Yape, Plin, transferencia bancaria y Pago en Caja UNSCH con iconografía genérica o recursos institucionales provistos por el administrador, sin logotipos descargados de internet.
3. **Given** una modalidad sin la información oficial necesaria, **When** se muestran las tarjetas, **Then** esta aparece deshabilitada con el texto “No disponible” y no permite avanzar con ella.
4. **Given** una modalidad disponible, **When** la persona la selecciona, **Then** la tarjeta seleccionada se identifica mediante borde, marca visual y estado accesible `aria-pressed`, y se presenta su detalle oficial.
5. **Given** Yape o Plin configurado con QR, **When** la persona consulta el detalle, **Then** ve el QR oficial asociado y puede descargarlo; el QR solo procede de la configuración institucional.
6. **Given** una transferencia configurada, **When** la persona consulta el detalle, **Then** ve los datos oficiales disponibles de banco, cuenta, titular y CCI, y puede copiarlos con una confirmación accesible.
7. **Given** Caja UNSCH configurada, **When** la persona consulta el detalle, **Then** ve las instrucciones publicadas por el administrador, sin instrucciones inventadas por la aplicación.
8. **Given** un medio seleccionado, **When** la persona consulta las indicaciones, **Then** ve pasos numerados para realizar el pago, registrar la operación y adjuntar el comprobante, además del aviso “El pago debe realizarse por el monto exacto de S/ X”, donde X es el importe oficial.
9. **Given** los datos de la solicitud y del estudiante autenticado, **When** se muestra el resumen, **Then** identifica el nombre de la sesión actual, el trámite, el monto oficial, el medio elegido y el estado vigente del pago.
10. **Given** la pantalla de pago, **When** la persona elige “Cancelar”, **Then** vuelve al trámite conservando el borrador; si pulsa “Continuar” sin elegir un medio disponible, permanece en la pantalla y recibe una indicación accesible.
11. **Given** que eligió un medio disponible, **When** pulsa “Continuar”, **Then** puede registrar el número de operación y adjuntar un PDF, JPG o PNG de hasta 10 MB, sujeto a las validaciones vigentes del servidor.
12. **Given** un comprobante aceptado y los datos de operación válidos, **When** se completa el envío, **Then** la pantalla confirma “Pago enviado a validación de Tesorería” y muestra el estado vigente.
13. **Given** que una modalidad no tiene un QR, titular, cuenta, CCI o instrucciones oficiales requeridas, **When** se presenta su información, **Then** el dato faltante se omite o se indica “no disponible”; nunca se sustituye por datos ficticios.

---

### User Story 3 - Consultar y retomar el pago desde Mis Trámites (Priority: P1)

Como estudiante quiero ver el estado real del pago junto a mi solicitud y acceder a la acción que corresponda sin perder el expediente.

**Why this priority**: La persona debe poder retomar pagos pendientes y entender si debe actuar o esperar la validación de Tesorería.

**Independent Test**: Consultar solicitudes propias con pagos en distintos estados y comprobar las insignias, la acción “Pagar” o “Ver pago”, el acceso a la pantalla vinculada a la solicitud correcta y la compuerta de presentación existente.

**Acceptance Scenarios**:

1. **Given** solicitudes propias con pagos en distintos estados, **When** la persona abre Mis Trámites, **Then** ve el estado real junto a cada solicitud con una insignia distinguible por texto y color.
2. **Given** una solicitud sin pago enviado, **When** la persona consulta sus acciones, **Then** puede elegir “Pagar”; si ya existe un pago, puede elegir “Ver pago” y retomar ese mismo expediente.
3. **Given** que el pago está pendiente de validación, observado, aprobado o rechazado, **When** la persona consulta el resumen, **Then** ve el estado y, cuando corresponda, el motivo y la acción siguiente registrados por Tesorería.
4. **Given** una solicitud cuyo trámite requiere pago, **When** se intenta presentar sin un pago aprobado, **Then** se mantiene bloqueada por la compuerta vigente; una aprobación de Tesorería permite continuar con la presentación existente.
5. **Given** un trámite sin importe configurado, **When** la persona lo inicia, **Then** mantiene el flujo actual, no se crea una obligación de pago y puede presentarlo de acuerdo con sus requisitos vigentes.
6. **Given** varias matrículas activas asociadas a la persona, **When** consulta el catálogo y tramita una opción, **Then** ve opciones de todos sus programas y la nueva solicitud se vincula a la matrícula correspondiente al programa de la opción elegida.

---

### Edge Cases

- La persona no tiene matrícula activa o una matrícula deja de estar habilitada: explicar la situación y no ofrecer trámites de programas ajenos; las demás matrículas activas propias continúan disponibles.
- La configuración del trámite está deshabilitada, incompleta o no tiene requisitos, plazo, descripción o monto publicados: no mostrar como oficial un valor inferido; indicar la falta de información o excluir la opción si no está habilitada.
- No hay modalidades de pago disponibles: explicar que no es posible continuar y mantener el borrador sin crear una operación pagada.
- El QR configurado fue retirado o no se puede descargar: informar el error sin mostrar otro QR ni bloquear el acceso a otros datos válidos del medio.
- La carga del comprobante falla, el contenido real no corresponde a PDF/JPG/PNG o supera 10 MB: indicar el error, conservar los datos ya ingresados y permitir corregirlo.
- Se vence la sesión o falla la red durante la carga o al reabrir la pantalla: no mostrar confirmación de envío hasta recibir el resultado del servidor y permitir reintentar con seguridad.
- La persona intenta abrir un pago, QR o comprobante de otra solicitud: aplicar las reglas de titularidad y permisos vigentes.
- El estado del pago cambia mientras la persona tiene abierta la pantalla: mostrar el estado persistido actualizado y no permitir una acción incompatible.
- Una persona usa teclado, lector de pantalla o pantalla estrecha: todas las acciones siguen disponibles, el foco es visible y el resumen pasa debajo del detalle en móvil.

## Requirements

### Functional Requirements

- **FR-001**: El sistema MUST ofrecer la opción “Tramitar y pagar” a las personas autenticadas desde el menú principal y desde el inicio.
- **FR-002**: El catálogo MUST listar una vez cada trámite habilitado de los programas asociados a las matrículas activas del usuario autenticado, identificar el programa de cada opción y excluir trámites de programas ajenos.
- **FR-003**: Cada tarjeta MUST presentar nombre, descripción breve, requisitos, plazo y monto oficial; cuando el trámite no tenga monto, MUST mostrar “Sin costo”.
- **FR-004**: El catálogo MUST permitir buscar por nombre y filtrar por tipo, mostrar resultados vacíos de forma clara y permitir limpiar los criterios.
- **FR-005**: La acción “Tramitar” MUST crear o retomar una solicitud por el flujo vigente y asociarla a la matrícula activa del usuario correspondiente al programa del trámite elegido.
- **FR-006**: Para trámites con monto oficial, el flujo MUST llevar a la pantalla de selección de medio antes de completar el envío del pago; para trámites sin costo MUST preservar el recorrido actual sin crear ni requerir un pago.
- **FR-007**: La pantalla de pago MUST mostrar cabecera con el nombre del trámite, cuatro modalidades institucionales, detalles del medio seleccionado, pasos de pago numerados, aviso por el monto exacto y resumen asociado a la solicitud y a la sesión autenticada.
- **FR-008**: La pantalla MUST mostrar únicamente los valores publicados en la configuración institucional; no MUST generar QR, teléfonos, números, titulares, cuentas, CCI, datos bancarios ni instrucciones ficticias.
- **FR-009**: Las modalidades incompletas MUST aparecer como “No disponible” y no MUST poder seleccionarse ni habilitar “Continuar”.
- **FR-010**: La tarjeta seleccionada MUST comunicar su selección visual y programáticamente, incluyendo `aria-pressed`; los botones, campos y mensajes MUST tener etiquetas y estados accesibles, con foco visible y textos alternativos pertinentes.
- **FR-011**: El detalle MUST ofrecer descarga del QR oficial para Yape o Plin cuando exista, copia accesible de datos de transferencia y lectura de instrucciones de Caja cuando estén configuradas.
- **FR-012**: La acción “Cancelar” MUST volver al trámite conservando el borrador; “Continuar” MUST requerir una modalidad disponible y conducir al registro del número de operación y el comprobante.
- **FR-013**: El envío MUST conservar la validación de contenido y tamaño del comprobante vigente y, al confirmarse correctamente por el servidor, mostrar “Pago enviado a validación de Tesorería”.
- **FR-014**: El resumen MUST identificar al estudiante desde la sesión autenticada y mostrar el estado real con texto y una insignia para pendiente de pago, pendiente de validación, observado, aprobado o rechazado.
- **FR-015**: Mis Trámites MUST mostrar el estado vigente por solicitud y ofrecer “Pagar” o “Ver pago” de acuerdo con la existencia del pago, enlazando siempre al expediente propio correspondiente.
- **FR-016**: La presentación de solicitudes MUST continuar sujeta a la aprobación de Tesorería para trámites pagables; esta experiencia no puede sustituir ni relajar la validación existente.
- **FR-017**: Los datos institucionales del medio y el QR MUST provenir de configuración administrada por el rol administrador; la carga de QR MUST aceptar únicamente PNG o JPG cuyo contenido se valide como imagen.
- **FR-018**: La interfaz MUST usar los componentes, navegación y estilos institucionales ya disponibles, y en móvil MUST reorganizar las cuatro tarjetas en dos columnas y después una columna, colocando el resumen debajo del detalle.
- **FR-019**: La selección de medio, la carga de archivo y la consulta de pago MUST reutilizar las operaciones y reglas existentes del módulo de pagos; esta funcionalidad no introduce un segundo ciclo de pagos ni una integración simulada con Yape, Plin o bancos.
- **FR-020**: Si la funcionalidad cambia contratos o rutas disponibles, la documentación del contrato y la colección de pruebas MUST reflejar esos cambios; si no cambian, MUST conservarse su sincronización actual.
- **FR-021**: Las pruebas de aceptación MUST verificar el contenido del catálogo, búsqueda, filtro y “Sin costo”, así como selección, medios no disponibles, datos copiados, aviso de monto, resumen, continuación, comprobante, accesibilidad y distribución móvil.
- **FR-022**: La documentación del proyecto y la matriz de trazabilidad MUST registrar la experiencia, los resultados de pruebas y los datos oficiales que falten.

### Key Entities

- **Matrícula**: vincula a la persona con el programa elegido y limita el catálogo y las nuevas solicitudes disponibles.
- **Configuración del trámite**: datos institucionales de habilitación, monto, plazo, descripción y servicio que determina qué entradas aparecen en el catálogo.
- **Requisito del trámite**: documentos y condiciones que la persona debe conocer para cada opción disponible.
- **Configuración del medio de pago**: modalidad, disponibilidad, instrucciones, datos bancarios y QR oficiales publicados para su consulta.
- **Solicitud**: expediente propio que identifica el trámite seleccionado, la matrícula y el estado del proceso.
- **Pago e historial de pago**: información existente de la spec 036 para importe, medio, operación, comprobante, estado y decisiones de Tesorería; esta funcionalidad solo los consulta y reutiliza.
- **Sesión del estudiante**: origen autorizado del nombre y de la identidad que se muestra en el resumen y limita las solicitudes consultables.

## Success Criteria

### Measurable Outcomes

- **SC-001**: El 100% de los trámites habilitados para los programas de las matrículas activas del usuario se muestra una vez por configuración, se identifica con su programa y no incluye trámites de otras personas.
- **SC-002**: Para cada tarjeta, el monto coincide con el monto oficial publicado; el 100% de las opciones sin monto aparece como “Sin costo”.
- **SC-003**: Una búsqueda por nombre y un filtro por tipo reducen los resultados al conjunto correspondiente y permiten recuperar el catálogo completo al limpiarlos.
- **SC-004**: El 100% de los medios incompletos se identifica como “No disponible” y no se puede continuar con ellos.
- **SC-005**: En las pruebas de aceptación, cada estado de pago mostrado coincide con el estado guardado y el estudiante solo puede abrir solicitudes y comprobantes propios.
- **SC-006**: En el recorrido de pago, una persona puede elegir un medio configurado, registrar la operación y enviar un comprobante admitido hasta obtener la confirmación del servidor, sin pasos no disponibles para teclado.
- **SC-007**: En anchos móviles, las tarjetas se reorganizan en dos columnas y luego una, el resumen queda bajo el detalle y no se requiere desplazamiento horizontal para completar el flujo.
- **SC-008**: Cero valores institucionales de demostración se presentan como datos reales y ninguna solicitud pagable puede eludir la aprobación de Tesorería.

## Assumptions

- La autenticación, las matrículas, la configuración de trámites, los requisitos y el flujo de borradores/presentación existentes continúan siendo la fuente para identidad, catálogo y titularidad.
- Cada programa puede publicar varias configuraciones de trámite independientes, cada una con su nombre de servicio, monto opcional, requisitos y plazo propios; el catálogo reúne las opciones de todos los programas vinculados a las matrículas activas del usuario.
- Si una persona tiene varias matrículas activas, cada tarjeta indica el programa correspondiente y toda solicitud iniciada desde ella queda asociada a la matrícula activa de ese programa.
- La descripción, los requisitos y el plazo se presentan solo cuando están informados para el trámite. La interfaz no inventa datos ausentes ni convierte un texto orientativo de costos en un monto oficial.
- El importe, los medios, los QR, el registro de operación, los comprobantes, el historial y las decisiones de Tesorería reutilizan el backend y el modelo de la spec 036. No se duplican entidades ni se crean integraciones externas.
- Los íconos para Yape y Plin son genéricos, salvo que el administrador publique recursos institucionales; no se obtienen logotipos de internet.
- El diseño toma la descripción visual proporcionada como referencia. La revisión final compara la implementación con la imagen del proyecto si está disponible en el repositorio.
- La compatibilidad con tecnologías de asistencia se verifica automatizadamente y con una revisión manual de teclado y presentación visual; los colores por sí solos no comunican el estado.
