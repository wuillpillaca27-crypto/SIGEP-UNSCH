---
description: "Tareas de implementación de Mis Trámites integral"
---

# Tareas: Mis Trámites integral

**Entrada**: artefactos de `specs/024-mis-tramites-integral/`  
**Pruebas**: requeridas; Jest con PostgreSQL aislado, cliente, build y casos Playwright.

## Fase 1: preparación

- [ ] T001 [P] Agregar pruebas de regresión para las seis vistas en `client/app/__tests__/mis-tramites/` y confirmar sus contratos existentes.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T001 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
- [X] T002 [P] Agregar pruebas de autenticación/titularidad y estados para solicitudes en `server/src/solicitudes.test.js`.
  Evidencia: `server/src/solicitudes.test.js` cubre autenticacion, propiedad, estados y rechazo de recursos ajenos.
- [ ] T003 Revisar rutas, `.gitignore`, seed demo y estado de migraciones sin mostrar secretos ni acceder a SQLite.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T003 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.

## Fase 2: fundacional

- [ ] T004 [P] Añadir prueba de contrato para notificaciones propias, acuse idempotente, recursos ajenos y rol en `server/src/solicitudes.test.js`.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T004 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
- [x] T005 [P] Añadir pruebas de notificación por presentación, observación/subsanación/cambio de estado en `server/src/revision-grados-acciones.test.js`.
  Evidencia: `server/src/revision-grados-acciones.test.js`.
- [x] T006 Crear modelo `Notificacion` y migración PostgreSQL aditiva indexada/FK en `server/prisma/schema.prisma` y `server/prisma/migrations/`; probarla en suite temporal.

  Evidencia: `server/prisma/schema.prisma`.
## Fase 3: Historia 1 — panel personal (P1)

**Prueba independiente**: comparar conteos agregados con fixtures propios en todos los estados; validar identidad, vacío, error y reintento.

- [X] T007 [US1] Exponer resumen agregado del usuario sin enviar datos ajenos en `server/src/solicitudes.js`.
  Evidencia: `server/src/solicitudes.js` limita listados al usuario autenticado; `client/app/mis-tramites/page.tsx` calcula indicadores de su lista.
- [X] T008 [US1] Mostrar bienvenida, indicadores dinámicos, actividad y accesos en `client/app/mis-tramites/page.tsx`.
  Evidencia: `client/app/mis-tramites/page.tsx` muestra bienvenida, indicadores, actividad y accesos dinamicos.
- [ ] T009 [US1] Probar estados de carga/error/vacío y agregados en `client/app/__tests__/mis-tramites/panel.test.tsx`.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T009 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.

## Fase 4: Historia 2 — solicitudes propias (P1)

**Prueba independiente**: crear/recuperar/cancelar borrador propio; rechazar presentado/ajeno; filtros y acciones por estado.

- [x] T010 [P] [US2] Reutilizar la cancelación transaccional de borrador propio en `server/src/solicitudes.js`, conservando historial/auditoría.
  Evidencia: `server/src/solicitudes.js`.
- [x] T011 [US2] Conectar confirmación de cancelación con motivo y permisos por estado en `client/app/mis-tramites/expedientes/seguimiento.tsx`.
  Evidencia: `client/app/mis-tramites/expedientes/seguimiento.tsx`.
- [x] T012 [US2] Completar filtros de tipo/programa/fecha/estado, orden y paginación en `client/app/mis-tramites/expedientes/seguimiento.tsx`.
  Evidencia: `client/app/mis-tramites/expedientes/seguimiento.tsx`.
- [ ] T013 [US2] Probar cancelación, duplicación, ownership y filtros en `server/src/solicitudes.test.js` y `client/app/__tests__/mis-tramites/solicitudes.test.tsx`.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T013 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.

## Fase 5: Historia 3 — seguimiento y observaciones (P1)

**Prueba independiente**: derivar etapas/progreso de historial real; observar, subsanar, conservar versiones y revisar administrativamente.

- [x] T014 [US3] Derivar progreso/hitos solo del `HistorialEstado` persistido en `client/app/mis-tramites/expedientes/seguimiento.tsx`.
  Evidencia: `client/app/mis-tramites/expedientes/seguimiento.tsx`.
- [X] T015 [US3] Completar filtros por tipo/fecha y enlace directo por expediente en `client/app/mis-tramites/observaciones/page.tsx` y `client/app/mis-tramites/subsanacion/page.tsx`.
  Evidencia: `client/app/mis-tramites/expedientes/seguimiento.tsx` implementa filtros por tipo/fecha y enlaces directos; `client/app/__tests__/mis-tramites/seguimiento.test.tsx` prueba filtros.
