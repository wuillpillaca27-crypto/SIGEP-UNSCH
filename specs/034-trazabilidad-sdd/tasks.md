---

description: "Tareas para auditar y completar la trazabilidad SDD de SIGEP-UNSCH"
---

# Tareas: Trazabilidad SDD completa de SIGEP-UNSCH

**Documentos de entrada**: `specs/034-trazabilidad-sdd/spec.md`, `plan.md`, `research.md`, `data-model.md`, `quickstart.md`.

**Pruebas**: No se añaden pruebas automatizadas para las aplicaciones. Se incluyen validaciones documentales y escenarios temporales para comprobar `verificar-sdd.ps1`, solicitados por los criterios de aceptación.

**Organización**: Tareas agrupadas por las historias independientes de la spec. Las auditorías de tareas se dividen por grupos de carpetas para que la evidencia y el estado puedan revisarse sin mezclar archivos.

## Fase 1: Preparación

**Propósito**: Establecer límites, fuentes y referencia de auditoría antes de editar artefactos históricos.

- [X] T001 Registrar en `specs/034-trazabilidad-sdd/research.md` la revisión de `main`, el estado inicial de Git y la lista de carpetas 001–034 con presencia de `spec.md`, `plan.md` y `tasks.md`; excluir explícitamente cualquier cambio preexistente ajeno al alcance, incluido `client/app/admin/layout.tsx` si continúa modificado. Evidencia: revisión local `757bc22ca888170b5a5d17508217e68ef12fa3dc`, inventario de carpetas 001–034 registrado arriba; `client/app/admin/layout.tsx` preservado.

---

## Fase 2: Base de evidencia

**Propósito**: Definir el inventario verificable que utilizarán las tres historias.

- [X] T002 Crear `specs/034-trazabilidad-sdd/evidencia-auditoria.md` con el mapa de fuentes por spec y por grupo de carpetas; usar únicamente archivos rastreados, resultados de pruebas disponibles, historial o PR verificables, y dejar explícito cuando no se localice una referencia externa. Evidencia: `specs/034-trazabilidad-sdd/evidencia-auditoria.md` registra 001–033 y distingue fuentes candidatas de evidencia concluyente.

**Punto de control**: Las fuentes y el estado base están registrados; entonces comienzan las revisiones independientes por grupo.

---

## Fase 3: Historia 1 - Evaluar el historial SDD completo (Prioridad: P1) — MVP

**Objetivo**: Corregir estados de tareas según evidencia y completar retroactivamente las specs 013 y 015 sin inventar historia.

**Criterio de prueba independiente**: En cada `tasks.md` 001–033, inspeccionar cada checkbox; cada `[X]` cita evidencia que cubre el criterio completo y cada `[ ]` tiene `Pendiente justificado:` con motivo y condición de cierre o spec futura destino. Contrastar particularmente las tareas de 007, 022, 023, 024 y 026.

- [X] T003 [P] [US1] Auditar cada tarea y añadir su evidencia o `Pendiente justificado:` en `specs/001-mis-tramites/tasks.md`, `specs/002-verificar-documento/tasks.md`, `specs/003-acceso-y-panel/tasks.md`, `specs/004-login-institucional/tasks.md`, `specs/005-redisenar-secciones-inferiores-home/tasks.md` y `specs/006-banner-autoridades/tasks.md`; cotejar criterios con sus `spec.md`, código versionado y pruebas disponibles.
  Evidencia: `specs/001-mis-tramites/tasks.md` a `specs/006-banner-autoridades/tasks.md`; cada checkbox cerrado tiene ruta de evidencia y cada abierto tiene justificacion con cierre.
- [X] T004 [P] [US1] Auditar cada tarea de `specs/007-pruebas-frontend/tasks.md`, `specs/008-documentacion-arquitectura/tasks.md`, `specs/009-pruebas-servidor-jest/tasks.md`, `specs/010-migrar-pruebas-frontend-jest/tasks.md`, `specs/011-migrar-postgresql/tasks.md` y `specs/012-swagger-api-docs/tasks.md`, con revisión individual de 007; actualizar estados solo con evidencia completa y anotar evidencia junto al checkbox o justificación bajo cada tarea abierta.
  Evidencia: `specs/007-pruebas-frontend/tasks.md` a `specs/012-swagger-api-docs/tasks.md`; la migracion Vitest/Jest de 007 quedo citada y su build pendiente justificado.
