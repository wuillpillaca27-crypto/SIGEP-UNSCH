# Investigación: Pruebas de API de SIGEP

**Fecha**: 2026-11-29  
**Alcance**: decisiones de generación/ejecución de colección API, perfiles k6, contenedorización de la API y observabilidad mínima sobre PostgreSQL efímero, sin cambiar reglas de negocio.

## Newman y colección local

- **Decisión**: ejecutar JSON de colección versionada con Newman mediante `npx --yes newman@6.2.3`, sin instalación global, dentro de un contenedor `node:24-alpine` fijado por digest y conectado a la red de Compose (`http://api:8000`), igual en local y en CI. La ejecución con `npx` en el equipo contra `http://127.0.0.1:8000` queda como alternativa local.
- **Razón**: Newman ejecuta colecciones exportadas y acepta un environment JSON; el código de salida permite convertir aserciones fallidas en fallo de CI. Un archivo exportado se ejecuta localmente sin Postman API ni workspace.
- **Alternativas consideradas**: instalación global (estado global difícil de reproducir), colección alojada (requiere servicio/credencial) y Postman CLI (no satisface la decisión expresa de usar Newman).
- **Referencia primaria**: [Postman, instalación y ejecución de Newman](https://learning.postman.com/docs/collections/using-newman-cli/installing-running-newman) y [opciones de Newman](https://learning.postman.com/docs/collections/using-newman-cli/newman-options).

## k6, perfiles y umbrales

- **Decisión**: mantener escenarios en JavaScript y ejecutar k6 en el contenedor oficial `grafana/k6` fijado, conectado a la red de Compose, en local y CI; el binario local queda como alternativa. Definir carga VU/duración y umbrales en el propio script para que local y CI midan lo mismo. Desactivar el reporte de uso con `K6_NO_USAGE_REPORT=true`.
- **Razón**: k6 permite escenarios configurados y umbrales que determinan código de salida; histogramas y checks se reportan localmente. La métrica de duración `http_req_duration` puede evaluar p95, y `http_req_failed` la tasa de solicitudes fallidas. El proyecto configura umbral estricto en humo/carga; estrés mantiene cálculos/reportes sin threshold bloqueante.
- **Alternativas consideradas**: medir solo con cronómetro o enviar datos a Grafana Cloud (sin agregación comparable y/o dependencia alojada); ambos perfiles se excluyen.
- **Referencia primaria**: [Grafana k6, escenarios](https://grafana.com/docs/k6/latest/using-k6/scenarios/), [umbrales](https://grafana.com/docs/k6/latest/using-k6/thresholds/) y [opciones de k6](https://grafana.com/docs/k6/latest/using-k6/k6-options/reference/).

## OpenAPI y actualización de la colección

- **Hallazgo del repositorio**: `server/src/index.js` monta Swagger UI en `/api-docs` usando `server/openapi.json`. Este JSON versionado es por tanto la fuente local reproducible. La interfaz `/api-docs` es una UI, no el JSON bruto; el generador debe leer la fuente del mismo UI y comprobar que las rutas/métodos se documentan en ella.
- **Decisión**: generar operaciones del alcance funcional (login, catálogo, solicitudes y errores asociados) a `tests/postman/coleccion-api.json`; conservar únicamente variables públicas en los dos environments versionados. La validación CI compara cada método/ruta de la colección con OpenAPI y falla si hay divergencia.
- **Alternativas consideradas**: descargar el Swagger UI HTML y analizarlo (frágil e innecesario) o mantener duplicado manual el contrato (deriva silenciosa).

## PostgreSQL efímero y siembra

- **Hallazgo del repositorio**: `server/docker-compose.test.yml` ya define PostgreSQL 18.7, base y usuario `sigep_test`, puerto local `55432` y healthcheck `pg_isready`. `server/scripts/sembrar-demo.js` admite solo base local con `NODE_ENV=development` y escribe credenciales aleatorias en `server/.sigep-local/cuentas-academicas.tsv`. En cambio, `server/scripts/sembrar-carga.js` actual crea registros con hash no autenticable y sin relaciones de estudiante; no puede abastecer el login de VU ni creación de solicitudes.
- **Decisión**: cada ejecución levanta y destruye su propio proyecto Compose. Ejecuta init y demo desde el equipo o runner contra el puerto publicado `55432`; la colección usa cuentas demo del TSV. Adaptar `sembrar-demo.js` para admitir `SIGEP_CUENTAS_ACADEMICAS_PATH` y `sembrar-carga.js` para admitir `SIGEP_CUENTAS_CARGA_PATH`, ambas resueltas con la ruta real y rechazadas si quedan fuera de `server/.sigep-local/`; conservar la ruta predeterminada de demo para otros usos. Newman/k6 guardan todo bajo `server/.sigep-local/pruebas-api/<RUN_ID>/`, sin sobrescribir el archivo de otra sesión. Para k6, ampliar la siembra de carga con un número limitado de cuentas autenticables, hash bcrypt aleatorio y vínculo a programa existente, y guardar sus credenciales en TSV efímero. El generador crea environment Newman/variables k6 temporales, elimina solo la carpeta de esa ejecución y nunca imprime contraseñas.
- **Alternativa considerada**: reutilizar la base de Jest del workflow (no está creada por Compose y comparte el ciclo de vida de otro job), o guardar contraseñas fijas (secreto versionado/prohibido).

## Jobs de GitHub Actions

- **Decisión**: jobs separados en cada PR para Newman (`api-postman`), k6 humo (`api-k6-humo`) y el escenario del limitador (`api-k6-limitador`), cada uno con proyecto Compose, PostgreSQL y contenedor `api` efímeros propios. El escenario del limitador se incluye en cada PR porque solo envía 11 peticiones y dura segundos. El job manual de carga/estrés (`workflow_dispatch`) estará separado de los checks de PR. Limpiar Compose, TSV y entornos aunque falle un paso.
- **Razón**: GitHub Actions permite definir dependencias y servicios por job; separación proporciona aislamiento y resultados visibles por herramienta.
- **Referencia primaria**: [GitHub Actions, contenedores PostgreSQL de servicio](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers) y [contenedores de servicio](https://docs.github.com/en/actions/tutorials/use-containerized-services/use-service-containers).

## Contenedor de la API

- **Hallazgo del repositorio**: `server/docker-compose.test.yml` solo define `postgres`; la API se iniciaba como proceso del equipo o runner. `server/src/index.js` escucha en `HOST`/`PORT`, exige `DATABASE_URL` PostgreSQL y verifica `/api/salud` contra la base. No existe `Dockerfile` en `server/`.
- **Decisión**: crear `server/Dockerfile` de dos etapas sobre `node:24-alpine` fijada por digest (construcción con `npm ci` y `prisma generate`; imagen final con dependencias de producción y usuario `node`) y `server/.dockerignore` que excluya secretos, `.sigep-local/`, `uploads/` y `node_modules/`. Añadir el servicio `api` al Compose de pruebas con `depends_on` en condición `service_healthy` de `postgres`, healthcheck sobre `/api/salud`, puerto publicado solo en `127.0.0.1`, `SIGEP_JWT_SECRET` obligatorio generado por la corrida y `SIGEP_LOGIN_LIMITE` transmitido solo si la corrida lo define. Newman y k6 se conectan por la red de Compose, lo que evita `host.docker.internal` y diferencias entre Windows, Linux y CI.
- **Alternativas consideradas**: API como proceso del runner (no cumple la ejecución local con Docker de la constitución), siembra dentro del contenedor (problemas de UID al escribir el TSV montado) y contenedorizar también `client/` y Nginx (fuera del alcance de esta spec).
- **Referencia primaria**: [Docker Compose, orden de inicio con `depends_on`](https://docs.docker.com/compose/how-tos/startup-order/) y [healthcheck en Compose](https://docs.docker.com/reference/compose-file/services/#healthcheck).

## Observabilidad mínima de la API

- **Hallazgo**: el servidor registra inicio y errores en `server/src/index.js` con `console`, pero no emite logs por petición ni métricas. La constitución exige que la API emita métricas y logs.
- **Decisión**: añadir `server/src/middleware/observabilidad.js` con un log JSON por petición (método, patrón de ruta, estado, duración en ms) escrito en la salida estándar y un endpoint `GET /metrics` con `prom-client`: histograma `sigep_http_duracion_segundos{metodo,ruta}`, contador `sigep_http_peticiones_total{metodo,ruta,estado}` y métricas por defecto del proceso con prefijo `sigep_`. Las etiquetas usan el patrón de ruta de Express (`req.baseUrl + req.route.path`) o `no_encontrada`, para acotar la cardinalidad y no exponer identificadores. Los logs omiten query string, parámetros, cuerpo, cabeceras, cookies, tokens e IP. Pruebas Jest con un registro aislado verifican campos, ausencia de datos sensibles, etiquetas y formato.
- **Razón de `prom-client`**: es la biblioteca de código abierto de referencia para el formato de exposición de Prometheus en Node.js, incluye métricas por defecto del proceso y evita mantener un serializador propio. Es la única dependencia nueva.
- **Fuera de alcance**: Prometheus, Grafana, dashboards, alertas y almacenamiento de métricas pasan a una spec propia que solo recolectará `/metrics` sin modificar nombres ni etiquetas.
- **Alternativas consideradas**: diferir toda la observabilidad a la spec de Prometheus y Grafana (incumple la constitución en esta entrega), `pino`/`winston`/`morgan` (dependencias innecesarias para una línea JSON) y etiquetar con la URL concreta (cardinalidad ilimitada y riesgo de datos personales).
- **Referencia primaria**: [prom-client](https://github.com/siimon/prom-client) y [formatos de exposición de Prometheus](https://prometheus.io/docs/instrumenting/exposition_formats/).

## Configuración del limitador y preparación de VU

- **Hallazgo de código**: `server/src/identidad.js` cuenta intentos por `req.ip`, permite actualmente diez y reinicia la ventana tras 60 segundos. En un runner único, todos los logins de preparación proceden de la misma IP.
- **Decisión**: hacer configurable el umbral con `SIGEP_LOGIN_LIMITE`, cuyo predeterminado seguirá en 10 y que debe ser entero positivo. En `NODE_ENV=production` el valor efectivo es siempre 10: un valor explícito distinto impide iniciar la API; no se permitirá elevarlo. En entornos de prueba, el contenedor `api` del perfil carga usará 50 y el de estrés 200, con cuentas de k6 distintas y un único login por VU durante `setup()`; humo, Newman y el limitador usan el predeterminado.
- **Escenario del limitador**: ejecutarlo en un contenedor `api` recién creado sin variable, conservando el valor 10; comprobar diez intentos permitidos por IP (la del contenedor k6) y HTTP 429 en el undécimo. Mantener este escenario separado del perfil que eleva el límite y ejecutarlo en cada pull request por su corta duración (11 peticiones).
- **Alternativas consideradas**: esperar ventanas de 60 segundos entre lotes (añade aproximadamente 19 minutos a 200 VU) o fabricar cookies sin login (omite autenticación real). La variable de entorno es determinista y solo se eleva en proceso de pruebas local/efímero.
- **Referencias primarias**: [ciclo de vida k6](https://grafana.com/docs/k6/latest/using-k6/test-lifecycle/) documenta la función `setup()` previa a los VU; el umbral del limitador y su entorno restringido se verifican con pruebas del servidor.

## Seguridad de datos y limpieza

- Los environments JSON versionados contendrán solo URL de ejemplo/variables; los valores de correo/contraseña, cookies y tokens viven en memoria o en archivos bajo `server/.sigep-local/pruebas-api/<RUN_ID>/` y se eliminan al finalizar. `.dockerignore` impide que lleguen a la imagen de la API.
- CI no usa GitHub Secrets: las cuentas de prueba y `SIGEP_JWT_SECRET` se generan por ejecución. La URI solo contiene credenciales de prueba locales y no se imprime; errores del generador deben redactar el valor de `DATABASE_URL`.
- La base se crea vacía para cada job, recibe migraciones/seeds y se destruye mediante `docker compose down --volumes --remove-orphans`; nunca se apunta a datos institucionales.
