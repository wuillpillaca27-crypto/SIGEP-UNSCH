# Investigación y decisiones registradas para el despliegue AWS

**Fecha**: 2026-12-06  
**Uso**: conservar razones de selección y contrastar los datos de cuenta con documentación oficial; no autoriza crear cargos ni cambiar el Free plan.

## AWS Free plan y región

- **Decisión aplicada**: nueva cuenta Free plan en `us-east-2` (Ohio), con USD 100 de crédito inicial y periodo de hasta seis meses, limitado además por el agotamiento del crédito. Oracle se descartó porque la tarjeta débito fue rechazada; Azure for Students y hardware institucional quedan como alternativas.
- **Verificación oficial**: la documentación de AWS describe USD 100 iniciales y hasta USD 100 adicionales por actividades, y un plan gratuito de seis meses o hasta agotar el crédito, lo que ocurra primero. La cuenta usada tiene USD 100 iniciales; los créditos adicionales no se presuponen. AWS muestra `t8i.small` como elegible dentro de los tipos EC2 indicados para Free Tier.
- **Implicación de costos**: el plan Free no debe tratarse como recurso permanentemente gratuito. AWS informa que cómputo EC2 no se factura en estado detenido, pero el volumen EBS persiste y puede seguir consumiendo crédito/costo; por eso se usa AWS Budgets y se detiene cuando no se requiere.
- **Fuentes**: [AWS EC2 Free Tier](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html), [AWS Free Tier plans](https://docs.aws.amazon.com/en_en/awsaccountbilling/latest/aboutv2/free-tier.html), [EC2 lifecycle and billing](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-lifecycle.html).

## Capacidad de la VM y sistema operativo

- **Decisión aplicada**: EC2 `t8i.small` con 2 vCPU/2 GiB, x86_64, Ubuntu 24.04 LTS, gp3 de 30 GB y swap de 4 GB; Docker 29 con Compose.
- **Razón**: ese tamaño encaja en el crédito disponible y en el conjunto de tipos elegibles del Free plan de la cuenta usada; `t3.medium` no está disponible en el plan gratuito. El caso de uso es una demostración de bajo volumen, no la equivalencia de la prueba histórica de concurrencia.
- **Fuentes**: [AWS T8i](https://aws.amazon.com/ec2/instance-types/t8i/), [AWS EC2 Free Tier usage](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html).

## Llave y seguridad de red

- **Decisión aplicada**: llave privada ed25519 creada localmente e importada a EC2; nunca descargarla desde AWS ni guardarla en Git. Una regla inbound permite TCP 22 solo desde IPv4 administrativa `/32`; no se habilitan 80, 443, 5432 o 6379.
- **Operación de cambio IP**: la IPv4 actual del administrador se consulta mediante `curl https://checkip.amazonaws.com`; actualizar la regla a esa IPv4 con `/32`. AWS no permite cambiar el tipo de origen de IPv4 a IPv6 al editar una regla: borrar la regla y crear otra con el tipo correcto.
- **Fuentes**: [AWS security group rules](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/changing-security-group.html), [AWS security group best practice](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html).

## Cloudflare Quick Tunnel

- **Decisión aplicada**: el contenedor `cloudflare/cloudflared:2026.10.0` usa red de host, reinicio `unless-stopped` y publica el servicio existente en `http://localhost:8080` a través de HTTPS de Cloudflare. No usa token en este modo.
- **Consecuencia**: el hostname `trycloudflare.com` es temporal y se obtiene de los logs después de iniciar. El operador actualiza `SIGEP_ORIGEN_PUBLICO` en el `.env.prod` local cuando cambia. El reinicio no debe considerarse con dirección estable.
- **Mejora futura**: túnel con nombre y dominio propio; solo esa modalidad usa `TUNNEL_TOKEN` desde `deploy/.env.prod`/GitHub Secrets.
- **Fuente**: [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/). AWS permite configurar el túnel sin publicar puertos HTTP/HTTPS de entrada.

## Presupuesto de recursos

- **Decisión aplicada**: `SIGEP_API_REPLICAS=1`, `SIGEP_API_PROCESOS=1`, `SIGEP_DB_POOL=5`, `SIGEP_PGBOUNCER_POOL=15`, `SIGEP_PGBOUNCER_MAX_CLIENTES=100`, `SIGEP_CACHE_TTL=60`, `SIGEP_CACHE_SESION_TTL=15`, `SIGEP_PUERTO_HTTP=8080`, `SIGEP_RESPALDO_CADA_SEGUNDOS=86400`.
- **Construcción**: `COMPOSE_PARALLEL_LIMIT=1`, `tmux`, compilar primero API y luego cliente; esto evita picos simultáneos de memoria.
- **Observabilidad**: el perfil Prometheus/Grafana queda deshabilitado en 2 GiB para dejar memoria al portal, API, DB y caché.
- **Estado verificado**: Compose reportó todos los servicios saludables; migraciones terminaron con salida 0.

## Secretos y datos demo

- **Decisión aplicada**: generar claves en el servidor con `openssl`; `deploy/.env.prod` modo `600`. Variables sensibles verificadas como valores locales: `POSTGRES_PASSWORD`, `SIGEP_JWT_SECRET`, `GRAFANA_ADMIN_PASSWORD`.
- **Demo**: `sembrar-demo.js` se ejecutó en contenedor temporal compartiendo red con PostgreSQL mediante `--network container:sigep-postgres-1`; el script no fue editado. `~/sigep-cuentas` en el servidor queda con directorio `700` y archivo `600`.
- **Producción institucional**: crear una herramienta `crear-administrador` que genere una cuenta única con contraseña aleatoria, separada del seed demo.

## Capacidad y límites de interpretación

- **Hechos de aceptación recibidos**: página principal HTTP 200 por `localhost:8080` y por la URL pública; `/metrics` HTTP 404; migraciones y health checks correctos.
- **Pendiente**: no se recibió aún informe ni cifras de k6 de esta instancia. Hasta recibirlo, no publicar solicitudes/s, p95, error rate ni equivalencia de usuarios; si no hubo corrida, marcar capacidad del servidor como no medida.
- El dato 15 000–20 000 personas corresponde a otro hardware y se conserva como referencia separada, nunca como resultado de esta EC2.
