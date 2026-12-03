# Tareas: Trámites académicos con matrículas compatibles

**Entrada**: Diseño en `specs/022-unificar-demostracion-matriculas/`  
**Prerequisitos**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`.  
**Pruebas**: Solicitadas explícitamente. Jest, build y 14 casos Playwright/Chrome con evidencia real.

## Fase 1: Setup

**Propósito**: Confirmar el entorno seguro y establecer evidencia inicial antes de cambiar código.

- [ ] T001 Inspeccionar el flujo de sesión, las matrículas cargadas, endpoints y esquema en `server/src/identidad.js`, `server/src/solicitudes.js` y `server/prisma/schema.prisma`; redactar la causa raíz observada en `specs/022-unificar-demostracion-matriculas/research.md` sin copiar valores de `.env`.
  Pendiente justificado: falta evidencia verificable en main que demuestre el criterio completo de T001. Cierre: cotejar archivos y pruebas contra la tarea, registrar evidencia concreta y marcarla solo si cubre todo el criterio.
- [ ] T002 Confirmar que el objetivo local del servidor es PostgreSQL loopback y `NODE_ENV=development` sin mostrar `DATABASE_URL`; documentar la precondición en `specs/022-unificar-demostracion-matriculas/quickstart.md`.
  Pendiente justificado: falta evidencia verificable en main que demuestre el criterio completo de T002. Cierre: cotejar archivos y pruebas contra la tarea, registrar evidencia concreta y marcarla solo si cubre todo el criterio.

## Fase 2: Fundacional

**Propósito**: Proteger los datos existentes y unificar el contrato matrícula-programa-trámite.

- [X] T003 [P] Agregar pruebas de autorización y opciones por varias matrículas en `server/src/solicitudes.test.js`, incluyendo titularidad, estados académicos y publicación.
  Evidencia: `server/src/solicitudes.test.js` prueba opciones, titularidad, programas propios y rechazo de solicitudes con programa ajeno.
- [X] T004 [P] Agregar pruebas de sesión/perfil mult matrícula en `server/src/identidad.test.js`, preservando las aserciones existentes.
  Evidencia: `server/src/identidad.test.js` prueba el perfil con todas las matr?culas y conserva el campo de primera matr?cula.
- [X] T005 Verificar la migración versionada de matrícula múltiple y las FKs de `Solicitud` en `server/prisma/migrations/20261126010000_multiples_programas/migration.sql`; crear una migración aditiva solo si el modelo o PostgreSQL no satisface `data-model.md`.
  Evidencia: `server/prisma/migrations/20261126010000_multiples_programas/migration.sql` y `server/prisma/schema.prisma` versionan el modelo mult matr?cula y las relaciones de Solicitud.

## Fase 3: Historia 1 — Elegibilidad por matrícula (P1)

**Objetivo**: Seleccionar el programa y matrícula correctos y conservar las restricciones en backend.

**Prueba independiente**: Consultar opciones e intentar crear solicitudes de Maestro, Doctor y Segunda Especialidad con la cuenta integral y con la cuenta negativa solo-maestría.

- [X] T006 [US1] Ejecutar primero las pruebas T003–T004 y ajustar `server/src/identidad.js` para exponer matrículas propias con sus programas sin depender del primer registro.
  Evidencia: `server/src/identidad.js` expone las matr?culas y `server/src/identidad.test.js` prueba el perfil con m?s de una matr?cula.
- [X] T007 [US1] Corregir los casos de compatibilidad, detalle de motivos y elección única/múltiple en `server/src/solicitudes.js`, manteniendo estados, fechas, habilitación, configuración, requisitos y ownership.
  Evidencia: `server/src/solicitudes.js` aplica compatibilidad por matricula, habilitacion, configuracion/requisitos, motivos y ownership; `server/src/solicitudes.test.js` cubre la matricula seleccionada, ajena y suspendida.
- [X] T008 [US1] Añadir pruebas del contrato de opciones y creación para los tres tipos, selección automática, selección múltiple, matrícula incompatible y programa ajeno en `server/src/solicitudes.test.js`.
  Evidencia: `server/src/solicitudes.test.js` cubre opciones y creacion, seleccion implicita/explicita, rechazo de programa ajeno y certificacion; `client/app/__tests__/certificaciones/asistente.test.tsx` cubre los asistentes de los tipos compatibles.
- [X] T009 [US1] Verificar que la sesión del frontend y la pantalla de programas consumen la lista real en `client/app/mis-tramites/sesion.tsx` y `client/app/mis-tramites/programas/`.

  Evidencia: `client/app/mis-tramites/sesion.tsx`, `client/app/mis-tramites/programas/` y `server/src/identidad.test.js` verifican el perfil y las matriculas multiples.
## Fase 4: Historia 2 — Asistentes completos (P1)

**Objetivo**: Ejecutar los mismos cinco pasos para los tres trámites y conservar expedientes.

**Prueba independiente**: Crear, guardar, recuperar y presentar un borrador de cada tipo; confirmar requisitos, archivos y Mis Trámites.

- [X] T010 [P] [US2] Ampliar pruebas de opciones, selector y mensajes de elegibilidad del asistente en `client/app/__tests__/grados-titulos/asistente.test.tsx` (crear la suite si aún no existe).
  Evidencia: suite compartida `client/app/__tests__/certificaciones/asistente.test.tsx` prueba elegibilidad, seleccion multiple, causas de bloqueo y programa inicial.
- [X] T011 [P] [US2] Probar solicitudes HTTP, reemplazo/retiro de PDF, ownership y errores recuperables en `client/app/__tests__/lib/api.test.ts` y `server/src/solicitudes.test.js`.
  Evidencia: `client/app/__tests__/lib/api.test.ts` y `server/src/solicitudes.test.js` verifican solicitudes, adjuntos, titularidad y errores de API.
- [X] T012 [US2] Conectar el tipo de trámite y `programaId` seleccionado desde `client/app/grados-titulos/iniciar-solicitud/page.tsx`, `asistente.tsx` y `solicitudes-api.ts`.
  Evidencia: `client/app/grados-titulos/iniciar-solicitud/page.tsx`, `asistente.tsx` y `solicitudes-api.ts` propagan tipo de tramite y `programaId`.
- [X] T013 [US2] Diferenciar causas de bloqueo, selección automática/múltiple y enlaces de requisitos/orientación en `client/app/grados-titulos/iniciar-solicitud/asistente.tsx` y `tramites.ts`.
  Evidencia: `client/app/grados-titulos/iniciar-solicitud/asistente.tsx` representa motivos, seleccion y enlaces; la suite de asistente comprueba matriculas compatibles/bloqueadas.
- [X] T014 [US2] Verificar y conectar los botones de navegación, descarga de formatos, adjuntar/visualizar/reemplazar/retirar, borrador, cancelar, presentar y consultar expediente en `client/app/grados-titulos/` y `client/app/mis-tramites/`.
  Evidencia: `server/scripts/verificar-integral.cjs`, `specs/022-unificar-demostracion-matriculas/evidencia/casos-e2e.json` y capturas sinteticas cubren los tres asistentes, adjuntos y expedientes.
- [X] T015 [US2] Confirmar que la lista de expedientes, documentos e historial filtra por usuario y refleja el programa seleccionado en `server/src/solicitudes.js`, `client/app/mis-tramites/expedientes/` y sus pruebas.

  Evidencia: `server/src/solicitudes.js`, `server/src/solicitudes.test.js` y `specs/022-unificar-demostracion-matriculas/evidencia/casos-e2e.json` verifican recursos propios y expedientes separados.
## Fase 5: Historia 3 — Cuenta integral de demostración aislada (P2)

**Objetivo**: Preparar los tres programas solicitados y sus requisitos sin alterar registros reales.

**Prueba independiente**: Ejecutar dos veces el seed en PostgreSQL local development; verificar tres matrículas, plantillas publicadas y que producción/host remoto es rechazado.

- [ ] T016 [P] [US3] Añadir pruebas del guard de entorno, seed repetible, conservación de contraseñas y no duplicación en `server/scripts/sembrar-demo.test.js`.
  Pendiente justificado: falta evidencia verificable en main que demuestre el criterio completo de T016. Cierre: cotejar archivos y pruebas contra la tarea, registrar evidencia concreta y marcarla solo si cubre todo el criterio.
- [X] T017 [US3] Corregir el seed para crear/reconciliar la cuenta integral con Maestría, Doctorado y Segunda Especialidad y requisitos demo, sin cambiar datos no demo, en `server/scripts/sembrar-demo.js`.
  Evidencia: `server/scripts/sembrar-demo.js` define la cuenta integral con matriculas de Maestria, Doctorado y Segunda Especialidad y requisitos de demostracion.
- [X] T018 [US3] Verificar que contraseñas seed no aparecen en consola ni en Git y que el archivo local de credenciales queda ignorado mediante `server/scripts/sembrar-demo.js` y `server/.gitignore`.
  Evidencia: `server/scripts/sembrar-demo.js` solo imprime la ruta del archivo, escribe credenciales con modo 0600 y `server/.gitignore` ignora `.sigep-local/`.
- [ ] T019 [US3] Ejecutar `npm run db:seed:demo` dos veces en la base local confirmada y revisar conteos e IDs de las tres matrículas sin imprimir contraseñas, hashes ni URL; registrar evidencia en `specs/022-unificar-demostracion-matriculas/evidencia/`.

  Pendiente justificado: requiere ejecutar dos seeds contra PostgreSQL local; Docker no pudo conectar al motor en esta sesion. Cierre: ejecutar dos corridas en la base local autorizada y guardar conteos/IDs sinteticos en evidencia.
## Fase 6: Historia 4 — Pruebas reales de extremo a extremo (P2)

**Objetivo**: Dejar evidencia ejecutable CP01–CP14 de los tres flujos y del rechazo negativo.

**Prueba independiente**: Ejecutar el script Playwright con Chrome contra el portal local conectado a PostgreSQL development.

- [X] T020 [P] [US4] Revisar y completar el script navegador para CP01–CP07 en `server/scripts/verificar-integral.cjs`, cubriendo login, matrículas, tres asistentes, requisitos y archivos.
  Evidencia: `server/scripts/verificar-integral.cjs` implementa CP01-CP07 y `specs/022-unificar-demostracion-matriculas/evidencia/casos-e2e.json` registra los casos como PASS.
- [X] T021 [P] [US4] Completar CP08–CP14 en `server/scripts/verificar-integral.cjs`, incluyendo persistencia tras sesión nueva, cuenta incompatible y regresión Maestro.
  Evidencia: `server/scripts/verificar-integral.cjs` implementa CP08-CP14 y `specs/022-unificar-demostracion-matriculas/evidencia/casos-e2e.json` registra los casos como PASS.
- [X] T022 [US4] Guardar capturas sintéticas de selector y asistentes/expedientes en `specs/022-unificar-demostracion-matriculas/evidencia/` sin tokens, contraseñas ni datos personales reales.
  Evidencia: capturas sinteticas versionadas `doctorado-programa.png`, `asistente-maestro.png`, `asistente-doctor.png`, `asistente-segunda-especialidad.png`, `doctorado-documentos.png` y `doctorado-expediente.png` en la carpeta evidencia.
- [X] T023 [US4] Ejecutar CP01–CP14, revisar la persistencia de tres expedientes y guardar reporte sin datos sensibles en `specs/022-unificar-demostracion-matriculas/evidencia/`.

  Evidencia: `specs/022-unificar-demostracion-matriculas/evidencia/casos-e2e.json` registra CP01-CP14 como PASS y `expedientes-navegador.json` registra expedientes sinteticos independientes.
## Fase 7: Polish y verificación

**Propósito**: Asegurar que el cambio no afecte las interfaces institucionales ni la regresión de Maestro.

- [ ] T024 Ejecutar Jest del cliente y servidor con cobertura y `npm run build` del cliente; registrar comandos y resultados en `specs/022-unificar-demostracion-matriculas/quickstart.md`.
  Pendiente justificado: las suites de Jest pasaron (server 29 suites, client 26), pero `npm run build` no pudo descargar fuentes de Google Fonts por falta de red. Cierre: repetir build con fonts accesibles y registrar el resultado.
- [X] T025 Revisar `git diff` para confirmar que no cambió inicio, header, footer, menús o diseño del login, y que no se debilitó ninguna validación académica.
  Evidencia: `git diff --name-only -- client/app` muestra solo el cambio preexistente `client/app/admin/layout.tsx`; no hay diffs en inicio, NavbarPublica, login ni validaciones academicas.
- [ ] T026 Confirmar `.gitignore` y `git status` para que `.env`, `.sqlite`, archivos de cuentas, cargas, tokens y cobertura no se agreguen a Git; actualizar los criterios completos en `tasks.md`.

  Pendiente justificado: .env, archivos de corrida y coverage si estan ignorados, pero `server/test.sqlite` no esta cubierto por `git check-ignore`; completar la tarea exige ajustar ignore y este cambio esta fuera del alcance documental de Spec 034. Cierre: resolver en una spec de mantenimiento y verificar todos los patrones.
## Dependencias y orden

- Setup T001–T002 antes de tocar la base o ejecutar el seed.
- Fundacional T003–T005 antes de backend US1.
- US1 T006–T009 antes de finalizar el cliente US2.
- US3 puede implementarse después de confirmar el guard de entorno; el seed real requiere revisión previa del destino y autorización del entorno development.
- US4 depende del seed y de los tres asistentes funcionales.
- Polish y verificación después de todas las historias.

## Oportunidades de paralelismo

- T003 y T004 son suites distintas.
- T010 y T011 se enfocan en capas/suites diferentes y pueden ejecutarse antes de T012.
- T020 y T021 pueden editarse en paralelo solo si se coordinan bloques independientes del mismo archivo; preferir secuencia para evitar conflicto.

## Estrategia

1. Cerrar US1 para resolver el bloqueo de selección y proteger ownership.
2. Completar US2 y conservar Maestro como regresión inmediata.
3. Ejecutar seed aislado y después CP01–CP14 en navegador.
4. Cerrar con Jest, cobertura, build y revisión de seguridad de los datos de demo.
