# Guía rápida de operación: SIGEP en AWS

Esta guía refleja la demostración ya desplegada en AWS. No contiene llaves ni contraseñas. La URL pública de Cloudflare es temporal, y los resultados de capacidad k6 no se completan hasta adjuntar las cifras del servidor EC2.

## Datos de la instancia

- AWS Free plan, región Ohio (`us-east-2`), EC2 `t8i.small`, Ubuntu 24.04 LTS, x86_64, gp3 30 GB, swap 4 GB, Docker 29 con Compose.
- La cuota/periodo gratuitos dependen de la cuenta: comprobar saldo, fecha de finalización y presupuesto AWS antes de operar.
- La llave ed25519 fue generada en el equipo del administrador e importada a AWS. La llave privada permanece en ese equipo y no se sube al repositorio ni se descarga desde AWS.

## Acceso SSH

El grupo de seguridad solo permite SSH/22 desde la IPv4 actual del administrador con máscara `/32`. No hay reglas entrantes para 80/443/5432/6379.

Si cambia la IPv4 de origen, en el equipo administrador consultar:

```bash
curl https://checkip.amazonaws.com
```

Editar la regla TCP 22 en AWS para la nueva IPv4 con `/32`; eliminar la anterior una vez que la nueva conexión funcione. Si la regla actual usa IPv6 y se requiere IPv4, AWS no permite convertir el tipo de origen: eliminar la regla IPv6 y crear otra IPv4.

Conectarse con la llave local correspondiente al usuario de Ubuntu. No copiar la llave privada a `deploy/`.

## Secretos y configuración

En el servidor, desde la carpeta del proyecto, crear el archivo solo durante la primera instalación. Antes de regenerar, conservar una copia protegida; no sobrescribir secretos de una instancia ya usada.

```bash
umask 077
install -m 600 /dev/null deploy/.env.prod
{
  printf 'POSTGRES_PASSWORD='; openssl rand -hex 32
  printf 'SIGEP_JWT_SECRET='; openssl rand -base64 48 | tr -d '\n'
  printf '\nGRAFANA_ADMIN_PASSWORD='; openssl rand -hex 24
  printf '\nSIGEP_ORIGEN_PUBLICO=http://localhost:8080\nSIGEP_API_REPLICAS=1\nSIGEP_API_PROCESOS=1\nSIGEP_DB_POOL=5\nSIGEP_PGBOUNCER_POOL=15\nSIGEP_PGBOUNCER_MAX_CLIENTES=100\nSIGEP_CACHE_TTL=60\nSIGEP_CACHE_SESION_TTL=15\nSIGEP_PUERTO_HTTP=8080\nSIGEP_RESPALDO_CADA_SEGUNDOS=86400\n'
} >> deploy/.env.prod
chmod 600 deploy/.env.prod
```

Los valores se escriben directamente al archivo, no al log de la terminal. Confirmar permisos con `stat -c '%a %n' deploy/.env.prod`; el resultado esperado es `600`. No incluir el archivo en Git ni copiar valores a mensajes o reportes.

## Compilación e inicio

Realizar la compilación dentro de `tmux`. Limitar concurrencia para la RAM disponible y compilar la API antes del cliente:

```bash
tmux new -s sigep
cd deploy
COMPOSE_PARALLEL_LIMIT=1 docker compose --env-file .env.prod -f docker-compose.prod.yml build api
COMPOSE_PARALLEL_LIMIT=1 docker compose --env-file .env.prod -f docker-compose.prod.yml build client
COMPOSE_PARALLEL_LIMIT=1 docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --wait
docker compose --env-file .env.prod -f docker-compose.prod.yml ps
```

No activar `--profile observabilidad` en `t8i.small`. Esperar a que todos los servicios aparezcan saludables. Las migraciones deben terminar con código 0 antes de anunciar el servicio.

## Quick Tunnel y actualización de URL

El contenedor ejecuta `cloudflare/cloudflared:2026.10.0` con red de host, política de reinicio `unless-stopped` y origen `http://localhost:8080`. El túnel proporciona HTTPS aunque el grupo de seguridad no abra HTTP ni HTTPS.

