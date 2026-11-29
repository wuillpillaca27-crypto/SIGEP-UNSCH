# Plan de implementación: Pruebas de API de SIGEP

**Rama**: `026-pruebas-api` | **Fecha**: 2026-11-29 | **Especificación**: [spec.md](spec.md)

## Resumen

Agregar pruebas funcionales de API con una colección Postman versionada y Newman, perfiles de carga k6 y observabilidad mínima de la API. Las colecciones se derivarán de `server/openapi.json` (el documento que sirve Swagger UI en `/api-docs`) y se guardarán en `tests/postman/`; los perfiles k6 vivirán en `tests/k6/`. La API se empaquetará con `server/Dockerfile` y se ejecutará como servicio `api` de `server/docker-compose.test.yml`, dependiente de `postgres` sano. Newman (imagen Node.js fijada con `npx`) y k6 (imagen oficial fijada) se ejecutarán en contenedores conectados a la red de Compose, con el mismo procedimiento en local y en GitHub Actions. Cada job preparará su propia base vacía, aplicará migraciones, sembrará demostraciones y, si corresponde, cuentas de carga en una carpeta efímera por `RUN_ID`. En cada PR corren de forma independiente Newman, k6 humo y el escenario del limitador; carga y estrés son bajo demanda. La API emitirá un log JSON por petición y expondrá `/metrics` con `prom-client`; Prometheus, Grafana y dashboards quedan para una spec propia.

## Contexto técnico

**Lenguaje y versión**: JavaScript CommonJS en scripts auxiliares y middleware, Node.js 24; JavaScript de k6 en sus scripts.

**Dependencias principales**: API SIGEP existente, PostgreSQL 18.7, Docker y Docker Compose, imagen Node.js 24 fijada por versión y digest para la API y Newman, OpenAPI 3 desde `server/openapi.json`, Newman 6.2.3 invocado mediante `npx`, imagen oficial de Grafana k6 fijada, `prom-client` (dependencia nueva de ejecución, versión exacta).

**Almacenamiento**: PostgreSQL efímero `sigep_test`; credenciales aleatorias en `server/.sigep-local/pruebas-api/<RUN_ID>/`, directorio ignorado por Git y eliminado al finalizar cada ejecución; métricas en memoria del proceso API.

**Pruebas**: Jest (con cobertura) para el limitador, la restricción de rutas de credenciales, la siembra de carga, los logs estructurados y `/metrics`; Newman para flujos HTTP y estados 400/401/403/404; k6 para humo, carga, estrés y el escenario separado del limitador de login.

**Plataforma objetivo**: ejecución local en Windows/Linux con Docker y Node.js 24; GitHub Actions sobre runners Ubuntu.

**Tipo de proyecto**: API Express existente y herramientas internas de pruebas de integración/rendimiento.

**Metas de rendimiento**: p95 < 500 ms y error < 1 % para humo y carga; estrés reporta estos límites sin bloquear. Humo: 2 VU/30 s. Carga: rampa 0→50/1 min, sostener 5 min, descenso/1 min. Estrés: niveles de 50, 100, 150 y 200 VU por 2 min. Limitador: 11 peticiones de login, 429 en la undécima.

**Restricciones**: datos exclusivamente sintéticos; credenciales aleatorias no versionadas ni impresas; sin Postman alojado, workspaces compartidos ni servicios de pago; base y proyecto Compose distintos por job; ningún script debe conectarse a datos institucionales o de producción; logs y métricas sin datos personales ni secretos; sin Prometheus, Grafana ni dashboards.

**Alcance**: `tests/postman/`, `tests/k6/`, `server/Dockerfile`, `server/.dockerignore`, servicio `api` en `server/docker-compose.test.yml`, scripts auxiliares de derivación de colección y entorno efímero, ajustes a `server/scripts/sembrar-demo.js` y `server/scripts/sembrar-carga.js`, configuración de `SIGEP_LOGIN_LIMITE` en `server/src/identidad.js`, middleware de observabilidad en `server/src/middleware/observabilidad.js` y su montaje en `server/src/index.js`, documentación de `GET /metrics` en `server/openapi.json`, `server/package.json`, documentos de arquitectura afectados y jobs en `.github/workflows/ci.yml`. Fuera de alcance: `client/`, Nginx, Prometheus, Grafana y dashboards. No modificar reglas de negocio de los endpoints.

