# Especificación de funcionalidad: Pruebas de API de SIGEP

**Rama de funcionalidad**: `026-pruebas-api`

**Creada**: 2026-11-29

**Estado**: Borrador

**Entrada**: Descripción del usuario: "Pruebas de API de SIGEP en dos niveles. (1) Funcionales con Postman: colección generada desde el OpenAPI de /api-docs y versionada en el repo como JSON, con entornos local y CI, cubriendo login, catálogo de programas, creación y seguimiento de solicitudes de grado/certificación, y casos de error (400, 401, 403, 404); ejecutada con Newman en local y en GitHub Actions en cada PR. (2) Carga con k6: escenarios de humo, carga y estrés sobre los mismos endpoints con umbrales p95 < 500 ms y error < 1%; humo en cada PR y carga completa bajo demanda. Sin dependencia de cuentas de pago ni workspaces compartidos de Postman. Escribe todo en español."

## Aclaraciones

### Sesión 2026-11-29

- P: ¿Cómo debe obtener CI las cuentas y los datos sintéticos necesarios para probar las solicitudes? → A: Usar datos efímeros por ejecución en local y CI: PostgreSQL `sigep_test` vacío por trabajo mediante `server/docker-compose.test.yml`, inicializado con `npm run db:init` y sembrado con `npm run db:seed:demo`. Un generador obtiene las cuentas del TSV de la corrida y crea en tiempo de ejecución el entorno de Newman y las variables de k6; no se guardan secretos de GitHub, contraseñas fijas ni archivos de entorno generados. Destruir la base y las credenciales al terminar. Las cuentas usan dominios `.test` y DNI `990080xx`.
- P: ¿Qué niveles de usuarios simultáneos deben recorrer los perfiles de carga y estrés de k6? → A: Humo por PR con 2 usuarios virtuales durante 30 segundos. Carga bajo demanda: rampa de 0 a 50 en 1 minuto, 5 minutos sostenidos y descenso en 1 minuto. Estrés bajo demanda: escalones de 50, 100, 150 y 200 usuarios virtuales durante 2 minutos cada uno. Carga y humo bloquean si incumplen p95 < 500 ms o errores < 1 %; estrés reporta los mismos umbrales sin bloquear. En los perfiles de API cada usuario se autentica una vez al inicio con una cuenta distinta de `scripts/sembrar-carga.js` y reutiliza su cookie. Un escenario de login separado mide el limitador y espera 429 después de diez intentos por IP.

### Ajustes posteriores al análisis (2026-11-29)

- La observabilidad mínima de la API (logs estructurados por petición y endpoint `/metrics` con `prom-client`) forma parte de esta spec; ya no se difiere. Prometheus, Grafana y los dashboards quedan para una spec propia que solo recolectará las métricas aquí expuestas.
- La API se empaqueta con un `Dockerfile` en `server/` y se ejecuta como servicio `api` de `server/docker-compose.test.yml`, dependiente de PostgreSQL sano; Newman y k6 se ejecutan en contenedores contra ese servicio en local y CI. `client/` y Nginx quedan fuera.
- El escenario del limitador de login se ejecuta en cada pull request porque es corto (11 peticiones).

## Escenarios de usuario y pruebas

### Historia de usuario 1: Ejecutar flujos funcionales de API (Prioridad: P1)

Como persona desarrolladora o revisora, quiero ejecutar una colección Postman derivada del contrato publicado en `/api-docs`, para comprobar de manera repetible los flujos principales y sus respuestas de error.

**Prioridad**: Esta cobertura comprueba que los flujos usados por estudiantes sigan funcionando tras cada cambio.

**Prueba independiente**: Con la API en su contenedor y datos sintéticos disponibles localmente, ejecutar la colección con Newman y verificar los resultados de sus solicitudes y aserciones.

**Escenarios de aceptación**:

1. **Dado** el contrato OpenAPI accesible desde `/api-docs`, **cuando** se genera o actualiza la colección, **entonces** las operaciones incluidas corresponden a métodos, rutas y parámetros descritos por ese contrato.
2. **Dado** un entorno local preparado con identidades y datos de prueba, **cuando** Newman ejecuta la colección, **entonces** puede iniciar sesión, consultar el catálogo, crear solicitudes de grado y certificación y consultar su estado.
3. **Dado** el entorno de integración continua y su configuración de pruebas, **cuando** la colección se ejecuta, **entonces** valida las respuestas correctas y los casos 400, 401, 403 y 404 sin usar credenciales reales.
4. **Dado** el servicio `api` iniciado por `server/docker-compose.test.yml` tras comprobarse sano PostgreSQL, **cuando** Newman se ejecuta en un contenedor contra ese servicio, **entonces** el resultado es el mismo en local y en CI.

