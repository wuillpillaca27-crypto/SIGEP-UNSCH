# Guía rápida: pruebas funcionales y de carga de API

Esta guía describe el flujo planeado. Las órdenes npm finales se centralizarán durante la implementación; las variables con contraseñas se crean en tiempo de ejecución y no se copian al terminal ni a archivos versionados. Los ejemplos usan PowerShell desde la raíz del repositorio; en Bash se aplican los mismos pasos.

## Requisitos

- Docker Engine con Docker Compose y puertos `55432` (PostgreSQL) y `8000` (API) libres en `127.0.0.1`.
- Node.js 24/npm para inicializar y sembrar la base y generar el entorno de Newman; no se requiere Newman ni k6 instalados.
- Copia local del repositorio con dependencias de `server` instalables mediante `npm ci`.

## Identificar la corrida

Cada ejecución usa un `RUN_ID`, un proyecto Compose propio y una carpeta de credenciales efímera:

```powershell
$env:RUN_ID = "local-" + [guid]::NewGuid().ToString("N").Substring(0, 8)
$P = "sigep-pruebas-$env:RUN_ID"
$CORRIDA = "server/.sigep-local/pruebas-api/$env:RUN_ID"
$env:SIGEP_JWT_SECRET = node -e "process.stdout.write(require('crypto').randomBytes(48).toString('base64url'))"
```

Las credenciales de la corrida solo pueden escribirse bajo `server/.sigep-local/`; los scripts rechazan cualquier ruta que resuelva fuera de esa carpeta. `SIGEP_JWT_SECRET` vive solo en la sesión del terminal.

## Preparar PostgreSQL y la API en Docker

```powershell
docker compose -p $P -f server/docker-compose.test.yml up -d --wait postgres
Push-Location server
npm ci
npm run db:generate
$env:DATABASE_URL = 'postgresql://sigep_test:local_test_only@127.0.0.1:55432/sigep_test'
$env:NODE_ENV = 'development'
$env:SIGEP_CUENTAS_ACADEMICAS_PATH = ".sigep-local/pruebas-api/$env:RUN_ID/cuentas-academicas.tsv"
npm run db:init
npm run db:seed:demo
Pop-Location
docker compose -p $P -f server/docker-compose.test.yml up -d --build --wait api
```

`db:seed:demo` crea credenciales aleatorias en la carpeta de la corrida; el TSV estándar `server/.sigep-local/cuentas-academicas.tsv` de otras sesiones no se reemplaza. El servicio `api` se construye desde `server/Dockerfile`, solo arranca cuando `postgres` está sano, se conecta a `sigep_test` por la red interna de Compose y publica `http://127.0.0.1:8000`. Swagger UI queda en `http://127.0.0.1:8000/api-docs` y su especificación versionada proviene de `server/openapi.json`. Si `api` no supera su healthcheck, revisar `docker compose -p $P -f server/docker-compose.test.yml logs api` antes de ejecutar pruebas.

## Newman funcional

Comprobar colección y contrato, generar el environment efímero y ejecutar Newman en un contenedor Node.js fijado sobre la red de Compose:

```powershell
node tests/postman/generar-coleccion.js --check
node tests/postman/generar-entorno.js --plantilla tests/postman/entornos/ci.json `
  --cuentas "$CORRIDA/cuentas-academicas.tsv" --salida "$CORRIDA/newman-entorno.json"
docker run --rm --network "${P}_default" `
  -v "${PWD}/tests/postman:/coleccion:ro" -v "${PWD}/${CORRIDA}:/corrida:ro" `
  node:24-alpine@sha256:<digest-fijado> `
  npx --yes newman@6.2.3 run /coleccion/coleccion-api.json --environment /corrida/newman-entorno.json --bail
```

`ci.json` apunta a `http://api:8000` (red de Compose) y se usa igual en local y en CI. Como alternativa sin contenedor para Newman, generar el entorno con `tests/postman/entornos/local.json` (`http://127.0.0.1:8000`) y ejecutar `npx --yes newman@6.2.3 run tests/postman/coleccion-api.json --environment "$CORRIDA/newman-entorno.json" --bail`. Los environments versionados no incluyen cuentas, contraseñas ni tokens.

## k6

