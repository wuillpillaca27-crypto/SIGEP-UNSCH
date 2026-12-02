# Despliegue de SIGEP con Docker y Nginx (specs 028, 029 y 031)

```
Navegador → Nginx (:8080 local / :80 servidor) ─┬─ /api/sigep/* → API (N réplicas × P procesos) → PgBouncer → PostgreSQL (volumen)
                                                 │                                      └→ Redis (limitadores, sesiones, caché)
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

## Escalado (spec 031)

Variables en `.env.prod` (valores por defecto en `.env.prod.example`):

| Variable | Por defecto | Uso |
|---|---|---|
| `SIGEP_API_REPLICAS` | 1 | Réplicas de la API (1-8); Nginx las descubre por DNS sin reiniciarse |
| `SIGEP_API_PROCESOS` | 1 | Procesos Node por réplica (1-4); conviene no superar los núcleos disponibles |
| `SIGEP_DB_POOL` | 10 | Conexiones de cada proceso hacia PgBouncer |
| `SIGEP_PGBOUNCER_POOL` | 40 | Conexiones reales de PgBouncer a PostgreSQL (+5 de reserva; ≤ 80) |
| `SIGEP_PGBOUNCER_MAX_CLIENTES` | 400 | Debe ser ≥ réplicas × procesos × `SIGEP_DB_POOL`; si no, la API no arranca |
| `SIGEP_CACHE_TTL` | 60 | Segundos de caché de catálogos y opciones en Redis (0 la desactiva) |
| `SIGEP_CACHE_SESION_TTL` | 15 | Segundos de caché del perfil de la sesión en Redis (0-60; 0 la desactiva). La revocación se comprueba siempre y administración la invalida al instante |

Tras cambiarlas, repite `up -d --wait`. El limitador de login (10 por minuto e IP) y el control de ráfagas de Nginx no cambian. Si una réplica muere de golpe, Nginx puede devolver un 502 por proceso hasta marcarla caída (unos segundos); un `docker compose up` normal la recrea y vuelve a recibir tráfico sola. La API mantiene las conexiones keep-alive 65 s, más que los 60 s del `upstream` de Nginx: si fuera al revés, Nginx recibiría `Connection reset by peer` y retiraría réplicas sanas durante unos segundos (spec 031, R18).

## Servidor de pruebas de carga (spec 032)

Solo para un servidor de pruebas **propio**, nunca en producción: `docker-compose.servidor-pruebas.yml` se añade sobre el Compose de producción, activa `SIGEP_SERVIDOR_PRUEBAS=1` (límite de login elevado y siembra de cuentas derivadas de `SIGEP_CARGA_SEMILLA`) y eleva el `limit_req` de Nginx sin modificar `nginx/nginx.conf`. Plantilla sin secretos: `.env.servidor-pruebas.example`. Preparación, siembra y lanzamiento de la medición desde GitHub Actions: `specs/032-k6-distribuido/quickstart.md`.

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
