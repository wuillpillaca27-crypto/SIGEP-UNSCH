# Guía rápida: pruebas funcionales y de carga de API

Esta guía describe el flujo planeado. Las órdenes npm finales se centralizarán durante implementación; variables con contraseñas se crean en tiempo de ejecución y no se copian al terminal ni a archivos versionados.

## Requisitos

- Docker Engine con Docker Compose y puertos `55432` (PostgreSQL) y `8000` disponibles.
- Node.js 24/npm para iniciar API y generar datos; no se requiere Newman global.
- Para k6: binario local opcional o Docker para ejecutar el CLI.
- Copia local del repositorio con dependencias de `server` instalables mediante `npm ci`.

## Preparar PostgreSQL y API

En `server/`, iniciar el servicio de prueba:

```powershell
docker compose -f docker-compose.test.yml up -d --wait postgres
npm ci
npm run db:generate
$env:DATABASE_URL = 'postgresql://sigep_test:local_test_only@127.0.0.1:55432/sigep_test'
$env:NODE_ENV = 'development'
$env:SIGEP_CUENTAS_ACADEMICAS_PATH = '.sigep-local/pruebas-api/local/cuentas-academicas.tsv'
npm run db:init
npm run db:seed:demo
```

`db:seed:demo` crea credenciales aleatorias en la ruta indicada bajo `.sigep-local/pruebas-api/`; el TSV estándar de otras sesiones no se reemplaza. El archivo de prueba queda excluido de Git. Levantar después la API con `DATABASE_URL` apuntando a la misma base, `PORT=8000`, `HOST=127.0.0.1` y un `SIGEP_JWT_SECRET` temporal de al menos 32 bytes. Swagger UI queda disponible en `http://127.0.0.1:8000/api-docs` y su especificación versionada proviene de `server/openapi.json`.

## Newman funcional

Desde la raíz, comprobar colección y contrato; generar el environment efímero a partir del TSV; ejecutar Newman con la versión fijada por el proyecto:

```powershell
node tests/postman/generar-coleccion.js --check
node tests/postman/generar-entorno.js --perfil funcional --salida server/.sigep-local/postman.json
npx --yes newman@6.2.3 run tests/postman/coleccion-api.json `
  --environment server/.sigep-local/postman.json --bail
```

Los environments versionados en `tests/postman/entornos/` sirven como configuración pública para local/CI; no incluyen nombres de cuenta con contraseña ni tokens. Para ejecutar Newman desde Docker, usar la imagen Node fijada por el proyecto y montar el repositorio; no montar el `.sigep-local` como salida compartida.

## k6

La preparación k6 genera cuentas aleatorias suficientes y relaciones a programas demo. Cada VU toma una cuenta diferente, inicia sesión una vez en `setup()` y continúa reutilizando su cookie. Ejecutar un único perfil por corrida:

```powershell
k6 run tests/k6/perfiles.js --env PERFIL=humo --env BASE_URL=http://127.0.0.1:8000
k6 run tests/k6/perfiles.js --env PERFIL=carga --env BASE_URL=http://127.0.0.1:8000
k6 run tests/k6/perfiles.js --env PERFIL=estres --env BASE_URL=http://127.0.0.1:8000
k6 run tests/k6/login-limitador.js --env BASE_URL=http://127.0.0.1:8000
```

Si no se instala k6, ejecutar el mismo comando mediante `docker run` usando la imagen `grafana/k6` fijada. En Windows/Docker Desktop, el servidor debe aceptar temporalmente conexiones desde el contenedor (`HOST=0.0.0.0`) y la URL dentro del contenedor será `http://host.docker.internal:8000`; en Linux se podrá usar red host o `host.docker.internal` si está configurado. Mantener la API en una máquina/red de prueba local.

El limitador acepta diez intentos por IP cada 60 segundos por defecto. Para ejecutar carga, iniciar la API de prueba con `SIGEP_LOGIN_LIMITE=50`; para estrés, con `SIGEP_LOGIN_LIMITE=200`. Así cada cuenta de VU puede autenticarse una vez durante `setup()` desde la IP del runner. Estas configuraciones solo se usan con `NODE_ENV=development` y PostgreSQL local efímero. En producción, un override distinto de 10 debe rechazarse; nunca se eleva el límite institucional.

Ejecutar el escenario `login-limitador.js` en un proceso API limpio, sin definir `SIGEP_LOGIN_LIMITE`, para conservar 10 intentos por IP y comprobar 429 en el undécimo. Reiniciar la API entre perfiles para restablecer el contador en memoria y aplicar el valor propio del perfil. Las métricas de rendimiento se recogen en k6. No se añade `/metrics` ni instrumentación API en esta spec; su observabilidad queda diferida a la futura spec de Prometheus y Grafana.

Humo usa 2 VU durante 30 s y falla si p95 no es menor a 500 ms o errores no son menores a 1 %. Carga usa rampa a 50, 5 min sostenidos y descenso, aplicando los mismos umbrales de fallo. Estrés sube escalonadamente a 50/100/150/200 VU durante 2 min cada nivel: muestra los umbrales y degrado sin fallar exclusivamente por ellos. El escenario del limitador se ejecuta separado y debe comprobar 429 tras los primeros diez intentos permitidos por IP.

## GitHub Actions

Cada PR ejecuta dos jobs aislados:

- `api-postman`: PostgreSQL vacío, init, seed demo, API, validación OpenAPI y Newman.
- `api-k6-humo`: su propio PostgreSQL/API/datos de demo y cuentas k6, perfil humo y resumen.

Los jobs de carga/estrés se inician con `workflow_dispatch`, elevan el límite solo en el proceso API efímero de pruebas y no forman parte del camino de PR. El job del escenario `login-limitador` inicia API sin override para usar el default 10. Para cada job, `if: always()` detiene la API, elimina la carpeta `.sigep-local/pruebas-api/<RUN_ID>/` generada y ejecuta `docker compose down --volumes --remove-orphans`.

## Resultado esperado y resolución de fallos

- `/api-docs` y `server/openapi.json` corresponden a la versión desplegada; el check de sincronización de colección termina con estado correcto.
- Newman informa solicitudes/assertions y devuelve código cero; los estados 400/401/403/404 esperados son comprobados explícitamente.
- k6 informa perfil, endpoints y resultados de checks, tasa de error y p95. Ejecución incompleta se informa como fallida.
- Si no hay base, servicio API, cuentas o programas habilitados, corregir preparación y repetir; no usar cuentas reales ni base institucional.
- Si la limpieza no se ejecuta por cierre abrupto local, detener el servidor, correr `docker compose -f server/docker-compose.test.yml down --volumes --remove-orphans` y borrar solo los archivos del entorno generado en `server/.sigep-local/`.

## Seguridad y datos

No guardar TSV, entorno Newman, contraseñas, JWT, cookies o URI de base en Git, artefactos o capturas. No apuntar a producción. Los datos de `sigep_test` son descartables y no contienen información personal real.