- [X] T005 [P] [US1] Crear `specs/013-analisis-bd-cache/plan.md` y `specs/013-analisis-bd-cache/tasks.md` retroactivos desde su spec, decisiones y artefactos versionados; vincular archivos, análisis y pruebas verificables, y señalar expresamente cualquier PR no localizable.
  Evidencia: `specs/013-analisis-bd-cache/plan.md` y `specs/013-analisis-bd-cache/tasks.md` citan esquema/catalogo/cache y dejan abierto el analisis original ausente.
- [X] T006 [P] [US1] Auditar cada tarea en `specs/014-ci-github-actions/tasks.md`, `specs/016-certificaciones-habilitadas/tasks.md`, `specs/017-flujo-solicitudes-academicas/tasks.md` y `specs/018-correccion-integral-funcional-sigep-unsch/tasks.md`; adjuntar evidencia verificable o justificación por tarea abierta.
  Evidencia: `specs/014-ci-github-actions/tasks.md`, `specs/016-certificaciones-habilitadas/tasks.md`, `specs/017-flujo-solicitudes-academicas/tasks.md` y `specs/018-correccion-integral-funcional-sigep-unsch/tasks.md` revisadas; la revision historica no recuperable permanece justificada.
- [X] T007 [P] [US1] Crear `specs/015-pruebas-carga-api/plan.md` y `specs/015-pruebas-carga-api/tasks.md` retroactivos desde su spec, colección, scripts e informes versionados; vincular resultados existentes y no atribuir a la spec pruebas o PR sin evidencia.
  Evidencia: `specs/015-pruebas-carga-api/plan.md` y `specs/015-pruebas-carga-api/tasks.md` distinguen artefactos actuales, resultados de 031 y la corrida original no localizada.
- [X] T008 [P] [US1] Auditar cada tarea en `specs/019-orientacion-academica/tasks.md`, `specs/020-multiples-programas-academicos/tasks.md`, `specs/021-implementacion-funcional-integral/tasks.md`, `specs/022-unificar-demostracion-matriculas/tasks.md`, `specs/023-certificaciones-integrales/tasks.md` y `specs/024-mis-tramites-integral/tasks.md`, revisando individualmente 022, 023 y 024; mantener abierta toda tarea parcial y justificarla con motivo y cierre/destino concreto.
  Evidencia: tareas de 019?024 cotejadas; 022 incluye citas y reporte CP01?CP14, y 023/024 conservan abiertos los puntos institucionales y E2E sin evidencia.
- [X] T009 [P] [US1] Auditar cada tarea en `specs/025-sembrar-grados-dev/tasks.md` a `specs/029-observabilidad-prometheus-grafana/tasks.md`, con revisión individual de 026; adjuntar evidencia verificable a cada tarea completada y justificación a cada pendiente real.
  Evidencia: `specs/025-sembrar-grados-dev/tasks.md` a `specs/029-observabilidad-prometheus-grafana/tasks.md`; tareas cerradas citadas y verificaciones locales/Docker pendientes justificadas.
- [X] T010 [P] [US1] Auditar cada tarea en `specs/030-ingresar-otra-cuenta/tasks.md`, `specs/031-escalabilidad-capacidad/tasks.md`, `specs/032-k6-distribuido/tasks.md` y `specs/033-documentacion-integral/tasks.md`; comprobar cada evidencia, conservar abiertos los criterios sin completar y añadir su justificación.
  Evidencia: `specs/030-ingresar-otra-cuenta/tasks.md`, `specs/031-escalabilidad-capacidad/tasks.md`, `specs/032-k6-distribuido/tasks.md` y `specs/033-documentacion-integral/tasks.md`; mediciones externas/manuales permanecen abiertas cuando no hay resultado versionado.
- [X] T011 [US1] Revisar transversalmente `specs/001-*/tasks.md` a `specs/033-*/tasks.md` para confirmar que todos los checkboxes completados tienen evidencia y los abiertos tienen una línea `Pendiente justificado:` válida; verificar que los artefactos retroactivos de 013 y 015 no contradigan su `spec.md` ni fabriquen PR, resultados o fechas.

**Punto de control**: La auditoría 001–033 está completa por tarea; no queda tarea abierta sin explicación y ninguna tarea se cerró solo por inferencia.

---

  Evidencia: `verificar-sdd.ps1` informa 0 pendientes sin justificar; barrido de tareas 001?033 confirmo cita junto a cada checkbox cerrado y motivo/cierre en los abiertos; excepciones historicas documentadas en `specs/034-trazabilidad-sdd/evidencia-auditoria.md`.
## Fase 4: Historia 2 - Seguir el origen de los archivos principales (Prioridad: P1)

**Objetivo**: Reunir los documentos de diseño bajo una ruta estable y relacionar cada archivo principal con sus specs y evidencia.

