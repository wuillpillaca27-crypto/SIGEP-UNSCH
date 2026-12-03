# Registro de evidencia para la auditoría SDD

Revisión base: `main`/`HEAD` `757bc22ca888170b5a5d17508217e68ef12fa3dc` (local, 2026-12-02). La tabla conserva los conteos iniciales y las fuentes candidatas antes de la auditoría. El resultado por grupo y las limitaciones finales aparecen en las secciones siguientes; las citas específicas están junto a cada tarea revisada.

| Spec | Estado inicial | Fuentes existentes candidatas citadas por sus tareas |
|---|---|---|
| `001-mis-tramites` | 6 cerradas / 0 abiertas | Pendiente: identificar evidencia versionada específica |
| `002-verificar-documento` | 3 cerradas / 0 abiertas | Pendiente: identificar evidencia versionada específica |
| `003-acceso-y-panel` | 3 cerradas / 0 abiertas | Pendiente: identificar evidencia versionada específica |
| `004-login-institucional` | 3 cerradas / 0 abiertas | Pendiente: identificar evidencia versionada específica |
| `005-redisenar-secciones-inferiores-home` | 3 cerradas / 0 abiertas | Pendiente: identificar evidencia versionada específica |
| `006-banner-autoridades` | 2 cerradas / 0 abiertas | Pendiente: identificar evidencia versionada específica |
| `007-pruebas-frontend` | 5 cerradas / 21 abiertas | client/, client/app/__tests__/components/Alerta.test.tsx, client/app/__tests__/components/Badge.test.tsx, client/app/__tests__/components/Boton.test.tsx, client/app/__tests__/components/Campo.test.tsx, client/app/__tests__/components/CargandoSpinner.test.tsx, client/app/__tests__/components/Modal.test.tsx, client/app/__tests__/components/Paginacion.test.tsx |
| `008-documentacion-arquitectura` | 19 cerradas / 0 abiertas | client/app/, client/package.json, docs/01-analisis-de-sistema/, docs/01-analisis-de-sistema/01-actores.md, docs/01-analisis-de-sistema/02-historias-del-usuario.md, docs/01-analisis-de-sistema/03-requisitos-funcionales.md, docs/01-analisis-de-sistema/04-atributos-de-calidad.md, docs/01-analisis-de-sistema/05-restricciones.md |
| `009-pruebas-servidor-jest` | 11 cerradas / 0 abiertas | client/, server/, server/coverage/, server/coverage/index.html, server/coverage/lcov.info, server/jest.config.js, server/package.json, server/package-lock.json |
| `010-migrar-pruebas-frontend-jest` | 27 cerradas / 0 abiertas | client/, client/.gitignore, client/app/__tests__/components/Alerta.test.tsx, client/app/__tests__/components/Badge.test.tsx, client/app/__tests__/components/Boton.test.tsx, client/app/__tests__/components/Campo.test.tsx, client/app/__tests__/components/CargandoSpinner.test.tsx, client/app/__tests__/components/Modal.test.tsx |
| `011-migrar-postgresql` | 31 cerradas / 0 abiertas | .github/workflows/, .github/workflows/ci.yml, client/, docs/01-analisis-de-sistema/, docs/02-arquitectura-software/, docs/03-diseno-de-software/, docs/04-modelo-c4/, server/ |
| `012-swagger-api-docs` | 5 cerradas / 0 abiertas | docs/legacy/openspec/api-contracts.md, server/, server/openapi.json, server/package.json, server/package-lock.json, server/src/administracion.js, server/src/catalogo-grados.js, server/src/identidad.js |
| `014-ci-github-actions` | 6 cerradas / 0 abiertas | .github/workflows/ci.yml, client/, client/app/__tests__/lib/runner.test.ts, client/coverage/, client/eslint.config.mjs, client/jest.config.js, client/jest.setup.ts, client/package.json |
| `016-certificaciones-habilitadas` | 16 cerradas / 0 abiertas | client/, client/app/__tests__/certificaciones/asistente.test.tsx, client/app/certificaciones/iniciar-solicitud/page.tsx, client/app/grados-titulos/solicitudes-api.ts, client/app/mis-tramites/expedientes/seguimiento.tsx, server/, server/src/solicitudes.js, server/src/solicitudes.test.js |
| `017-flujo-solicitudes-academicas` | 6 cerradas / 0 abiertas | Pendiente: identificar evidencia versionada específica |
| `018-correccion-integral-funcional-sigep-unsch` | 5 cerradas / 0 abiertas | Pendiente: identificar evidencia versionada específica |
| `019-orientacion-academica` | 4 cerradas / 0 abiertas | Pendiente: identificar evidencia versionada específica |
| `020-multiples-programas-academicos` | 4 cerradas / 0 abiertas | Pendiente: identificar evidencia versionada específica |
| `021-implementacion-funcional-integral` | 5 cerradas / 0 abiertas | Pendiente: identificar evidencia versionada específica |
| `022-unificar-demostracion-matriculas` | 0 cerradas / 26 abiertas | client/app/__tests__/lib/api.test.ts, client/app/grados-titulos/, client/app/grados-titulos/iniciar-solicitud/asistente.tsx, client/app/grados-titulos/iniciar-solicitud/page.tsx, client/app/mis-tramites/, client/app/mis-tramites/expedientes/, client/app/mis-tramites/programas/, client/app/mis-tramites/sesion.tsx |
| `023-certificaciones-integrales` | 8 cerradas / 16 abiertas | client/app/__tests__/certificaciones/, client/app/__tests__/certificaciones/asistente.test.tsx, client/app/__tests__/certificaciones/orientacion.test.tsx, client/app/admin/revision.tsx, client/app/certificaciones/, client/app/components/NavbarPublica.tsx, client/app/grados-titulos/orientacion.tsx, server/.gitignore |
| `024-mis-tramites-integral` | 13 cerradas / 14 abiertas | client/app/__tests__/mis-tramites/, client/app/__tests__/mis-tramites/panel.test.tsx, client/app/mis-tramites/, client/app/mis-tramites/expedientes/seguimiento.tsx, client/app/mis-tramites/observaciones/page.tsx, client/app/mis-tramites/page.tsx, client/app/mis-tramites/subsanacion/page.tsx, server/prisma/migrations/ |
| `025-sembrar-grados-dev` | 8 cerradas / 0 abiertas | server/, server/package.json, server/README.md, server/scripts/sembrar-grados-dev.js, server/scripts/sembrar-grados-dev.test.js, specs/025-sembrar-grados-dev/, specs/025-sembrar-grados-dev/quickstart.md |
| `026-pruebas-api` | 0 cerradas / 37 abiertas | .github/workflows/ci.yml, client/, docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md, docs/04-modelo-c4/Nivel3-Diagrama-de-Componentes.md, server/, server/.dockerignore, server/.gitignore, server/.sigep-local/ |
| `027-redis` | 4 cerradas / 4 abiertas | server/, server/docker-compose.test.yml, server/src/almacen-efimero.js, server/src/almacen-efimero.test.js, server/src/identidad.js |
| `028-produccion-docker-nginx` | 10 cerradas / 4 abiertas | .github/workflows/produccion.yml, client/.dockerignore, client/Dockerfile, client/next.config.ts, deploy/.env.prod.example, deploy/docker-compose.prod.yml, deploy/generar-secretos.js, deploy/nginx/nginx.conf |
| `029-observabilidad-prometheus-grafana` | 8 cerradas / 3 abiertas | deploy/docker-compose.prod.yml, deploy/observabilidad/alertas.yml, deploy/observabilidad/prometheus.yml, deploy/verificar-observabilidad.js |
| `030-ingresar-otra-cuenta` | 19 cerradas / 1 abiertas | client/, client/app/__tests__/certificaciones/asistente.test.tsx, client/app/grados-titulos/iniciar-solicitud/asistente.module.css, client/app/grados-titulos/iniciar-solicitud/asistente.tsx, client/app/login/page.tsx, server/, specs/030-ingresar-otra-cuenta/, specs/030-ingresar-otra-cuenta/quickstart.md |
| `031-escalabilidad-capacidad` | 68 cerradas / 4 abiertas | .github/workflows/produccion.yml, .github/workflows/pruebas-api.yml, client/, deploy/.env.prod.example, deploy/docker-compose.prod.yml, deploy/nginx/nginx.conf, deploy/observabilidad/, deploy/observabilidad/grafana/dashboards/sigep-capacidad.json |
| `032-k6-distribuido` | 28 cerradas / 2 abiertas | .github/workflows/, .github/workflows/capacidad-distribuida.yml, .github/workflows/ci.yml, .github/workflows/produccion.yml, deploy/.env.prod.example, deploy/.env.servidor-pruebas.example, deploy/docker-compose.prod.yml, deploy/docker-compose.servidor-pruebas.yml |
| `033-documentacion-integral` | 9 cerradas / 2 abiertas | .github/workflows/, client/app/, client/next.config.ts, client/package.json, deploy/, docs/01-analisis-de-sistema/, docs/02-arquitectura-software/, docs/04-modelo-c4/ |

