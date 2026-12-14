# Plan de implementación y estado real: Despliegue AWS de SIGEP-UNSCH

**Rama**: `038-despliegue-oracle-cloudflare` | **Fecha**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Entrada**: `specs/038-despliegue-oracle-cloudflare/spec.md`

## Resumen

La demostración ya está desplegada y funciona en una instancia AWS EC2 t8i.small en us-east-2 (Ohio). Publica el portal mediante un Cloudflare Quick Tunnel temporal, sin reglas de ingreso HTTP/HTTPS. El servicio usa una configuración acotada a 2 GiB de RAM, secretos generados dentro del servidor y compilación secuencial. Este documento distingue el estado comprobado de pendientes para producción institucional: túnel estable, cuenta administrativa individual, automatización de seguridad, prueba de restauración y medición k6 documentada.

## Insumos para el plan

### Cuenta, cómputo y sistema

- Cuenta AWS nueva en **Free plan** con USD 100 de crédito inicial, en `us-east-2` (Ohio). La condición de cuenta observada es seis meses o hasta consumir el saldo, lo que ocurra primero. Oracle Cloud se descartó porque rechazó la tarjeta débito; Azure for Students y el equipo institucional propio son alternativas documentadas.
- Instancia **EC2 `t8i.small`**, 2 vCPU, 2 GiB, arquitectura `x86_64`. El plan gratuito no permite usar `t3.medium`; t8i.small fue la opción disponible/seleccionada.
- Ubuntu Server **24.04 LTS** x86_64; volumen **gp3 de 30 GB** y **swap de 4 GB**.
- Docker **29** y Docker Compose.
- AWS Free plan y eligibility de instancias pueden variar con cuenta/región; confirmar en consola antes de recrear infraestructura. AWS documenta t8i.small como elegible para Free Tier y el plan gratuito como válido hasta seis meses o agotamiento de créditos. Referencias en [research.md](research.md).

### Llave y grupo de seguridad

- Llave **ed25519** creada en el equipo del administrador e importada a AWS. La llave privada no se descarga desde AWS, no se copia al servidor ni se añade al repositorio.
- Regla entrante única: SSH/TCP 22 desde la IPv4 pública del administrador con máscara `/32`.
- No hay reglas entrantes HTTP/TCP 80 ni HTTPS/TCP 443; tampoco reglas públicas para PostgreSQL 5432 o Redis 6379.
- Para saber la IPv4 vigente, el operador consulta `curl https://checkip.amazonaws.com` desde su equipo y actualiza el origen SSH. La consola no permite cambiar el tipo de origen de IPv4 a IPv6 o viceversa: elimina la regla vieja y crea una nueva del tipo correcto.
- El security group es la barrera que bloquea el puerto host 8080 usado localmente por Nginx y el túnel.

### Publicación

- Cloudflare Quick Tunnel ejecutado desde contenedor **`cloudflare/cloudflared:2026.10.0`**, con `--network host`, `--restart unless-stopped` y destino `http://localhost:8080`.
- Cloudflare termina HTTPS. La URL `*.trycloudflare.com` es temporal y puede cambiar tras reiniciar la instancia/túnel. Se recupera de los logs de cloudflared y el operador actualiza `SIGEP_ORIGEN_PUBLICO` en `deploy/.env.prod` antes de anunciar el servicio.
- No se usa token en Quick Tunnel. Mejora futura: túnel nombrado y dominio propio; en ese modo `TUNNEL_TOKEN` debe existir solo en `deploy/.env.prod` o en GitHub Secrets.

### Perfil de aplicación para 2 GiB

Valores efectivos de `deploy/.env.prod`:

| Variable | Valor |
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

- Compilar de forma secuencial con `COMPOSE_PARALLEL_LIMIT=1`, primero `api` y después `client`, dentro de una sesión `tmux` para conservar el proceso de compilación ante desconexiones SSH.
- No activar el perfil `observabilidad` en esta instancia de 2 GiB.

### Secretos y usuarios

