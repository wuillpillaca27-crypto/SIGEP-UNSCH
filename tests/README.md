# Pruebas de API (spec 026)

Requisitos: Docker Desktop en ejecución y Node.js 24. No hace falta instalar Newman ni k6: corren en contenedores.

Desde `server/`:

| Comando | Qué hace |
|---|---|
| `npm run test:api:newman` | Colección Postman (login, catálogo, solicitudes, 400/401/403/404) |
| `npm run test:api:humo` | k6 humo: 2 usuarios virtuales, 30 s, p95 < 500 ms y errores < 1 % |
| `npm run test:api:limitador` | 11 logins: 429 en el undécimo |
| `npm run test:api:carga` | k6 carga: 0→50 VU, 7 min en total (bajo demanda) |
| `npm run test:api:estres` | k6 estrés: 50/100/150/200 VU, unos 9 min (informativo) |
| `npm run test:api:replicas` | 2 réplicas × 2 procesos: limitador, revocación, orientación, caché, documentos, borradores concurrentes, reparto y resiliencia (cada PR) |
| `npm run test:api:capacidad` | Escalones 40-220 recorridos/s + 10 min a 220/s con 20 000 cuentas (~25 min, bajo demanda; spec 031) |
| `npm run test:api:segmentos` | Simulación local de la medición distribuida: N generadores k6 simultáneos (`--segmentos N`, 2 por defecto) con cuentas derivadas de una semilla de la corrida; comprueba que la suma de los segmentos es la carga total (~7 min; spec 032) |
| `npm run test:api:coleccion` | Regenera la colección desde `server/openapi.json` |

Cada corrida crea su propio PostgreSQL `sigep_test` (puerto 55432), PgBouncer, Redis, las réplicas de `api` y el Nginx `entrada` (único puerto publicado: 127.0.0.1:18000), siembra cuentas sintéticas en `server/.sigep-local/pruebas-api/<RUN_ID>/` y lo destruye todo al terminar. Para depurar, añade `-- --conservar`.

Opciones (después de `--`): `--replicas N` (1-8), `--procesos P` (1-4), `--observabilidad` (Prometheus en 127.0.0.1:19090 y Grafana en 127.0.0.1:13001; la contraseña queda en un archivo 0600 de la corrida) y, solo para capacidad, `--destino URL --cuentas TSV` contra un servidor de pruebas aislado. Ejemplo: `npm run test:api:capacidad -- --replicas 4 --procesos 2`. Cómo leer el resultado: `specs/031-escalabilidad-capacidad/quickstart.md`. La medición **definitiva** desde varios ejecutores de GitHub contra un servidor de pruebas propio se lanza con el workflow «Capacidad distribuida»: `specs/032-k6-distribuido/quickstart.md`. Al terminar, capacidad imprime además la CPU media de la API, PostgreSQL, PgBouncer, Redis y Nginx por escalón (muestreo de `docker stats`) y las 10 consultas más costosas (`pg_stat_statements`); ambas quedan en el resumen JSON de `server/.sigep-local/pruebas-api/`.

La API usa Redis (`REDIS_URL`) para el limitador de login, el de orientación, las sesiones revocadas y la caché de catálogos y opciones (60 s, `SIGEP_CACHE_TTL`) y del perfil de sesión (15 s, `SIGEP_CACHE_SESION_TTL`), con respaldo en memoria (o consulta directa a la base) si Redis falla. Las corridas `replicas` y `capacidad` fallan si alguna réplica usó ese respaldo. También expone `GET /metrics` (formato Prometheus) y escribe una línea JSON por petición en su salida estándar.