## Registro de resultados

| Spec | Tarea | Estado tras auditoría | Evidencia comprobada o motivo/destino |
|---|---|---|---|
| 001–006 | T003 | Revisado | Se recorrieron las tareas y se añadieron referencias a evidencias o justificaciones en cada bloque. No quedan tareas abiertas en estos grupos. |
| 007–012 | T004 | Revisado con pendientes justificados | 007 conserva pendientes cuyo build o prueba no se pudo demostrar; 009/010 conservan únicamente brechas de evidencia recuperable. Los checkboxes cerrados citan rutas de pruebas o configuración actual. |
| 013 | T005 | Artefactos retroactivos creados | `plan.md` y `tasks.md` enlazan esquema, catálogo y caché; la tarea del análisis original permanece abierta porque ese entregable no está versionado. |
| 014, 016–018 | T006 | Revisado con pendientes justificados | Evidencias en CI, pruebas y archivos fuente; revisiones históricas no recuperables quedaron abiertas con motivo. |
| 015 | T007 | Artefactos retroactivos creados | `plan.md` y `tasks.md` distinguen scripts/resultados disponibles de la corrida original no localizada. |
| 019–024 | T008 | Revisado con pendientes justificados | 022 se contrastó con `evidencia/casos-e2e.json` y código actual; 023/024 conservan abiertos los criterios que requieren fuente institucional o ejecución E2E sin evidencia disponible. |
| 025–029 | T009 | Revisado con pendientes justificados | Las tareas completadas citan archivos y pruebas. Las comprobaciones que dependen de Docker, servicios locales o ejecución de producción permanecen abiertas. |
| 030–033 | T010 | Revisado con pendientes justificados | Se revisaron citas y estados; mediciones externas, ejecución manual y entregables no recuperables permanecen abiertos con cierre/destino. |
| 001–033 | T011 | Revisión transversal completada | Barrido final: cada `[X]` tiene línea `Evidencia:` dentro de su bloque; cada `[ ]` tiene `Pendiente justificado:` con cierre o destino. El verificador confirma cero pendientes sin justificar. |