- Generar `POSTGRES_PASSWORD`, `SIGEP_JWT_SECRET` y `GRAFANA_ADMIN_PASSWORD` en la instancia con `openssl`; guardarlos en `deploy/.env.prod` con permisos `600`. No imprimir valores en los logs ni compartirlos.
- La demostración se sembró con `sembrar-demo.js` desde un contenedor temporal conectado con `--network container:sigep-postgres-1`. No se modificó el script de sembrado.
- Contraseñas demo en `~/sigep-cuentas` del servidor con directorio modo `700` y archivo modo `600`; no subirlas al repositorio ni a documentos.
- Para producción institucional se requiere un script nuevo `crear-administrador` que cree un solo administrador con contraseña aleatoria y no siembre cuentas demo.

## Estado observado

- Todos los servicios del Compose quedaron `healthy`.
- Las migraciones terminaron con código 0.
- La página principal respondió HTTP 200 desde `localhost:8080` y desde el túnel público.
- `/metrics` respondió HTTP 404 desde el acceso público.
- La llave, los secretos y las contraseñas demo permanecieron fuera del repositorio según el procedimiento descrito.
- La métrica de capacidad (solicitudes/segundo, p95, errores, duración) aún requiere el resultado de k6 para registrarla; no inferir cifras de otro hardware. El ensayo previo de 15 000–20 000 personas pertenece a otro servidor.

## Costos y ciclo de operación

- Detener EC2 cuando no se usa y configurar una alerta en AWS Budgets.
- Detener la instancia detiene el cobro de cómputo, pero el volumen EBS persiste y puede seguir consumiendo saldo/crédito; las alertas de presupuesto siguen siendo necesarias. Revisar también cargos por otros recursos persistentes o recursos con cobro antes de crear alguno.
- El plan Free expira al agotarse créditos o llegar a seis meses. No actualizar a Paid sin autorización institucional.
- Cada inicio de EC2 puede cambiar la IPv4 pública asignada y cada inicio de Quick Tunnel puede asignar otro hostname; después del reinicio hay que comprobar ambos valores y actualizar el grupo de seguridad y `SIGEP_ORIGEN_PUBLICO`, según corresponda.

## Decisiones de estructura

- Reutilizar `deploy/docker-compose.prod.yml`, Nginx y los servicios SIGEP existentes. No dividir servicios ni cambiar arquitectura.
- Usar el contenedor Quick Tunnel en modo `host` para que el destino existente en `localhost:8080` funcione sin abrir HTTP/HTTPS en AWS.
- No desplegar Prometheus/Grafana en el perfil de memoria reducido; mantenerlas fuera del acceso público.
- El túnel nombrado, dominio propio y automatización de alta disponibilidad no forman parte de la puesta en marcha actual.

## Puerta constitucional y trabajo pendiente

- La prueba local debe poder ejecutarse con Docker antes de cualquier cambio de producción; las pruebas de configuración, migraciones y salud deben estar automatizadas.
- La constitución requiere verificación automatizada de los componentes de infraestructura en GitHub Actions. El estado actual ha sido probado manualmente en AWS; falta una tarea CI que valide la política de Security Group/firewall y las actualizaciones automáticas del sistema.
- El inicio de sesión de demostración no debe confundirse con el alta productiva. Completar `crear-administrador` antes de producción.
- Probar y documentar recuperación de un respaldo en un destino aislado. La programación de backup no se ejecuta mientras EC2 está detenida.
- Registrar el resultado k6 de este hardware o marcar la capacidad de esta instancia como no medida.

## Referencias

- AWS, [Free Tier usage for Amazon EC2](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html).
- AWS Billing, [Explore AWS services with AWS Free Tier](https://docs.aws.amazon.com/en_en/awsaccountbilling/latest/aboutv2/free-tier.html).
- AWS EC2, [T8i instances](https://aws.amazon.com/ec2/instance-types/t8i/).
- AWS EC2, [Instance state changes and billing](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-lifecycle.html).
- AWS EC2, [Changing security group rules](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/changing-security-group.html).
