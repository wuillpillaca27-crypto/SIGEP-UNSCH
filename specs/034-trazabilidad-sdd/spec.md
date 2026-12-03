# Especificación: Trazabilidad SDD completa de SIGEP-UNSCH

**Rama de funcionalidad**: `034-trazabilidad-sdd`

**Creada**: 2026-12-02

**Estado**: Borrador

**Entrada**: Descripción del usuario: "Spec 034 – Trazabilidad SDD completa de SIGEP-UNSCH. Lograr que el repositorio tenga trazabilidad SDD verificable en todas las specs 001–033: crear plan y tasks retroactivos para 013 y 015 sustentados en implementación y evidencias; revisar cada task y marcar completadas solo las demostradas, justificar las pendientes; consolidar la carpeta de diseño; publicar matriz archivo→spec; y añadir un verificador que termine con cero tareas pendientes sin justificar. Limitar cambios a documentación y al script verificador, respetar constitución 1.4.0 y conservar probar-todo.ps1 con cinco [OK]."

## Escenarios de usuario y pruebas

### Historia de usuario 1 - Evaluar el historial SDD completo (Prioridad: P1)

Como revisor académico, quiero que todas las especificaciones y sus tareas reflejen el trabajo realmente realizado, para evaluar la planificación, la implementación y la evidencia sin encontrar tareas cerradas sin sustento.

**Por qué esta prioridad**: La trazabilidad de requisitos a evidencia es el resultado central de la revisión académica.

**Prueba independiente**: Seleccionar una muestra de tareas completadas y pendientes de cada spec 001–033, seguir sus referencias a archivos, pruebas, informes o PR versionados y comprobar que el estado coincide con la evidencia.

**Escenarios de aceptación**:

1. **Dado** que las specs 013 y 015 tienen funcionalidades implementadas pero les faltan `plan.md` y `tasks.md`, **cuando** se completen sus artefactos retroactivos, **entonces** describirán el trabajo existente y enlazarán evidencia del repositorio sin atribuir evidencia inexistente.
2. **Dado** el conjunto de `tasks.md` de las specs 001–033, **cuando** se revise cada tarea, **entonces** toda tarea marcada `[X]` citará evidencia concreta y toda tarea incompleta conservará su estado abierto con una línea `Pendiente justificado: …` o quedará expresamente asignada a una spec futura.
3. **Dado** que algunas tareas de 022, 026, 007, 023 y 024 podrían tener alcance parcialmente implementado, **cuando** se auditen, **entonces** cada tarea se decidirá individualmente según su evidencia y no se cerrará solo porque la funcionalidad tenga código asociado.

### Historia de usuario 2 - Seguir el origen de los archivos principales (Prioridad: P1)

Como integrante del equipo, quiero conocer qué especificaciones originaron cada archivo principal del sistema, para entender por qué existe y qué requisitos deben guiar su mantenimiento.

**Por qué esta prioridad**: La relación entre archivos, requisitos y pruebas facilita mantenimiento y revisión de cambios.

**Prueba independiente**: Elegir archivos de cliente, servidor, infraestructura, pruebas, workflows y migraciones, y seguir desde cada fila de la matriz hasta las specs de origen y la evidencia que respalda la relación.

**Escenarios de aceptación**:

1. **Dado** cada archivo versionado bajo `client/app/`, `server/src/`, `deploy/`, `tests/`, `.github/workflows/` y `server/prisma/migrations/`, **cuando** se consulte la matriz, **entonces** tendrá una o más specs relacionadas o una justificación explícita de origen transversal/legado.
2. **Dado** una carpeta principal de esas áreas, **cuando** se consulte la matriz, **entonces** su propósito y las specs que la originan estarán identificados sin reemplazar las filas por un único enlace genérico al directorio.

### Historia de usuario 3 - Comprobar integridad de los artefactos (Prioridad: P1)

Como mantenedor del repositorio, quiero ejecutar una comprobación automática de la integridad mínima de cada spec, para encontrar documentos faltantes y pendientes que no tengan justificación.

**Por qué esta prioridad**: Una comprobación repetible evita que la trazabilidad vuelva a degradarse tras esta revisión.

**Prueba independiente**: Ejecutar el verificador desde la raíz y comprobar que enumera specs, detecta presencia de `spec.md`, `plan.md`, `tasks.md`, cuenta pendientes sin justificación y termina con cero pendientes sin justificar; introducir temporalmente un caso no justificado en una copia de prueba y comprobar que lo informa como error sin modificar los artefactos productivos.

