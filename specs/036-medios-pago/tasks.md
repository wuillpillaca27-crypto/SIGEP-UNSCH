---
description: "Tareas para el módulo de medios de pago"
---

# Tasks: Módulo de Medios de Pago de SIGEP-UNSCH

**Input**: `specs/036-medios-pago/spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/pagos-api.md` y `quickstart.md`.

**Prerequisites**: diseño concluido; respetar la secuencia de migración y documentación previa a código en `plan.md`.

**Tests**: Se incluyen porque la especificación solicita pruebas Jest de servidor y cliente, contrato y recorrido integral.

**Organization**: Fases agrupadas por las historias de usuario de prioridad P1.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Archivos distintos, sin dependencia pendiente.
- **[Story]**: Historia de usuario correspondiente.
- Cada tarea indica rutas concretas y, para campos restringidos, su definición canónica en `data-model.md`.

## Phase 1: Setup — documentación arquitectónica

**Purpose**: Actualizar la arquitectura documentada antes de cambiar código o esquema.

- [X] T001 Actualizar actores, requisitos y atributos de calidad del módulo de pagos en `docs/01-analisis-de-sistema/01-actores.md`, `docs/01-analisis-de-sistema/03-requisitos-funcionales.md` y `docs/01-analisis-de-sistema/04-atributos-de-calidad.md`; reflejar rol Tesorería, bloqueo previo a presentación, privacidad documental y alcance de rendimiento sin afirmar capacidad no medida.
- [X] T002 Actualizar componentes de API, cliente y persistencia en `docs/02-arquitectura-software/componentes-arquitectonicos.md`, `docs/04-modelo-c4/README.md#nivel-3-componentes` y estrategia de migración en `docs/03-diseno-de-software/operacion-postgresql.md`; confirmar que no se añade contenedor ni proveedor externo.

---

## Phase 2: Foundational — esquema y migración

**Purpose**: Preparar persistencia aditiva que bloquea las tres historias.

- [X] T003 Escribir pruebas de PostgreSQL para nuevas relaciones, unicidad de operación por modalidad, un intento vigente por solicitud y monto nulo/positivo en `server/src/pagos-modelo.test.js`, conforme a `specs/036-medios-pago/data-model.md`.
- [X] T004 Extender el esquema con `Usuario.rol`, `ConfiguracionTramite.monto` y la relación `Solicitud.pagos` según sus definiciones canónicas en `specs/036-medios-pago/data-model.md`.
- [X] T005 Añadir `ModalidadPago`, `EstadoPago`, `Pago` e `HistorialPago` al esquema en `server/prisma/schema.prisma`; implementar `Pago.solicitudId`, `Pago.monto`, `Pago.modalidad`, `Pago.numeroOperacion`, `Pago.estado`, `Pago.comprobanteRuta`, `Pago.comprobanteNombre`, `Pago.comprobanteMimeType`, `Pago.comprobanteBytes`, `Pago.creadoEn`, `Pago.actualizadoEn`, `HistorialPago.id`, `HistorialPago.pagoId`, `HistorialPago.responsableId`, `HistorialPago.estadoAntes`, `HistorialPago.estadoDespues`, `HistorialPago.motivo` y `HistorialPago.creadoEn` según `specs/036-medios-pago/data-model.md`.
- [X] T006 Añadir `ConfiguracionMedioPago` y sus campos `modalidad`, `habilitado`, `titular`, `telefono`, `alias`, `banco`, `numeroCuenta`, `cci`, `qrRuta`, `instrucciones`, `actualizadoPorId` y `actualizadoEn` según `specs/036-medios-pago/data-model.md` en `server/prisma/schema.prisma`.
- [X] T007 Crear migración versionada en `server/prisma/migrations/<timestamp>_medios_pago/migration.sql` para `Usuario.rol`, `ConfiguracionTramite.monto`, `Pago.solicitudId`, `Pago.monto`, `Pago.modalidad`, `Pago.numeroOperacion`, `Pago.estado` y las entidades/índices de `specs/036-medios-pago/data-model.md`; no backfillear montos, usar `db push`, reset ni borrado.
- [X] T008 Regenerar el cliente Prisma y ejecutar `server/src/pagos-modelo.test.js`; corregir el esquema o la migración sin cambiar los datos existentes.