Después de iniciar o reiniciar la instancia/túnel:

1. Encontrar el contenedor y leer la URL nueva desde sus logs:

   ```bash
   docker ps --filter ancestor=cloudflare/cloudflared:2026.10.0
   docker logs <id-del-contenedor>
   ```

2. Actualizar `SIGEP_ORIGEN_PUBLICO` en `deploy/.env.prod` con la URL actual.
3. Reiniciar la API para que aplique el origen autorizado y verificar nuevamente el portal.
4. No anunciar ni guardar como permanente la URL anterior.

Quick Tunnel es solo para demostración. Si en el futuro se configura un túnel con nombre y dominio propio, guardar `TUNNEL_TOKEN` únicamente en `.env.prod` o GitHub Secrets; no escribirlo en la plantilla ni en los logs.

## Cuentas de demostración y producción

Para repetir la siembra demo se usó `sembrar-demo.js` dentro de un contenedor temporal conectado a la red del PostgreSQL (`--network container:sigep-postgres-1`); el script original no fue editado. El identificador de imagen usado depende del Compose local y no se consigna aquí para no suponer una etiqueta no verificada.

Guardar credenciales generadas solo en `~/sigep-cuentas` del servidor: directorio `700`, archivo `600`. No copiarlas al repositorio ni a documentación.

Antes de producción real, implementar y probar `crear-administrador`: crea un único administrador con contraseña aleatoria, no ejecuta el seed demo y escribe credenciales solo en un archivo protegido.

## Verificación observada

| Comprobación de la puesta en marcha | Resultado recibido |
|---|---|
| Estado de servicios | Todos `healthy` |
| Migraciones | Salida 0 |
| Portal en `http://localhost:8080` | HTTP 200 |
| Portal por el túnel público | HTTP 200 |
| `/metrics` desde Internet | HTTP 404 |

No se recibió evidencia de `/api-docs`, Grafana, restauración de respaldo ni escaneo externo de puertos. No marcarlos como verificados hasta ejecutar esas comprobaciones.

## Medición de capacidad

**Estado**: pendiente de ingresar el resultado real de k6 en esta instancia: solicitudes/s, p95, errores, duración y fecha. Si no se ejecutó k6, registrar “capacidad de esta EC2 no medida”. No extrapolar el dato de 15 000–20 000 personas probado en otro hardware.

## Detener, reiniciar y costos

- Detener la instancia desde EC2 cuando no se usa; la dirección pública asignada puede cambiar al volver a iniciarla.
- Configurar/consultar AWS Budgets y el crédito restante antes de continuar. El cómputo deja de facturarse cuando la instancia está detenida, pero gp3/EBS permanece y puede seguir consumiendo crédito o costo. No actualizar la cuenta a Paid sin aprobación.
- El backup programado no se ejecuta con la instancia detenida. Después de iniciar, revisar que haya dump nuevo, que el servicio esté saludable y que la URL del túnel corresponda al inicio actual.
- Consultar la evidencia de restauración aislada antes de confiar en un respaldo como recuperable; el procedimiento y la prueba aún no están documentados como ejecutados.

## Incidentes y alternativas

- **Sin SSH tras cambiar de red**: comprobar IPv4 con el comando anterior, actualizar `/32`, confirmar que la llave privada local corresponde a la instancia.
- **Puerto 80/443 no responde directamente**: comportamiento esperado; la publicación es mediante Quick Tunnel.
- **El dominio trycloudflare anterior no responde**: recuperar URL nueva de logs y actualizar `SIGEP_ORIGEN_PUBLICO`.
- **Memoria insuficiente al compilar**: comprobar que se usa `tmux`, límite de paralelismo 1 y orden API→cliente; no habilitar observabilidad.
- **No hay crédito o llega la fecha de vencimiento**: detener el servicio y solicitar decisión/financiamiento institucional; alternativas registradas son Azure for Students o hardware propio.