### Historia de usuario 2: Detectar regresiones de rendimiento y del limitador en cada PR (Prioridad: P1)

Como persona revisora, quiero que un escenario de humo de k6 ejercite los mismos endpoints principales y que el escenario del limitador de login se compruebe en cada solicitud de cambios, para detectar fallos básicos, degradaciones de rendimiento y regresiones de protección antes de integrar los cambios.

**Prioridad**: Proporciona una señal rápida y automática sobre la salud de la API modificada.

**Prueba independiente**: Ejecutar el perfil de humo y el escenario del limitador contra la API de prueba y verificar que se recorren los endpoints funcionales seleccionados, se producen métricas, se aplican los umbrales acordados y se obtiene el 429 esperado.

**Escenarios de aceptación**:

1. **Dado** un pull request y un servicio de prueba disponible, **cuando** inicia su verificación, **entonces** el perfil de humo de k6 ejecuta los mismos endpoints funcionales de catálogo y solicitudes con 2 usuarios virtuales durante 30 segundos, usando una cookie por usuario autenticado al inicio.
2. **Dado** que termina el perfil de humo, **cuando** se evalúan las métricas, **entonces** la ejecución comprueba p95 menor que 500 ms y tasa de errores menor que 1 % y falla si cualquiera de los umbrales no se cumple.
3. **Dado** un pull request y un proceso API limpio sin `SIGEP_LOGIN_LIMITE` definido, **cuando** se ejecuta el escenario separado del limitador (11 peticiones de login desde una misma IP), **entonces** los diez primeros intentos no reciben 429, el undécimo recibe HTTP 429 y la verificación falla si no ocurre así.

### Historia de usuario 3: Medir carga y estrés bajo demanda (Prioridad: P2)

Como responsable de calidad, quiero ejecutar perfiles completos de carga y estrés sobre los mismos endpoints, para conocer su comportamiento bajo concurrencia sin ralentizar cada pull request.

**Prioridad**: Las mediciones más prolongadas aportan información de capacidad y estabilidad cuando el equipo decide solicitarlas.

**Prueba independiente**: Ejecutar bajo demanda los perfiles de carga y estrés contra un entorno aislado con datos sintéticos y revisar sus resultados y umbrales.

**Escenarios de aceptación**:

1. **Dado** que se solicita una medición completa, **cuando** se ejecuta la carga, **entonces** recorre los endpoints de catálogo y solicitudes con una rampa de 0 a 50 usuarios virtuales en 1 minuto, 5 minutos sostenidos y un descenso de 1 minuto.
2. **Dado** que se solicita una medición completa, **cuando** se ejecuta el estrés, **entonces** recorre los mismos endpoints en escalones de 50, 100, 150 y 200 usuarios virtuales durante 2 minutos cada uno.
3. **Dado** que termina carga o estrés, **cuando** se procesan los resultados, **entonces** se informan p95 y tasa de errores; incumplir p95 < 500 ms o errores < 1 % falla la carga, mientras que en estrés esos umbrales se reportan sin bloquear.
4. **Dado** un umbral incumplido o una ejecución interrumpida, **cuando** se presenta el resultado, **entonces** se identifica claramente el perfil y su estado y no se declara aprobada una ejecución incompleta.
5. **Dado** el perfil de carga o de estrés, **cuando** se inicia su proceso API de prueba, **entonces** usa `SIGEP_LOGIN_LIMITE=50` en carga y `SIGEP_LOGIN_LIMITE=200` en estrés, de modo que cada usuario virtual pueda autenticarse una vez durante la preparación sin activar el limitador.

### Historia de usuario 4: Observar la operación de la API (Prioridad: P2)

Como persona responsable de operación, quiero que la API emita un log estructurado por petición y exponga métricas en `/metrics`, para poder diagnosticar su comportamiento durante las pruebas y que una spec posterior pueda recolectar esas métricas sin modificar la API.