La preparación k6 genera cuentas aleatorias suficientes y relaciones a programas demo. Cada VU toma una cuenta diferente, inicia sesión una vez en `setup()` y reutiliza su cookie:

```powershell
$env:SIGEP_CUENTAS_CARGA_PATH = ".sigep-local/pruebas-api/$env:RUN_ID/cuentas-carga.tsv"
Push-Location server; npm run db:seed:load; Pop-Location
docker run --rm --network "${P}_default" -e K6_NO_USAGE_REPORT=true `
  -v "${PWD}/tests/k6:/scripts:ro" -v "${PWD}/${CORRIDA}:/corrida:ro" `
  grafana/k6:<versión>@sha256:<digest-fijado> run /scripts/perfiles.js `
  --env PERFIL=humo --env BASE_URL=http://api:8000 --env CUENTAS_K6_FILE=/corrida/cuentas-carga.tsv
```

Ejecutar un único perfil por corrida y recrear `api` con el límite de login que corresponda:

| Escenario | `SIGEP_LOGIN_LIMITE` en `api` | Cuándo corre |
|---|---|---|
| Newman y humo | sin definir (predeterminado 10) | Cada pull request |
| `login-limitador` | sin definir (predeterminado 10), contenedor recién creado | Cada pull request (11 peticiones) |
| Carga | `50` | Bajo demanda |
| Estrés | `200` | Bajo demanda |

```powershell
$env:SIGEP_LOGIN_LIMITE = '50'   # '200' para estrés
docker compose -p $P -f server/docker-compose.test.yml up -d --force-recreate --wait api
# ... ejecutar k6 con --env PERFIL=carga (o estres) ...
Remove-Item Env:SIGEP_LOGIN_LIMITE
docker compose -p $P -f server/docker-compose.test.yml up -d --force-recreate --wait api
# ... ejecutar k6 run /scripts/login-limitador.js --env BASE_URL=http://api:8000 ...
```

El servicio `api` solo recibe `SIGEP_LOGIN_LIMITE` cuando la variable está definida en el terminal. Con `NODE_ENV=production` el valor efectivo es siempre 10 y la API no inicia si se define otro valor; los valores 50 y 200 solo se usan en el contenedor de prueba con PostgreSQL efímero. El escenario `login-limitador.js` envía 11 peticiones de login desde el contenedor k6 y exige 429 en la undécima. Como alternativa sin contenedor, el binario `k6` local puede ejecutar los mismos scripts con `BASE_URL=http://127.0.0.1:8000`.

Humo usa 2 VU durante 30 s y falla si p95 no es menor a 500 ms o errores no son menores a 1 %. Carga usa rampa a 50, 5 min sostenidos y descenso, aplicando los mismos umbrales de fallo. Estrés sube escalonadamente a 50/100/150/200 VU durante 2 min cada nivel: muestra los umbrales y la degradación sin fallar exclusivamente por ellos.

## Observabilidad de la API

Tras una corrida de Newman o k6:

```powershell
curl.exe -s http://127.0.0.1:8000/metrics | Select-String "sigep_http_peticiones_total|sigep_http_duracion_segundos|sigep_process_"
docker compose -p $P -f server/docker-compose.test.yml logs api
```

`/metrics` expone el contador `sigep_http_peticiones_total{metodo,ruta,estado}`, el histograma `sigep_http_duracion_segundos{metodo,ruta}` y las métricas por defecto del proceso con prefijo `sigep_`. Cada petición produce en los logs una línea JSON con `metodo`, `ruta` (patrón), `estado` y `duracionMs`, sin query string, parámetros concretos, cuerpo, cabeceras, cookies, tokens, IP, correo ni DNI. Recrear el contenedor reinicia las métricas. Prometheus, Grafana y los dashboards no forman parte de esta spec; su spec propia solo recolectará este endpoint.

Las pruebas Jest correspondientes se ejecutan con `npm test` en `server/` y generan cobertura.

## GitHub Actions

Cada PR ejecuta tres jobs aislados, cada uno con su proyecto Compose, `postgres`, contenedor `api` y carpeta de corrida:

- `api-postman`: init, seed demo, `api`, validación OpenAPI y Newman en contenedor.
- `api-k6-humo`: seed demo y cuentas k6, `api` sin override, perfil humo en contenedor k6 y resumen.
- `api-k6-limitador`: `api` recién creado sin override, `login-limitador.js` (11 peticiones) y 429 obligatorio en la undécima.

El job `api-k6-bajo-demanda` se inicia con `workflow_dispatch`, selecciona carga o estrés y define `SIGEP_LOGIN_LIMITE` (50 o 200) solo al iniciar `api`; no forma parte del camino de PR. El job `server` existente ejecuta las pruebas Jest, incluidas las de observabilidad. En todos los jobs, `if: always()` elimina `server/.sigep-local/pruebas-api/<RUN_ID>/` y ejecuta `docker compose down --volumes --remove-orphans`.

## Limpieza

```powershell
docker compose -p $P -f server/docker-compose.test.yml down --volumes --remove-orphans
Remove-Item -Recurse -Force $CORRIDA
Remove-Item Env:SIGEP_JWT_SECRET, Env:SIGEP_CUENTAS_ACADEMICAS_PATH, Env:SIGEP_CUENTAS_CARGA_PATH -ErrorAction SilentlyContinue
```

Borrar solo la carpeta de la corrida; no modificar otras carpetas bajo `server/.sigep-local/`.

## Resultado esperado y resolución de fallos

- `/api-docs` y `server/openapi.json` corresponden a la versión desplegada; el check de sincronización de colección termina con estado correcto.
- Newman informa solicitudes/assertions y devuelve código cero; los estados 400/401/403/404 esperados son comprobados explícitamente.
- k6 informa perfil, endpoints y resultados de checks, tasa de error y p95. Ejecución incompleta se informa como fallida.
- Si `postgres` o `api` no quedan sanos, `--wait` termina con error; revisar los logs del servicio y repetir la preparación.
- Si no hay base, servicio API, cuentas o programas habilitados, corregir preparación y repetir; no usar cuentas reales ni base institucional.
- Si la limpieza no se ejecuta por cierre abrupto local, ejecutar los comandos de la sección «Limpieza» con el mismo `RUN_ID`.

## Seguridad y datos

No guardar TSV, entorno Newman, contraseñas, JWT, cookies o URI de base en Git, imágenes Docker, artefactos o capturas. `server/.dockerignore` excluye `.sigep-local/`, `.env*` y `uploads/` del contexto de construcción. No apuntar a producción. Los datos de `sigep_test` son descartables y no contienen información personal real.

## Registro de evidencias

Cada tarea de verificación registra aquí el comando, la fecha, el resultado y la salida relevante sin secretos.

| Tarea | Fecha | Comando o comprobación | Resultado | Observaciones |
|---|---|---|---|---|
| T001 | Pendiente | `docker compose -f server/docker-compose.test.yml config`; `up -d --wait postgres`; `down --volumes --remove-orphans`; `docker volume ls --filter label=com.docker.compose.project=<proyecto>` | Pendiente | Confirmar `postgres:18.7`, `sigep_test`, puerto `55432`, `pg_isready` y ausencia de volúmenes tras la baja. |
| T003 | Verificado 2026-12-03 | `git check-ignore -v server/.sigep-local/pruebas-api/RUN/cuentas-academicas.tsv server/.sigep-local/pruebas-api/RUN/newman-entorno.json` devolvió `server/.gitignore:2:/.sigep-local/`; `git check-ignore -v tests/postman/entornos/local.json tests/postman/entornos/ci.json` terminó con código 1 y sin ignorarlos. | Aprobado | Environments públicos no ignorados; no se imprimieron datos sensibles. |
| T030 | Pendiente | `docker build server`; `id -u` en la imagen; listado sin `.sigep-local`, `.env*` ni `uploads` | Pendiente | |
| T031 | Pendiente | `up -d --build --wait api`; orden de inicio tras `postgres` sano; `printenv SIGEP_LOGIN_LIMITE` vacío sin override | Pendiente | |
| T037 | Pendiente | `/metrics` tras Newman; `docker compose logs api` sin datos sensibles | Pendiente | |
| T025-T027 | Pendiente | Revisión de secretos, validación de esta guía y revisión de `.github/workflows/ci.yml` | Pendiente | |