**Escenarios de aceptación**:

1. **Dado** el árbol `specs/`, **cuando** se ejecute la verificación, **entonces** habrá una fila por carpeta numerada y se informará la presencia o ausencia de los tres artefactos requeridos.
2. **Dado** una tarea abierta, **cuando** la línea `Pendiente justificado: …` explique motivo y destino o condición de cierre, **entonces** no contará como pendiente sin justificar; una tarea abierta sin esa explicación sí contará.
3. **Dado** que todas las tareas abiertas tengan justificación, **cuando** finalice el script, **entonces** el total de pendientes sin justificar será cero y el proceso terminará correctamente; si no, terminará con código distinto de cero.

### Casos límite

- Una spec antigua no tiene `plan.md` o `tasks.md`: solo se crearán artefactos retroactivos para 013 y 015 según este alcance; en las demás, la ausencia se informará explícitamente y se justificará o planificará sin inventar historial.
- Una tarea fue implementada parcialmente: se dejará abierta si falta cualquier parte del criterio; la evidencia describirá el subconjunto que sí existe.
- Una tarea abierta no puede completarse dentro del alcance actual: se mantendrá sin marcar y se documentará motivo y destino/condición de cierre.
- Una tarea cerrada no tiene evidencia recuperable: se reabrirá o se documentará la limitación en lugar de crear una cita supuesta.
- Un archivo tiene varios orígenes: se podrán citar varias specs, distinguiendo origen inicial de modificaciones posteriores cuando la historia disponible lo permita.
- Un archivo pertenece a más de una categoría o una migración carece de spec inequívoca: se identificará como legado/transversal o pendiente de atribución, sin forzar una relación falsa.
- La consolidación de las carpetas de diseño encuentra rutas, referencias o nombres repetidos: el resultado único será `docs/03-diseno-de-software/` y se revisarán referencias relativas afectadas.
- Una búsqueda encuentra archivos de usuario modificados o fuera del alcance: se preservarán sin cambios.
- `probar-todo.ps1` no termina con cinco `[OK]` por falta de dependencias o entorno: el verificador SDD no alterará ese script ni declarará sus resultados como aprobados.

## Requisitos

### Requisitos funcionales

- **FR-001**: Las carpetas `specs/013-*` y `specs/015-*` MUST contar con `plan.md` y `tasks.md` retroactivos que describan únicamente decisiones e implementación demostrables en el repositorio.
- **FR-002**: Los artefactos retroactivos de 013 y 015 MUST enlazar evidencia concreta disponible, como archivos, pruebas, resultados versionados, historial o PR verificables; si un PR no puede verificarse, MUST indicarse que no se encontró evidencia verificable y no inventarse un identificador.
- **FR-003**: Cada tarea de cada `tasks.md` de las specs 001–033 MUST revisarse individualmente contra el árbol versionado y la evidencia disponible.
- **FR-004**: Una tarea MUST marcarse `[X]` solo cuando la evidencia cubra su criterio completo; la referencia a evidencia MUST aparecer junto a la tarea o inmediatamente debajo.
- **FR-005**: Toda tarea no completada MUST permanecer sin marcar e incluir `Pendiente justificado: …` con el motivo y una condición de cierre o destino en spec futura; una tarea completada parcialmente MUST expresar qué resta.
- **FR-006**: La auditoría de tareas MUST incluir revisión explícita e individual de las specs 022, 026, 007, 023 y 024, sin presumir que la existencia de código completa todas sus tareas.
- **FR-007**: El repositorio MUST conservar una sola carpeta de diseño `docs/03-diseno-de-software/`, trasladando y conciliando el contenido de `docs/03-diseno-de-software/` y la carpeta con ñ, y actualizando enlaces y referencias afectadas.
- **FR-008**: La documentación integral MUST incorporar una matriz que relacione cada archivo versionado de las rutas principales `client/app/`, `server/src/`, `deploy/`, `tests/`, `.github/workflows/` y `server/prisma/migrations/` con una o más specs de origen; MUST incluir las carpetas y archivos principales con su descripción y evidencia, y marcar explícitamente atribuciones históricas o transversales cuando no exista un origen puntual demostrable.
- **FR-009**: El repositorio MUST incluir `verificar-sdd.ps1` en su raíz; al ejecutarse desde la raíz MUST listar por cada spec numerada si existen `spec.md`, `plan.md` y `tasks.md`, y contar tareas pendientes sin justificación.
- **FR-010**: `verificar-sdd.ps1` MUST reconocer como justificación una línea `Pendiente justificado: …` asociada a una tarea abierta, MUST informar el total de pendientes sin justificar, y MUST terminar con código cero únicamente cuando ese total sea cero.
- **FR-011**: La funcionalidad MUST limitar los cambios a documentación y al script `verificar-sdd.ps1`; no cambiará código de las aplicaciones ni modificará `probar-todo.ps1`.
- **FR-012**: Todo el contenido nuevo o actualizado MUST estar en español y respetar la constitución v1.4.0, incluida la obligación de documentar la arquitectura aplicable.
- **FR-013**: Los cambios MUST evitar secretos, contraseñas y valores sensibles de archivos `.env`.
- **FR-014**: La comprobación final MUST ejecutar `probar-todo.ps1` y registrar su resultado, conservando sus cinco resultados `[OK]` cuando las condiciones locales permitan que las pruebas pasen; el script original no se alterará para forzar ese resultado.

