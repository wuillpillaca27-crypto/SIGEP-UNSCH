# Plan de implementación: Trazabilidad SDD completa de SIGEP-UNSCH

**Rama**: `034-trazabilidad-sdd` | **Fecha**: 2026-12-02 | **Spec**: [spec.md](spec.md)

## Resumen

Completar la trazabilidad académica de las specs 001–033 contrastando cada tarea abierta o cerrada con evidencia del repositorio, crear artefactos retroactivos verificables para 013 y 015, consolidar los documentos de diseño en `docs/03-diseno-de-software/`, y publicar una matriz archivo→spec junto con un verificador PowerShell de integridad SDD. El alcance permite editar documentación y crear `verificar-sdd.ps1`; excluye cambios al código de las aplicaciones y a `probar-todo.ps1`.

## Contexto técnico

**Lenguaje/versión**: Markdown en español; PowerShell compatible con Windows PowerShell 5.1 para el verificador de raíz.

**Dependencias principales**: Git ya disponible; no se agregan módulos ni paquetes.

**Almacenamiento**: Archivos versionados del repositorio. No se realizan cambios a base de datos.

**Verificación**: Ejecución de `verificar-sdd.ps1` con pruebas manuales de casos justificado/no justificado; revisión de enlaces y de la matriz contra los archivos rastreados; `probar-todo.ps1` como verificación solicitada, sin modificarlo.

**Plataforma destino**: Repositorio SIGEP-UNSCH en Windows/PowerShell y GitHub.

**Tipo de proyecto**: Auditoría documental y herramienta local de validación SDD.

**Objetivos de rendimiento**: El verificador debe completar el recorrido local de `specs/` en una ejecución interactiva breve; no hay requisito de rendimiento de producción.

**Restricciones**: Respetar constitución v1.4.0; no editar código de `client/`, `server/`, `deploy/`, `tests/` ni workflows; no tocar `probar-todo.ps1`; no inventar evidencia, PR, decisiones o historia; mantener archivos de usuario preexistentes sin cambios.

**Alcance**: Auditoría de tasks.md 001–033, retro-documentación de 013 y 015, archivos versionados de `client/app/`, `server/src/`, `deploy/`, `tests/`, `.github/workflows/`, `server/prisma/migrations/`, consolidación de la carpeta 03 y nuevo `verificar-sdd.ps1`.

## Puerta de conformidad con la constitución

- [x] Se conserva el flujo de especificación primero y se usan los artefactos de Spec Kit.
- [x] No se agregan herramientas ni servicios externos; PowerShell y Git forman parte del entorno existente.
- [x] No se añade infraestructura; los criterios de ejecución local y Docker no aplican a esta entrega documental.
- [x] No se copiarán secretos ni archivos `.env` a los artefactos.
- [x] No se añade infraestructura que requiera un workflow nuevo; no aplica la verificación de componentes nuevos.
- [x] No se modifica la API ni sus métricas/logs.
- [x] Se protege el comportamiento existente: ningún cambio de código y `probar-todo.ps1` se mantiene intacto.
- [x] Se respeta el stack y no se agregan dependencias.
- [x] La guía arquitectónica se mantiene en español y su contenido se consolida en la ruta canónica indicada.

## Diseño de la solución

### Revisión de tareas y evidencia

1. Crear un inventario de specs 001–033, tareas, artefactos existentes y estado de Git.
2. Auditar tarea por tarea; para `[X]`, registrar evidencia concreta junto a la tarea. Si la evidencia demuestra solo una parte, reabrir la tarea o dividirla de modo que lo terminado y lo pendiente queden claros sin alterar la intención original.
3. Para tareas abiertas, añadir `Pendiente justificado: …` con razón y condición de cierre, o identificar una spec futura concreta. No cerrar tareas por inferencia basada únicamente en nombre de archivo o existencia de código.
4. Auditar en particular cada tarea de 007, 022, 023, 024 y 026 y anotar en los artefactos los criterios usados.
5. Para 013 y 015, reconstruir el plan y el desglose de tareas a partir de specs, código, pruebas, informes e historial disponible. Distinguir evidencia confirmada y no encontrada; no crear IDs de PR ni resultados ficticios.

### Consolidación de diseño

