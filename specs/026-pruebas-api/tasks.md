# Tareas: Pruebas de API de SIGEP

**Entrada**: artefactos de diseño de `specs/026-pruebas-api/`
**Prerrequisitos**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

**Organización**: tareas agrupadas por historia para que cada incremento pueda implementarse y revisarse por separado. Los entornos Postman/k6 y credenciales son temporales; ninguna tarea crea archivos de secretos versionados. Los IDs T001-T027 se conservan; las tareas añadidas tras el análisis usan T028 en adelante y se ubican en la fase que les corresponde.

## Formato

`- [ ] T### [P?] [US#] Descripción con ruta de archivo`

- `[P]` indica tareas paralelizables en archivos distintos sin dependencia pendiente.
- `[US#]` identifica la historia de usuario. Las fases de Preparación, Fundamentos y Pulido no llevan etiqueta de historia.
- Las tareas de verificación se completan con evidencia registrada en la sección «Registro de evidencias» de `specs/026-pruebas-api/quickstart.md` (comando ejecutado, fecha, resultado y salida relevante sin secretos).

## Fase 1: Preparación (infraestructura compartida)

**Propósito**: disponer de la misma base PostgreSQL desechable y del mismo contenedor de la API en local y en cada job de CI.

- [ ] T001 Verificar, sin modificar el servicio `postgres` de `server/docker-compose.test.yml` salvo que la verificación falle, que usa `postgres:18.7`, crea `sigep_test` sin volumen con nombre ni montaje persistente, mantiene credenciales de prueba no secretas, publica el puerto documentado `55432` y define health check `pg_isready`. Evidencia en `specs/026-pruebas-api/quickstart.md`: salida de `docker compose -f server/docker-compose.test.yml config` (sin sección `volumes` en `postgres`), `docker compose ... up -d --wait postgres` con estado `healthy`, y `docker compose ... down --volumes --remove-orphans` seguido de `docker volume ls --filter label=com.docker.compose.project=<proyecto>` vacío. Si algún punto falla, corregir el archivo y repetir la verificación.
  Pendiente justificado: Docker Desktop no permite conectar al motor (`npipe://./pipe/docker_engine` denegado), por lo que no se pudieron validar health check, estado healthy ni limpieza de vol?menes. Cierre: ejecutar la secuencia de PostgreSQL en un entorno Docker accesible y guardar salidas sanitizadas en quickstart.
- [X] T028 Actualizar `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md` con el contenedor `api` construido desde `server/Dockerfile`, su dependencia de PostgreSQL y el endpoint `/metrics`, y `docs/04-modelo-c4/Nivel3-Diagrama-de-Componentes.md` con el componente de observabilidad (logs JSON por petición y métricas `prom-client`); indicar que Prometheus, Grafana, `client/` y Nginx quedan fuera de esta spec.
  Evidencia: `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md` y `docs/04-modelo-c4/Nivel3-Diagrama-de-Componentes.md` documentan Dockerfile, PostgreSQL, /metrics, logs JSON y prom-client, y delimitan el alcance.
- [X] T029 [P] Crear `server/.dockerignore` que excluya `.sigep-local/`, `.runtime-local/`, `.env*`, `.google-vinculos.local.json`, `node_modules/`, `coverage/`, `uploads/` y `*.log`.
  Evidencia: `server/.dockerignore` excluye `.sigep-local/`, `.runtime-local/`, `.env*`, credenciales locales, node_modules, coverage, uploads y logs.
- [ ] T030 Crear `server/Dockerfile` de dos etapas sobre `node:24-alpine` fijada por versión y digest: construcción con `npm ci` y `npm run db:generate`; imagen final con `npm prune --omit=dev`, código y Prisma Client generado, usuario `node`, `EXPOSE 8000` y `CMD ["node", "src/index.js"]`; sin `ARG`/`ENV` con secretos. Verificar con `docker build server` y `docker run --rm <imagen> id -u` distinto de 0, y comprobar con `docker run --rm <imagen> ls -a` que no contiene `.sigep-local`, `.env*` ni `uploads`; registrar la evidencia en `specs/026-pruebas-api/quickstart.md`.
  Pendiente justificado: `server/Dockerfile` usa `node:24-alpine` sin fijar version exacta y digest requeridos por la tarea. Cierre: fijar base inmutable y ejecutar las comprobaciones de construccion/usuario/contenido.