## Revisión de conformidad constitucional previa al diseño

- [x] El cambio comienza desde `specs/026-pruebas-api/spec.md` y conserva los contratos de negocio existentes.
- [x] Newman, k6, Node.js, PostgreSQL, Docker y `prom-client` son herramientas gratuitas o de código abierto; no se introduce ningún servicio externo alojado.
- [x] La API, PostgreSQL, Newman y k6 se ejecutan localmente con Docker mediante `server/docker-compose.test.yml` y contenedores fijados; CI repite el mismo procedimiento.
- [x] Las credenciales derivadas de TSV y los entornos generados permanecen bajo `server/.sigep-local/pruebas-api/<RUN_ID>/`, ignorado por Git y excluido de la imagen Docker por `.dockerignore`; en CI son efímeros. `SIGEP_JWT_SECRET` se genera por corrida y no se versiona.
- [x] Cada componente de infraestructura nuevo tiene verificación en Actions: la construcción de la imagen y la salud de `postgres` y `api` se comprueban en cada job de API; Newman, k6 humo y el limitador son jobs independientes por PR.
- [x] Observabilidad: la API emitirá logs estructurados por petición y métricas en `/metrics` con `prom-client`, verificados con Jest. Ya no existe excepción de alcance. La recolección con Prometheus y su visualización en Grafana se abordarán en una spec propia que solo consumirá estas métricas.
- [x] Dependencia nueva justificada: `prom-client` es la biblioteca estándar de código abierto para exponer métricas en formato Prometheus desde Node.js, incluye métricas por defecto del proceso y evita implementar a mano el formato de exposición. Los logs no agregan dependencia: se escriben como JSON en la salida estándar.
- [x] Arquitectura documentada: antes de implementar el contenedor `api` y el endpoint `/metrics` se actualizan `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md` y `docs/04-modelo-c4/Nivel3-Diagrama-de-Componentes.md`.
- [x] Se mantiene el stack y se evitan cambios de reglas de negocio. La siembra de carga deberá generar contraseñas aleatorias y relaciones sintéticas con programas para que las identidades puedan completar solicitudes.

## Fase 0: investigación y decisiones

Ver [research.md](research.md).

### Decisiones

