# Plan: SIGEP en producción con Docker y Nginx

## Decisiones
1. **Enrutamiento**: el client ya llama a `/api/sigep/...`; Nginx lo envía directo a la API (sin pasar por Next.js). La reescritura de Next.js se conserva con `SIGEP_API_URL=http://api:8000/api` fijada al construir.
2. **Next.js autónomo**: `output: "standalone"` solo cuando `SIGEP_SALIDA_STANDALONE=1` (la imagen); el desarrollo local no cambia.
3. **Migraciones**: servicio `migraciones` construido con `target: construccion` (conserva la CLI de Prisma), que termina antes de iniciar la API (`service_completed_successfully`).
4. **IP real**: `SIGEP_TRUST_PROXY=1`; Nginx agrega `X-Forwarded-For`. Con Cloudflare delante será `2`.
5. **Persistencia**: volúmenes `datos-postgres` y `documentos`; Redis sin persistencia (estado efímero).
6. **Respaldo**: contenedor `postgres:18.7` con bucle `pg_dump --format=custom` + `tar` de documentos cada `SIGEP_RESPALDO_CADA_SEGUNDOS` (86400), retención 7 días.
7. **Puerto**: 8080 en local para no exigir privilegios; 80 en el servidor (`--puerto 80`).

## Conformidad constitucional
- [x] Solo herramientas gratuitas (Docker, Nginx, PostgreSQL, Redis).
- [x] Todo se ejecuta en local con Docker antes de la nube.
- [x] Secretos solo en `.env.prod` (ignorado); plantilla `.env.prod.example` sin valores.
- [x] Verificación automática en el workflow `Producción`.
- [x] Observabilidad: logs JSON de la API y de Nginx; `/metrics` disponible en la red interna para la futura spec de Prometheus.