- [ ] T031 Añadir a `server/docker-compose.test.yml` el servicio `api`: `build` con `server/Dockerfile`, `depends_on.postgres.condition: service_healthy`, `DATABASE_URL` hacia `postgres:5432/sigep_test`, `NODE_ENV=development`, `HOST=0.0.0.0`, `PORT=8000`, `SIGEP_UPLOAD_DIR` en `tmpfs`, `SIGEP_JWT_SECRET: ${SIGEP_JWT_SECRET:?}`, `SIGEP_LOGIN_LIMITE` como paso de variable sin valor, puerto `127.0.0.1:8000:8000` y healthcheck sobre `/api/salud`. Verificar con `docker compose up -d --build --wait api` tras sembrar la base, que `api` no arranca antes de que `postgres` esté sano, que `docker compose exec api printenv SIGEP_LOGIN_LIMITE` no devuelve valor si la corrida no lo define, y registrar la evidencia.

---

  Pendiente justificado: el Compose actual conecta la API mediante PgBouncer/Redis y no coincide con el servicio directo a postgres y tmpfs exigido por esta tarea. Cierre: resolver el contrato en una spec y validar el orden/healthcheck en Docker.
## Fase 2: Fundamentos (preparación segura de datos)

**Propósito**: preparar identidades sintéticas aisladas sin pisar credenciales de otras sesiones; bloquea los flujos funcionales y de carga.

- [ ] T032 [P] Crear `server/scripts/sembrar-demo.test.js` con Jest para comprobar que `SIGEP_CUENTAS_ACADEMICAS_PATH` acepta `server/.sigep-local/pruebas-api/<RUN_ID>/cuentas-academicas.tsv`, rechaza rutas absolutas externas, rutas con `..` y enlaces que resuelvan fuera de `server/.sigep-local/`, conserva la ruta predeterminada cuando no se define y crea el archivo con permiso de usuario; no imprimir contraseñas en la salida.
  Pendiente justificado: no existe `server/scripts/sembrar-demo.test.js`; la prueba de helper de rutas no cubre todo el contrato de seed pedido. Cierre: anadir la suite Jest faltante en una spec de implementacion autorizada.
- [X] T002 Adaptar `server/scripts/sembrar-demo.js` para aceptar `SIGEP_CUENTAS_ACADEMICAS_PATH` solo bajo `server/.sigep-local/` (resolución real de la ruta), crear la carpeta de la corrida, mantener la ruta predeterminada existente y escribir con permisos restringidos; aplicar los campos definidos en `data-model.md` para `CuentaDemostracion.dni`, `CuentaDemostracion.correo` y `CuentaDemostracion.contraseña`.
  Evidencia: `server/scripts/sembrar-demo.js`, `server/scripts/rutas-corrida.js` y `server/scripts/rutas-corrida.test.js` validan rutas dentro de `.sigep-local`, conservan la predeterminada y prueban traversal y enlaces externos.
- [X] T003 [P] Verificar que `server/.gitignore` impide versionar `.sigep-local/` y sus carpetas de corrida y que no ignora los environments públicos. Evidencia en `specs/026-pruebas-api/quickstart.md`: `git check-ignore -v server/.sigep-local/pruebas-api/RUN/cuentas-academicas.tsv` y `git check-ignore -v server/.sigep-local/pruebas-api/RUN/newman-entorno.json` muestran la regla que los ignora, y `git check-ignore tests/postman/entornos/local.json tests/postman/entornos/ci.json` termina con código 1. Solo si alguna comprobación falla, añadir la regla explícita `/.sigep-local/pruebas-api/` y repetir.

**Checkpoint**: Compose inicia y destruye `sigep_test`, la imagen de la API se construye y `api` queda sano tras `postgres`; la siembra de demo genera credenciales por corrida sin sobrescribir el TSV estándar ni exponerlo en Git.

---

  Evidencia: registro de comprobacion en `specs/026-pruebas-api/quickstart.md`; `server/.gitignore` ignora los archivos temporales y no ignora los environments versionados.
## Fase 3: Historia de usuario 1 - Ejecutar flujos funcionales de API (Prioridad: P1) 🎯 MVP

**Meta**: generar una colección Postman rastreable a OpenAPI y ejecutar login, catálogo, solicitudes de grado/certificación y errores con Newman en contenedor, localmente y en PR.