Mover los documentos únicos de `docs/03-diseno-de-software/` al árbol canónico `docs/03-diseno-de-software/`, integrar el documento de operación PostgreSQL en una ubicación coherente, comprobar duplicados, actualizar todos los enlaces y referencias textuales y retirar la carpeta anterior solo después de verificar que su contenido está preservado. El cambio es documental; conservar el contenido, no reescribir arquitectura.

### Matriz de trazabilidad

Añadir a `docs/05-documentacion-integral/` una matriz navegable por rutas y archivos. Enumerar archivos versionados individualmente para las seis rutas requeridas; añadir registros de carpeta para explicar límites/propósito, y por archivo indicar spec de creación o cambio demostrable, categoría (origen, evolución, transversal o legado) y evidencia. Cuando no pueda establecerse el origen, marcarlo como pendiente de atribución y registrar qué fuente falta; no convertir la matriz en una atribución especulativa.

### Verificador `verificar-sdd.ps1`

Recorrer directorios numerados en `specs/` y mostrar por carpeta la presencia de `spec.md`, `plan.md` y `tasks.md`. Para cada tarea abierta (`- [ ]`), reconocer una justificaci?n asociada dentro de su bloque, hasta la siguiente tarea o encabezado, con prefijo `Pendiente justificado:` y condici?n `Cierre:` o `Destino:`. Mostrar conteo por spec y total; pendientes no justificados producen c?digo de salida distinto de cero. El script solo lee Markdown y escribe el resumen en consola. No edita archivos, ejecuta Docker ni modifica `probar-todo.ps1`.

## Estructura del repositorio afectada

```text
README.md (referencias documentales, solo si el movimiento exige corregir enlaces)
docs/
├── 03-diseno-de-software/
│   ├── diseño-interno/
│   └── operación PostgreSQL (documento migrado desde la ruta antigua)
└── 05-documentacion-integral/
    └── README.md (matriz archivo → spec)
specs/
├── 007-*/tasks.md … 033-*/tasks.md (evidencia y pendientes justificados)
├── 013-analisis-bd-cache/{plan.md,tasks.md} (retroactivos)
├── 015-pruebas-carga-api/{plan.md,tasks.md} (retroactivos)
└── 034-trazabilidad-sdd/ (artefactos de planificación)
verificar-sdd.ps1
```

La ruta exacta del documento migrado y los cambios puntuales de README se determinarán al comprobar enlaces entrantes. No se moverán carpetas ajenas a las dos rutas de diseño especificadas.

## Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Cerrar una tarea por inferencia | Requerir fuente verificable junto al checkbox; dejar abierta la tarea si no cubre todo el criterio. |
| Historial Git o PR inaccesible | Declarar la evidencia no disponible y usar solo lo que esté versionado; nunca inventar IDs. |
| Justificación ambigua aceptada por el script | Exigir motivo y condición de cierre o destino en una spec futura; probar casos válidos e inválidos. |
| Enlaces rotos tras mover documentación | Buscar referencias de las dos rutas antiguas en todo el repositorio y verificar cada destino. |
| Archivo modificado por el usuario | Revisar estado inicial y diff; excluirlo si no pertenece al alcance de Spec 034. |
| `probar-todo.ps1` no produce cinco `[OK]` en el entorno | Ejecutarlo sin cambios y registrar el resultado real y limitaciones; no simular éxitos. |

## Criterios de aceptación del plan

- Las tareas de implementación estarán agrupadas por las tres historias de usuario de `spec.md`.
- Habrá una tarea para inventariar y auditar cada conjunto de specs, con foco explícito en 007, 013, 015, 022, 023, 024 y 026.
- El script tendrá tareas de implementación y validación de salida/error para tareas justificadas y no justificadas.
- La matriz y consolidación de carpetas incluirán comprobaciones de enlaces y de preservación de documentos.
- Las verificaciones respetarán FR-011: el código de aplicaciones y `probar-todo.ps1` no cambiarán.

## Complejidad

| Área | Evaluación | Motivo |
|---|---|---|
| Aplicaciones e infraestructura | Sin cambios | La entrega solo añade documentación y un script de auditoría local. |
| Volumen de auditoría | Alto | Se revisa cada tarea histórica y cada archivo de seis rutas principales; el plan debe permitir avances verificables por grupo. |
| Dependencias externas | Ninguna | Se usan Git, PowerShell y las pruebas ya presentes. |