1. **Fuente OpenAPI**: `server/openapi.json` es el contrato versionado que sirve `/api-docs`; un script en `tests/postman/` genera/actualiza la colección a partir de operaciones seleccionadas de ese documento y valida que cada método/ruta coincida con OpenAPI. La sincronización falla si falta el archivo, es inválido o una operación de la colección se desvía. `GET /metrics` se documenta en OpenAPI como operación de servicio y no se selecciona para la colección.
2. **Imagen y servicio API**: `server/Dockerfile` usará dos etapas sobre `node:24-alpine` fijada por versión y digest: la etapa de construcción ejecuta `npm ci` y `npm run db:generate`; la final copia `node_modules` depurado con `npm prune --omit=dev`, el código y el cliente Prisma generado, se ejecuta como usuario `node`, expone el puerto 8000 y arranca con `node src/index.js`. `server/.dockerignore` excluye `.sigep-local/`, `.runtime-local/`, `.env*`, `.google-vinculos.local.json`, `node_modules/`, `coverage/`, `uploads/` y `*.log`. El servicio `api` de `server/docker-compose.test.yml` se construye con ese Dockerfile, declara `depends_on: postgres: condition: service_healthy`, usa `DATABASE_URL=postgresql://sigep_test:local_test_only@postgres:5432/sigep_test`, `NODE_ENV=development`, `HOST=0.0.0.0`, `PORT=8000`, `SIGEP_UPLOAD_DIR` en `tmpfs`, `SIGEP_JWT_SECRET: ${SIGEP_JWT_SECRET:?}` (obligatorio y generado por la corrida) y `SIGEP_LOGIN_LIMITE` en forma de paso de variable sin valor, para que solo exista en el contenedor cuando la corrida lo define. Publica `127.0.0.1:8000:8000` y su healthcheck consulta `/api/salud` con `node -e fetch(...)`.
3. **Newman**: en local y CI se ejecuta en un contenedor `node:24-alpine` fijado por digest, conectado a la red `<proyecto>_default`, que corre `npx --yes newman@6.2.3` con la colección montada en solo lectura y el entorno efímero montado en solo lectura desde la carpeta de la corrida; la URL base es `http://api:8000`. Como alternativa local sin contenedor para Newman, `npx --yes newman@6.2.3` en el equipo contra `http://127.0.0.1:8000`. No se copian credenciales en imágenes ni se suben como artefactos.
4. **k6**: imagen oficial `grafana/k6` fijada por versión y digest, conectada a la red de Compose, con `BASE_URL=http://api:8000`, scripts montados en solo lectura y el TSV de carga montado en solo lectura desde la carpeta de la corrida. El binario `k6` local contra `http://127.0.0.1:8000` queda como alternativa. Se desactiva el reporte de uso (`K6_NO_USAGE_REPORT=true`).
5. **Base y servicios**: cada job o corrida local usa un proyecto Compose aislado (`-p sigep-pruebas-<RUN_ID>`), ejecuta `docker compose up -d --wait postgres`, luego desde el equipo o runner `npm ci`, `npm run db:generate`, `npm run db:init` y `npm run db:seed:demo` con `DATABASE_URL` hacia `127.0.0.1:55432/sigep_test`, y finalmente `docker compose up -d --build --wait api`. Para reiniciar el contador del limitador o cambiar `SIGEP_LOGIN_LIMITE` entre perfiles se recrea el contenedor con `--force-recreate`. Al salir se ejecuta `docker compose down --volumes --remove-orphans` y se elimina la carpeta de la corrida.
6. **Credenciales por corrida**: `RUN_ID` se genera por ejecución (en CI, a partir de `github.run_id`, `github.run_attempt` y el nombre del job). `sembrar-demo.js` aceptará `SIGEP_CUENTAS_ACADEMICAS_PATH` y `sembrar-carga.js` aceptará `SIGEP_CUENTAS_CARGA_PATH`; ambas rutas se resuelven con `realpath` y se rechazan si quedan fuera de `server/.sigep-local/`. Sin variable, `sembrar-demo.js` conserva su ruta predeterminada. Los archivos se crean con permiso `0600` en `server/.sigep-local/pruebas-api/<RUN_ID>/`; el generador de entorno escribe allí `newman-entorno.json`. La limpieza borra solo esa carpeta mediante `finally` local y pasos `if: always()` en CI. La salida CLI, reportes y artifacts no contienen valores sensibles.
7. **Cuentas y límite de login para k6**: se ampliará `server/scripts/sembrar-carga.js` para generar identidades de estudiante autenticables con contraseña aleatoria, hash válido, matrícula sintética ligada a los programas de demo y un TSV efímero en la carpeta de la corrida. Cada VU seleccionará una cuenta distinta y hará un login en `setup()`; k6 repartirá la cookie individual devuelta a cada VU. El limitador leerá `SIGEP_LOGIN_LIMITE`: predeterminado 10; entero positivo obligatorio; en `NODE_ENV=production` el valor efectivo es siempre 10 y un valor explícito distinto impide iniciar la API. Los procesos API de carga y estrés se inician con 50 y 200 respectivamente; humo, Newman y el limitador usan el predeterminado. Las pruebas Jest verifican el predeterminado 10, los valores 50 y 200 en prueba, el rechazo de valores inválidos y el rechazo de un valor distinto de 10 en producción.
8. **Escenario del limitador en cada PR**: `tests/k6/login-limitador.js` envía 11 peticiones de login desde un único contenedor k6 contra un contenedor `api` recién creado sin `SIGEP_LOGIN_LIMITE`; comprueba que los diez primeros intentos no reciben 429 y que el undécimo sí. Por su duración de segundos se ejecuta en cada pull request en un job propio.
9. **Jobs de CI**: `api-postman`, `api-k6-humo` y `api-k6-limitador` serán jobs independientes en cada PR, cada uno con proyecto Compose, base efímera, preparación de datos y contenedor API propios. El job `api-k6-bajo-demanda` solo se ejecuta por `workflow_dispatch` con selector `carga|estres`. El job `server` existente ejecuta las nuevas pruebas Jest con cobertura.
10. **Observabilidad mínima**: `server/src/middleware/observabilidad.js` exporta una función que recibe la aplicación y un registro de `prom-client` propio (no el global, para aislar pruebas). En `res.on("finish")` calcula la duración con `process.hrtime.bigint()`, obtiene el patrón de ruta como `req.baseUrl + req.route.path` o el valor fijo `no_encontrada` cuando no hubo coincidencia, y:
    - escribe en la salida estándar una línea JSON `{ "nivel": "info", "evento": "peticion", "metodo", "ruta", "estado", "duracionMs", "fecha" }` sin query string, parámetros concretos, cuerpo, cabeceras, cookies, tokens, IP ni identificadores de usuario;
    - incrementa `sigep_http_peticiones_total{metodo,ruta,estado}`;
    - observa `sigep_http_duracion_segundos{metodo,ruta}` con cubetas `0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5` (incluye 0,5 s para contrastar con el umbral p95 de k6).
    `collectDefaultMetrics({ register, prefix: "sigep_" })` agrega las métricas del proceso. `GET /metrics` se monta fuera de `/api`, responde con `register.contentType` y `Cache-Control: no-store`, no se mide a sí misma y devuelve 500 sin detalles si la serialización falla. El log de errores existente en `index.js` se mantiene sin cambios.