**Criterio de prueba independiente**: Confirmar que los documentos anteriores existen bajo `docs/03-diseno-de-software/`, que no persisten referencias rotas a la ruta anterior y que cada archivo rastreado de las seis áreas solicitadas aparece individualmente en la matriz.

- [X] T012 [US2] Trasladar y conciliar `docs/03-diseno-de-software/operacion-postgresql.md` dentro de `docs/03-diseno-de-software/`, preservar los archivos ya existentes bajo `docs/03-diseno-de-software/`, normalizar la ruta canónica `docs/03-diseno-de-software/` y actualizar referencias a ambas rutas antiguas en los documentos y archivos de texto versionados; retirar la carpeta antigua solo después de verificar contenido y enlaces.
  Evidencia: archivos consolidados en `docs/03-diseno-de-software/`; b?squedas de las dos rutas anteriores no devuelven referencias.
- [X] T013 [US2] Crear `docs/05-documentacion-integral/matriz-trazabilidad-sdd.md` con una fila por archivo rastreado bajo `client/app/`, `server/src/`, `deploy/`, `tests/`, `.github/workflows/` y `server/prisma/migrations/`; incluir specs relacionadas, tipo de relación (origen/evolución/transversal/legado), breve propósito y evidencia verificable o atribución pendiente explícita.
  Evidencia: `docs/05-documentacion-integral/matriz-trazabilidad-sdd.md` incluye 200 archivos rastreados de las seis ?reas y filas para sus carpetas.
- [X] T014 [US2] Verificar enlaces internos a la documentación consolidada y a `docs/05-documentacion-integral/matriz-trazabilidad-sdd.md`, comprobar que no existen filas duplicadas ni archivos rastreados omitidos de las seis áreas, y actualizar `docs/05-documentacion-integral/README.md` con un enlace visible a la matriz.
  Evidencia: enlaces a la gu?a y matriz en `README.md`, `docs/04-modelo-c4/README.md` y `docs/05-documentacion-integral/README.md`; cobertura comparada con `git ls-files` (200/200, sin duplicados).

**Punto de control**: La ruta canónica está unificada, las referencias funcionan y la matriz tiene cobertura completa de archivos.

---

## Fase 5: Historia 3 - Comprobar integridad de los artefactos (Prioridad: P1)

**Objetivo**: Automatizar la detección de artefactos SDD ausentes y tareas abiertas sin justificación.

**Criterio de prueba independiente**: Ejecutar el script sobre el repositorio y sobre una fixture temporal copiada; validar que una tarea abierta sin justificar produce un conteo mayor que cero/código distinto de cero y que una tarea justificada se reconoce sin marcarla como completada.

- [X] T015 [US3] Implementar `verificar-sdd.ps1` para enumerar carpetas numeradas bajo `specs/`, mostrar presencia de `spec.md`, `plan.md` y `tasks.md`, detectar checkboxes abiertos en cada `tasks.md`, asociar la línea `Pendiente justificado:` de esa línea o la siguiente, contar pendientes sin justificar por spec y total, y salir con código cero solo cuando el total sea cero.
  Evidencia: `verificar-sdd.ps1` informa presencia de los tres artefactos, cuenta pendientes y valida el cierre/destino de la justificaci?n.
- [X] T016 [US3] Validar `verificar-sdd.ps1` con una estructura temporal que contenga una tarea abierta sin justificación y otra con motivo más cierre/destino; confirmar conteos y códigos de salida esperados, validar que muestra los tres indicadores por spec, y verificar que no modifica archivos de entrada.
  Evidencia: fixture temporal prob? 1 pendiente sin justificar (salida 1), 0 con cierre (salida 0) y hashes sin cambios tras cada ejecuci?n.
- [X] T017 [US3] Ejecutar `verificar-sdd.ps1` desde la raíz sobre las specs reales, corregir omisiones de artefactos o justificaciones en el alcance de esta spec, y guardar el resultado observado en `specs/034-trazabilidad-sdd/evidencia-auditoria.md`; confirmar cero pendientes sin justificar.

**Punto de control**: El verificador reporta cero pendientes sin justificar y detecta correctamente un caso de control negativo en la fixture.

---

  Evidencia: ejecucion final de `verificar-sdd.ps1` desde la raiz: 34 specs, los tres artefactos presentes y 0 pendientes sin justificar; salida 0.
## Fase 6: Cierre transversal

**Propósito**: Revisar límites, seguridad documental y verificaciones finales.

