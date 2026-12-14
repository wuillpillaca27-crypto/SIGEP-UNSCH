# Contratos operativos del despliegue AWS actual

## Red de la instancia

| Tráfico entrante | Puerto/protocolo | Origen permitido | Estado actual |
|---|---|---|---|
| Administración SSH | TCP 22 | IPv4 del administrador, `/32` | Permitido |
| HTTP | TCP 80 | Ninguno | Cerrado en grupo de seguridad |
| HTTPS directo | TCP 443 | Ninguno | Cerrado en grupo de seguridad |
| PostgreSQL | TCP 5432 | Ninguno público | Solo red de contenedores |
| Redis | TCP 6379 | Ninguno público | Solo red de contenedores |
| HTTP local de Nginx/túnel | TCP 8080 | No desde Internet; consumidor local/túnel | Portal HTTP local confirmado |

El security group solo permite la regla SSH indicada. Para renovar su origen, consultar `curl https://checkip.amazonaws.com` y cambiarlo a la dirección IPv4 vigente con `/32`. Si el tipo actual es IPv6 y se necesita IPv4, eliminar la regla IPv6 y crear una nueva regla IPv4; AWS no permite cambiar el tipo de origen de una regla existente. No abrir HTTP o HTTPS para Cloudflare Tunnel.

## Conexión Cloudflare

- Imagen actual: `cloudflare/cloudflared:2026.10.0`.
- Red: host; reinicio: `unless-stopped`.
- Servicio origen: `http://localhost:8080`.
- HTTPS se termina en Cloudflare. No se necesita token para Quick Tunnel.
- El hostname `trycloudflare.com` es temporal. Después de iniciar el contenedor, el operador localiza la URL en sus logs, actualiza `SIGEP_ORIGEN_PUBLICO` en `deploy/.env.prod`, recrea/reinicia el cliente según el procedimiento documentado y confirma HTTP 200 antes de compartir el vínculo.
- El modo con nombre y dominio es una mejora futura. En ese modo, `TUNNEL_TOKEN` solo puede estar en `deploy/.env.prod` o GitHub Secrets; nunca en el repositorio, imagen, argumentos CLI o logs.

## Configuración comprobada

| Variable | Valor desplegado |
|---|---:|
| `SIGEP_API_REPLICAS` | `1` |
| `SIGEP_API_PROCESOS` | `1` |
| `SIGEP_DB_POOL` | `5` |
| `SIGEP_PGBOUNCER_POOL` | `15` |
| `SIGEP_PGBOUNCER_MAX_CLIENTES` | `100` |
| `SIGEP_CACHE_TTL` | `60` |
| `SIGEP_CACHE_SESION_TTL` | `15` |
| `SIGEP_PUERTO_HTTP` | `8080` |
| `SIGEP_RESPALDO_CADA_SEGUNDOS` | `86400` |
| `COMPOSE_PARALLEL_LIMIT` al compilar | `1` |
| Perfil de observabilidad | Deshabilitado |

Compilar dentro de `tmux` en orden: API, luego cliente. No compilar ambos simultáneamente en el servidor de 2 GiB.

## Secretos

- `POSTGRES_PASSWORD`, `SIGEP_JWT_SECRET` y `GRAFANA_ADMIN_PASSWORD`: generados con `openssl` en el host y guardados en `deploy/.env.prod`, permisos `600`.
- No copiar valores secretos a este contrato ni a `.env.prod.example`.
- Clave SSH ed25519: creada por el administrador e importada a AWS; privada permanece en su dispositivo y nunca llega al repositorio.
- Contraseñas demo: `~/sigep-cuentas`, directorio `700`, archivo `600`.

## Cuentas demo y producción

Para la demostración, el seed se ejecuta una vez desde un contenedor temporal que comparte la red de PostgreSQL mediante `--network container:sigep-postgres-1`; no se modifica `sembrar-demo.js`. Las credenciales se mantienen solo en el archivo privado del host.

Producción debe usar un proceso independiente `crear-administrador`: una cuenta, contraseña aleatoria, creada directamente en el host y sin sembrar cuentas demo. El proceso no está implementado todavía.

## Verificaciones recibidas

| Comprobación | Resultado informado |
|---|---|
| Servicios | Todos `healthy` |
| Migraciones | Código de salida 0 |
| Portal en `localhost:8080` | HTTP 200 |
| Portal por Quick Tunnel | HTTP 200 |
| `/metrics` por acceso público | HTTP 404 |

No se recibió resultado de `/api-docs`, de Grafana, de escaneo externo de puertos ni de prueba k6. No declarar esos controles verificados hasta tener evidencia. La instancia no presenta un resultado de capacidad medido mientras falte el informe k6.

## Costos y ciclo de vida

Detener EC2 cuando no se utiliza y configurar AWS Budgets. El cómputo deja de facturarse cuando la instancia está detenida, pero el volumen gp3/EBS persiste y puede consumir crédito o generar cargo según el plan/estado de cuenta. Al agotarse saldo o periodo de seis meses, no pasar al plan Paid sin autorización. El estado parado detiene también el servicio de backup diario; comprobar backup y salud al reanudar.