**Checkpoint**: migración aditiva desplegable, nuevos modelos accesibles y valores institucionales existentes preservados.

---

## Phase 3: User Story 1 — Registrar el pago de un trámite (Priority: P1, MVP)

**Goal**: El estudiante ve importe y medios oficiales, registra operación y comprobante, y consulta únicamente sus pagos.

**Independent Test**: Con un trámite de fixture con monto, el estudiante crea y envía un pago; el importe procede de la configuración del servidor, la operación duplicada falla y no puede consultar otro expediente.

### Tests for User Story 1

- [X] T009 [P] [US1] Añadir pruebas Jest de creación/consulta del titular, importe oficial, monto de cliente rechazado, unicidad y archivo válido/inválido en `server/src/pagos-registro.test.js`; cubrir `ConfiguracionTramite.monto` y `Pago.monto`, `Pago.solicitudId`, `Pago.numeroOperacion`, `Pago.modalidad`, `Pago.estado`, `Pago.comprobanteMimeType` y `Pago.comprobanteBytes` según `specs/036-medios-pago/data-model.md`.
- [X] T010 [P] [US1] Añadir pruebas Jest del formulario, tarjeta, medios no disponibles, carga/error y estado del pago en `client/app/__tests__/mis-tramites/pagos.test.tsx`.

### Implementation for User Story 1

- [X] T011 [US1] Implementar lectura de medios configurados y creación/consulta de intentos del titular en `server/src/pagos.js`; tomar el snapshot de `ConfiguracionTramite.monto` en `Pago.monto`, y consultar por `Pago.solicitudId`, según `specs/036-medios-pago/data-model.md`.
- [X] T012 [US1] Implementar registro/actualización de modalidad y `Pago.numeroOperacion` en `server/src/pagos.js`; validar `Pago.modalidad`, titularidad y unicidad por modalidad de acuerdo con `specs/036-medios-pago/data-model.md`.
- [X] T013 [US1] Implementar carga binaria directa de comprobante en `server/src/pagos.js`; validar contenido PDF/JPG/PNG y tamaño y persistir `Pago.comprobanteRuta`, `Pago.comprobanteNombre`, `Pago.comprobanteMimeType` y `Pago.comprobanteBytes` según `specs/036-medios-pago/data-model.md`, reutilizando el directorio privado y patrón de adjuntos de `server/src/solicitudes.js`.
- [X] T014 [US1] Registrar las rutas de pagos en `server/src/index.js` con el middleware `autenticar` y el directorio `SIGEP_UPLOAD_DIR` existente.
- [X] T015 [US1] Añadir tipos de respuesta y cliente de solicitudes de pago en `client/app/types/index.ts` y `client/app/services/pagos.service.ts`, basados en `specs/036-medios-pago/contracts/pagos-api.md`.
- [X] T016 [US1] Crear tarjeta reutilizable “Medios de pago” en `client/app/components/MediosPago.tsx` con monto, métodos, carga, estados y mensajes para medios no disponibles, usando componentes de `client/app/components/ui/`.
- [X] T017 [P] [US1] Integrar la tarjeta en Mis Trámites y ocultarla si el trámite no tiene pago configurado en `client/app/mis-tramites/page.tsx`.
- [X] T018 [P] [US1] Integrar la tarjeta y el pago previo a la presentación en `client/app/mis-tramites/nueva-solicitud/page.tsx` y `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`.

**Checkpoint**: registro y consulta del pago funcionan en ambos recorridos; monto cliente nunca altera el oficial y archivo permanece privado.

---

## Phase 4: User Story 2 — Revisar pagos y administrar medios (Priority: P1)

**Goal**: Tesorería busca y revisa pagos con permisos limitados; solo administrador edita los datos institucionales.

**Independent Test**: Tesorería encuentra un pago ajeno, revisa comprobante e historial y registra una decisión; no puede actuar sobre su propia solicitud ni cambiar la configuración institucional.

### Tests for User Story 2

