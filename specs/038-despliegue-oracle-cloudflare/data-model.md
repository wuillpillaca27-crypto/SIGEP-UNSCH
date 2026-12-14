# Modelo de operación: instancia de demostración AWS

No se añade ni modifica un modelo de datos de SIGEP. Las entidades siguientes representan configuración de operación y evidencias para el servidor real.

## Entidades y campos

### Cuenta AWS y plan

- **Campos**: `CuentaAWS.plan`, `CuentaAWS.creditoInicialUsd`, `CuentaAWS.fechaInicio`, `CuentaAWS.fechaFinEstimada`, `CuentaAWS.region`, `CuentaAWS.budgetAlert`.
- **Valores actuales**: Free plan nuevo; USD 100 crédito inicial; periodo de hasta seis meses o hasta agotar crédito; región `us-east-2`; alerta de presupuesto configurada.
- **Restricciones**: no convertir a Paid ni aceptar cargos sin autorización de la UNSCH; no asumir créditos promocionales adicionales.

### Instancia EC2

- **Campos**: `InstanciaAWS.instanceType`, `InstanciaAWS.vcpu`, `InstanciaAWS.memoryGiB`, `InstanciaAWS.architecture`, `InstanciaAWS.ami`, `InstanciaAWS.region`, `InstanciaAWS.ebsType`, `InstanciaAWS.ebsSizeGiB`, `InstanciaAWS.swapGiB`, `InstanciaAWS.state`.
- **Valores actuales**: `t8i.small`, 2 vCPU, 2 GiB, x86_64, Ubuntu 24.04 LTS, `us-east-2`, gp3 de 30 GiB, swap 4 GiB.
- **Ciclo**: `running → stopped → running`; los datos del volumen EBS persisten y la IPv4 pública asignada puede cambiar al iniciar.

### Llave y regla de ingreso

- **Campos**: `AccesoSSH.keyType`, `AccesoSSH.privateKeyLocation`, `ReglaSSH.protocol`, `ReglaSSH.port`, `ReglaSSH.sourceType`, `ReglaSSH.sourceCidr`, `ReglaSSH.updatedAt`.
- **Restricciones**: tipo ed25519; llave privada solo en equipo administrador; la regla vigente es TCP/22 desde IPv4 `/32`; ningún ingreso web (80/443), DB (5432) ni Redis (6379).
- Cambiar origen de IPv4 a IPv6 requiere eliminar y crear la regla; el tipo de origen no se convierte mediante edición.

### Configuración SIGEP

- **Campos**: `ConfiguracionSIGEP.apiReplicas`, `ConfiguracionSIGEP.apiProcesses`, `ConfiguracionSIGEP.dbPool`, `ConfiguracionSIGEP.pgBouncerPool`, `ConfiguracionSIGEP.pgBouncerMaxClients`, `ConfiguracionSIGEP.cacheTtl`, `ConfiguracionSIGEP.sessionCacheTtl`, `ConfiguracionSIGEP.hostPort`, `ConfiguracionSIGEP.backupSeconds`, `ConfiguracionSIGEP.parallelBuildLimit`, `ConfiguracionSIGEP.observabilityEnabled`.
- **Valores actuales**: `1`, `1`, `5`, `15`, `100`, `60`, `15`, `8080`, `86400`, `1`, `false` respectivamente.
- **Restricciones**: los pools deben conservar la relación de capacidad validada por PgBouncer; compilación de un componente a la vez; no activar Prometheus/Grafana con la memoria asignada a esta demostración.

### Túnel temporal

- **Campos**: `TunelCloudflare.mode`, `TunelCloudflare.imageTag`, `TunelCloudflare.networkMode`, `TunelCloudflare.restartPolicy`, `TunelCloudflare.localOrigin`, `TunelCloudflare.publicUrl`, `TunelCloudflare.lastStartedAt`.
- **Valores actuales**: Quick Tunnel; imagen `cloudflare/cloudflared:2026.10.0`; red `host`; reinicio `unless-stopped`; origen `http://localhost:8080`.
- **Restricciones**: la URL `trycloudflare.com` no es permanente; se obtiene del log del contenedor y se sincroniza a `SIGEP_ORIGEN_PUBLICO`. El modo actual no usa token. El futuro modo nombrado sí guarda `TUNNEL_TOKEN` solo en `.env.prod` o GitHub Secrets.

### Secretos y credenciales demo

- **Campos**: `Secreto.nombre`, `Secreto.ubicacion`, `Secreto.fileMode`, `CredencialDemo.path`, `CredencialDemo.directoryMode`, `CredencialDemo.fileMode`.
- **Valores actuales**: secretos de base/JWT/Grafana en `deploy/.env.prod`, modo `600`; `~/sigep-cuentas`, directorio `700`, archivo `600`.
- **Restricciones**: no registrar valores en Git, salida de comandos, logs ni documentación. La llave privada SSH no se almacena junto con los secretos de la aplicación.
- **Ciclo demo**: el seed se ejecuta en contenedor temporal conectado a la red/namespaces del contenedor PostgreSQL; el script del seed permanece sin modificaciones. Producción requiere una sola cuenta admin nueva creada por herramienta separada.

### Evidencia de salud y capacidad

- **Campos**: `EvidenciaDespliegue.servicesHealthy`, `EvidenciaDespliegue.migrationExitCode`, `EvidenciaDespliegue.localHttpStatus`, `EvidenciaDespliegue.tunnelHttpStatus`, `EvidenciaDespliegue.metricsStatus`, `EvidenciaDespliegue.checkedAt`.
- **Valores recibidos**: todos los servicios saludables; migración código 0; portal 200 local y por túnel; `/metrics` 404.
- **Campos k6 pendientes**: `InformeK6.requestsPerSecond`, `InformeK6.p95Ms`, `InformeK6.errorRate`, `InformeK6.duration`, `InformeK6.checkedAt`, `InformeK6.instanceType`, `InformeK6.memoryGiB`.
- **Restricciones**: si el informe k6 de esta instancia no existe, no se inventan valores ni se atribuye a ella el benchmark 15 000–20 000 de otro hardware.

## Relaciones

Una Cuenta AWS contiene una Instancia EC2 en una región. La instancia aplica la Regla SSH, ejecuta la Configuración SIGEP y conecta el portal al público mediante el Túnel Cloudflare. El archivo protegido de credenciales es consumido por los servicios locales y no forma parte de informes. La Evidencia de despliegue y el eventual Informe k6 describen esa instancia concreta.