11. **Fuera de alcance**: no se agregan Prometheus, Grafana, dashboards, alertas ni almacenamiento de métricas; su spec futura solo recolectará `/metrics` sin cambiar nombres ni etiquetas. No se contenedorizan `client/` ni Nginx.

### Alternativas consideradas

- Newman global: descartado porque exige instalación global local y dificulta reproducir versión; `npx` fija versión por invocación.
- Postman Cloud/workspace: descartado por dependencia de cuenta, credenciales y servicio alojado, y porque contradice la especificación.
- Mantener contraseñas no autenticables en `sembrar-carga.js`: descartado porque el perfil de solicitudes requiere sesiones reales y cookies independientes por VU.
- Compartir una única base entre Newman y k6: descartado porque jobs concurrentes podrían contaminar datos y carreras de solicitudes.
- Colección manual sin comparación con OpenAPI: descartada porque podría quedar obsoleta si cambia el contrato.
- Ejecutar la API en el runner sin contenedor: descartado porque no cumple la ejecución local con Docker exigida por la constitución y difiere del entorno de despliegue.
- Acceder desde contenedores a la API del equipo con `host.docker.internal`: descartado; la red de Compose es igual en Windows, Linux y CI.
- Ejecutar siembra dentro del contenedor `api`: descartado porque el TSV debe quedar en la carpeta de corrida del equipo y los montajes con otro UID fallan en runners Linux.
- Biblioteca de logs (`pino`, `winston`) o `morgan`: descartadas para no añadir dependencias; una línea JSON por petición cubre el requisito.
- Diferir la observabilidad a la spec de Prometheus y Grafana: descartado; la constitución exige que la API emita métricas y logs, y esa spec solo debe recolectar.
- Etiquetar métricas con la URL concreta: descartado por cardinalidad ilimitada y riesgo de exponer identificadores.

## Fase 1: diseño

### Modelo de datos y artefactos

Ver [data-model.md](data-model.md). No se modifica el esquema PostgreSQL de producción: los datos son filas de prueba sembradas por ejecución y se eliminan al destruir `sigep_test`. Las métricas viven en memoria del proceso API.

### Contratos de herramientas

Ver [contracts/ejecucion-cli.md](contracts/ejecucion-cli.md) para comandos locales/CI, archivos versionados frente a generados, perfiles k6, resultados y reglas de limpieza. Las operaciones HTTP se cotejan con `server/openapi.json`.

### Guía de ejecución

Ver [quickstart.md](quickstart.md). Documenta preparación Docker de `postgres` y `api`, Newman y k6 en contenedores, comprobación de logs y `/metrics`, resultados y eliminación del entorno.

### Estructura de proyecto