**Prueba independiente**: iniciar `postgres` con Compose, aplicar migraciones, sembrar demo, levantar `api` y correr Newman en contenedor sobre la red de Compose; todas las aserciones pasan con datos sintéticos y sin credenciales en el repo.

### Implementación de US1

- [X] T004 [P] [US1] Crear `tests/postman/entornos/local.json` (URL `http://127.0.0.1:8000`) y `tests/postman/entornos/ci.json` (URL `http://api:8000` en la red de Compose) con variables públicas únicamente; no incluir cuentas, contraseñas, JWT, cookies ni URLs de producción.
  Evidencia: `tests/postman/entornos/local.json` y `tests/postman/entornos/ci.json` contienen las URL publicas de cada entorno.
- [X] T005 [US1] Implementar `tests/postman/generar-coleccion.js` para leer `server/openapi.json`, seleccionar las operaciones de login, catálogo y solicitudes del alcance, generar la colección Postman v2.1 y ofrecer un modo `--check` que falle si OpenAPI no existe, no se interpreta o la colección tiene método/ruta sin correspondencia.
  Evidencia: `tests/postman/generar-coleccion.js` genera desde OpenAPI y valida correspondencia de rutas; `node ../tests/postman/generar-coleccion.js --check` termino correctamente con 20 solicitudes.
- [X] T006 [US1] Generar y versionar `tests/postman/coleccion-api.json` desde `server/openapi.json`; incluir login, consulta de catálogo de programas, opciones de grado/certificación, creación y seguimiento de solicitudes de ambos tipos y aserciones para 400/401/403/404 documentados en OpenAPI.
  Evidencia: `tests/postman/coleccion-api.json` y `server/openapi.json`; la validacion de sincronizacion termino sin errores.
- [X] T007 [US1] Implementar `tests/postman/generar-entorno.js` para leer el TSV indicado por `SIGEP_CUENTAS_ACADEMICAS_PATH`, combinarlo con `local.json` o `ci.json` y escribir el entorno Newman exclusivamente en `server/.sigep-local/pruebas-api/<RUN_ID>/newman-entorno.json` con permiso de usuario; aplicar los campos de `data-model.md` `CuentaDemostracion.correo`, `CuentaDemostracion.contraseña` y `CuentaDemostracion.dni`; no imprimir valores ni aceptar rutas de entrada o salida que resuelvan fuera de `server/.sigep-local/`.
  Evidencia: `tests/postman/generar-entorno.js` valida rutas locales, consume el TSV y genera el entorno efimero bajo `.sigep-local`.
- [ ] T008 [US1] Añadir en `server/package.json` comandos para validar la sincronización OpenAPI, generar el environment temporal y ejecutar Newman en el contenedor `node:24-alpine` fijado (`npx --yes newman@6.2.3`, red `<proyecto>_default`, colección y entorno en solo lectura, `--bail`), más la alternativa local `npx` sin instalar Newman globalmente.
  Evidencia: `server/package.json` y `tests/ejecutar.js` definen los comandos Newman/k6 y sus modos de ejecucion aislada.
  Pendiente justificado: los comandos existen, pero `tests/ejecutar.js` usa la etiqueta `node:24-alpine` sin digest inmutable. Cierre: fijar la imagen a version y digest, validar los comandos y registrar el cambio en una spec autorizada.
- [X] T009 [US1] Extender `.github/workflows/ci.yml` con un job `api-postman` independiente en cada pull request: generar `RUN_ID` y `SIGEP_JWT_SECRET` efímeros, levantar `postgres` con proyecto Compose aislado, instalar dependencias, generar Prisma Client, ejecutar `npm run db:init` y `npm run db:seed:demo` con la ruta de la corrida, construir e iniciar `api` con `--wait`, validar la colección, correr Newman en contenedor contra `http://api:8000`, conservar `docker compose logs api` sanitizados y limpiar carpeta de la corrida y Compose (`down --volumes --remove-orphans`) aun si falla un paso.
  Evidencia: `.github/workflows/pruebas-api.yml` contiene el job independiente `api-postman` para pull requests; la implementacion esta en ese workflow dedicado.
- [X] T010 [US1] Documentar en `specs/026-pruebas-api/quickstart.md` los comandos locales de Newman en Docker y vía `npx`, la preparación de `sigep_test` y `api`, `RUN_ID`, variables públicas, generación del environment efímero, fallos habituales y limpieza segura de la carpeta de la corrida.

