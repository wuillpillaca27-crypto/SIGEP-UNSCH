# Modelo de datos: Pruebas de API de SIGEP

## Datos de ejecución

El diseño no agrega modelos ni migraciones de producción. Cada corrida parte de una base PostgreSQL `sigep_test` vacía, aplica el historial Prisma y carga registros sintéticos con los scripts existentes/adaptados. Toda la base desaparece al terminar. Los registros de petición se escriben en la salida estándar del contenedor `api` y las métricas viven en memoria del proceso; ninguno se guarda en tablas de negocio.

## Campos con restricciones

| Entidad.campo | Restricción canónica |
|---|---|
| `CuentaDemostracion.dni` | DNI sintético del rango `990080xx`, reservado para estas pruebas. |
| `CuentaDemostracion.correo` | Dirección sintética con dominio `.test`. |
| `CuentaDemostracion.contraseña` | Aleatoria, efímera y nunca impresa ni versionada. |
| `CuentaCarga.dni` | DNI sintético distinto de los de demostración y de cualquier dato real. |
| `CuentaCarga.correo` | Dirección única por corrida y usuario virtual, con dominio `.test`. |
| `CuentaCarga.contraseña` | Aleatoria; se conserva en TSV efímero y la base contiene solo su hash bcrypt. |
| `CuentaCarga.programaId` | Debe referir a un programa sintético ya sembrado, con vínculo de estudiante apto para el trámite probado. |
| `CarpetaCorrida.ruta` | `server/.sigep-local/pruebas-api/<RUN_ID>/`; cualquier ruta configurada que resuelva fuera de `server/.sigep-local/` se rechaza. |
| `CarpetaCorrida.runId` | Identificador aleatorio o derivado de `github.run_id`, `github.run_attempt` y el job; solo caracteres `[A-Za-z0-9_-]`. |
| `SesionK6.usuarioVirtual` | Cada VU recibe una cuenta distinta durante el perfil. |
| `SesionK6.cookie` | Cookie propia devuelta por el login de esa cuenta; se reutiliza en sus solicitudes. |
| `ConfiguracionLimitador.limite` | `SIGEP_LOGIN_LIMITE`: entero positivo; predeterminado 10 sin variable; 50 en carga y 200 en estrés en el contenedor de prueba; humo, Newman y limitador usan el predeterminado. |
| `ConfiguracionLimitador.entorno` | En `production` el valor efectivo es siempre 10; un valor explícito distinto impide iniciar la API. |
| `RegistroPeticion.metodo` | Método HTTP en mayúsculas. |
| `RegistroPeticion.ruta` | Patrón de ruta de Express (`/api/solicitudes/:id`), nunca la URL concreta ni la query string; `no_encontrada` si no hubo coincidencia. |
| `RegistroPeticion.estado` | Código HTTP de la respuesta enviada. |
| `RegistroPeticion.duracionMs` | Número de milisegundos desde la recepción hasta el evento `finish` de la respuesta. |
| `RegistroPeticion.excluidos` | Nunca incluye query string, valores de parámetros, cuerpo, cabeceras, cookies, tokens, contraseñas, IP, correo, DNI ni identificadores de usuario. |
| `MetricaApi.peticiones` | Contador `sigep_http_peticiones_total` con etiquetas `metodo`, `ruta`, `estado`. |
| `MetricaApi.latencia` | Histograma `sigep_http_duracion_segundos` con etiquetas `metodo`, `ruta` y cubetas `0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5`. |
| `MetricaApi.proceso` | Métricas por defecto de `prom-client` con prefijo `sigep_`. |
| `MetricaApi.exclusiones` | Las peticiones a `/metrics` no se cuentan; las etiquetas no usan valores concretos de URL ni datos personales. |