**Prioridad**: La constitución exige que la API sea observable; esta historia es requisito para cerrar la spec aunque no bloquee el MVP funcional.

**Prueba independiente**: Ejecutar las pruebas Jest de observabilidad y, con el servicio `api` en Docker, consultar `/metrics` y revisar los logs del contenedor después de una corrida de Newman o k6.

**Escenarios de aceptación**:

1. **Dado** una petición cualquiera a la API, **cuando** termina su respuesta, **entonces** se emite una única línea JSON con método, patrón de ruta, estado HTTP y duración en milisegundos, sin query string, identificadores concretos, cuerpo, cabeceras, cookies, tokens, IP, correo, DNI ni otros datos personales o secretos.
2. **Dado** que la API atendió peticiones, **cuando** se consulta `GET /metrics`, **entonces** responde en formato de exposición de Prometheus con la latencia por ruta, el conteo de peticiones por estado y las métricas por defecto del proceso Node.js.
3. **Dado** rutas con parámetros o rutas inexistentes, **cuando** se registran sus métricas, **entonces** las etiquetas usan el patrón de ruta o un valor fijo para rutas no encontradas, nunca el valor concreto de la URL.

### Casos límite

- Si el contrato OpenAPI no está disponible o no se puede interpretar, la generación o sincronización de la colección debe fallar e indicar el motivo; no debe sustituirse silenciosamente por una colección manual desactualizada.
- Si la cuenta sintética o los datos necesarios no están preparados, la ejecución debe indicar la precondición faltante y no recurrir a cuentas institucionales o de producción.
- Si la creación repetida de solicitudes produce duplicados o estado compartido, los datos de prueba deben aislarse o reiniciarse para cada ejecución.
- Si el servidor rechaza un escenario antes de producir métricas suficientes, el resultado debe señalarlo como incompleto y conservar la causa observable.
- Si una ruta del contrato cambia, la colección y los perfiles de carga deben actualizarse a partir del contrato y mantener trazabilidad entre sus solicitudes.
- Si se incumple un umbral de humo o carga, la ejecución debe fallar; en estrés el umbral se informa sin bloquear. Un perfil incompleto nunca debe presentarse como aprobado.
- Si la preparación de sesiones supera el límite de intentos de login por IP, la prueba no debe contar la preparación como un fallo del perfil de negocio; el método de preparación debe respetar el escenario separado que verifica el limitador.
- Si `SIGEP_LOGIN_LIMITE` no es un entero positivo, la API no debe iniciar. Si en `NODE_ENV=production` se define con un valor distinto de 10, la API no debe iniciar; nunca se aplica en producción un límite distinto de 10.
- Si la ruta de credenciales configurada para la corrida sale de `server/.sigep-local/` (ruta absoluta externa, `..` o enlace que resuelva fuera), la siembra o el generador deben fallar sin escribir ni leer el archivo.
- Si PostgreSQL no llega a estado sano o el servicio `api` no supera su verificación de salud, la corrida debe fallar antes de ejecutar Newman o k6 e informar qué servicio no quedó disponible.
- Si `/metrics` falla al serializar las métricas, debe responder un error sin afectar el resto de rutas de la API.

## Requisitos

### Requisitos funcionales

