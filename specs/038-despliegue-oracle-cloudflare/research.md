# Investigación de despliegue Oracle A1 y Cloudflare Tunnel

**Fecha**: 2026-12-06  
**Alcance**: decisiones de arquitectura y operación para la spec 038; no constituye autorización para crear infraestructura ni habilitar cargos.

## Decisiones

### Perfil y sistema operativo

- **Decisión**: apuntar a una VM A1 con máximo de 2 OCPU y 12 GB de RAM; comprobar cuota de tenancy y disponibilidad de la región antes de provisionar. Usar Ubuntu Server LTS ARM64 que esté disponible como imagen compatible en OCI.
- **Motivo**: Oracle documenta para tenencias Always Free una asignación A1 equivalente a 2 OCPU y 12 GB de memoria; la región/cuota puede impedir crear la VM. Ubuntu Server publica soporte de arquitectura ARM64.
- **Alternativas**: ampliar recursos o migrar a otra forma. Se descartan sin aprobación explícita porque pueden generar cargos o cambiar el alcance.
- **Fuente**: [OCI Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), [Ubuntu Server for ARM](https://ubuntu.com/download/server/arm).

### Límites de Compose y presupuesto de recursos

- **Decisión**: establecer una configuración de producción específica para el perfil A1 con una réplica de API y un proceso Node por réplica como punto de partida; reducir `SIGEP_DB_POOL`, `SIGEP_PGBOUNCER_POOL` y máximo de clientes de acuerdo con el total de procesos y el presupuesto de conexiones PostgreSQL. Definir límites explícitos de CPU/memoria por contenedor y verificar suma, margen del sistema operativo y salud bajo humo.
- **Motivo**: el Compose ya soporta variables de réplica/proceso y PgBouncer; valores actuales como 2×2 procesos, pool 40 y 400 clientes están dirigidos a un perfil mayor. Compose documenta límites `cpus` y `memory` por servicio. Una OCPU no debe asumirse como un núcleo de ejecución ilimitado para este balanceo.
- **Alternativas**: conservar el escalado grande o automatizar escalado horizontal. Se descartan para una VM única de bajo presupuesto y porque la spec prohíbe rediseñar arquitectura.
- **Fuente**: [Docker Compose Deploy Specification](https://docs.docker.com/reference/compose-file/deploy/).

### Imágenes ARM64 y fijación de versión

- **Decisión**: conservar las versiones existentes cuando sean compatibles con ARM64 (`node:24-alpine`, `postgres:18.7`, `redis:8-alpine`, `nginx:1.29-alpine`, Alpine para la imagen propia de PgBouncer); sustituir cada etiqueta móvil `latest` de Prometheus, Grafana y exportadores por versión fija compatible. Incorporar una versión fija de `cloudflare/cloudflared`. Registrar digest multi-arch o usar `platform: linux/arm64` donde corresponda. Comprobar manifiestos antes de aceptar cada etiqueta.
- **Motivo**: la inspección de Compose encontró etiquetas `latest` en Prometheus, exporters y Grafana; los Dockerfiles ya emplean Node 24 y Alpine. Cloudflare documenta ejecutar `cloudflared` como contenedor y Docker Hub publica etiquetas versionadas multi-arquitectura; el soporte debe validarse para el conjunto fijado, no inferirse del nombre de etiqueta.
- **Alternativas**: actualizar versiones mayores en esta misma entrega o dejar tags flotantes. Se descartan para reducir cambios de runtime y evitar despliegues no reproducibles.
- **Fuente**: [Cloudflare Tunnel setup](https://developers.cloudflare.com/tunnel/get-started/), [cloudflared image tags](https://hub.docker.com/r/cloudflare/cloudflared/tags), [Prometheus image tags](https://hub.docker.com/r/prom/prometheus/tags), [Grafana OSS image tags](https://hub.docker.com/r/grafana/grafana-oss/tags).

### Publicación por túnel

- **Decisión**: el modo estable usa un túnel nombrado administrado por la institución y servicio HTTP interno del Compose; el token se inyecta desde `deploy/.env.prod`. Quick Tunnel se mantiene como procedimiento temporal y separado, sin token de túnel persistente y sin considerarse canal de producción. No se publican ports del túnel, base de datos o Redis en el host.
- **Motivo**: Cloudflare documenta que el túnel nombrado mapea hostname público a un servicio local y se ejecuta con token. Quick Tunnels generan hostname temporal, cambiante, sin disponibilidad garantizada y orientado a pruebas.
- **Alternativas**: exponer directamente Nginx en puertos 80/443 o usar Quick Tunnel como URL estable. Se descartan por requisito y seguridad.
- **Fuente**: [Cloudflare Tunnel get started](https://developers.cloudflare.com/tunnel/get-started/), [Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

### Secretos y credenciales

- **Decisión**: mantener `deploy/.env.prod` local con permisos de usuario restringidos, ignorado por Git. El script de generación crea solo secretos que el operador puede producir localmente; el token Cloudflare y cualquier credencial institucional se entregan manualmente fuera del repositorio. Para CI, usar GitHub Secrets y nunca imprimir variables sensibles. En modo producción, conservar desactivada la siembra demo.
- **Motivo**: ya existen el generador local, una plantilla no secreta y un control de cuentas demo en el verificador.
- **Alternativas**: almacenar secretos en Compose, archivos versionados, imágenes o argumento de proceso. Se descartan porque aumentan filtración por Git, inspección de imagen o listado de procesos.

### Respaldo y recuperación

- **Decisión provisional para planificación**: conservar el `pg_dump` diario y su rotación de siete días; copiarlo a un destino institucional separado de la VM, disponible sin contratación nueva, y ensayar restauración en una instancia aislada. La UNSCH debe proporcionar el destino y credenciales operativas; no se marca como decisión confirmada ni se despliega hasta recibirlos. El respaldo en disco local es una copia temporal y no satisface por sí sola el objetivo de recuperación ante pérdida de VM.
- **Motivo**: el servicio Compose actual guarda `deploy/respaldos/` en el mismo host; la documentación ya recomienda copiar fuera del servidor. La recuperación necesita una falla independiente del host.
- **Alternativas**: solo disco local (insuficiente para pérdida de la VM), o almacenamiento externo contratado (requiere autorización explícita de costos).

### Instalación y actualizaciones

- **Decisión**: un script Bash idempotente será el camino principal de instalación/actualización. Debe revisar prerrequisitos/secrets, verificar fuente de código, crear/actualizar servicios, aplicar migraciones con `prisma migrate deploy`, esperar salud, ejecutar verificación y detenerse en el primer fallo. No ejecutará `db push`, reset, `down --volumes` ni rollback destructivo.
- **Motivo**: permite operar en Ubuntu sin cambiar la arquitectura y cumple el requisito de no borrar volúmenes. La migración automática de Compose existente puede conservarse pero el runbook deja explícita su orden y diagnóstico.
- **Alternativas**: CD SSH automático como camino obligatorio. Se mantiene opcional, con aprobación del entorno `produccion`, porque la institución controla acceso y credenciales.

### Verificación, capacidad y CI

- **Decisión**: extender el verificador existente con comprobaciones HTTP de la raíz, `/api/salud`, página de acceso, `/metrics`, `/api-docs` y Grafana; agregar un perfil k6 breve de URL pública con límites de tasa conservadores. Validar Compose, manifiestos ARM64, ausencia de tags `latest`, endpoints privados, build local y respaldo en CI. Registrar configuración/fecha/recurso, no datos sensibles.
- **Motivo**: el verificador ya cubre portal, salud, métricas, documentación y demos localmente; CI de producción ya compone el stack y prueba un respaldo. Se requiere completar el chequeo público y las imágenes ARM64.
- **Alternativas**: usar el benchmark de 15k–20k como aceptación del servidor A1 o ejecutar pruebas agresivas en producción. Se descartan; solo se reportará lo medido en humo con baja concurrencia.

## Decisiones que se difieren a la implementación

- Seleccionar versiones exactas y digests de todas las imágenes, validando con `docker buildx imagetools inspect` o el equivalente disponible y smoke local ARM64/emulación si no hay host ARM64.
- Medir consumo real del stack e iterar límites de CPU/RAM; los límites no se fijan sin observar build, arranque, memoria estable y humo.
- El destino institucional de respaldos y CIDR SSH exacto son datos proporcionados por operadores de la UNSCH; no deben inventarse ni bloquear la especificación de interfaces.

## Resumen de incógnitas

No quedan decisiones de arquitectura sin alternativa razonable. Hay dos datos operativos que deben proporcionar los responsables antes de la puesta en producción: destino institucional de copia fuera de VM y CIDR(s) administrativo(s) para SSH. Su ausencia bloquea el despliegue real, no el diseño ni la validación local.