| Entidad de prueba | Campos/atributos relevantes | Relaciones y reglas | Persistencia |
|---|---|---|---|
| Cuenta de demostración | clave semántica, rol, DNI `990080xx`, correo `.test`, contraseña aleatoria | Las cuentas de estudiante pertenecen a programa(s); administrador/operador respaldan respuestas 403 y administración. | Datos en PostgreSQL por ejecución; TSV exclusivo en la carpeta de la corrida indicada por `SIGEP_CUENTAS_ACADEMICAS_PATH`. Sin variable, `db:seed:demo` conserva su ruta predeterminada. |
| Cuenta de carga | id de corrida, ordinal de VU, nombre, DNI sintético, correo único `.test`, hash bcrypt, contraseña aleatoria | Una cuenta distinta por VU; estudiante enlazado a programa y con acceso al tipo de solicitud de su perfil. Cuenta no se comparte entre usuarios virtuales. | PostgreSQL por job; TSV temporal en la carpeta de la corrida indicada por `SIGEP_CUENTAS_CARGA_PATH`; borrar solo esa carpeta. |
| Carpeta de corrida | `RUN_ID`, TSV de demostración, TSV de carga, `newman-entorno.json` | Una carpeta por ejecución; los contenedores de Newman y k6 la montan en solo lectura. | Ignorada por Git y por `.dockerignore`; permisos de usuario; eliminada al terminar. |
| Servicio API de prueba | imagen de `server/Dockerfile`, `DATABASE_URL` interno, `SIGEP_JWT_SECRET` de la corrida, `SIGEP_LOGIN_LIMITE` opcional | Depende de `postgres` sano; healthcheck en `/api/salud`; se recrea entre perfiles para reiniciar el limitador. | Contenedor efímero del proyecto Compose; documentos en `tmpfs`. |
| Programa de demostración | id Prisma, nombre, tipo (grado/certificación), facultad, activo | Seed demo crea los programas/tipos que la API publica y sus requisitos; solicitudes hacen referencia a un programa habilitado. | Solo PostgreSQL efímero. |
| Solicitud funcional | id/código generado por API, tipo de trámite, programa, estudiante, estado, fecha | Se crea autenticado como titular; seguimiento consulta el estado con la misma cookie. Verificaciones de titularidad/respuesta 403 se hacen con cuenta distinta o endpoint del contrato que aplique. | PostgreSQL efímero; se aísla por usuario o se limpia entre ejecuciones. |
| Colección Postman | nombre/versión, operaciones (método/ruta), variables, scripts de pre/post respuesta, aserciones | Cada operación incluida debe existir en `server/openapi.json`; flujos encadenan login-cookie, catálogo, alta/seguimiento. Casos de error deben usar operaciones documentadas. `GET /metrics` no se incluye. | `tests/postman/coleccion-api.json`, versionado sin secretos. |
| Environment Postman | URL base y variables requeridas por colección | Plantillas `local.json` (`http://127.0.0.1:8000`) y `ci.json` (`http://api:8000`) solo tienen valores públicos. Un generador resuelve las cuentas desde TSV al inicio de ejecución. | JSON generado solo en la carpeta de la corrida, no versionado y eliminado al terminar. |
| Perfil k6 | etiqueta (`humo`, `carga`, `estres`, `login-limitador`), VUs, etapas, endpoints, umbrales | Humo/carga bloquean por p95 >= 500 ms o errores >= 1 %. Estrés conserva resultados y advierte sin bloquear. Login-limitador, separado y en cada PR, envía 11 peticiones y exige 429 en la undécima. | Scripts versionados bajo `tests/k6/`; resultados locales o artifacts sanitizados en CI. |
| Registro de petición | `nivel`, `evento`, `metodo`, `ruta`, `estado`, `duracionMs`, `fecha` | Una línea JSON por petición atendida; campos según `RegistroPeticion.*`. | Salida estándar del proceso; en Docker, `docker compose logs api`. |
| Métrica API | método, patrón de ruta, estado HTTP, contador y duración agregada, métricas de proceso | Etiquetas de cardinalidad acotada según `MetricaApi.*`. | Memoria de proceso expuesta en `GET /metrics`; se pierde al recrear el contenedor. |

## Transiciones de una ejecución

1. **Vacía → preparada**: se genera `RUN_ID`, inicia `postgres` y queda sano, se migra el schema, se ejecuta `db:seed:demo` (y `db:seed:load` si el perfil lo requiere) y se producen los TSV efímeros en la carpeta de la corrida.
2. **Preparada → API disponible**: se construye e inicia el contenedor `api` con `SIGEP_JWT_SECRET` de la corrida, `SIGEP_LOGIN_LIMITE` solo si el perfil lo requiere y documentos en `tmpfs`; queda sano en `/api/salud`.
3. **API disponible → probada**: Newman o k6, en contenedores sobre la red de Compose, ejecutan el flujo funcional o distribuyen sesiones entre VU; cada VU mantiene cookie propia. La API registra cada petición y actualiza sus métricas.
4. **Probada → reportada**: se registra código de salida, endpoints, aserciones, p95 y tasa de errores; se pueden consultar `/metrics` y los logs del contenedor; no se exporta environment ni se imprime credencial/token/cookie.
5. **Reportada → destruida**: se ejecuta `docker compose down --volumes --remove-orphans` y se elimina la carpeta de la corrida.

## Validaciones

- El script de generación de colección falla si OpenAPI no es JSON válido o una operación seleccionada no aparece con ese método y ruta.
- El TSV debe incluir suficientes cuentas para VU más sesiones administrativas; IDs/DNI/correos no colisionan con las cuentas demo.
- La siembra de demostración y la de carga fallan cerradas si la ruta de credenciales resuelve fuera de `server/.sigep-local/`.
- La siembra de carga falla cerrada si la URL no es PostgreSQL local de pruebas, NODE_ENV no es development, no hay programas de demo disponibles o el conteo solicitado supera el máximo establecido.
- Cada cookie y cuenta de carga se entrega exclusivamente al VU asignado; `setup()` hace como máximo un login por cuenta.
- El escenario de limitador comparte IP deliberadamente, envía diez intentos aceptados y verifica 429 en el undécimo; no corre junto con los perfiles principales.
- La API no inicia si `SIGEP_LOGIN_LIMITE` no es entero positivo o si en producción es distinto de 10.
- Los archivos temporales tienen permisos de usuario y no son elegibles para `git add` ni para el contexto de construcción Docker; la limpieza corre también ante error o cancelación normal del proceso.
- El registro de petición y las métricas no incluyen valores sensibles; las rutas parametrizadas usan el patrón de ruta, nunca el ID concreto.