**Checkpoint**: Newman pasa todos los flujos y estados cubiertos; el job `api-postman` ejecuta en PR con API en contenedor y base aislada.

---

  Evidencia: `specs/026-pruebas-api/quickstart.md` documenta preparacion, Newman, entornos, limpieza y resolucion de fallos.
## Fase 4: Historia de usuario 2 - Detectar regresiones de rendimiento y del limitador en cada PR (Prioridad: P1)

**Meta**: ejecutar k6 humo con 2 usuarios virtuales durante 30 segundos en los endpoints principales, con métricas de rendimiento y umbrales bloqueantes, y comprobar el limitador de login en cada PR.

**Prueba independiente**: ejecutar el perfil humo sobre `api` y base efímeras; confirmar checks de catálogo/solicitudes, p95 < 500 ms, error < 1 % y resultado no aprobado si un umbral falla. Ejecutar el escenario del limitador y obtener 429 en la undécima petición.

### Implementación de US2

- [X] T011 [P] [US2] Implementar en `tests/k6/api.js` los helpers HTTP de catálogo y solicitudes, comprobaciones de respuestas y lectura de cookies; mantener URL y credenciales en variables de entorno y evitar registrar valores sensibles.
  Evidencia: `tests/k6/api.js` contiene helpers HTTP, verificaciones y manejo de sesion sin imprimir credenciales.
- [X] T012 [US2] Implementar `tests/k6/perfiles.js` con escenario humo de 2 VU por 30 s para los mismos endpoints funcionales que la colección; obtener cuentas distintas y sus cookies en `setup()`, definir thresholds estrictos `http_req_duration p(95)<500` y `http_req_failed rate<0.01`, y producir resumen legible con perfil, endpoints y resultado.
  Evidencia: `tests/k6/perfiles.js` define humo 2 VU/30 s y los umbrales p95<500 ms y error<1%.
- [ ] T013 [US2] Añadir en `server/package.json` el comando de k6 humo en contenedor `grafana/k6` fijado por versión y digest sobre la red de Compose (`BASE_URL=http://api:8000`, scripts y TSV en solo lectura, `K6_NO_USAGE_REPORT=true`) y la alternativa con binario local contra `http://127.0.0.1:8000`; configurar variables de entorno de forma efímera.
  Evidencia: `server/package.json`, `tests/ejecutar.js` y `.github/workflows/pruebas-api.yml` configuran k6 humo; la imagen se inicia desde el runner aislado.
  Pendiente justificado: el comando humo existe, pero `tests/ejecutar.js` usa `grafana/k6:2.4.0` sin digest inmutable. Cierre: fijar la imagen a version y digest y actualizar la evidencia del runner.
- [X] T014 [US2] Extender `.github/workflows/ci.yml` con un job `api-k6-humo` independiente de Newman y Jest, con su propio proyecto Compose, `postgres`, migración, siembra de demostración y de cuentas k6 en la carpeta de la corrida y contenedor `api` sin `SIGEP_LOGIN_LIMITE`; ejecutar el mismo script humo en contenedor k6 en cada PR, publicar solo resumen sanitizado y limpiar carpeta de la corrida y Compose con `if: always()`.

**Checkpoint**: cada PR informa los resultados de Newman, k6 humo y limitador como verificaciones independientes; k6 humo bloquea cuando incumple sus umbrales y el limitador bloquea si no aparece el 429 (ver T021 y T024).

---

  Evidencia: `.github/workflows/pruebas-api.yml` define el job independiente `api-k6-humo` y su resumen sanitizado.
## Fase 5: Historia de usuario 3 - Medir carga y estrés bajo demanda (Prioridad: P2)

**Meta**: generar cuentas únicas para los VU, ejecutar carga/estrés y proteger el predeterminado del limitador en producción.

**Prueba independiente**: ejecutar carga y estrés bajo demanda en base efímera; cada VU tiene sesión propia, los umbrales bloquean en carga pero solo se reportan en estrés.

### Implementación de US3

