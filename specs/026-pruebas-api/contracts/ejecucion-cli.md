# Contrato de ejecución CLI y CI

## Archivos y titularidad

| Ruta | Estado | Responsabilidad |
|---|---|---|
| `server/openapi.json` | Versionado existente | Fuente de esquema que Swagger UI publica en `/api-docs`. |
| `tests/postman/coleccion-api.json` | Versionado | Operaciones funcionales seleccionadas, encadenamiento de variables y aserciones. |
| `tests/postman/entornos/local.json` | Versionado, sin credenciales | Configuración no sensible para ejecución local; variables de usuario se inyectan en tiempo de ejecución. |
| `tests/postman/entornos/ci.json` | Versionado, sin secretos | URL loopback/variables públicas para Actions; credenciales se generan a partir del TSV. |
| `tests/postman/generar-coleccion.js` | Versionado | Derivar o sincronizar colección; validar método y ruta contra OpenAPI. Código distinto de cero ante discrepancia. |
| `tests/postman/generar-entorno.js` | Versionado | Leer TSV local y producir environment Newman temporal dentro de `server/.sigep-local/`; no imprimir valores ni guardar en repo. |
| `tests/k6/*.js` | Versionado | Implementar perfiles HTTP, sesiones por VU, checks, thresholds y resumen. |
| `server/.sigep-local/*` | Efímero/ignorado | TSV, variables y resultados no publicables. Limpiar al terminar. |

## Comandos

Los comandos concretos se documentarán en scripts npm para evitar diferencias entre PowerShell, Bash y Actions. El contrato funcional es:

```text
# Desde server/: levantar PostgreSQL, inicializar schema y preparar demo
docker compose -f docker-compose.test.yml up -d --wait postgres
npm ci
npm run db:generate
npm run db:init                 # DATABASE_URL apunta a sigep_test
npm run db:seed:demo            # NODE_ENV=development, crea TSV aleatorio

# Desde la raíz: sincronizar colección y ejecutar Newman (versión exacta fijada)
node tests/postman/generar-coleccion.js --check
node tests/postman/generar-entorno.js --perfil funcional --salida server/.sigep-local/postman-ci.json
npx --yes newman@6.2.3 run tests/postman/coleccion-api.json \
  --environment server/.sigep-local/postman-ci.json --bail

# Alternativa Docker para Newman: montar repo de solo lectura y el env temporal
docker run --rm -v "${PWD}:/work:ro" -w /work node:24-alpine<versión-fijada> \
  npx --yes newman@6.2.3 run tests/postman/coleccion-api.json --environment server/.sigep-local/postman-ci.json --bail

# k6 local si está instalado; alternativamente imagen oficial grafana/k6 fijada
k6 run tests/k6/perfiles.js --env PERFIL=humo --env BASE_URL=http://127.0.0.1:8000
docker run --rm --add-host=host.docker.internal:host-gateway -v "${PWD}:/work:ro" -w /work grafana/k6:<versión-fijada> \
  run tests/k6/perfiles.js --env PERFIL=humo --env BASE_URL=http://host.docker.internal:8000
```

Los ejemplos son contratos de forma, no scripts completos. Los comandos definitivos se encapsularán en `server/package.json` y en scripts auxiliares, manteniendo `npx` sin instalación global. Las imágenes/versiones se fijarán en las tareas de implementación y se usarán igual localmente y en CI.

## Entradas de perfil

- `PERFIL`: `humo`, `carga` o `estres`.
- `BASE_URL`: origen HTTP de la API local.
- `CUENTAS_K6_FILE`/credenciales: TSV efímero generado por siembra; el script nunca imprime estos valores.
- `RUN_ID`: identificador aleatorio de la ejecución, para nombres de carga únicos.
- `PERFIL=login-limitador`: ejecución separada, deliberadamente usa una sola IP y verifica el umbral de 429 tras diez intentos admitidos.

El setup de carga comparte IP cliente: el límite vigente del API es 10 logins/60 s/IP. Para cumplir una cookie por VU sin provocar fallos artificiales, ejecuta lotes de hasta diez credenciales y espera el vencimiento entre lotes. El timeout k6 de setup debe soportar 22 minutos para estrés a 200 VU; el setup se contabiliza por separado del escenario medido. Este costo es esperado, se muestra en el resumen y no se atribuye a p95/errores del perfil.

## Salidas y códigos

- Newman: código cero solo si todas las solicitudes y aserciones pasan; código no cero ante generación fuera de fecha, error HTTP inesperado, estado funcional incorrecto o incumplimiento de precondición.
- k6 humo/carga: código cero solo si terminó el perfil y pasó checks y umbrales estrictos `p(95)<500` y `rate<0.01`.
- k6 estrés: salida no bloqueante por esos dos umbrales; fallo del proceso/script, API inaccesible o perfil incompleto sí produce estado fallido. El resumen declara umbral observado y degradación.
- Todas las salidas reportan nombre de operación/perfil, estado y métricas; no contienen passwords, JWT, cookies, DNI, correo ni URI de conexión.
- CI sube únicamente reportes sanitizados y conserva artefactos aun ante fallo; nunca sube TSV, environment Newman ni credenciales k6.

## Jobs requeridos

1. `api-postman`: servicio PostgreSQL independiente; init/seed demo; iniciar API; validar OpenAPI-colección; ejecutar Newman; limpiar procesos, credenciales y Compose incluso con error.
2. `api-k6-humo`: segundo servicio/base independiente; init/seed demo y seed de cuentas k6; iniciar API; ejecutar perfil de humo; publicar resumen sin credenciales y limpiar.
3. `api-k6-bajo-demanda`: disparo `workflow_dispatch`, selector `carga|estres`; misma preparación aislada; adjuntar resumen; no se ejecuta en PR.

Los jobs se definen a nivel de workflow y no dependen entre sí. Cada uno debe poder diagnosticar su propia preparación y limpieza.
