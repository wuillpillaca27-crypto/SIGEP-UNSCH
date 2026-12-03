---

description: "Tareas para convertir la documentación integral de SIGEP-UNSCH en la referencia oficial"
---

# Tareas: Documentación técnica integral de SIGEP-UNSCH

**Documentos de entrada**: `specs/033-documentacion-integral/spec.md`, `plan.md`, `research.md`, `data-model.md` y `quickstart.md`.

**Pruebas**: No se agregan tareas de pruebas automatizadas; la especificación solicita una revisión documental, no TDD ni cambios de código.

**Organización**: Tareas agrupadas por historia de usuario para entregar y verificar cada resultado de forma independiente.

## Fase 1: Preparación

**Propósito**: Fijar las fuentes y los límites del trabajo antes de editar la guía.

- [X] T001 Registrar en `specs/033-documentacion-integral/research.md` el hash local de `main` que se usará como referencia y mantener explícito que los archivos no versionados de la rama funcional son material de entrada, no evidencia de `main`.

---

  Evidencia: `specs/033-documentacion-integral/research.md`.
## Fase 2: Base de verificación

**Propósito**: Asegurar que la revisión cubra el alcance y las fuentes acordadas antes de editar las secciones.

- [X] T002 Añadir a `specs/033-documentacion-integral/data-model.md` una matriz de trazabilidad que relacione las 17 secciones de `docs/05-documentacion-integral/README.md` con las fuentes de `main` indicadas en `specs/033-documentacion-integral/research.md`; anotar como pendientes las afirmaciones cuya evidencia aún no se haya localizado.

**Punto de control**: La referencia de `main` y el mapa de secciones/fuentes están registrados; entonces puede comenzar la edición de la guía.

---

  Evidencia: `specs/033-documentacion-integral/data-model.md`, `docs/05-documentacion-integral/README.md`, `specs/033-documentacion-integral/research.md`.
## Fase 3: Historia 1 - Consultar documentación oficial confiable (Prioridad: P1) — MVP

**Objetivo**: Publicar las 17 áreas técnicas con afirmaciones contrastadas contra `main` y resultados medibles descritos con sus límites.

**Criterio de prueba independiente**: Revisar `docs/05-documentacion-integral/README.md` sección por sección y cotejar versiones, rutas, comandos y fragmentos con las fuentes registradas en `specs/033-documentacion-integral/data-model.md`; lo no confirmado se marca como histórico, estimado o pendiente, o se elimina.

- [X] T003 [US1] Revisar y corregir en `docs/05-documentacion-integral/README.md` las secciones de introducción, SDD/constitución, catálogo 001–032, arquitectura y estructura del repositorio usando la constitución, los archivos `specs/001-*`–`specs/032-*`, `docs/01-analisis-de-sistema/`, `docs/02-arquitectura-software/`, `docs/04-modelo-c4/` y el árbol de `main`.
  Evidencia: `docs/05-documentacion-integral/README.md`.
- [X] T004 [US1] Revisar y corregir en `docs/05-documentacion-integral/README.md` las secciones de backend, frontend, base de datos y seguridad usando `server/package.json`, `server/src/`, `server/prisma/schema.prisma`, `server/prisma/migrations/`, `client/package.json`, `client/next.config.ts`, `client/app/` y las referencias de seguridad vigentes en `main`.
  Evidencia: `docs/05-documentacion-integral/README.md`, `server/package.json`, `server/prisma/schema.prisma`, `client/package.json`.
- [X] T005 [US1] Revisar y corregir en `docs/05-documentacion-integral/README.md` las secciones de pruebas, CI/CD, producción, observabilidad, capacidad, comandos, problemas resueltos y próximos pasos usando `tests/`, `probar-todo.ps1`, `.github/workflows/`, `deploy/` y las specs relevantes; conservar ≈19 800 solo como resultado orientativo según `specs/031-escalabilidad-capacidad/resultados/RESULTADO-CAPACIDAD.md`, resolver las rutas de evidencia discrepantes y no afirmar una garantía de producción.

**Punto de control**: Las 17 áreas están cubiertas y la guía no presenta como hechos actuales datos que no respalde `main`.

---

  Evidencia: `docs/05-documentacion-integral/README.md`, `probar-todo.ps1`, `specs/031-escalabilidad-capacidad/resultados/RESULTADO-CAPACIDAD.md`.
## Fase 4: Historia 2 - Encontrar la guía desde la documentación principal (Prioridad: P1)

**Objetivo**: Permitir llegar a la guía desde el README raíz y desde la carpeta C4, con índice navegable.

**Criterio de prueba independiente**: Abrir ambos puntos de entrada, seguir sus enlaces a `docs/05-documentacion-integral/README.md` y comprobar que cada enlace del índice apunta a un encabezado real.

- [X] T006 [P] [US2] Añadir en `README.md` de la raíz un enlace visible a `docs/05-documentacion-integral/README.md` en la sección de documentación pertinente, preservando el contenido existente.
  Evidencia: `README.md`, `docs/05-documentacion-integral/README.md`.
- [X] T007 [P] [US2] Crear `docs/04-modelo-c4/README.md` como punto de entrada de la carpeta C4, describir brevemente los diagramas existentes y añadir un enlace relativo válido a `../05-documentacion-integral/README.md`.
  Evidencia: `docs/04-modelo-c4/README.md`.