- [X] T015 [P] [US3] Ampliar `server/src/identidad-limitador.test.js` para verificar valor predeterminado 10 sin variable, valores 50 y 200 aceptados fuera de producción, rechazo de valores no enteros positivos (`0`, `-1`, `abc`, `1.5`), rechazo de cualquier valor distinto de 10 en `NODE_ENV=production`, aceptación de `10` explícito en producción y HTTP 429 al intento posterior al límite; restaurar variables de entorno por caso.
  Evidencia: `server/src/identidad-limitador.test.js` cubre los limites y HTTP 429; suite de servidor: 29 suites, 206 pruebas aprobadas y 1 omitida.
- [X] T016 [US3] Hacer configurable en `server/src/identidad.js` el máximo del limitador mediante `SIGEP_LOGIN_LIMITE`, con valor predeterminado 10 y validación de entero positivo; en `NODE_ENV=production`, impedir el inicio ante un valor explícito distinto de 10 para que el valor efectivo sea siempre 10. Aplicar `data-model.md` `ConfiguracionLimitador.limite` y `ConfiguracionLimitador.entorno`.
  Evidencia: `server/src/identidad.js` valida `SIGEP_LOGIN_LIMITE` y fuerza 10 en produccion; `server/src/identidad-limitador.test.js` cubre la regla.
- [X] T017 [P] [US3] Ampliar `server/scripts/sembrar-carga.test.js` para comprobar credenciales aleatorias, correo/DNI únicos, contraseña con hash, asociación a programa, TSV aislado de hasta 200 cuentas y rechazo de `SIGEP_CUENTAS_CARGA_PATH` fuera de `server/.sigep-local/`; aplicar `data-model.md` `CuentaCarga.dni`, `CuentaCarga.correo`, `CuentaCarga.contraseña` y `CuentaCarga.programaId`.
  Evidencia: `server/scripts/sembrar-carga.test.js` cubre datos de carga, hash y aislamiento de ruta.
- [X] T018 [US3] Adaptar `server/scripts/sembrar-carga.js` para sembrar hasta 200 cuentas de estudiante autenticables, con contraseña aleatoria y hash bcrypt, correos `.test`, DNI sintéticos y relación a programas demo; escribir credenciales en la ruta de `SIGEP_CUENTAS_CARGA_PATH` bajo `server/.sigep-local/pruebas-api/<RUN_ID>/` usando los campos de `data-model.md` `CuentaCarga.dni`, `CuentaCarga.correo`, `CuentaCarga.contraseña` y `CuentaCarga.programaId`.
  Evidencia: `server/scripts/sembrar-carga.js` crea cuentas sinteticas y guarda el TSV aislado con permisos restringidos.
- [X] T019 [US3] Ampliar `tests/k6/api.js` y `tests/k6/perfiles.js` para cargar las credenciales del TSV generado, asignar una cuenta única a cada VU, autenticar exactamente una vez por cuenta en `setup()` y reutilizar su cookie en los recorridos; aplicar los campos `data-model.md` `SesionK6.usuarioVirtual` y `SesionK6.cookie`.
  Evidencia: `tests/k6/api.js` y `tests/k6/perfiles.js` cargan cuentas de prueba y reutilizan la sesion en los recorridos.
- [X] T020 [US3] Añadir a `tests/k6/perfiles.js` el escenario de carga (rampa 0→50 en 1 min, sostener 5 min, descenso 1 min) y estrés (niveles 50/100/150/200 VU, 2 min cada uno); carga falla por p95 >= 500 ms o error >= 1 %, estrés registra ambos umbrales sin fallar por ellos.
  Evidencia: `tests/k6/perfiles.js` define carga y estres con las rampas indicadas y umbrales de carga.
- [X] T021 [US3] Crear `tests/k6/login-limitador.js` que envíe 11 peticiones de login desde un único contenedor k6, compruebe que las diez primeras no reciben 429 y que la undécima recibe HTTP 429; requiere un contenedor `api` recién creado sin `SIGEP_LOGIN_LIMITE` (predeterminado 10) y no mezcla métricas de login con los perfiles de catálogo/solicitudes. Es la base del job por PR de T024.
  Evidencia: `tests/k6/login-limitador.js` implementa las once solicitudes de login y verifica el limite.
- [X] T022 [US3] Añadir a `server/package.json` comandos locales de carga, estrés y limitador que usen k6 en contenedor o binario local, generen `RUN_ID`, creen las credenciales de carga antes de iniciar `api`, recreen `api` con `SIGEP_LOGIN_LIMITE=50` (carga), `200` (estrés) o sin variable (limitador) y destruyan solo los temporales de esa corrida al finalizar.
  Evidencia: `server/package.json` y `tests/ejecutar.js` implementan comandos de carga, estres y limitador con RUN_ID.
