# Especificación: SIGEP en producción con Docker y Nginx

**Rama**: `028-produccion-docker-nginx` · **Creada**: 2026-11-29 · **Estado**: Implementado, pendiente de verificación local

**Entrada**: "Preparar SIGEP para producción con Docker y Nginx: client Next.js en contenedor, Nginx como proxy inverso, PostgreSQL persistente con respaldo diario, API sin modo demostración, plantilla de secretos y verificación en GitHub Actions. Todo con un solo comando."

## Historias de usuario

### HU1 — Levantar SIGEP completo con un comando (P1)
**Aceptación**: tras `node generar-secretos.js` y `docker compose ... up -d --build --wait`, el portal responde en `http://localhost:8080`, `/api/sigep/salud` informa la base disponible y todos los servicios quedan sanos.

### HU2 — Datos persistentes y respaldados (P1)
**Aceptación**: reiniciar o recrear los contenedores conserva la base y los documentos; cada día se generan un volcado de PostgreSQL y un archivo de documentos en `deploy/respaldos/`, con retención de 7 días y guía de restauración.

### HU3 — Configuración segura de producción (P1)
**Aceptación**: la API corre con `NODE_ENV=production` (sin cuentas demo, cookie `secure`); los secretos se generan al azar en `.env.prod`, nunca versionado; `/metrics` y `/api-docs` no son públicos; peticiones de otros orígenes reciben 403; el limitador de login usa la IP real del usuario detrás de Nginx.

## Requisitos funcionales
- **RF-001**: `client/Dockerfile` multietapa con salida autónoma de Next.js, sin root y sin `.env*` ni `node_modules` locales.
- **RF-002**: `server/Dockerfile` separa la etapa con la CLI de Prisma (migraciones) de la imagen final sin dependencias de desarrollo; la carpeta de documentos pertenece al usuario `node`.
- **RF-003**: Nginx enruta `/api/sigep/*` a `/api/*` de la API y `/` al client; añade `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy`; oculta su versión; gzip; límite de 12 MB; 20 peticiones/s por IP con ráfaga de 40 en `/api`; logs JSON sin query string.
- **RF-004**: `deploy/docker-compose.prod.yml` orquesta postgres (volumen), redis, migraciones (una vez, antes de la API), api, client, nginx y respaldo, con health checks y `restart: unless-stopped`.
- **RF-005**: `SIGEP_TRUST_PROXY` configura `trust proxy` de Express; producción usa `1`.
- **RF-006**: `deploy/generar-secretos.js` crea `.env.prod` con contraseña y secreto aleatorios, rehúsa sobrescribirlo sin `--forzar` y no imprime secretos; `deploy/.env.prod.example` documenta las variables sin valores reales.
- **RF-007**: `deploy/verificar.js` comprueba portal, salud, cabeceras, ocultamiento de `/metrics` y `/api-docs`, rechazo de cuentas demo y de orígenes ajenos.
- **RF-008**: El workflow `Producción` construye las imágenes, levanta el stack, ejecuta la verificación y prueba un respaldo en cada PR y en `main`.

## Fuera de alcance
HTTPS y dominio (Cloudflare), servidor en la nube (AWS), Prometheus/Grafana, CSP estricta.

## Criterios de éxito
- **CE-001**: `node verificar.js` termina con todas las comprobaciones en ✔ en local y en CI.
- **CE-002**: tras `down` y `up`, un usuario creado sigue existiendo.
- **CE-003**: existe al menos un `sigep-*.dump` en `deploy/respaldos/` tras levantar el stack.
- **CE-004**: ningún secreto aparece en Git, en las imágenes ni en los logs.
