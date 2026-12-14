# Tareas: Catálogo de trámites pagables SIGEP-UNSCH

**Documentos de entrada**: `specs/037-catalogo-tramites-pagables/` (spec, plan, research, data-model, contracts y quickstart).

**Pruebas**: incluidas porque la spec 037 solicita pruebas Jest para catálogo, pago, accesibilidad y responsive, y el plan requiere validar la migración y contratos.

**Organización**: fases agrupadas por historia; completar Fundamentos antes de las historias. Mantener archivos nuevos/editados UTF-8 sin BOM.

## Fase 1: Preparación

**Propósito**: establecer evidencia de compatibilidad y alcance de archivos.

- [X] T001 [P] Revisar scripts de migración, configuración Prisma y fixtures existentes en `server/prisma/schema.prisma`, `server/prisma/migrations/` y `server/src/solicitudes.test.js` antes de modificar el esquema.
- [X] T002 [P] Revisar navegación, sesión, componentes UI y estilos existentes en `client/app/components/Sidebar.tsx`, `client/app/components/ui/` y `client/app/mis-tramites/` para reutilizarlos en la spec.

## Fase 2: Fundamentos

**Propósito**: habilitar varias configuraciones sin perder datos ni romper las solicitudes anteriores.

- [X] T003 Actualizar relaciones Prisma para admitir múltiples `ConfiguracionTramite` por `Programa`, requisitos específicos y referencia desde solicitudes; aplicar a `data-model.md` las definiciones canónicas de `ConfiguracionTramite.id`, `ConfiguracionTramite.programaId`, `ConfiguracionTramite.tipoTramite`, `ConfiguracionTramite.nombre`, `ConfiguracionTramite.descripcion`, `ConfiguracionTramite.habilitado`, `ConfiguracionTramite.monto`, `PlantillaRequisito.configuracionTramiteId` y `Solicitud.configuracionTramiteId` en `server/prisma/schema.prisma`.
- [X] T004 Crear migración Prisma versionada y aditiva que asigne IDs a las configuraciones existentes, conserve valores/solicitudes/validaciones, añada relaciones opcionales de compatibilidad y permita varias configuraciones por programa en `server/prisma/migrations/20261205120000_catalogo_tramites/migration.sql`.
- [X] T005 Actualizar administración y selectores para leer/mantener configuraciones múltiples usando las definiciones `ConfiguracionTramite.fuente`, `ConfiguracionTramite.costos`, `ConfiguracionTramite.plazos`, `ConfiguracionTramite.procedimiento` y `ConfiguracionTramite.habilitado` de `data-model.md` en `server/src/administracion.js` y `server/src/solicitudes.js`.
- [X] T006 Verificar generación del cliente Prisma y compatibilidad de consultas del esquema actualizado en `server/prisma/schema.prisma` y `server/src/solicitudes.test.js`.

## Fase 3: Historia 1 – Encontrar un trámite para mi programa (Prioridad: P1)

**Objetivo**: presentar todas las opciones publicadas de las matrículas elegibles propias y permitir iniciar/retomar el trámite correcto.

**Prueba independiente**: con dos matrículas elegibles y varias configuraciones cada una, el catálogo lista cada opción una vez, excluye programas ajenos, muestra requisitos/plazo/monto o “Sin costo”, filtra por nombre/tipo y crea o retoma la solicitud asociada a la opción elegida.

### Pruebas de Historia 1

- [X] T007 [P] [US1] Añadir pruebas API Jest para aislamiento por usuario/matrícula, múltiples opciones por programa, configuración inhabilitada, requisitos propios, filtros/respuesta vacía y opción sin monto en `server/src/solicitudes-catalogo.test.js`.
- [X] T008 [US1] Añadir pruebas de contrato de catálogo y creación de solicitud vinculada a configuración, incluida la respuesta sin datos ajenos, en `tests/postman/coleccion-api.json` y `tests/postman/generar-coleccion.js`.
- [X] T009 [P] [US1] Crear pruebas Jest del catálogo para lista, búsqueda, filtro, limpieza, requisitos, plazo, programa y “Sin costo” en `client/app/__tests__/tramitar-y-pagar/catalogo.test.tsx`.