## Resultados observados (2026-12-03)

### Verificador y matriz

- `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\verificar-sdd.ps1`: 34 carpetas numeradas (001–034), `spec.md`/`plan.md`/`tasks.md` presentes en cada una, total 0 tareas abiertas sin justificar, salida 0.
- Fixture temporal con `-Root`: una tarea sin justificación produjo conteo 1 y salida 1; una justificación con motivo y `Cierre:` produjo conteo 0 y salida 0. Los hashes de `tasks.md` no cambiaron después de cada ejecución.
- Matriz: comparación con `git ls-files` de `client/app/`, `server/src/`, `deploy/`, `tests/`, `.github/workflows/` y `server/prisma/migrations/`: 200 archivos, 200 filas, 0 faltantes y 0 duplicados; también se incluyen carpetas con su propósito.
- La ruta canónica existe en `docs/03-diseno-de-software/`; las carpetas anteriores ya no existen. Los enlaces de la guía raíz y del README C4 resuelven. `git diff --check` terminó sin errores.

### Revisión histórica y límites

- Se revisaron los grupos 001–033 por criterio y estado. Los checkboxes cerrados tienen referencias de evidencia en su bloque; los criterios parciales o no demostrados permanecen abiertos con `Pendiente justificado:` y condición de cierre/destino. La existencia de una ruta no se tomó como prueba de una ejecución histórica cuando no había resultado versionado.
- El cotejo incluyó comprobaciones especiales en 007, 022, 023, 024 y 026. Los límites pendientes se describen a continuación y en las tareas originales; no se cerraron por inferencia.
- 013 y 015 ya tienen plan/tareas retrospectivos, con evidencia localizada y sin atribuir PR ni resultados históricos no encontrados. 013 aún carece del documento de análisis exigido; 015 no tiene corrida atribuible a esa spec.
- En 022, el reporte versionado `evidencia/casos-e2e.json` registra CP01–CP14 como PASS y hay capturas sintéticas. No se ejecutó ahora el seed local dos veces.
- En 023, la fuente institucional autorizada para historial de diplomados/módulos no está versionada; las tareas que dependen de esa decisión permanecen abiertas.
- En 026, las imágenes Docker no están fijadas por digest, falta `server/scripts/sembrar-demo.test.js` y no se pudieron validar las corridas que requieren Docker. `git check-ignore` confirmó la regla para entornos temporales, pero `server/test.sqlite` no está ignorado; no se editó `.gitignore` por el límite documental de esta spec.

