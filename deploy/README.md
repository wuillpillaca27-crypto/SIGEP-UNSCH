# Despliegue de SIGEP con Docker y Nginx (spec 028)

```
Navegador → Nginx (:8080 local / :80 servidor) ─┬─ /api/sigep/* → API (Node) → PostgreSQL (volumen) + Redis
                                                 └─ /            → client (Next.js)
```

## Levantar (desde `deploy/`)

```powershell
node generar-secretos.js
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build --wait
node verificar.js http://localhost:8080
```

Abre http://localhost:8080. La primera construcción tarda varios minutos.

En el servidor: `node generar-secretos.js --puerto 80 --origen https://tu-dominio`.

## Operación

| Tarea | Comando (desde `deploy/`) |
|---|---|
| Estado | `docker compose --env-file .env.prod -f docker-compose.prod.yml ps` |
| Logs | `docker compose --env-file .env.prod -f docker-compose.prod.yml logs -f api nginx` |
| Actualizar a una versión nueva | `git pull` y repetir el `up -d --build --wait` |
| Detener (conserva datos) | `docker compose --env-file .env.prod -f docker-compose.prod.yml down` |

**Nunca** uses `down --volumes` en producción: borra la base y los documentos.

## Respaldos

El servicio `respaldo` guarda cada día en `deploy/respaldos/` un `sigep-<fecha>.dump` (base) y un `documentos-<fecha>.tar.gz`, y borra los de más de 7 días. Copia esa carpeta fuera del servidor con regularidad.

Restaurar la base:

```powershell
docker compose --env-file .env.prod -f docker-compose.prod.yml exec -T postgres pg_restore -U sigep -d sigep --clean --if-exists < respaldos/sigep-AAAAMMDD-HHMMSS.dump
```

## Seguridad

- `.env.prod` contiene los secretos: no se versiona ni se comparte.
- La API corre con `NODE_ENV=production`: sin cuentas de demostración y con cookie `secure` (se requiere HTTPS fuera de `localhost`).
- `/metrics` y `/api-docs` no se publican hacia internet.
- Nginx agrega cabeceras de seguridad, comprime respuestas, limita ráfagas en `/api` y escribe logs JSON sin query string.
- La API confía en un proxy (`SIGEP_TRUST_PROXY=1`) para que el limitador de login use la IP real. Al poner Cloudflare delante, sube el valor a `2`.
