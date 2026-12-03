# Guía de verificación: Trazabilidad SDD completa

Ejecutar los comandos desde la raíz del repositorio en PowerShell. No se requieren dependencias nuevas.

## 1. Verificar el estado de specs y tareas

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\verificar-sdd.ps1
```

Resultado esperado: una fila por carpeta numerada con estado de `spec.md`, `plan.md`, `tasks.md` y conteo de tareas abiertas sin justificar; el total final debe ser `0` y el código de salida `0`.

## 2. Verificar que detecta un pendiente sin justificar

Crear una carpeta temporal independiente que contenga una copia del verificador y esta estructura mínima: `specs/999-fixture/{spec.md,plan.md,tasks.md}`. En el `tasks.md` temporal agregar `- [ ] T999 [US1] Caso temporal para validar el conteo`. Ejecutar la copia del script desde esa raíz: debe contar el pendiente y salir con código distinto de cero. Luego descartar únicamente la carpeta temporal.

## 3. Verificar una justificación válida

En la carpeta temporal, agregar dentro del bloque de la tarea abierta `Pendiente justificado: el criterio requiere un entorno de staging; Cierre: validar la integracion en la spec 035`. El script debe conservarla como abierta, no contarla como injustificada y producir salida correcta si no hay otros pendientes sin justificar.

## 4. Revisar la migración de diseño

```powershell
rg -n 'docs/03-diseno-detallado|docs/03-diseño-de-software' . --glob '!node_modules/**' --glob '!\.git/**'
Get-ChildItem docs/03-diseno-de-software -Recurse -File
```

Resultado esperado: no quedan referencias activas a la carpeta retirada; los documentos antes existentes se encuentran bajo la ruta canónica y todos sus enlaces relativos resuelven.

## 5. Ejecutar la verificación local existente

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\probar-todo.ps1
```

Registrar el conteo `[OK]`/`[FALLA]` realmente obtenido y las limitaciones del entorno. No cambiar este script ni interpretar un fallo por dependencias faltantes como una prueba aprobada.