- **RF-001**: La solución DEBE incluir en el repositorio una colección Postman en formato JSON generada a partir del contrato OpenAPI servido o referenciado desde `/api-docs`.
- **RF-002**: La colección DEBE cubrir inicio de sesión; consulta del catálogo de programas; creación y seguimiento de solicitudes de grado; y creación y seguimiento de solicitudes de certificación.
- **RF-003**: La colección DEBE incluir casos que validen respuestas HTTP 400, 401, 403 y 404 en operaciones cuyo contrato documente esos resultados, con expectativas verificables y sin cambiar el comportamiento de la API para acomodar la prueba.
- **RF-004**: La colección DEBE ofrecer configuración separada para los entornos local y de integración continua, incluyendo la URL base y las variables necesarias para identidades sintéticas.
- **RF-005**: La colección y sus entornos versionados NO DEBEN contener contraseñas, tokens, secretos, datos personales reales ni URLs de producción. El entorno de Newman y las variables de k6 con credenciales sintéticas DEBEN generarse solo en tiempo de ejecución y no deben imprimirse en reportes ni persistir tras la ejecución.
- **RF-006**: Las pruebas funcionales DEBEN poder ejecutarse localmente con Newman sin cuenta de pago, workspace compartido ni servicio alojado de Postman.
- **RF-007**: GitHub Actions DEBE ejecutar la colección con Newman en cada pull request y reportar el resultado como verificación requerida del flujo.
- **RF-008**: La solución DEBE incluir perfiles k6 de humo, carga y estrés que ejerciten el mismo conjunto de endpoints funcionales de catálogo y solicitudes definidos en RF-002; el login bajo carga se mide en un escenario separado.
- **RF-009**: Cada perfil k6 DEBE medir y reportar latencia p95 y tasa de errores respecto a p95 < 500 ms y errores < 1 %. El incumplimiento DEBE fallar los perfiles de humo y carga; en estrés se reporta sin bloquear.
- **RF-010**: GitHub Actions DEBE ejecutar en cada pull request el perfil de humo de k6 y, en un trabajo independiente, el escenario separado del limitador de login (11 peticiones). Los perfiles completos de carga y estrés DEBEN poder iniciarse bajo demanda y NO DEBEN ejecutarse automáticamente en cada pull request.
- **RF-011**: Los flujos funcionales y de carga DEBEN usar datos e identidades sintéticos en una base PostgreSQL `sigep_test` aislada, vacía al inicio de cada ejecución y eliminada al terminar. La misma preparación reproducible DEBE estar disponible en local y CI y no puede modificar datos institucionales o productivos.
- **RF-012**: La ejecución DEBE exponer resultados comprensibles para revisión, incluidos los endpoints probados, estado de cada comprobación, métricas y fallos, sin revelar secretos.
- **RF-013**: Las herramientas y servicios de prueba DEBEN ser gratuitos o de código abierto y no depender de cuentas de pago ni workspaces compartidos de Postman.
- **RF-014**: La API y las pruebas Newman y k6 DEBEN ejecutarse en Docker, con el mismo procedimiento en local y en GitHub Actions, antes de cualquier ejecución en la nube, de acuerdo con la constitución del proyecto. `client/` y Nginx quedan fuera de este alcance.
- **RF-015**: El perfil de humo DEBE usar 2 usuarios virtuales durante 30 segundos. El perfil de carga DEBE subir de 0 a 50 usuarios virtuales en 1 minuto, sostener 50 durante 5 minutos y bajar en 1 minuto. El perfil de estrés DEBE ejecutar escalones de 50, 100, 150 y 200 usuarios virtuales durante 2 minutos cada uno.
- **RF-016**: En los perfiles de catálogo y solicitudes, cada usuario virtual DEBE usar una cuenta sintética distinta generada por `server/scripts/sembrar-carga.js`, autenticarse una vez durante la preparación del perfil y reutilizar su cookie. Un escenario separado DEBE medir el limitador de login y comprobar HTTP 429 en el intento posterior a diez intentos permitidos por IP. Las credenciales de carga DEBEN ser aleatorias y efímeras y no deben imprimirse ni versionarse.
- **RF-017**: `server/` DEBE incluir un `Dockerfile` que construya la imagen de la API con una imagen base de Node.js 24 fijada, dependencias instaladas desde `package-lock.json`, Prisma Client generado, ejecución con usuario no root y sin copiar secretos, archivos `.env`, `.sigep-local/`, `uploads/` ni `node_modules` del equipo local; un `.dockerignore` DEBE garantizar esas exclusiones.
- **RF-018**: `server/docker-compose.test.yml` DEBE definir, además de `postgres`, un servicio `api` construido con ese `Dockerfile` que dependa de `postgres` con condición de servicio sano, se conecte a `sigep_test` por la red interna de Compose, publique su puerto solo en `127.0.0.1`, tenga verificación de salud sobre `/api/salud`, reciba `SIGEP_JWT_SECRET` generado por la corrida y transmita `SIGEP_LOGIN_LIMITE` solo cuando la corrida lo defina.
- **RF-019**: El límite de intentos de login por IP DEBE configurarse con `SIGEP_LOGIN_LIMITE`: valor predeterminado 10 cuando no se define; en `NODE_ENV=production` el valor efectivo DEBE ser siempre 10 y cualquier valor explícito distinto DEBE impedir el inicio de la API; los procesos API de prueba DEBEN usar 50 en el perfil de carga y 200 en el de estrés; humo, Newman y el escenario del limitador DEBEN usar el valor predeterminado. Un valor que no sea entero positivo DEBE impedir el inicio.
- **RF-020**: Cada corrida DEBE escribir sus credenciales efímeras (TSV de cuentas de demostración, TSV de cuentas de carga y entorno de Newman) en una ruta configurable por `RUN_ID` bajo `server/.sigep-local/pruebas-api/<RUN_ID>/`, indicada mediante `SIGEP_CUENTAS_ACADEMICAS_PATH` para la siembra de demostración y la variable equivalente de la siembra de carga. Los scripts DEBEN rechazar rutas que resuelvan fuera de `server/.sigep-local/`, mantener la ruta predeterminada existente cuando la variable no se defina, crear los archivos con permisos restringidos al usuario y eliminar solo la carpeta de esa corrida al terminar.
- **RF-021**: La API DEBE emitir por cada petición atendida una línea de log JSON con, como mínimo, método HTTP, patrón de ruta, estado HTTP y duración en milisegundos. El log NO DEBE incluir query string, valores de parámetros de ruta, cuerpo, cabeceras, cookies, tokens, contraseñas, IP, correo, DNI ni otros datos personales o secretos.
- **RF-022**: La API DEBE exponer `GET /metrics` mediante `prom-client` en formato de exposición de Prometheus, con un histograma de latencia por método y patrón de ruta, un contador de peticiones por método, patrón de ruta y estado HTTP, y las métricas por defecto del proceso Node.js. Las etiquetas DEBEN tener cardinalidad acotada: patrón de ruta en lugar de la URL concreta y un valor fijo para rutas no encontradas. Las peticiones a `/metrics` no se cuentan en esas métricas de negocio.
- **RF-023**: Esta spec NO DEBE incorporar Prometheus, Grafana, dashboards, alertas ni almacenamiento de métricas; esos componentes corresponden a una spec propia que solo recolectará las métricas expuestas en `/metrics` sin cambiar su formato ni sus nombres.
- **RF-024**: Los logs estructurados, `/metrics` y la configuración de `SIGEP_LOGIN_LIMITE` DEBEN contar con pruebas Jest en `server/` que se ejecuten con `npm test` y generen cobertura.

