# Modelo editorial: Trazabilidad SDD

Este modelo cubre los datos documentales que alimentan la auditoría y el verificador. No modifica modelos ni tablas de SIGEP.

## Entidades

### Spec

- **Identidad**: carpeta numerada bajo `specs/`.
- **Atributos verificables**: número, ruta, presencia de `spec.md`, `plan.md` y `tasks.md`.
- **Relaciones**: agrupa tareas; se asocia con evidencia y archivos del repositorio.

### Tarea

- **Identidad**: checkbox de lista de tareas dentro de `tasks.md`, opcionalmente con identificador T###.
- **Estado**: completada (`[X]`/`[x]`) o abierta (`[ ]`).
- **Evidencia**: una o más referencias que respaldan la tarea completada.
- **Pendiente justificado**: para estado abierto, texto asociado a su tarea con prefijo exacto `Pendiente justificado:`, motivo y condici?n de cierre o spec futura destino. La asociaci?n termina antes de la siguiente tarea o encabezado.
- **Regla**: no convertir el estado abierto en completado al añadir una justificación.

### Evidencia

- **Tipos**: archivo versionado, prueba automatizada, reporte, resultado, migración, workflow, commit/historial o PR verificable.
- **Atributos**: referencia navegable, spec/tarea sustentada, relación probada y alcance (completa o parcial).
- **Validación**: no fabricar referencias y no atribuir cobertura más amplia que la demostrada.

### Archivo trazado

- **Identidad**: ruta relativa única de archivo bajo las seis rutas de auditoría.
- **Relación**: una o varias specs.
- **Tipo de vínculo**: creación, evolución, transversal o legado/atribución no determinada.
- **Evidencia**: fila documentada en la matriz con referencia rastreable.

## Reglas del verificador

1. Enumerar carpetas cuyo nombre comience con número de spec y comprobar tres archivos estándar.
2. Procesar solo listas de tareas Markdown abiertas, no ejemplos dentro de bloques de código.
3. Buscar justificación en la línea de tarea o en la línea siguiente; no saltar líneas en blanco u otras tareas.
4. Contar por spec y total los pendientes abiertos que no tengan justificación con texto.
5. Código de salida `0` si el total es cero; código distinto de cero si es mayor que cero o no se pudo procesar una ruta requerida.
6. No crear, modificar ni borrar archivos del repositorio.