### Implementación de Historia 1

- [X] T010 [US1] Implementar consulta autenticada `GET /api/solicitudes/catalogo` limitada a matrículas elegibles y configuraciones habilitadas, mapeando los campos canónicos `ConfiguracionTramite.programaId`, `ConfiguracionTramite.tipoTramite`, `ConfiguracionTramite.nombre`, `ConfiguracionTramite.descripcion`, `ConfiguracionTramite.habilitado`, `ConfiguracionTramite.monto` y `PlantillaRequisito.configuracionTramiteId` de `data-model.md` en `server/src/solicitudes.js`.
- [X] T011 [US1] Extender creación/retoma de `POST /api/solicitudes` usando las definiciones de `Solicitud.configuracionTramiteId`, `ConfiguracionTramite.id`, `ConfiguracionTramite.programaId` y `ConfiguracionTramite.tipoTramite` de `data-model.md`; comprobar relación usuario-matrícula-programa, preservar clientes antiguos y resolver el monto solo en servidor en `server/src/solicitudes.js`.
- [X] T012 [US1] Añadir schemas/respuestas/errores de catálogo y creación vinculada a configuración en `server/openapi.json`.
- [X] T013 [US1] Implementar página autenticada con tarjetas de configuración, búsqueda por nombre, filtro por tipo, estados de carga/vacío, requisitos, plazo y “Sin costo” usando componentes compartidos en `client/app/tramitar-y-pagar/page.tsx`.
- [X] T014 [US1] Añadir navegación “Tramitar y pagar” desde el menú y el inicio, respetando sesión y roles existentes en `client/app/components/Sidebar.tsx` y `client/app/page.tsx`.
- [X] T015 [US1] Integrar la acción “Tramitar” para crear/retomar expediente con la configuración/matrícula seleccionadas y encaminar opciones pagables a su pago y las gratuitas al flujo actual en `client/app/tramitar-y-pagar/page.tsx` y `client/app/mis-tramites/`.

**Punto de control**: el catálogo funciona y sus consultas solo revelan opciones vinculadas a matrículas propias.

## Fase 4: Historia 2 – Elegir un medio y enviar el comprobante (Prioridad: P1)

**Objetivo**: seleccionar un medio configurado y enviar operación/comprobante con el ciclo de pagos existente.

**Prueba independiente**: en una solicitud pagable, mostrar cuatro modalidades, deshabilitar las no disponibles, mostrar monto oficial y resumen, seleccionar medio, continuar, cargar comprobante válido y mostrar confirmación solo tras éxito del servidor.

### Pruebas de Historia 2

- [X] T016 [US2] Completar pruebas Jest existentes de selección/`aria-pressed`, medio no disponible, datos/QR/instrucciones, copia accesible, monto oficial, resumen de sesión/estado, errores de carga y confirmación del servidor en `client/app/__tests__/mis-tramites/pagos.test.tsx`.
- [X] T017 [US2] Añadir pruebas responsive y de accesibilidad automatizable (roles, etiquetas, foco/teclado, anuncios y orden del resumen) a `client/app/__tests__/mis-tramites/pagos.test.tsx`.
- [ ] T018 [US2] Completar pruebas de integración Postman/Newman del flujo existente de registrar operación y comprobante hasta la respuesta pendiente de Tesorería en `tests/postman/generar-coleccion.js` y `tests/postman/coleccion-api.json`.
  Pendiente justificado: Docker ya funciona y el recorrido completo está cubierto por Jest contra PostgreSQL (`server/src/pagos-presentacion.test.js`, `server/src/pagos-tesoreria.test.js`), pero el permiso automático del entorno bloqueó la ampliación de la colección con el flujo de operación y comprobante. Destino: ampliar `generar-coleccion.js` cuando la persona responsable autorice ese cambio.