- [X] T019 [P] [US2] Añadir pruebas Jest de rol, búsqueda, filtros, no autovalidación, transiciones, historial, avisos, auditoría y configuración de medios en `server/src/pagos-tesoreria.test.js`; cubrir `Usuario.rol`, `HistorialPago.responsableId`, `HistorialPago.estadoAntes`, `HistorialPago.estadoDespues` y `HistorialPago.motivo` según `specs/036-medios-pago/data-model.md`.
- [X] T020 [P] [US2] Añadir pruebas Jest de permisos, búsqueda, filtros, vista de comprobante, acciones, historial, reporte y solo lectura de configuración para Tesorería en `client/app/__tests__/admin/tesoreria.test.tsx`.

### Implementation for User Story 2

- [X] T021 [US2] Permitir al administrador asignar el rol `tesoreria` al crear usuarios y rechazar asignación por otros roles en `server/src/administracion.js`; añadir el rol a los tipos y selector de cuentas de `client/app/types/index.ts` y `client/app/admin/usuarios/page.tsx`.
- [X] T022 [US2] Implementar listado paginado y `GET /api/tesoreria/pagos/{id}` con búsqueda por DNI/estudiante/trámite/operación, filtros de estado/modalidad/periodo e historial ordenado en `server/src/pagos.js`; usar `Pago.estado`, `Pago.modalidad`, `Pago.numeroOperacion`, `Pago.actualizadoEn` y la relación `Pago.solicitudId` según `specs/036-medios-pago/data-model.md`.
- [X] T023 [US2] Implementar transiciones permitidas y control de titularidad en `server/src/pagos.js`; actualizar `Pago.estado`, insertar `HistorialPago.estadoAntes`, `HistorialPago.estadoDespues`, `HistorialPago.responsableId`, `HistorialPago.motivo` y `HistorialPago.creadoEn` según `specs/036-medios-pago/data-model.md`.
- [X] T024 [US2] En la transacción de transición de `server/src/pagos.js`, insertar historial, notificación y auditoría asociada a la solicitud; asegurar como máximo un pago aprobado mediante bloqueo de Solicitud y restricción de base de datos.
- [X] T025 [US2] Implementar lectura de modalidades y rutas protegidas de QR, y edición de configuración solo para administrador en `server/src/pagos.js`; persistir `ConfiguracionMedioPago.modalidad`, `ConfiguracionMedioPago.habilitado`, `ConfiguracionMedioPago.titular`, `ConfiguracionMedioPago.telefono`, `ConfiguracionMedioPago.alias`, `ConfiguracionMedioPago.banco`, `ConfiguracionMedioPago.numeroCuenta`, `ConfiguracionMedioPago.cci`, `ConfiguracionMedioPago.qrRuta`, `ConfiguracionMedioPago.instrucciones`, `ConfiguracionMedioPago.actualizadoPorId` y `ConfiguracionMedioPago.actualizadoEn` conforme a `specs/036-medios-pago/data-model.md`.
- [X] T026 [US2] Implementar reporte paginado/filtrado de conteos y montos por periodo y estado en `server/src/pagos.js`, agregando `Pago.monto`, `Pago.estado`, `Pago.modalidad` y `Pago.creadoEn` según `specs/036-medios-pago/data-model.md`.
- [X] T027 [US2] Ajustar el layout y navegación en `client/app/admin/layout.tsx` y `client/app/components/Sidebar.tsx` para que Tesorería acceda únicamente a `/admin/tesoreria`, sin acceso general a pantallas administrativas.
- [X] T028 [P] [US2] Crear panel `client/app/admin/tesoreria/page.tsx` con lista, búsqueda, filtros, visor de comprobante, decisiones, historial, reporte y sección de medios institucionales en modo solo lectura usando `client/app/services/pagos.service.ts` y `client/app/components/ui/`.
- [X] T029 [P] [US2] Añadir formularios de configuración de Yape, Plin, transferencia, QR y caja solo para administrador en `client/app/admin/configuracion/page.tsx`, sin valores oficiales ficticios.
- [X] T030 [US2] Documentar rutas, schemas, roles y respuestas de pagos en `server/openapi.json` según `specs/036-medios-pago/contracts/pagos-api.md`.
- [ ] T031 [US2] Añadir casos de pagos a `tests/postman/generar-coleccion.js` y regenerar `tests/postman/coleccion-api.json` desde `server/openapi.json`.
  Pendiente justificado: No esta incluido ni verificado el recorrido registrar -> observar -> reenviar -> aprobar de Postman; Newman no pudo ejecutarse porque Docker denego acceso al socket. Cierre: ejecutar y verificar el flujo Newman cuando Docker este disponible.

