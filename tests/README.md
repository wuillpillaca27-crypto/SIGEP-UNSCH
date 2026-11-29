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
| `npm run test:api:coleccion` | Regenera la colección desde `server/openapi.json` |

Cada corrida crea su propio PostgreSQL `sigep_test` (puerto 55432) y su contenedor `api` (puerto 18000), siembra cuentas sintéticas en `server/.sigep-local/pruebas-api/<RUN_ID>/` y lo destruye todo al terminar. Para depurar, añade `-- --conservar`.

La API usa Redis (`REDIS_URL`) para el limitador de login y las sesiones revocadas, con respaldo en memoria si Redis falla. También expone `GET /metrics` (formato Prometheus) y escribe una línea JSON por petición en su salida estándar.