### Entidades clave

- **Colección funcional**: Conjunto versionado de solicitudes HTTP y aserciones derivado del contrato OpenAPI.
- **Entorno de prueba**: Configuración local o de integración continua que define URL base y referencias a variables externas no secretas.
- **Perfil k6**: Escenario de humo, carga o estrés que recorre los endpoints funcionales seleccionados y aplica umbrales de rendimiento.
- **Ejecución de pruebas**: Corrida de Newman o k6 con entorno, endpoints, resultado y métricas observadas, identificada por `RUN_ID`.
- **Datos sintéticos**: Registros e identidades de prueba aislados que permiten repetir flujos sin datos reales.
- **Carpeta de corrida**: Directorio `server/.sigep-local/pruebas-api/<RUN_ID>/` que contiene las credenciales efímeras de una única ejecución.
- **Servicio API de prueba**: Contenedor `api` construido desde `server/Dockerfile` y orquestado junto a `postgres` en `server/docker-compose.test.yml`.
- **Registro de petición**: Línea de log JSON con método, patrón de ruta, estado y duración, sin datos personales ni secretos.
- **Métrica API**: Serie expuesta en `/metrics` con etiquetas acotadas de método, patrón de ruta y estado, más las métricas por defecto del proceso.

## Criterios de éxito

### Resultados medibles