### Entidades clave

- **Especificación**: Carpeta numerada que agrupa requisitos, decisiones y evidencia del cambio.
- **Tarea SDD**: Unidad de trabajo con estado abierto o completado y evidencia suficiente para verificar el criterio.
- **Evidencia**: Archivo, prueba, informe, historial o PR verificable que demuestra una afirmación de planificación o implementación.
- **Archivo trazado**: Archivo principal del repositorio relacionado con una o más especificaciones de origen o mantenimiento.
- **Pendiente justificado**: para estado abierto, texto asociado a su tarea con prefijo exacto `Pendiente justificado:`, motivo y condici?n de cierre o spec futura destino. La asociaci?n termina antes de la siguiente tarea o encabezado.

## Criterios de éxito

### Resultados medibles

- **SC-001**: El verificador enumera todas las carpetas numeradas 001–034 presentes y reporta correctamente la existencia de `spec.md`, `plan.md` y `tasks.md` para cada una.
- **SC-002**: El verificador termina con cero pendientes sin justificar y código de salida cero después de auditar las tareas 001–033; una tarea abierta sin justificación causa conteo mayor que cero y código de salida distinto de cero.
- **SC-003**: Las specs 013 y 015 contienen plan y tareas retroactivos, y cada afirmación de implementación de esos artefactos tiene una referencia verificable o una declaración explícita de evidencia no disponible.
- **SC-004**: El 100 % de las tareas en `tasks.md` de 001–033 queda en estado coherente con evidencia: las completas citan evidencia y las abiertas incluyen una justificación verificable.
- **SC-005**: Cada archivo versionado en las seis rutas requeridas aparece en la matriz con una relación a specs o una atribución explícita de legado/transversal pendiente de resolver.
- **SC-006**: Tras la consolidación existe `docs/03-diseno-de-software/`, no existe `docs/03-diseno-de-software/`, y las referencias internas a documentos trasladados resuelven a destinos existentes.
- **SC-007**: Los cambios no incluyen modificaciones a código de aplicaciones ni a `probar-todo.ps1`, y no incorporan valores sensibles.
- **SC-008**: Se ejecuta `probar-todo.ps1` y se registra el resultado observado; si el entorno está preparado, termina con cinco `[OK]`.

## Supuestos

- El catálogo de trabajo comprende las specs numeradas 001–034 que existan al momento de ejecutar la auditoría; la revisión de tareas históricas solicitada cubre 001–033.
- `main` local y los archivos versionados son las fuentes primarias para estado actual. El historial Git y PR solo se usarán cuando sean accesibles y verificables.
- La relación archivo→spec puede ser de creación o de cambio/mantenimiento; la matriz distinguirá estas relaciones cuando la evidencia histórica lo permita.
- La matriz abarcará todos los archivos versionados bajo las seis rutas indicadas, incluidos archivos anidados; los archivos de código se leerán como evidencia, no se modificarán.
- La frase de justificaci?n comienza con `Pendiente justificado:` dentro del bloque de la tarea abierta, antes de la siguiente tarea o encabezado, contiene explicaci?n y especifica `Cierre:` o `Destino:`.
- Las carpetas de documentación de diseño se fusionarán conservando contenido útil, resolviendo conflictos por evidencia y actualizando referencias; no se eliminarán documentos únicos.
- La ejecución de `probar-todo.ps1` depende de las condiciones del entorno de desarrollo, incluido Docker.