```text
tests/
├── postman/
│   ├── coleccion-api.json             # JSON versionado generado desde OpenAPI
│   ├── entornos/
│   │   ├── local.json                 # URL http://127.0.0.1:8000, sin credenciales
│   │   └── ci.json                    # URL http://api:8000 (red de Compose), sin credenciales
│   ├── generar-coleccion.js
│   └── generar-entorno.js             # Resultado solo en .sigep-local/pruebas-api/<RUN_ID>/
└── k6/
    ├── api.js                         # Flujos de catálogo y solicitudes
    ├── login-limitador.js             # Escenario separado del límite 429 (cada PR)
    └── perfiles.js                    # Humo, carga y estrés

server/
├── Dockerfile                         # Imagen de la API (Node.js 24 fijado, usuario no root)
├── .dockerignore                      # Excluye secretos, .sigep-local, uploads y node_modules
├── docker-compose.test.yml            # Servicios postgres (sigep_test) y api
├── openapi.json                       # Añade GET /metrics como operación de servicio
├── scripts/
│   ├── sembrar-demo.js                # SIGEP_CUENTAS_ACADEMICAS_PATH restringida a .sigep-local
│   ├── sembrar-demo.test.js
│   └── sembrar-carga.js               # Cuentas de carga aleatorias y vínculos sintéticos
├── src/
│   ├── identidad.js                   # SIGEP_LOGIN_LIMITE
│   ├── index.js                       # Monta observabilidad y /metrics
│   └── middleware/
│       ├── observabilidad.js          # Logs JSON por petición y métricas prom-client
│       └── observabilidad.test.js
└── .sigep-local/pruebas-api/<RUN_ID>/ # TSV/entorno temporales ignorados por Git

docs/04-modelo-c4/                     # Contenedor api y componente de observabilidad
.github/workflows/ci.yml               # Jobs api-postman, api-k6-humo, api-k6-limitador y bajo demanda
```

**Decisión de estructura**: las herramientas y recursos de prueba se mantienen fuera de `server/src`; los cambios de servidor se limitan a configurar el límite de login con protección de producción, añadir el middleware de observabilidad y `/metrics`, empaquetar la API en Docker y preparar datos sintéticos, sin cambiar reglas de los controladores.

## Revisión de conformidad constitucional posterior al diseño

- [x] La especificación, colección y perfiles permanecen trazables al OpenAPI y a los endpoints existentes; `/metrics` queda documentado en OpenAPI.
- [x] Herramientas sin costo ni servicios alojados de pago; los contenedores usan imágenes fijadas y descargables.
- [x] La API, la base y las herramientas de prueba se ejecutan localmente con Docker; la nube solo automatiza ese flujo en runners efímeros.
- [x] Los secretos son credenciales aleatorias temporales y no se versionan ni se copian a la imagen; los entornos JSON versionados solo llevan nombres/valores públicos.
- [x] Imagen API, salud de PostgreSQL y API, sincronización OpenAPI, Newman, humo k6 y limitador tienen verificaciones automatizadas en Actions; las pruebas Jest de observabilidad corren en el job `server`.
- [x] La API emite logs estructurados y métricas propias; k6 aporta además las métricas del cliente. No hay excepción de observabilidad.
- [x] `prom-client` es la única dependencia nueva y está justificada en este plan.
- [x] Los documentos C4 de contenedores y componentes se actualizan antes de implementar.
- [x] No hay migración de datos institucionales ni cambio del esquema de producción; la verificación combina Jest con cobertura y pruebas de contrato/HTTP/rendimiento nuevas.

## Seguimiento de complejidad

| Área | Motivo | Decisión de menor complejidad |
|---|---|---|
| Generación de colección | Evitar deriva frente al OpenAPI | Generador pequeño que mapea operaciones seleccionadas y validador de rutas/métodos; no se añade Postman Cloud. |
| Identidades para carga | Login limita 10 intentos por IP y cada VU requiere cookie | `SIGEP_LOGIN_LIMITE` eleva el límite a 50/200 solo en el contenedor API de carga/estrés y cada VU conserva una cuenta y cookie únicas; prueba del límite aislada con el predeterminado 10. |
| Entornos efímeros | Los jobs pueden correr en paralelo | Proyecto Compose, PostgreSQL y API propios por job; limpieza en condición `always()`. |
| Contenedores | La constitución exige ejecución local con Docker | Un único `Dockerfile` para la API y un servicio `api` en el Compose de pruebas existente; Newman y k6 usan imágenes públicas sin construir imágenes propias. |
| Observabilidad | La constitución exige métricas y logs en la API | Un middleware con `prom-client` y `console`/`stdout`; sin Prometheus, Grafana ni bibliotecas de logs. |