### Implementación de Historia 2

- [X] T019 [US2] Completar la pantalla de selección en el componente de pago existente con cabecera institucional, cuatro tarjetas accesibles, detalle oficial, pasos, aviso del monto exacto, resumen y layout móvil reutilizando `client/app/components/ui/` en `client/app/components/MediosPago.tsx`.
- [X] T020 [US2] Conectar selección y datos de pantalla a `GET /api/pagos/medios` y configuración de pago de la solicitud, usando datos de sesión y estado persistido sin valores hardcodeados en `client/app/components/MediosPago.tsx` y `client/app/grados-titulos/solicitudes-api.ts`.
- [X] T021 [US2] Integrar el paso de operación/comprobante con las rutas de pago 036, conservar el formulario en error y anunciar accesiblemente carga y confirmación en `client/app/components/MediosPago.tsx` y `client/app/mis-tramites/pagos/page.tsx`.
- [X] T022 [US2] Verificar que la configuración administrativa existente pueda cargar/retirar QR PNG/JPG validado por contenido y que solo administrador edite; ajustar el formulario si la capacidad falta en `client/app/admin/configuracion/medios-pago/page.tsx` y el contrato de `server/src/pagos.js`.
- [X] T023 [US2] Sincronizar rutas, schemas, payloads binarios y respuestas de medios/QR en `server/openapi.json` y generar/verificar la colección desde `tests/postman/generar-coleccion.js`.

**Punto de control**: pantalla de selección y envío usa únicamente pagos 036, datos configurados por administrador y validación de comprobante servidor.

## Fase 5: Historia 3 – Consultar y retomar el pago (Prioridad: P1)

**Objetivo**: mostrar estado real por expediente propio y permitir pagar o ver el mismo pago sin alterar la compuerta de presentación.

**Prueba independiente**: solicitudes propias en distintos estados muestran su estado y acción correcta; el enlace abre su expediente, una solicitud pagable no evita la aprobación de Tesorería y una opción sin monto sigue el proceso normal.

### Pruebas de Historia 3

- [X] T024 [US3] Completar pruebas Jest existentes para estados, botones “Pagar”/“Ver pago”, enlaces por solicitud, motivo/acción y aislamiento de otras personas en `client/app/__tests__/mis-tramites/pagos-continuidad.test.tsx`.
- [X] T025 [P] [US3] Añadir pruebas API para compuerta de presentación pagable y flujo sin importe usando solicitudes vinculadas y legadas en `server/src/solicitudes-presentacion-pagos.test.js`.

### Implementación de Historia 3

- [X] T026 [US3] Añadir resumen/insignia de pago y acciones “Pagar”/“Ver pago” a cada solicitud propia en `client/app/mis-tramites/page.tsx`.
- [X] T027 [US3] Ajustar navegación de reanudación para abrir selección o detalle del pago ligado a la solicitud sin crear expedientes duplicados en `client/app/mis-tramites/pagos/`.
- [X] T028 [US3] Mantener la compuerta de presentación de 036 y garantizar monto nulo sin Pago para configuraciones gratuitas, incluyendo solicitudes legadas, en `server/src/solicitudes.js` y `server/src/pagos.js`.

**Punto de control**: Mis Trámites expone estado real y conserva el comportamiento de presentación de 036.

## Fase 6: Pulido y validación transversal

**Propósito**: cerrar contratos, accesibilidad, migración y verificación integral.

- [X] T029 [P] Actualizar pruebas de regresión de opciones y configuración académica para respuestas anteriores y múltiples trámites en `server/src/solicitudes.test.js` y `server/src/administracion.test.js`.
- [X] T030 Revisar estilos y breakpoints para evitar duplicar componentes y asegurar paleta institucional y distribución móvil en `client/app/components/MediosPago.tsx` y `client/app/tramitar-y-pagar/page.tsx`.
- [ ] T031 Sincronizar `specs/037-catalogo-tramites-pagables/quickstart.md` con comandos ejecutados y resultados; correr validación de migración/datos, `server` Jest/Newman, `client` Jest/lint/build, humo y revisiones automatizadas/manuales indicadas.
  Pendiente justificado: la validación automática terminó correctamente el 14/12/2026 (resultados en `quickstart.md`); falta la revisión manual con lector de pantalla y en un teléfono físico. Destino: registrarla en `quickstart.md` antes de publicar en producción.
