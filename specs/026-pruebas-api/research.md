# Investigación: Pruebas de API de SIGEP

**Fecha**: 2026-11-29  
**Alcance**: decisiones de generación/ejecución de colección API y perfiles k6 sobre PostgreSQL efímero, sin cambiar reglas de negocio.

## Newman y colección local

- **Decisión**: ejecutar JSON de colección versionada con Newman mediante `npx` y versión fijada, sin instalación global. Docker será una opción de ejecución equivalente para equipos sin Node/Newman local.
- **Razón**: Newman ejecuta colecciones exportadas y acepta un environment JSON; el código de salida permite convertir aserciones fallidas en fallo de CI. Un archivo exportado se ejecuta localmente sin Postman API ni workspace.
- **Alternativas consideradas**: instalación global (estado global difícil de reproducir), colección alojada (requiere servicio/credencial) y Postman CLI (no satisface la decisión expresa de usar Newman).
- **Referencia primaria**: [Postman, instalación y ejecución de Newman](https://learning.postman.com/docs/collections/using-newman-cli/installing-running-newman) y [opciones de Newman](https://learning.postman.com/docs/collections/using-newman-cli/newman-options).

## k6, perfiles y umbrales

- **Decisión**: mantener escenarios en JavaScript y ejecutar k6 como CLI o contenedor oficial fijado. Definir carga VU/duración y umbrales en el propio script para que local y CI midan lo mismo. Desactivar reportes de uso si la distribución lo permite sin servicio externo.
- **Razón**: k6 permite escenarios configurados y umbrales que determinan código de salida; histogramas y checks se reportan localmente. La métrica de duración `http_req_duration` puede evaluar p95, y `http_req_failed` la tasa de solicitudes fallidas. El proyecto configura umbral estricto en humo/carga; estrés mantiene cálculos/reportes sin threshold bloqueante.
- **Alternativas consideradas**: medir solo con cronómetro o enviar datos a Grafana Cloud (sin agregación comparable y/o dependencia alojada); ambos perfiles se excluyen.
- **Referencia primaria**: [Grafana k6, escenarios](https://grafana.com/docs/k6/latest/using-k6/scenarios/), [umbrales](https://grafana.com/docs/k6/latest/using-k6/thresholds/) y [opciones de k6](https://grafana.com/docs/k6/latest/using-k6/k6-options/reference/).

## OpenAPI y actualización de la colección

- **Hallazgo del repositorio**: `server/src/index.js` monta Swagger UI en `/api-docs` usando `server/openapi.json`. Este JSON versionado es por tanto la fuente local reproducible. La interfaz `/api-docs` es una UI, no el JSON bruto; el generador debe leer la fuente del mismo UI y comprobar que las rutas/métodos se documentan en ella.
- **Decisión**: generar operaciones del alcance funcional (login, catálogo, solicitudes y errores asociados) a `tests/postman/coleccion-api.json`; conservar únicamente variables públicas en los dos environments versionados. La validación CI compara cada método/ruta de la colección con OpenAPI y falla si hay divergencia.
- **Alternativas consideradas**: descargar el Swagger UI HTML y analizarlo (frágil e innecesario) o mantener duplicado manual el contrato (deriva silenciosa).

## PostgreSQL efímero y siembra

- **Hallazgo del repositorio**: `server/docker-compose.test.yml` ya define PostgreSQL 18.7, base y usuario `sigep_test`, puerto local `55432` y healthcheck `pg_isready`. `server/scripts/sembrar-demo.js` admite solo base local con `NODE_ENV=development` y escribe credenciales aleatorias en `server/.sigep-local/cuentas-academicas.tsv`. En cambio, `server/scripts/sembrar-carga.js` actual crea registros con hash no autenticable y sin relaciones de estudiante; no puede abastecer el login de VU ni creación de solicitudes.
- **Decisión**: cada ejecución levanta y destruye su propio Compose. Ejecuta init y demo; la colección usa cuentas demo del TSV. Adaptar `sembrar-demo.js` para admitir ruta de TSV elegida dentro de `.sigep-local`; conservar su ruta predeterminada para otros usos. Newman/k6 guardan todo bajo una carpeta propia por `RUN_ID`, sin sobrescribir el archivo de otra sesión. Para k6, ampliar la siembra de carga con un número limitado de cuentas autenticables, hash bcrypt aleatorio y vínculo a programa existente, y guardar sus credenciales en TSV efímero. El generador crea environment Newman/variables k6 temporales, elimina solo la carpeta de esa ejecución y nunca imprime contraseñas.
- **Alternativa considerada**: reutilizar la base de Jest del workflow (no está creada por Compose y comparte el ciclo de vida de otro job), o guardar contraseñas fijas (secreto versionado/prohibido).

## Jobs de GitHub Actions

- **Decisión**: jobs separados para Newman y k6 humo, cada uno con PostgreSQL y API efímeros propios. El job manual de carga/estrés (`workflow_dispatch`) estará separado de los checks de PR. Limpiar Compose, TSV y entornos aunque falle un paso.
- **Razón**: GitHub Actions permite definir dependencias y servicios por job; separación proporciona aislamiento y resultados visibles por herramienta.
- **Referencia primaria**: [GitHub Actions, contenedores PostgreSQL de servicio](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers) y [contenedores de servicio](https://docs.github.com/en/actions/tutorials/use-containerized-services/use-service-containers).

## Alcance de observabilidad

- **Hallazgo**: el servidor registra inicio y errores en `server/src/index.js`, pero no se halló emisor de métricas. Esta funcionalidad necesita métricas de rendimiento de sus recorridos HTTP.
- **Decisión**: k6 medirá y reportará latencia p95, tasa de error, checks y duración de escenarios. No se implementará `/metrics`, instrumentación de API ni cambio de logs en `026-pruebas-api`.
- **Excepción constitucional justificada**: el principio de observabilidad obligatoria de la API no se considera satisfecho por las métricas de k6; estas son mediciones desde el cliente. La instrumentación de servicio se difiere explícitamente a la futura spec de Prometheus y Grafana. Esta excepción limita el alcance de la presente spec y requiere que dicha futura spec cierre el pendiente.
- **Alternativa considerada**: incluir instrumentación de servicio aquí. Se difiere para mantener esta spec enfocada en la validación funcional y de rendimiento solicitada; el trabajo no se cancela ni se sustituye por k6.

## Configuración del limitador y preparación de VU

- **Hallazgo de código**: `server/src/identidad.js` cuenta intentos por `req.ip`, permite actualmente diez y reinicia la ventana tras 60 segundos. En un runner único, todos los logins de preparación proceden de la misma IP.
- **Decisión**: hacer configurable el umbral con `SIGEP_LOGIN_LIMITE`, cuyo default seguirá en 10. En `NODE_ENV=production`, un valor explícito distinto de 10 se rechazará al iniciar o validar la configuración; no se permitirá elevarlo. En entornos de prueba, el perfil carga usará 50 y estrés 200, con cuentas de k6 distintas y un único login por VU durante `setup()`.
- **Escenario del limitador**: ejecutarlo en proceso API limpio sin variable, conservando el valor 10; comprobar diez intentos permitidos por IP y HTTP 429 en el undécimo. Mantener este escenario separado del perfil que eleva el límite.
- **Alternativas consideradas**: esperar ventanas de 60 segundos entre lotes (añade aproximadamente 19 minutos a 200 VU) o fabricar cookies sin login (omite autenticación real). La variable de entorno es determinista y solo se eleva en proceso de pruebas local/efímero.
- **Referencias primarias**: [ciclo de vida k6](https://grafana.com/docs/k6/latest/using-k6/test-lifecycle/) documenta la función `setup()` previa a los VU; el umbral del limitador y su entorno restringido se verifican con pruebas del servidor.

## Seguridad de datos y limpieza

- Los environments JSON versionados contendrán solo URL de ejemplo/variables; los valores de correo/contraseña, cookies y tokens viven en memoria o en archivos bajo `.sigep-local/` y se eliminan al finalizar.
- CI no usa GitHub Secrets: las cuentas de prueba se generan por ejecución. La URI solo contiene credenciales de prueba locales y no se imprime; errores del generador deben redactar el valor de `DATABASE_URL`.
- La base se crea vacía para cada job, recibe migraciones/seeds y se destruye mediante `docker compose down --volumes --remove-orphans`; nunca se apunta a datos institucionales.
