# Contrato de ejecución CLI y CI

## Archivos y titularidad

| Ruta | Estado | Responsabilidad |
|---|---|---|
| `server/openapi.json` | Versionado existente | Fuente de esquema que Swagger UI publica en `/api-docs`; documenta además `GET /metrics` como operación de servicio. |
| `server/Dockerfile` | Versionado | Imagen de la API: Node.js 24 fijado por digest, `npm ci`, Prisma Client generado, usuario no root, sin secretos. |
| `server/.dockerignore` | Versionado | Excluye `.sigep-local/`, `.runtime-local/`, `.env*`, `.google-vinculos.local.json`, `node_modules/`, `coverage/`, `uploads/` y `*.log`. |
| `server/docker-compose.test.yml` | Versionado | Servicios `postgres` (`sigep_test`, puerto `55432`, `pg_isready`) y `api` (depende de `postgres` sano, healthcheck `/api/salud`, puerto `127.0.0.1:8000`). |
| `server/src/middleware/observabilidad.js` | Versionado | Log JSON por petición y métricas `prom-client` expuestas en `GET /metrics`. |
| `tests/postman/coleccion-api.json` | Versionado | Operaciones funcionales seleccionadas, encadenamiento de variables y aserciones. |
| `tests/postman/entornos/local.json` | Versionado, sin credenciales | URL `http://127.0.0.1:8000` para Newman sin contenedor; variables de usuario se inyectan en tiempo de ejecución. |
| `tests/postman/entornos/ci.json` | Versionado, sin secretos | URL `http://api:8000` para Newman en contenedor sobre la red de Compose, en local y Actions. |
| `tests/postman/generar-coleccion.js` | Versionado | Derivar o sincronizar colección; validar método y ruta contra OpenAPI. Código distinto de cero ante discrepancia. |
| `tests/postman/generar-entorno.js` | Versionado | Leer el TSV de la corrida y producir el environment Newman temporal en la carpeta de la corrida; no imprimir valores ni guardar en repo. |
| `tests/k6/*.js` | Versionado | Implementar perfiles HTTP, sesiones por VU, checks, thresholds, escenario del limitador y resumen. |
| `server/.sigep-local/pruebas-api/<RUN_ID>/` | Efímero/ignorado | TSV de demostración y de carga y `newman-entorno.json` de una sola corrida. Limpiar al terminar. |

## Comandos

Los comandos concretos se documentarán en scripts npm para evitar diferencias entre PowerShell, Bash y Actions. El contrato funcional es:

```text
# Identificar la corrida
RUN_ID=<aleatorio o github.run_id-run_attempt-job>; P=sigep-pruebas-$RUN_ID
CORRIDA=server/.sigep-local/pruebas-api/$RUN_ID
SIGEP_JWT_SECRET=<48 bytes aleatorios generados por la corrida>

# Base: PostgreSQL sano, schema y demo (desde server/, DATABASE_URL a 127.0.0.1:55432/sigep_test)
docker compose -p $P -f server/docker-compose.test.yml up -d --wait postgres
npm ci && npm run db:generate && npm run db:init
SIGEP_CUENTAS_ACADEMICAS_PATH=.sigep-local/pruebas-api/$RUN_ID/cuentas-academicas.tsv npm run db:seed:demo
SIGEP_CUENTAS_CARGA_PATH=.sigep-local/pruebas-api/$RUN_ID/cuentas-carga.tsv npm run db:seed:load   # solo k6

# API en contenedor (SIGEP_LOGIN_LIMITE solo se define para carga=50 o estrés=200)
docker compose -p $P -f server/docker-compose.test.yml up -d --build --wait api

# Newman en contenedor sobre la red de Compose
node tests/postman/generar-coleccion.js --check
node tests/postman/generar-entorno.js --plantilla tests/postman/entornos/ci.json \
  --cuentas $CORRIDA/cuentas-academicas.tsv --salida $CORRIDA/newman-entorno.json
docker run --rm --network ${P}_default -v "$PWD/tests/postman:/coleccion:ro" -v "$PWD/$CORRIDA:/corrida:ro" \
  node:24-alpine@sha256:<digest-fijado> \
  npx --yes newman@6.2.3 run /coleccion/coleccion-api.json --environment /corrida/newman-entorno.json --bail

# k6 en contenedor sobre la red de Compose
docker run --rm --network ${P}_default -e K6_NO_USAGE_REPORT=true \
  -v "$PWD/tests/k6:/scripts:ro" -v "$PWD/$CORRIDA:/corrida:ro" grafana/k6:<versión>@sha256:<digest-fijado> \
  run /scripts/perfiles.js --env PERFIL=humo --env BASE_URL=http://api:8000 --env CUENTAS_K6_FILE=/corrida/cuentas-carga.tsv

# Limpieza (siempre)
docker compose -p $P -f server/docker-compose.test.yml down --volumes --remove-orphans
rm -rf $CORRIDA
```