- [X] T018 Ejecutar `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\probar-todo.ps1` sin modificarlo; registrar el número real de `[OK]` y `[FALLA]` y cualquier impedimento ambiental en `specs/034-trazabilidad-sdd/evidencia-auditoria.md`.
  Evidencia: ejecucion de `probar-todo.ps1` registrada en `specs/034-trazabilidad-sdd/evidencia-auditoria.md`: 2 [OK], 3 [FALLA] por Docker inaccesible; script sin cambios.
- [X] T019 Revisar los diffs documentales y de `verificar-sdd.ps1`, confirmar que no hay cambios en código de `client/`, `server/`, `deploy/`, `tests/`, workflows ni en `probar-todo.ps1`, preservar cambios de usuario ajenos, eliminar secretos accidentales y verificar referencias a los archivos migrados.
  Evidencia: `git diff --check` sin errores; estado confirma que el unico diff preexistente de cliente es `client/app/admin/layout.tsx`; busqueda de rutas antiguas solo aparece en el comando de verificacion del quickstart; no se agregaron valores `.env` ni secretos.
- [X] T020 Actualizar `specs/034-trazabilidad-sdd/evidencia-auditoria.md` con la comprobación final de FR-001–FR-014 y SC-001–SC-008; dejar registrados resultados, fallos ambientales y limitaciones sin declarar como aprobada evidencia que no pasó.

---

  Evidencia: `specs/034-trazabilidad-sdd/evidencia-auditoria.md` contiene la tabla FR-001?FR-014/SC-001?SC-008 con resultados, casos parciales, fallos de Docker y limitaciones.
## Dependencias y orden de ejecución

### Dependencias de fases

- **Preparación (Fase 1)**: Sin dependencias; fija el estado que debe preservarse.
- **Base de evidencia (Fase 2)**: Depende de T001 y bloquea las auditorías históricas.
- **Historia 1 (Fase 3)**: T003–T010 dependen de T002 y editan grupos separados; T011 depende de todas las auditorías para el control global.
- **Historia 2 (Fase 4)**: T012 y T013 pueden ejecutarse tras T002 en archivos distintos; T014 depende de ambos.
- **Historia 3 (Fase 5)**: T015 puede empezar tras T002; T016 depende de T015; T017 depende de T003–T011 y T015–T016.
- **Cierre (Fase 6)**: T018–T020 dependen de las historias 1–3; T020 es la última comprobación.

### Dependencias entre historias

- **US1 (P1)**: MVP independiente de la consolidación y del script; deja corregidos los estados y evidencia histórica.
- **US2 (P1)**: Depende del inventario de evidencia; matriz y consolidación pueden avanzar en paralelo, luego se validan enlaces.
- **US3 (P1)**: El script puede implementarse en paralelo a la auditoría, pero la ejecución final sobre el catálogo real requiere completar US1.

### Oportunidades de paralelismo

- T003–T010 pueden repartirse por grupos porque editan carpetas de spec distintas; T005 y T007 crean artefactos nuevos en rutas separadas.
- T012 (migración de documentos) y T013 (matriz) editan archivos distintos tras completar T002.
- T015 (script) puede trabajarse en paralelo con tareas de documentación, siempre que sus validaciones T016–T017 esperen la auditoría real.

## Ejemplo de paralelismo: auditoría histórica

```text
T003–T004: Auditar tareas de specs 001–012.
T005–T007: Crear artefactos retroactivos 013 y 015 y revisar 014/016–018.
T008–T010: Auditar tareas de specs 019–033 con los casos especiales indicados.
```

## Estrategia de implementación

### MVP

1. Completar T001–T002 para fijar la referencia y las fuentes.
2. Completar T003–T011: auditar todas las tareas 001–033 y producir `plan.md`/`tasks.md` para 013 y 015.
3. Ejecutar el control documental independiente de US1 antes de consolidar el resultado.

### Entrega incremental

1. MVP: historial SDD con estados y evidencia verificables.
2. Consolidar arquitectura documental y completar la matriz archivo→spec.
3. Añadir y probar `verificar-sdd.ps1`.
4. Ejecutar el verificador y `probar-todo.ps1`, revisar alcance y registrar evidencia final.

## Formato de tareas

- Todas las tareas siguen `- [ ] T### [P?] [US#?] acción y ruta concreta`.
- `[P]` aparece solo cuando la tarea edita archivos distintos y no depende de una tarea incompleta.
- Las tareas de historias incluyen `[US1]`, `[US2]` o `[US3]`; preparación y cierre transversal no llevan etiqueta de historia.
- No se generan tareas de cambios a código de aplicación ni de modificación de `probar-todo.ps1`.