- [X] T008 [US2] Añadir al inicio de `docs/05-documentacion-integral/README.md` un índice con enlaces a cada sección principal ya revisada y verificar que los destinos coinciden con los encabezados publicados.

**Punto de control**: Ambos accesos y todos los enlaces del índice resuelven a destinos existentes.

---

  Evidencia: `docs/05-documentacion-integral/README.md`.
## Fase 5: Historia 3 - Mantener la documentación y proteger información sensible (Prioridad: P1)

**Objetivo**: Dejar una regla de actualización continua y evidencia de que el resultado respeta seguridad, idioma, alcance y conteo del script.

**Criterio de prueba independiente**: Confirmar que la guía establece el mantenimiento por spec nueva, que sus ejemplos no contienen credenciales y que no se modificaron código ni `probar-todo.ps1`.

- [X] T009 [US3] Añadir en `docs/05-documentacion-integral/README.md` una sección de mantenimiento que exija que cada spec nueva revise las secciones afectadas, actualice datos y enlaces pertinentes y cite fuentes verificables sin incluir secretos.
  Evidencia: `docs/05-documentacion-integral/README.md`.
- [ ] T010 [US3] Revisar `docs/05-documentacion-integral/README.md`, `README.md`, `docs/04-modelo-c4/README.md` y el diff documental para retirar secretos, contraseñas reales y valores de `.env`, confirmar redacción en español y constitución v1.4.0, ejecutar sin modificar `probar-todo.ps1` y registrar si termina con cinco `[OK]`, y comprobar que el cambio no modifica código. La ejecución de esta revisión produjo 2 `[OK]` (Jest server/client) y 3 `[FALLA]` porque Docker no estaba disponible; queda pendiente repetirla con Docker activo.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T010 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.

**Punto de control**: Regla de mantenimiento publicada; no hay valores sensibles; `probar-todo.ps1` permanece intacto y la ejecución produce cinco `[OK]`; los cambios de implementación son documentales.

---

## Fase 6: Cierre transversal

**Propósito**: Registrar evidencia y asegurar que el entregable corresponde al alcance especificado.

- [ ] T011 Actualizar `specs/033-documentacion-integral/data-model.md` con las rutas y discrepancias resueltas durante la auditoría y revisar `docs/05-documentacion-integral/README.md` frente a SC-001–SC-006 de `specs/033-documentacion-integral/spec.md`, anotando en `specs/033-documentacion-integral/research.md` la evidencia final y cualquier limitación pendiente. Parcial: rutas y discrepancias registradas; falta cerrar revisión integral hasta repetir T010 en entorno con Docker.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T011 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.

---

## Dependencias y orden de ejecución

### Dependencias de fases

- **Preparación (Fase 1)**: Sin dependencias; fija la revisión local de `main` usada por la auditoría.
- **Base de verificación (Fase 2)**: Depende de T001 y bloquea la edición de las secciones para que su revisión quede trazable.
- **Historia 1 (Fase 3)**: Depende de T002; produce el contenido final al que enlazarán el índice y los puntos de entrada.
- **Historia 2 (Fase 4)**: T006 y T007 pueden ejecutarse en paralelo después de T002; T008 depende de T003–T005 para que el índice refleje encabezados ya estabilizados.
- **Historia 3 (Fase 5)**: T009 depende de T003–T005 porque la regla se incorpora a la guía; T010 depende de T006–T009 para revisar el conjunto completo.
- **Cierre (Fase 6)**: T011 depende de T001–T010.

### Dependencias entre historias

- **Historia 1 (P1)**: Comienza tras la base de verificación; es el MVP de contenido.
- **Historia 2 (P1)**: T006 y T007 no dependen de la Historia 1; T008 depende de que la Historia 1 haya fijado los encabezados.
- **Historia 3 (P1)**: Su regla y revisión final dependen del contenido de la Historia 1; la revisión integral también requiere completar la Historia 2.

### Oportunidades de paralelismo

- T006 y T007 editan archivos distintos y pueden ejecutarse en paralelo.
- T003, T004 y T005 se mantienen secuenciales porque actualizan el mismo documento.
- T008 y T009 también se mantienen secuenciales con las ediciones previas de `docs/05-documentacion-integral/README.md`.

## Ejemplo de paralelismo: Historia 2

```text
T006: Añadir el enlace a la guía en README.md de la raíz.
T007: Crear docs/04-modelo-c4/README.md con su enlace relativo a la guía.
```

## Estrategia de implementación

### MVP

1. Completar T001–T002 para fijar fuentes y trazabilidad.
2. Completar T003–T005 para publicar y verificar las 17 áreas documentales.
3. Revisar independientemente el contenido contra `main` y los límites de la evidencia de capacidad.

### Entrega incremental

1. MVP: contenido integral verificado (Historia 1).
2. Añadir accesos e índice navegable (Historia 2).
3. Añadir regla de mantenimiento y completar revisión de seguridad/conformidad (Historia 3).
4. Registrar evidencia final y limitaciones (T011).

## Notas de formato

- Las tareas `[P]` modifican archivos diferentes y no dependen de tareas incompletas.
- Cada tarea de historia identifica su historia con `[US1]`, `[US2]` o `[US3]`.
- No se agregan tareas de pruebas automatizadas ni cambios de código; T010 ejecuta el verificador existente para satisfacer FR-010.