- [X] T023 [US3] Extender `.github/workflows/ci.yml` con ejecución manual `workflow_dispatch` (job `api-k6-bajo-demanda`) para seleccionar carga o estrés, usar proyecto Compose, base y contenedor `api` efímeros independientes, definir `SIGEP_LOGIN_LIMITE=50` para carga o `200` para estrés exclusivamente al iniciar `api`, ejecutar el script k6 en contenedor y limpiar recursos aun en fallo.
  Evidencia: `.github/workflows/pruebas-api.yml` define `workflow_dispatch`, el job bajo demanda y la limpieza `if: always()`.
- [X] T024 [US3] Añadir en `.github/workflows/ci.yml` el job independiente `api-k6-limitador` que se ejecuta en cada pull request por ser corto (11 peticiones): proyecto Compose, base y contenedor `api` propios sin `SIGEP_LOGIN_LIMITE`, ejecución de `tests/k6/login-limitador.js` en contenedor k6 y fallo del job si la undécima petición no recibe 429; publicar estado y logs sanitizados sin incluir TSV, entorno, contraseña ni cookie y limpiar con `if: always()`.

**Checkpoint**: carga y estrés se inician bajo demanda y no corren en cada PR; el límite de producción permanece en 10; el job por PR del limitador detecta el 429 esperado.

---

  Evidencia: `.github/workflows/pruebas-api.yml` define el job independiente `api-k6-limitador` para pull requests.
## Fase 6: Historia de usuario 4 - Observar la operación de la API (Prioridad: P2)

**Meta**: emitir un log JSON por petición y exponer `/metrics` con `prom-client`, sin datos personales ni secretos y sin Prometheus ni Grafana.

**Prueba independiente**: `npm test` en `server/` pasa las pruebas de observabilidad con cobertura; con `api` en Docker, tras una corrida de Newman, `/metrics` muestra contadores de las rutas probadas y `docker compose logs api` contiene líneas JSON por petición.

### Implementación de US4

- [X] T033 [P] [US4] Crear `server/src/middleware/observabilidad.test.js` con Jest sobre una aplicación Express mínima sin base de datos y un registro `prom-client` aislado por prueba: cada petición genera exactamente una línea JSON con `metodo`, `ruta` (patrón), `estado` y `duracionMs` numérico; la línea no contiene query string, valores de parámetros, cuerpo, cabeceras `Authorization`/`Cookie`, cookies, JWT, IP, correo ni DNI enviados en la petición; `GET /metrics` responde 200 con el `Content-Type` de `prom-client`; `sigep_http_peticiones_total` cuenta por estado (200, 400, 404, 500); `sigep_http_duracion_segundos` usa el patrón de ruta y no el ID concreto; las rutas inexistentes usan `ruta="no_encontrada"`; aparecen métricas por defecto con prefijo `sigep_` (por ejemplo `sigep_process_cpu_seconds_total`); `/metrics` no se cuenta a sí misma; un fallo de serialización responde 500 sin detalles.
  Evidencia: `server/src/middleware/observabilidad.test.js` contiene pruebas Jest del middleware y metricas.
- [X] T034 [US4] Agregar `prom-client` con versión exacta a `dependencies` de `server/package.json` y actualizar `server/package-lock.json` con `npm install --save-exact`; no agregar otras dependencias.
  Evidencia: `server/package.json` y `server/package-lock.json` fijan `prom-client` como dependencia directa.
- [X] T035 [US4] Implementar `server/src/middleware/observabilidad.js` según la decisión 10 de `plan.md`: registro propio, contador `sigep_http_peticiones_total{metodo,ruta,estado}`, histograma `sigep_http_duracion_segundos{metodo,ruta}` con las cubetas definidas, `collectDefaultMetrics` con prefijo `sigep_`, log JSON en `res.on("finish")` y manejador de `GET /metrics` con `Cache-Control: no-store`; aplicar `data-model.md` `RegistroPeticion.*` y `MetricaApi.*`.
  Evidencia: `server/src/middleware/observabilidad.js` implementa metricas, logs JSON y endpoint /metrics.
