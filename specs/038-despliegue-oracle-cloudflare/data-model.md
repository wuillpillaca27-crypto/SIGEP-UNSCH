# Modelo operativo: despliegue en Oracle Cloud

La spec no introduce tablas Prisma ni cambia el modelo de negocio. Este documento describe las entidades operativas que deben quedar configuradas o registradas para desplegar y recuperar el servicio.

## Entidades

Los nombres `Entidad.campo` siguientes son las referencias canónicas para restricciones que deben implementarse o validarse en configuración, scripts y verificaciones. No representan nuevas columnas Prisma.

### Instancia de producción

- **Propósito**: identificar el servidor donde corre el stack.
- **Campos**: `Instancia.shape`, `Instancia.ocpu`, `Instancia.memoryGb`, `Instancia.architecture`, `Instancia.osRelease`, `Instancia.bootStorageGb`, `Instancia.region`.
- **Restricciones**: `Instancia.architecture` es ARM64; `Instancia.ocpu` ≤ 2 y `Instancia.memoryGb` ≤ 12 para Always Free; `Instancia.region` debe tener cuota/capacidad verificada; `Instancia.shape` y `Instancia.bootStorageGb` no deben provocar cargos no aprobados.
- **Relaciones**: ejecuta una o más versiones del Despliegue y produce respaldos e informes de capacidad.

### Configuración de despliegue

- **Propósito**: describir los valores no secretos y el modo operativo del stack.
- **Campos**: `ConfiguracionDespliegue.apiReplicas`, `ConfiguracionDespliegue.apiProcesses`, `ConfiguracionDespliegue.apiPool`, `ConfiguracionDespliegue.pgBouncerPool`, `ConfiguracionDespliegue.pgBouncerMaxClients`, `ConfiguracionDespliegue.cpuMemoryLimits`, `ConfiguracionDespliegue.imageRefs`, `ConfiguracionDespliegue.publicUrl`, `ConfiguracionDespliegue.tunnelMode`, `ConfiguracionDespliegue.backupFrequency`, `ConfiguracionDespliegue.retentionDays`.
- **Restricciones**: procesos, pools y `ConfiguracionDespliegue.cpuMemoryLimits` no exceden el presupuesto A1; `ConfiguracionDespliegue.imageRefs` fijan versión/digest ARM64 y no usan `latest`; `ConfiguracionDespliegue.tunnelMode` estable requiere `publicUrl`; el modo rápido es solo demostración; `ConfiguracionDespliegue.retentionDays` vale siete.
- **Secretos relacionados**: password DB, clave JWT, token túnel y credenciales de destino de respaldo existen solo en archivos protegidos/GitHub Secrets, nunca como atributos publicados o en el historial de despliegue.

### Túnel de publicación

- **Propósito**: mapear hostname público a Nginx interno mediante conexión saliente.
- **Campos**: `Tunel.mode`, `Tunel.status`, `Tunel.hostname`, `Tunel.localService`, `Tunel.startedAt`.
- **Restricciones**: `Tunel.mode` es nombrado o rápido; `Tunel.hostname` persistente se usa solo en modo nombrado; `Tunel.localService` apunta al portal/Nginx interno; el token nunca es un campo persistido en logs.

### Ejecución de despliegue

- **Propósito**: dejar evidencia diagnóstica y reproducible sin secretos.
- **Campos**: `EjecucionDespliegue.sourceRef`, `EjecucionDespliegue.startedAt`, `EjecucionDespliegue.imageRefs`, `EjecucionDespliegue.migrationStatus`, `EjecucionDespliegue.healthStatus`, `EjecucionDespliegue.previousRef`, `EjecucionDespliegue.finalStatus`, `EjecucionDespliegue.sanitizedError`.
- **Transiciones**: `EjecucionDespliegue.finalStatus` evoluciona `preparando → migrando → verificando → saludable`; ante cualquier fallo, `fallido` con etapa y `sanitizedError`. `EjecucionDespliegue.imageRefs` identifica versiones fijas. No incluir contenido de `.env`, tokens ni credenciales.

### Respaldo y validación de restauración

- **Propósito**: conservar una copia y comprobar que se puede recuperar.
- **Campos respaldo**: `Respaldo.createdAt`, `Respaldo.sizeBytes`, `Respaldo.checksum`, `Respaldo.kind`, `Respaldo.localPath`, `Respaldo.remotePath`, `Respaldo.pgDumpStatus`, `Respaldo.remoteCopyStatus`, `Respaldo.retentionDays`.
- **Campos de ensayo**: `EnsayoRestauracion.at`, `EnsayoRestauracion.isolatedTarget`, `EnsayoRestauracion.backupChecksum`, `EnsayoRestauracion.consistencyChecks`, `EnsayoRestauracion.result`.
- **Restricciones**: `Respaldo.retentionDays` vale siete para la rotación operativa; `Respaldo.remotePath` queda fuera de la VM y requiere destino UNSCH; no borrar la única copia válida; `EnsayoRestauracion.isolatedTarget` no es producción ni contiene datos de producción identificables.

### Informe de humo/capacidad

- **Propósito**: documentar lo que el servidor real soporta.
- **Campos**: `InformeHumo.checkedAt`, `InformeHumo.publicUrl`, `InformeHumo.concurrency`, `InformeHumo.duration`, `InformeHumo.version`, `InformeHumo.instanceResources`, `InformeHumo.composeLimits`, `InformeHumo.availability`, `InformeHumo.latency`, `InformeHumo.errorRate`, `InformeHumo.interpretationLimits`.
- **Restricciones**: `InformeHumo.publicUrl` no contiene credenciales; `InformeHumo.concurrency` y `InformeHumo.duration` se limitan al perfil humo autorizado; `InformeHumo.instanceResources` y `InformeHumo.composeLimits` identifican el ensayo; `InformeHumo.interpretationLimits` aclara que no se infiere capacidad 15k–20k en hardware distinto.

## Relaciones y ciclo operativo

Una Instancia tiene una Configuración de despliegue activa; una Ejecución instala una referencia sobre esa instancia. La ejecución saludable expone el portal mediante un Túnel. Las ejecuciones pueden producir Respaldo y un Informe de humo. El ensayo de restauración valida un respaldo copiado fuera del host. No existe relación ni duplicación de entidades de aplicación: los datos de usuarios, trámites y pagos permanecen en PostgreSQL ya existente.