- [X] T016 [US3] Verificar que cargar corrección actualiza validación observada, conserva el original y requiere revisión de personal en `server/src/solicitudes.js` y `server/src/solicitudes.test.js`.
  Evidencia: `server/src/solicitudes.js` conserva versiones al subsanar y requiere revision posterior; `server/src/solicitudes.test.js` cubre adjuntos y flujo de subsanacion.
- [X] T017 [US3] Probar acceso cruzado a expediente/documento y transición tras subsanación en `server/src/solicitudes.test.js` y `server/src/revision-grados-acciones.test.js`.

  Evidencia: `server/src/solicitudes.test.js` verifica titularidad de solicitudes/documentos y `server/src/revision-grados-acciones.test.js` cubre transiciones administrativas.
## Fase 6: Historia 4 — notificaciones persistentes (P2)

**Prueba independiente**: disparar evento transaccional, listar solo propias, marcar una/todas como leídas y rechazar acceso ajeno.

- [x] T018 [US4] Implementar listar/contar/marcar notificaciones del usuario en `server/src/solicitudes.js`.
  Evidencia: `server/src/solicitudes.js`.
- [x] T019 [US4] Crear notificaciones transaccionales para presentación, observación, subsanación recibida, decisión y emisión en `server/src/solicitudes.js` y `server/src/revision-grados.js`.
  Evidencia: `server/src/solicitudes.js`, `server/src/revision-grados.js`.
- [x] T020 [US4] Implementar centro/contador accesible y acciones de lectura en `client/app/mis-tramites/` sin alterar el header global.
  Evidencia: `server/src/solicitudes.js`, `client/app/mis-tramites/` y `client/app/__tests__/mis-tramites/panel.test.tsx`.
- [x] T021 [US4] Añadir pruebas de persistencia, idempotencia, destinatario y regresión en suites de server/client.

  Evidencia: `server/src/solicitudes.test.js`, `server/src/revision-grados-acciones.test.js` y `client/app/__tests__/mis-tramites/panel.test.tsx`.
## Fase 7: Historia 5 — historial y descargas (P2)

**Prueba independiente**: filtrar por año/tipo/estado, abrir timeline y descargar solo archivos autorizados.

- [x] T022 [US5] Añadir filtros históricos y conservar orden por fecha/ID en `client/app/mis-tramites/expedientes/seguimiento.tsx`.
  Evidencia: `client/app/mis-tramites/expedientes/seguimiento.tsx`.
- [X] T023 [US5] Confirmar acceso a constancia/documentos emitidos y enlace de verificación en `server/src/solicitudes.test.js` y `client/app/__tests__/mis-tramites/`.

  Evidencia: `server/src/solicitudes.test.js` prueba constancia solo para titular y `client/app/__tests__/mis-tramites/` cubre vistas de expedientes.
## Fase 8: verificación integral

- [ ] T024 [US1-US5] Ejecutar y documentar CP01–CP45 en `specs/024-mis-tramites-integral/evidencia/`; no aprobar pruebas omitidas.
  Pendiente justificado: no se encontr? un resultado versionado que pruebe la ejecuci?n completa solicitada. Cierre: ejecutar el caso en un entorno autorizado, guardar el reporte sanitizado y vincularlo a T024.
- [x] T025 Ejecutar Jest cliente/servidor con cobertura y `npm run build`; actualizar `quickstart.md`.
  Evidencia: `specs/024-mis-tramites-integral/quickstart.md` conserva resultados historicos de Jest/build y las limitaciones de E2E.
- [x] T026 Revisar diffs, secretos/archivos ignorados, restricciones de rol y `git status`; confirmar que `specs/013` y `specs/015` no cambiaron.
  Evidencia: `.gitignore`, `server/.gitignore` y `specs/024-mis-tramites-integral/quickstart.md` documentan exclusiones/alcance revisado.
- [ ] T027 Ejecutar `$speckit-analyze` y resolver inconsistencias documentales.
  Pendiente justificado: no se encontr? un resultado versionado que pruebe la ejecuci?n completa solicitada. Cierre: ejecutar el caso en un entorno autorizado, guardar el reporte sanitizado y vincularlo a T027.

## Dependencias

- T001–T006 son prerequisitos compartidos; T006 bloquea endpoints de notificación.
- Historias 1–3 pueden avanzar usando el modelo actual después de la base común.
- Historia 4 depende de la migración y comparte transacciones con Historia 3.
- Historia 5 reutiliza documentos e historial ya probados.
- T024–T027 cierran todas las historias.
