# Tasks: Rediseño visual de Medios de Pago

**Input**: `spec.md`, `plan.md`, `research.md` y `quickstart.md`.

**Tests**: Se requieren pruebas del cliente y build por petición expresa.

## Fase 1: Preparación

- [X] T001 Confirmar mocks/datos reales de vista y conservar handlers actuales en `client/app/components/MediosPago.tsx` y `client/app/__tests__/mis-tramites/pagos.test.tsx`.

## Fase 2: Historia US1 — Selección de medio (P1)

**Criterio independiente**: cada medio aparece una vez, los activos permiten selección visible y los inactivos no se pueden elegir.

- [X] T002 [US1] Añadir pruebas para tarjetas activas, selección marcada, estados vacíos y fallback de medio en `client/app/__tests__/mis-tramites/pagos.test.tsx`.
- [X] T003 [US1] Reorganizar el marcado y estilos de tarjetas iguales, iconos genéricos, estado seleccionado y botones alineados abajo en `client/app/components/MediosPago.tsx` y `client/app/components/MediosPago.module.css`.

## Fase 3: Historia US2 — Detalle y resumen (P1)

**Criterio independiente**: el detalle y resumen reflejan datos existentes y las acciones conservan el flujo de comprobante y Tesorería.

- [X] T004 [US2] Añadir pruebas de los datos del resumen, campos configurados/faltantes y botones Cancelar/Continuar en `client/app/__tests__/mis-tramites/pagos.test.tsx`.
- [X] T005 [US2] Componer banner, instrucciones, QR/cuenta, resumen crema, aviso rosado y acciones en extremos en `client/app/components/MediosPago.tsx` y `client/app/components/MediosPago.module.css`, sin modificar handlers ni API.

## Fase 4: Historia US3 — Navegación y adaptación móvil (P2)

**Criterio independiente**: la ruta muestra migas y menú con la sección activa; la composición cabe en una columna móvil.

- [X] T006 [US3] Añadir comprobaciones de migas, navegación activa y ausencia de contenido duplicado en `client/app/__tests__/mis-tramites/pagos.test.tsx`.
- [X] T007 [US3] Añadir menú lateral de Mis Trámites con iconos, sección Medios de Pago activa, migas y estilos adaptables en `client/app/mis-tramites/pagos/page.tsx` y `client/app/mis-tramites/pagos/pagos.module.css`.

## Fase 5: Verificación

- [X] T008 Ejecutar pruebas de cliente, `npm run build`, revisión visual de escritorio, comprobar la regla responsive móvil y capturar la comparación; registrar resultados en `specs/040-rediseno-medios-pago/quickstart.md`.

## Fase 6: Integración con las specs 037 y 038

**Criterio independiente**: las cuatro tarjetas respetan 037 FR-009, los iconos no usan marcas de origen desconocido y el pago se retoma desde Mis Trámites.

- [X] T009 [US1] Mostrar siempre las cuatro tarjetas y deshabilitar con “No disponible” las no configuradas en `client/app/components/MediosPago.tsx` y `client/app/components/MediosPago.module.css`.
- [X] T010 [US1] Reemplazar los logotipos de origen no comprobable por iconos genéricos y registrar el hallazgo en `specs/040-rediseno-medios-pago/research.md`.
- [X] T011 [US2] Mostrar en modo consulta los pagos enviados o aprobados, el motivo de Tesorería y los errores de archivo o de red en `client/app/components/MediosPago.tsx`.
- [X] T012 [US3] Unificar estado y enlaces Pagar/Ver pago y retomar el borrador exacto en `client/app/mis-tramites/estado-pago.tsx`, `client/app/mis-tramites/pagos/page.tsx` y `client/app/mis-tramites/solicitudes/continuar/page.tsx`.
- [X] T013 Cubrir los cambios con pruebas en `client/app/__tests__/mis-tramites/`, `client/app/__tests__/tramitar-y-pagar/catalogo.test.tsx` y `client/app/__tests__/admin/tesoreria.test.tsx`.
- [X] T014 Revisar en navegador escritorio y 390 px, corregir el desbordamiento de la barra superior en `client/app/globals.css` y registrar los resultados en `specs/040-rediseno-medios-pago/quickstart.md`.

## Dependencias

- T002 precede T003; T004 precede T005; T006 precede T007.
- T001 es prerequisito de las tres historias; la verificación T008 depende de todo lo anterior; T009–T014 parten de T008.
- Las historias comparten `MediosPago.tsx` y sus pruebas, por lo que se implementan en orden, no en paralelo.

## Estrategia de implementación

Completar US1 y US2 como MVP visual de pago, integrar US3 y validar el flujo existente con tests, build y captura. No cambiar API, base de datos, migraciones ni reglas del pago.