### `probar-todo.ps1` y build

- Se ejecutó `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\probar-todo.ps1` sin modificarlo: 2 `[OK]` (Jest server/client) y 3 `[FALLA]` (Newman, k6 humo, k6 limitador). Docker rechazó conexión a `npipe://./pipe/docker_engine`; el archivo original permanece intacto.
- Jest server: 29 suites aprobadas, 206 pruebas aprobadas, 1 omitida. Jest client: 26 suites aprobadas, 107 pruebas aprobadas. En la recolección de cobertura del servidor, Babel mostró además `return outside of function` en `server/src/index.js`, aunque las suites finalizaron aprobadas.
- `npm.cmd run build` desde `client/` no pudo descargar Inter y Source Serif desde Google Fonts por falta de acceso de red; Next.js terminó con error de build. No se cambió código para eludirlo.
- `npm.cmd run test:api:coleccion:check` desde `server/` terminó correctamente: colección sincronizada con OpenAPI, 20 solicitudes.

### Seguridad y alcance

- No se añadieron secretos, contraseñas, tokens ni valores de archivos `.env` a la documentación nueva. No se modificó `probar-todo.ps1` ni código de aplicación.
- `client/app/admin/layout.tsx` ya aparecía modificado en el estado inicial de Git y se preservó sin cambios de esta tarea.

### Estado de requisitos y criterios

| Referencia | Estado | Evidencia / limitación |
|---|---|---|
| FR-001–FR-002 | Cumplido | Planes y tareas retrospectivos creados para 013/015; se señalan los PR y resultados que no pudieron verificarse. |
| FR-003–FR-004 | Cumplido con pendientes funcionales explícitos | Cada checkbox 001–033 tiene evidencia o justificación en su bloque. Se conservaron abiertas las tareas cuyo criterio no pudo acreditarse; el resultado no afirma que esas funcionalidades estén completas. |
| FR-005 | Cumplido | `verificar-sdd.ps1` encontró cero tareas abiertas sin justificación; cada pendiente debe incluir `Cierre:` o `Destino:`. |
| FR-006 | Cumplido con pendientes justificados | 007, 022, 023, 024 y 026 se revisaron individualmente; sus criterios incompletos o sin evidencia permanecen abiertos con motivo y cierre/destino. |
| FR-007–FR-014 | Cumplido con límite ambiental | Documentación y matriz listas, alcance sin cambios de aplicación, español y sin secretos; `probar-todo.ps1` se ejecutó y su resultado no fue cinco OK por falta de Docker. |
| SC-001–SC-003 | Cumplido | Inventario 001–034, total cero, y artefactos 013/015 presentes con límites históricos explícitos. |
| SC-004 | Cumplido | La revisión global confirma evidencia junto a cada tarea cerrada y justificación válida junto a cada tarea abierta en 001–033; las brechas históricas y funcionales no se ocultan ni se marcan como completas. |
| SC-005–SC-007 | Cumplido | Matriz 200/200, rutas consolidadas y alcance comprobado; cambio preexistente de layout preservado. |
| SC-008 | Cumplido con impedimento | Se registraron 2 `[OK]` y 3 `[FALLA]`; Docker no estaba disponible para las tres pruebas de contenedor. |