Los ejemplos son contratos de forma, no scripts completos. Los comandos definitivos se encapsularán en `server/package.json` y en scripts auxiliares. Las imágenes/versiones se fijarán en las tareas de implementación y se usarán igual localmente y en CI. Como alternativas locales sin contenedor quedan `npx --yes newman@6.2.3` con `local.json` y el binario `k6` con `BASE_URL=http://127.0.0.1:8000`.

## Entradas de perfil

- `PERFIL`: `humo`, `carga` o `estres` en `tests/k6/perfiles.js`.
- `BASE_URL`: origen HTTP de la API (`http://api:8000` en contenedor).
- `CUENTAS_K6_FILE`: TSV de carga de la corrida montado en solo lectura; el script nunca imprime estos valores.
- `RUN_ID`: identificador de la ejecución, para la carpeta de credenciales, el proyecto Compose y nombres de carga únicos.
- `tests/k6/login-limitador.js`: ejecución separada que envía 11 peticiones de login desde una sola IP y exige 429 en la undécima.

El setup de carga comparte la IP del contenedor k6. Para que cada VU se autentique una vez sin activar el limitador, el contenedor `api` de carga se inicia con `SIGEP_LOGIN_LIMITE=50` y el de estrés con `SIGEP_LOGIN_LIMITE=200`; humo, Newman y el limitador usan el predeterminado 10. En producción el valor efectivo es siempre 10 y la API no inicia con otro valor. El setup se contabiliza por separado del escenario medido.

## Salidas y códigos

- Newman: código cero solo si todas las solicitudes y aserciones pasan; código no cero ante generación fuera de fecha, error HTTP inesperado, estado funcional incorrecto o incumplimiento de precondición.
- k6 humo/carga: código cero solo si terminó el perfil y pasó checks y umbrales estrictos `p(95)<500` y `rate<0.01`.
- k6 estrés: salida no bloqueante por esos dos umbrales; fallo del proceso/script, API inaccesible o perfil incompleto sí produce estado fallido. El resumen declara umbral observado y degradación.
- k6 limitador: código cero solo si las diez primeras peticiones no reciben 429 y la undécima sí.
- `docker compose up --wait`: código no cero si `postgres` o `api` no quedan sanos; la corrida no ejecuta pruebas en ese caso.
- API: `GET /metrics` responde 200 en formato de exposición de Prometheus; cada petición produce una línea JSON con `metodo`, `ruta`, `estado` y `duracionMs` en los logs del contenedor.
- Todas las salidas reportan nombre de operación/perfil, estado y métricas; no contienen passwords, JWT, cookies, DNI, correo ni URI de conexión.
- CI sube únicamente reportes sanitizados y conserva artefactos aun ante fallo; nunca sube TSV, environment Newman ni credenciales k6.

## Jobs requeridos

1. `api-postman` (cada PR): proyecto Compose propio; init/seed demo; construir e iniciar `api`; validar OpenAPI-colección; ejecutar Newman en contenedor; limpiar carpeta de la corrida y Compose incluso con error.
2. `api-k6-humo` (cada PR): proyecto Compose propio; init/seed demo y cuentas k6; `api` sin override; perfil humo en contenedor k6; publicar resumen sin credenciales y limpiar.
3. `api-k6-limitador` (cada PR): proyecto Compose propio; init/seed demo; `api` recién creado sin `SIGEP_LOGIN_LIMITE`; `login-limitador.js` en contenedor k6; limpiar.
4. `api-k6-bajo-demanda` (`workflow_dispatch`, selector `carga|estres`): misma preparación aislada con `SIGEP_LOGIN_LIMITE` 50 o 200 solo en `api`; adjuntar resumen; no se ejecuta en PR.

El job `server` existente ejecuta las pruebas Jest con cobertura, incluidas las de observabilidad y del limitador. Los jobs se definen a nivel de workflow y no dependen entre sí. Cada uno debe poder diagnosticar su propia preparación y limpieza.