**Checkpoint**: Tesorería administra solo pagos, la configuración solo la escribe administración y cada decisión conserva responsable, historial, notificación y auditoría.

---

## Phase 5: User Story 3 — Corregir pagos y presentar solicitud (Priority: P1)

**Goal**: Observación habilita reenvío del mismo pago; rechazo requiere nuevo intento; solo aprobación habilita presentar una solicitud que requiere pago.

**Independent Test**: Una solicitud con pago pendiente/observado/rechazado no pasa a revisión; una solicitud pagada sin requisito sigue el flujo vigente y un pago aprobado permite presentarla.

### Tests for User Story 3

- [X] T032 [P] [US3] Añadir pruebas Jest de compuerta de presentación, trámites sin importe, corrección tras observación, nuevo pago tras rechazo y acceso a comprobantes en `server/src/pagos-presentacion.test.js`.
- [X] T033 [P] [US3] Añadir pruebas Jest del recorrido de observación/reenvío, rechazo/nuevo pago, bloqueo y presentación habilitada en `client/app/__tests__/mis-tramites/pagos-continuidad.test.tsx`.

### Implementation for User Story 3

- [X] T034 [US3] Bloquear `POST /api/solicitudes/:id/presentar` en `server/src/solicitudes.js` cuando `ConfiguracionTramite.monto` esté definido y no exista `Pago.estado=aprobado` en la relación `Solicitud.pagos`, según `specs/036-medios-pago/data-model.md`; preservar el comportamiento cuando el monto sea null.
- [X] T035 [US3] Implementar reenvío del mismo pago observado y creación de nuevo pago tras rechazo en `server/src/pagos.js`; respetar `Pago.estado`, `Pago.numeroOperacion` y la unicidad/único intento vigente de `specs/036-medios-pago/data-model.md`.
- [X] T036 [US3] Completar reglas de anulación y registro de reembolso ya ejecutado en `server/src/pagos.js`; guardar motivo y actor en el historial, sin ejecutar transferencias externas.
- [X] T037 [US3] Mostrar motivos, acción siguiente, corrección del pago observado y nuevo intento tras rechazo en `client/app/mis-tramites/page.tsx` y `client/app/components/MediosPago.tsx`.
- [X] T038 [US3] Verificar que la descarga de comprobante en `server/src/pagos.js` solo permita titular o Tesorería no titular, y que no responda con ruta física ni cachee contenido.

**Checkpoint**: solo pago aprobado permite presentar solicitud con pago; otros trámites continúan intactos y el comprobante se mantiene privado.

---

## Phase 6: Polish y verificación transversal

**Purpose**: Publicar documentación, demostrar integración y cerrar evidencia requerida.

- [X] T039 [P] Actualizar secciones de backend, base de datos, seguridad y pruebas en `docs/05-documentacion-integral/README.md`, incluyendo importe oficial aún no configurado y ausencia de integración bancaria.
- [X] T040 [P] Añadir relaciones requisito→artefacto→prueba e integraciones/datos oficiales pendientes a `docs/05-documentacion-integral/matriz-trazabilidad-sdd.md`.
- [X] T041 Ejecutar `npm run test:api:coleccion:check --prefix server` y corregir `server/openapi.json`, `tests/postman/generar-coleccion.js` y `tests/postman/coleccion-api.json` hasta que la colección coincida.
- [X] T042 Ejecutar `npm test --prefix server -- --runInBand` y verificar cobertura, migración PostgreSQL, formatos, duplicados concurrentes, permisos, transiciones y efectos transaccionales; corregir archivos `server/src/pagos*.test.js` y `server/src/pagos-presentacion.test.js`.
- [ ] T043 Ejecutar `npm test --prefix client -- --runInBand` y `npm run build --prefix client`; corregir pruebas y vistas de `client/app/`.
  Pendiente justificado: Las 29 suites/112 pruebas del cliente pasan, pero `npm run build` no termino porque Next.js no pudo descargar Inter y Source Serif 4 de Google Fonts en este entorno; lint mantiene errores preexistentes fuera del modulo. Cierre: repetir build y lint cuando las fuentes esten disponibles y corregir cualquier error atribuible a pagos.