- [X] T032 Verificar todos los archivos nuevos/editados de la funcionalidad en UTF-8 sin BOM y revisar el diff final de `server/`, `client/`, `tests/` y `specs/037-catalogo-tramites-pagables/`.
- [X] T033 Actualizar la documentación de backend, base de datos, seguridad y pruebas, además de la matriz de trazabilidad SDD para la spec 037 en `docs/05-documentacion-integral/` y `docs/05-documentacion-integral/matriz-trazabilidad-sdd.md`.

---

## Fase 7: Integración con las specs 038 y 040 (2026-12-14)

- [X] T034 [US1] Retomar desde Mis solicitudes el borrador exacto del catálogo, conservando su configuración, en `client/app/mis-tramites/solicitudes/continuar/page.tsx`, `client/app/grados-titulos/iniciar-solicitud/asistente.tsx` y `client/app/mis-tramites/expedientes/seguimiento.tsx`.
- [X] T035 Añadir una prueba que falle si una migración empieza con BOM en `server/src/migraciones-bom.test.js`, sin modificar `20261205120000_catalogo_tramites`.
- [X] T036 Corregir textos dañados y completar los contratos de pagos, QR, Tesorería y administración de trámites en `server/openapi.json`.
- [X] T037 Incorporar `iniciar-local.ps1` y `scripts/activar-demo.ps1` en UTF-8 con BOM y documentar su uso en `docs/05-documentacion-integral/README.md` y `specs/038-despliegue-oracle-cloudflare/quickstart.md`.

---

## Dependencias y orden

### Dependencias entre fases

- Preparación precede a Fundamentos; Fundamentos precede a todas las historias.
- US1 depende del esquema multi-configuración y proporciona el catálogo/identificador de solicitud. Su modelo de datos debe estar disponible para integración de US2 y US3.
- US2 reutiliza el backend 036 y puede probarse con solicitudes fixture, pero su integración final depende de la solicitud creada desde US1.
- US3 puede implementarse con datos existentes, pero la reanudación de opciones nuevas depende del vínculo creado por US1.
- Pulido depende de las tres historias.

### Orden recomendado de historias

1. **US1 (P1)**: MVP del catálogo y comienzo del expediente correcto.
2. **US2 (P1)**: selección y envío de pago reutilizando 036.
3. **US3 (P1)**: seguimiento y continuidad del estado por solicitud.

## Oportunidades de paralelismo

- En Preparación, T001 y T002 son inspecciones independientes.
- En US1, T007, T008 y T009 son pruebas en archivos distintos; T012 puede prepararse en paralelo con frontend después de definir el contrato de T010/T011.
- En US2, T016 y T017 comparten archivo y deben coordinarse; T018 y T019 pueden avanzar en paralelo con contratos acordados; T022 es independiente de la pantalla.
- En US3, T024 y T025 son pruebas independientes; interfaz y endpoint pueden trabajarse en paralelo una vez confirmado el contrato.
- No paralelizar dos tareas que modifiquen `solicitudes.js`, `openapi.json` o el mismo archivo de prueba simultáneamente.

## Estrategia de implementación

### MVP

Completar Preparación y Fundamentos, luego US1 y sus pruebas: publicar varias opciones propias, buscar/filtrar y crear/retomar la solicitud correcta. Validar migración y catálogo antes de avanzar.

### Entrega incremental

Después de US1, integrar US2 contra endpoints 036; luego US3 para seguimiento y continuidad. Cerrar con regresión, accesibilidad, responsive, OpenAPI/Postman y quickstart con resultados reales.
