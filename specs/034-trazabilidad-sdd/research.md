# Investigación: Trazabilidad SDD completa

## Decisiones

### Evidencia histórica

- **Decisión**: Para marcar una tarea como terminada se requiere evidencia directa vinculada a su criterio: archivo, prueba, resultado, migración, workflow, historial o PR accesible.
- **Fundamento**: La constitución v1.4.0 pide evidencia antes de cerrar tareas y la revisión académica requiere poder repetir la comprobación.
- **Alternativas**: Marcar todas las tareas de una spec porque la funcionalidad existe; descartado, ya que una tarea puede cubrir más de un resultado y la implementación podría ser parcial.

### Justificaciones de pendientes

- **Decisión de diseño**: La línea `Pendiente justificado:` debe incluir motivo y condición de cierre, o el destino en una spec futura. El script comprobará que el texto no esté vacío y dejará el juicio semántico completo en la revisión humana.
- **Fundamento**: Un analizador simple puede reconocer el formato, pero no determinar de forma fiable si una explicación libre tiene suficiente contenido; hacer la regla demasiado automática crea falsos positivos.
- **Alternativas**: Aceptar cualquier texto no vacío; descartado por permitir frases genéricas. Exigir responsable y fecha para cada pendiente; descartado porque no fue requisito y el repositorio no mantiene ese dato en todas las tasks.

### Atribución archivo→spec

- **Decisión**: Mantener filas por archivo en las seis rutas requeridas y diferenciar creación, cambio/evolución y soporte transversal cuando la evidencia lo permita. Identificar explícitamente la falta de evidencia de origen.
- **Fundamento**: Los archivos pueden recibir cambios en varias specs y un vínculo único no describiría su historia completa.
- **Alternativas**: Una spec única por archivo; descartada ante posibles orígenes múltiples. Una sola fila agregada por carpeta; descartada porque no permite inspeccionar archivos principales individualmente.

### Reconstrucción de 013 y 015

- **Decisión**: Crear planes y tareas retroactivos desde los artefactos versionados y el estado actual verificable; anotar cuando no exista PR accesible o no pueda asociarse a una tarea.
- **Fundamento**: El requisito solicita los artefactos ausentes, pero prohíbe inventar evidencia.
- **Alternativas**: Recrear supuestos de planificación como si fueran originales; descartada para preservar fidelidad histórica.

### Consolidación de diseño

- **Decisión**: Usar `docs/03-diseno-de-software/` como única ruta y trasladar a ella los documentos únicos de `docs/03-diseno-de-software/`, corrigiendo referencias en documentación, specs y scripts no ejecutables que mencionen la ruta antigua.
- **Fundamento**: La spec define una ruta canónica sin ñ y exige preservar documentos y enlaces.
- **Alternativas**: Mantener ambas carpetas con un README puente; descartada porque no cumple el requisito de unificación.

### Formato del verificador

- **Decisión**: Usar PowerShell de la raíz, sin módulos externos, por compatibilidad con el entorno Windows del proyecto. Enumerar directorios numerados presentes, comprobar los tres documentos y contar cada checkbox de tarea abierto no justificado. No cambiar archivos.
- **Fundamento**: Es el formato y ubicación expresamente solicitados y el repositorio ya usa scripts `.ps1`.
- **Alternativas**: Añadir dependencia .NET/Python o generar archivos de reporte; descartadas por aumentar dependencias o introducir escrituras innecesarias.

## Inventario inicial confirmado

- Existen carpetas 001–034. Las specs 013 y 015 no tienen actualmente `plan.md` ni `tasks.md`; 034 aún no tiene `tasks.md`.
- El árbol de documentos contiene `docs/03-diseno-de-software/operacion-postgresql.md` y tres documentos bajo `docs/03-diseno-de-software/diseño-interno/`.
- El estado de Git consultado durante la planificación mostró una modificación del usuario en `client/app/admin/layout.tsx`; queda fuera del alcance y debe preservarse.
- La última ejecución registrada de `probar-todo.ps1` terminó 2 `[OK]` y 3 `[FALLA]` por no poder conectar con el motor Docker. Esta spec exige registrar nuevamente el resultado sin modificar el script ni afirmar éxitos no observados.

## Referencia de inicio de implementación

- Revisión local consultada: `main` y `HEAD` apuntaban a `757bc22ca888170b5a5d17508217e68ef12fa3dc` al iniciar esta implementación.
- El estado inicial de Git tenía `client/app/admin/layout.tsx` modificado por el usuario y el directorio no versionado `specs/034-trazabilidad-sdd/`; ambos se preservan. No se leyó ni alteró el contenido del cambio de `client/app/admin/layout.tsx`.
- El inventario de carpetas numeradas 001–034 confirmó `spec.md` en todas; `plan.md` y `tasks.md` faltaban en 013 y 015 antes de esta implementación. La spec 034 dispone de los tres artefactos.

## Dudas técnicas resueltas

- No se requiere API, esquema de datos de SIGEP, migración de base de datos ni infraestructura.
- El verificador cuenta y reporta presencia de artefactos aun cuando estén faltantes; los casos de ausencia se deben resolver/documentar para que el catálogo cumpla el objetivo de revisión.
- El historial remoto de PR no se presupone accesible. El historial local y los archivos versionados son evidencia utilizable si demuestran la relación.