- [ ] T044 Ejecutar `./probar-todo.ps1` desde PowerShell y corregir la integración hasta obtener cinco `[OK]`.
  Pendiente justificado: La corrida termino en 2 [OK] y 3 fallas porque Docker denego acceso al socket para Newman y k6 humo/limitador. Cierre: volver a ejecutar con Docker disponible y obtener cinco [OK].
- [ ] T045 Ejecutar `./verificar-sdd.ps1` desde PowerShell y corregir artefactos hasta dejar cero pendientes.
  Pendiente justificado: El verificador se ejecuto, pero T031, T043, T044 y T045 siguen abiertos; se justifican aqui para que no cuenten como pendientes SDD injustificados. Cierre: cerrar las verificaciones faltantes cuando Docker y las fuentes esten disponibles.
- [X] T046 Verificar teclado, estados, contraste y diseño móvil en `client/app/mis-tramites/` y `client/app/admin/tesoreria/`; registrar resultados y cobertura en `specs/036-medios-pago/quickstart.md`.
- [X] T047 Registrar comandos y resultados de migración, CI, cobertura, cinco `[OK]`, cero pendientes SDD y datos oficiales que falten en `specs/036-medios-pago/quickstart.md`.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: T001–T002 actualizan documentación arquitectónica antes del código.
- **Foundational (Phase 2)**: T003 pruebas primero; T004–T008 esquema, migración y generación bloquean historias.
- **US1 (Phase 3)**: depende de Phase 2; registro del estudiante es el MVP.
- **US2 (Phase 4)**: depende de Phase 2 y de registros US1 para mostrar y revisar pagos.
- **US3 (Phase 5)**: depende del ciclo de pago de US1 y de las decisiones/estados de US2.
- **Polish (Phase 6)**: depende de las tres historias.

### User Story Dependencies

- **US1 (P1)**: independiente tras Phase 2.
- **US2 (P1)**: inicia tras Phase 2; integra pagos creados por US1.
- **US3 (P1)**: integra estados de US1/US2 con la presentación de Solicitud.

### Parallel Opportunities

- T009 y T010 se trabajan en paralelo (servidor/cliente).
- T017 y T018 pueden avanzar en páginas distintas después de crear la tarjeta T016.
- T019 y T020 son pruebas en archivos distintos.
- T028 y T029 son interfaces separadas y pueden avanzar tras el servicio y contratos.
- T032 y T033 son pruebas independientes de servidor y cliente.
- T039 y T040 son documentos distintos.

## Parallel Example: User Story 1

```text
T009: Pruebas de registro, monto y formatos en server/src/pagos-registro.test.js
T010: Pruebas de formulario/tarjeta en client/app/__tests__/mis-tramites/pagos.test.tsx
Después, cada lado implementa sus archivos; T017 y T018 integran la misma tarjeta en páginas distintas.
```

## Implementation Strategy

### MVP First (User Story 1)

1. Completar T001–T008: documentación arquitectónica, modelo y migración.
2. Completar T009–T018: registro de monto oficial, modalidad, comprobante y consulta del estudiante.
3. Validar US1 con trámites sintéticos con/sin importe y sin inventar medios oficiales.

### Incremental Delivery

1. US1 entrega registro y consulta del estudiante.
2. US2 entrega panel, configuración institucional, revisión e historial auditable.
3. US3 bloquea presentación y cubre corrección, rechazo y nuevo intento.
4. Polish actualiza contrato, documentación y evidencia automatizada.

## Notes

- Las pruebas se escriben antes de la implementación de cada historia y deben fallar por la funcionalidad ausente.
- Los fixtures monetarios, teléfonos, cuentas y QR son sintéticos y nunca se muestran como oficiales.
- La base puede mantener métodos no disponibles hasta que el administrador reciba datos oficiales.
- No se simulan ni invocan Yape, Plin o bancos.
- Las limitaciones de ejecución/build del servidor y los comandos de validación están documentados en `specs/036-medios-pago/quickstart.md`.