- **CE-001**: La colección versionada cubre todos los flujos solicitados y sus operaciones se pueden rastrear al contrato OpenAPI de `/api-docs`.
- **CE-002**: Newman puede ejecutar localmente los flujos funcionales sin iniciar sesión en Postman ni depender de servicios de pago.
- **CE-003**: Cada pull request ejecuta Newman, k6 humo y el escenario del limitador en trabajos independientes y publica resultados; cualquier fallo de aserción, de los umbrales del humo o la ausencia del 429 en el undécimo intento deja el estado de verificación en fallo.
- **CE-004**: Los casos funcionales incluyen comprobaciones para los cuatro estados solicitados: 400, 401, 403 y 404.
- **CE-005**: Humo y carga bloquean si p95 no es menor que 500 ms o errores no son menores que 1 %; estrés reporta ambas métricas y los umbrales sin bloquear.
- **CE-006**: Los perfiles de carga y estrés se pueden iniciar bajo demanda y no consumen tiempo de ejecución de cada pull request.
- **CE-007**: Una revisión del repositorio y de los resultados confirma que no se guardan secretos ni datos reales, que las credenciales de cada corrida solo existen bajo `server/.sigep-local/pruebas-api/<RUN_ID>/` durante la ejecución y que las pruebas se ejecutan sobre datos sintéticos aislados.
- **CE-008**: Los perfiles ejecutan los niveles de usuarios virtuales y duración especificados en RF-015, usan una cuenta/cookie distinta por usuario en catálogo y solicitudes, y el escenario separado confirma 429 después de diez intentos por IP.
- **CE-009**: Con Docker y Node.js 24 (este último solo para inicializar y sembrar la base), `docker compose -f server/docker-compose.test.yml up --wait` deja `postgres` y `api` sanos y Newman y k6 se ejecutan en contenedores contra `api`, con el mismo procedimiento en local y en GitHub Actions; la construcción de la imagen se verifica en cada pull request.
- **CE-010**: Las pruebas Jest comprueban que el 100 % de las peticiones de prueba generan exactamente una línea JSON con método, patrón de ruta, estado y duración, y que ninguna contiene query string, parámetros concretos, cuerpo, cabeceras, cookies, tokens, IP, correo ni DNI.
- **CE-011**: Las pruebas Jest comprueban que `/metrics` expone la latencia por ruta, el conteo por estado y las métricas por defecto del proceso, que las rutas parametrizadas y las inexistentes usan etiquetas acotadas y que `/metrics` no se cuenta a sí mismo; tras una corrida de Newman en Docker, `/metrics` del servicio `api` muestra contadores mayores que cero para las rutas probadas.
- **CE-012**: Las pruebas Jest comprueban el valor predeterminado 10 de `SIGEP_LOGIN_LIMITE`, los valores 50 y 200 en entorno de prueba, el rechazo de valores no enteros positivos y el rechazo de cualquier valor distinto de 10 en producción.

## Suposiciones

- `/api-docs` ofrece la interfaz y el contrato OpenAPI cuya fuente versionada actual es `server/openapi.json`; el contrato existente define los métodos, rutas y estados observables.
- La colección derivará del contrato las operaciones pertinentes al alcance de esta funcionalidad; no se exige incluir operaciones no relacionadas con autenticación, catálogo o solicitudes académicas. `GET /metrics` es una operación de servicio y no forma parte de la colección funcional.
- `server/docker-compose.test.yml` inicia PostgreSQL para pruebas y el servicio `api`; desde `server/`, `npm run db:init` inicializa el esquema y `npm run db:seed:demo` crea identidades sintéticas con contraseñas aleatorias en el TSV indicado por `SIGEP_CUENTAS_ACADEMICAS_PATH` (o en `server/.sigep-local/cuentas-academicas.tsv` si no se define).
- Un generador de entorno convierte el TSV de la corrida en la configuración efímera de Newman y en variables de k6 para cada ejecución, tanto local como CI. La base y las credenciales desaparecen al terminar el trabajo.
- Las identidades sintéticas usan dominios `.test` y DNI del rango `990080xx`; no se usan credenciales institucionales ni de producción.
- El entorno de integración continua será aislado y no usará servicios externos de pago ni datos productivos.
- La preparación de usuarios de carga de k6 utiliza `server/scripts/sembrar-carga.js`; el comportamiento vigente de ese script se adapta para que las cuentas puedan autenticarse sin persistir credenciales fuera de la carpeta de corrida.
- Los umbrales son estrictos: p95 igual a 500 ms o tasa de errores igual a 1 % no los satisface.
- La carga y el estrés se inician manualmente o por una acción explícita de flujo de trabajo; el perfil de humo y el escenario del limitador son los únicos escenarios k6 requeridos por cada pull request.
- `prom-client` es la única dependencia nueva de ejecución de la API; los logs estructurados se emiten con la salida estándar de Node.js sin biblioteca adicional.
- El control de acceso de red a `/metrics` en un despliegue institucional se definirá en la spec de recolección o despliegue; esta spec garantiza que su contenido no incluye datos personales ni secretos y que en Docker local solo se publica en `127.0.0.1`.