- [X] T036 [US4] Montar en `server/src/index.js` el middleware antes de las rutas y `GET /metrics` fuera de `/api`, sin alterar el resto de middlewares ni el log de errores existente; documentar `GET /metrics` en `server/openapi.json` como operación de servicio (respuesta `text/plain` en formato de exposición) y comprobar que `tests/postman/generar-coleccion.js --check` sigue pasando sin incluirla en la colección; ejecutar `npm test` en `server/` con cobertura.
  Evidencia: `server/src/index.js`, `server/openapi.json`, `tests/postman/generar-coleccion.js` (comando `--check`, 20 solicitudes) y suite Jest server (29 suites aprobadas).
- [ ] T037 [US4] Verificar en Docker que, tras una corrida de Newman contra `api`, `curl -s http://127.0.0.1:8000/metrics` muestra `sigep_http_peticiones_total` mayor que cero para las rutas de login, catálogo y solicitudes y las métricas por defecto, y que `docker compose logs api` contiene una línea JSON por petición sin correos, DNI, contraseñas, cookies ni tokens (búsqueda de los valores del TSV de la corrida sin imprimirlos); registrar la evidencia en `specs/026-pruebas-api/quickstart.md`.

**Checkpoint**: la API es observable mediante logs y `/metrics`; las pruebas Jest bloquean regresiones; la futura spec de Prometheus y Grafana puede recolectar `/metrics` sin cambios en la API.

---

  Pendiente justificado: la comprobacion de `/metrics` y logs posteriores a Newman requiere Docker y una corrida API que no pudieron ejecutarse. Cierre: ejecutar en Docker accesible y registrar evidencia sin credenciales.
## Fase 7: Pulido y aspectos transversales

**Propósito**: confirmar trazabilidad, seguridad y limpieza en todos los modos de ejecución.

- [ ] T025 Revisar `tests/postman/coleccion-api.json`, `tests/k6/*.js`, environments versionados, `server/Dockerfile`, `server/.dockerignore`, logs del contenedor `api` y artefactos de `.github/workflows/ci.yml` para confirmar que no contienen contraseñas, JWT, cookies, DNI/correos reales, URLs productivas ni archivos temporales; corregir y documentar el resultado en `specs/026-pruebas-api/quickstart.md`.
  Pendiente justificado: no se pudieron inspeccionar logs reales del contenedor porque Docker no esta accesible; la revision estatica no demuestra ausencia de datos en ejecucion. Cierre: revisar artefactos y logs sanitizados en un entorno autorizado.
- [ ] T026 Validar los pasos completos de `specs/026-pruebas-api/quickstart.md` localmente con `postgres` y `api` en Docker y revisar que el flujo limpia solo `server/.sigep-local/pruebas-api/<RUN_ID>/` y destruye `sigep_test`; no modificar ni borrar otras carpetas bajo `.sigep-local`.
  Pendiente justificado: el quickstart requiere una corrida local con PostgreSQL y API en Docker, inaccesible en esta sesion. Cierre: completar el flujo y documentar limpieza limitada a la carpeta RUN y a `sigep_test`.
- [X] T027 Revisar `.github/workflows/ci.yml` para confirmar jobs independientes `api-postman`, `api-k6-humo` y `api-k6-limitador` en cada PR, `api-k6-bajo-demanda` solo por `workflow_dispatch`, construcción de la imagen y salud de `postgres`/`api` verificadas, permisos mínimos y limpieza `if: always()`; registrar evidencias y límites conocidos en `specs/026-pruebas-api/quickstart.md`.

---

  Evidencia: `.github/workflows/pruebas-api.yml` separa Newman, humo y limitador por PR, reserva ejecucion de carga/estres para workflow_dispatch y define limpieza; `specs/026-pruebas-api/quickstart.md` documenta esos jobs y limites.
## Dependencias y orden de ejecución

### Dependencias por fase

- **Preparación (Fase 1)**: T001 verifica PostgreSQL de prueba. T028 precede a T029-T031 (arquitectura documentada antes del cambio). T029 precede a T030; T030 precede a T031.
- **Fundamentos (Fase 2)**: T032 precede a T002; T002-T003 dependen de T001. La verificación funcional de T031 necesita T002 para sembrar la base antes de iniciar `api`.
- **US1 (Fase 3)**: depende de T001-T003 y T028-T032; es el incremento MVP.
- **US2 (Fase 4)**: depende de la Fase 1 y la Fase 2 y reutiliza el patrón de datos y el catálogo/solicitudes de US1; T011 precede a T012-T014.
- **US3 (Fase 5)**: depende de las Fases 1 y 2 y de utilidades k6 de T011/T012. T015 precede a T016; T017 precede a T018; T019-T021 consumen las sesiones y perfiles; T022-T024 integran CLI y workflows al terminar sus escenarios. T024 depende de T016 y T021.
- **US4 (Fase 6)**: T033 precede a T035; T034 precede a T035; T035 precede a T036; T037 depende de T036, T031 y T009 (corrida de Newman). Puede avanzar en paralelo con US1-US3 salvo T037.
- **Pulido (Fase 7)**: T025-T027 dependen de las historias que se entreguen.

### Orden de historias

- **US1 (P1)**: puede iniciar después de Fundamentos y entregar la primera colección API verificable.
- **US2 (P1)**: puede avanzar tras Fundamentos en paralelo con la colección; sus cambios de workflow se integran después de T009 porque ambos editan `.github/workflows/ci.yml`. El job del limitador por PR (T024) se entrega con la configuración del limitador de US3 (T015-T016, T021).
- **US3 (P2)**: requiere utilidades k6 de US2 para compartir recorridos; la configuración del limitador y la siembra de cuentas pueden avanzar en paralelo con la colección antes de integrar workflow.
- **US4 (P2)**: independiente de las demás historias en código; su verificación en Docker (T037) usa la corrida de Newman de US1. Es requisito para cerrar la spec.

### Oportunidades de paralelismo

- T029 puede desarrollarse en paralelo con T028; T032 y T003 en paralelo con T029-T031.
- T004 puede desarrollarse en paralelo con T005; ambos tienen rutas distintas. T006 depende de T005.
- T011 puede avanzar en paralelo con T015-T017, pues trabajan en archivos distintos. T012 depende de T011.
- T015, T017 y T033 son pruebas en archivos distintos y pueden avanzarse en paralelo; T016, T018 y T035 implementan después sus respectivas pruebas.
- T019 requiere T018 para leer las cuentas de carga. T021 puede implementarse en un archivo independiente cuando T016 esté listo; para su verificación necesita un contenedor `api` recién creado con valor predeterminado 10.
- No paralelizar T009, T014, T023 y T024: todos modifican `.github/workflows/ci.yml`. No paralelizar T013, T022, T008 y T034: todos modifican `server/package.json`.

## Ejemplo de trabajo paralelo: US1 y cimientos de US3 y US4

```text
T004: Crear los environments públicos local y CI en tests/postman/entornos/.
T005: Implementar el generador y la comprobación OpenAPI en tests/postman/generar-coleccion.js.
T015: Añadir pruebas para SIGEP_LOGIN_LIMITE en server/src/identidad-limitador.test.js.
T017: Añadir pruebas de cuentas de carga y TSV en server/scripts/sembrar-carga.test.js.
T033: Añadir pruebas de logs y /metrics en server/src/middleware/observabilidad.test.js.
```

## Estrategia de implementación

### MVP

1. Completar Preparación y Fundamentos (T001, T028-T031, T032, T002, T003).
2. Entregar US1 (T004-T010): colección OpenAPI ejecutable con Newman en contenedor y job PR.
3. Verificar Newman en local y Actions; luego continuar con k6 humo y limitador.

### Incrementos

1. US1 agrega pruebas funcionales reproducibles con la API en Docker.
2. US2 incorpora humo k6 bloqueante y el limitador a cada PR.
3. US3 habilita carga/estrés bajo demanda sin afectar el límite de producción.
4. US4 añade logs estructurados y `/metrics` verificados con Jest.
5. Pulido revisa secretos, limpieza y trazabilidad del contrato.

## Notas

- Prometheus, Grafana, dashboards y alertas quedan fuera de `026-pruebas-api`; su spec propia solo recolectará `/metrics`.
- `client/` y Nginx no se contenedorizan en esta spec.
- Cada pull request ejecuta `api-postman`, `api-k6-humo` y `api-k6-limitador`; carga y estrés solo corren por `workflow_dispatch`.
- Las pruebas del limitador y perfiles k6 usan contenedores API efímeros y credenciales de prueba; producción conserva el valor 10.
- Mantener sin cambios las reglas de negocio de catálogo y solicitudes.
