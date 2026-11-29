# Especificación de funcionalidad: Pruebas de API de SIGEP

**Rama de funcionalidad**: `026-pruebas-api`

**Creada**: 2026-11-29

**Estado**: Borrador

**Entrada**: Descripción del usuario: "Pruebas de API de SIGEP en dos niveles. (1) Funcionales con Postman: colección generada desde el OpenAPI de /api-docs y versionada en el repo como JSON, con entornos local y CI, cubriendo login, catálogo de programas, creación y seguimiento de solicitudes de grado/certificación, y casos de error (400, 401, 403, 404); ejecutada con Newman en local y en GitHub Actions en cada PR. (2) Carga con k6: escenarios de humo, carga y estrés sobre los mismos endpoints con umbrales p95 < 500 ms y error < 1%; humo en cada PR y carga completa bajo demanda. Sin dependencia de cuentas de pago ni workspaces compartidos de Postman. Escribe todo en español."

## Aclaraciones

### Sesión 2026-11-29

- P: ¿Cómo debe obtener CI las cuentas y los datos sintéticos necesarios para probar las solicitudes? → A: Usar datos efímeros por ejecución en local y CI: PostgreSQL `sigep_test` vacío por trabajo mediante `server/docker-compose.test.yml`, inicializado con `npm run db:init` y sembrado con `npm run db:seed:demo`. Un generador obtiene las cuentas de `server/.sigep-local/cuentas-academicas.tsv` y crea en tiempo de ejecución el entorno de Newman y las variables de k6; no se guardan secretos de GitHub, contraseñas fijas ni archivos de entorno generados. Destruir la base y las credenciales al terminar. Las cuentas usan dominios `.test` y DNI `990080xx`.

## Escenarios de usuario y pruebas

### Historia de usuario 1: Ejecutar flujos funcionales de API (Prioridad: P1)

Como persona desarrolladora o revisora, quiero ejecutar una colección Postman derivada del contrato publicado en `/api-docs`, para comprobar de manera repetible los flujos principales y sus respuestas de error.

**Prioridad**: Esta cobertura comprueba que los flujos usados por estudiantes sigan funcionando tras cada cambio.

**Prueba independiente**: Con la API y datos sintéticos disponibles localmente, ejecutar la colección con Newman y verificar los resultados de sus solicitudes y aserciones.

**Escenarios de aceptación**:

1. **Dado** el contrato OpenAPI accesible desde `/api-docs`, **cuando** se genera o actualiza la colección, **entonces** las operaciones incluidas corresponden a métodos, rutas y parámetros descritos por ese contrato.
2. **Dado** un entorno local preparado con identidades y datos de prueba, **cuando** Newman ejecuta la colección, **entonces** puede iniciar sesión, consultar el catálogo, crear solicitudes de grado y certificación y consultar su estado.
3. **Dado** el entorno de integración continua y su configuración de pruebas, **cuando** la colección se ejecuta, **entonces** valida las respuestas correctas y los casos 400, 401, 403 y 404 sin usar credenciales reales.

### Historia de usuario 2: Detectar regresiones de rendimiento en cada PR (Prioridad: P1)

Como persona revisora, quiero que un escenario de humo de k6 ejercite los mismos endpoints principales en cada solicitud de cambios, para detectar fallos básicos y degradaciones de rendimiento antes de integrar los cambios.

**Prioridad**: Proporciona una señal rápida y automática sobre la salud de la API modificada.

**Prueba independiente**: Ejecutar el perfil de humo contra la API de prueba y verificar que se recorren los endpoints funcionales seleccionados, se producen métricas y se aplican los umbrales acordados.

**Escenarios de aceptación**:

1. **Dado** un pull request y un servicio de prueba disponible, **cuando** inicia su verificación, **entonces** el perfil de humo de k6 se ejecuta contra los mismos endpoints funcionales de autenticación, catálogo y solicitudes.
2. **Dado** que termina el perfil, **cuando** se evalúan las métricas, **entonces** la ejecución comprueba p95 menor que 500 ms y tasa de errores menor que 1 % y falla si cualquiera de los umbrales no se cumple.

### Historia de usuario 3: Medir carga y estrés bajo demanda (Prioridad: P2)

Como responsable de calidad, quiero ejecutar perfiles completos de carga y estrés sobre los mismos endpoints, para conocer su comportamiento bajo concurrencia sin ralentizar cada pull request.

**Prioridad**: Las mediciones más prolongadas aportan información de capacidad y estabilidad cuando el equipo decide solicitarlas.

**Prueba independiente**: Ejecutar bajo demanda los perfiles de carga y estrés contra un entorno aislado con datos sintéticos y revisar sus resultados y umbrales.

**Escenarios de aceptación**:

1. **Dado** que se solicita una medición completa, **cuando** se ejecutan los perfiles de carga y estrés, **entonces** ambos ejercitan el mismo conjunto de endpoints de negocio que el perfil de humo.
2. **Dado** que termina cada perfil, **cuando** se procesan los resultados, **entonces** se reportan latencia p95 y tasa de errores y se evalúan los umbrales p95 menor que 500 ms y errores menores que 1 %.
3. **Dado** un umbral incumplido o una ejecución interrumpida, **cuando** se presenta el resultado, **entonces** se identifica claramente como fallido o incompleto y no se declara aprobado.

### Casos límite

- Si el contrato OpenAPI no está disponible o no se puede interpretar, la generación o sincronización de la colección debe fallar e indicar el motivo; no debe sustituirse silenciosamente por una colección manual desactualizada.
- Si la cuenta sintética o los datos necesarios no están preparados, la ejecución debe indicar la precondición faltante y no recurrir a cuentas institucionales o de producción.
- Si la creación repetida de solicitudes produce duplicados o estado compartido, los datos de prueba deben aislarse o reiniciarse para cada ejecución.
- Si el servidor rechaza un escenario antes de producir métricas suficientes, el resultado debe señalarlo como incompleto y conservar la causa observable.
- Si una ruta del contrato cambia, la colección y los perfiles de carga deben actualizarse a partir del contrato y mantener trazabilidad entre sus solicitudes.
- Si se incumple un umbral de rendimiento, Newman o k6 deben devolver un resultado no exitoso que pueda impedir la aprobación automática correspondiente.

## Requisitos

### Requisitos funcionales

- **RF-001**: La solución DEBE incluir en el repositorio una colección Postman en formato JSON generada a partir del contrato OpenAPI servido o referenciado desde `/api-docs`.
- **RF-002**: La colección DEBE cubrir inicio de sesión; consulta del catálogo de programas; creación y seguimiento de solicitudes de grado; y creación y seguimiento de solicitudes de certificación.
- **RF-003**: La colección DEBE incluir casos que validen respuestas HTTP 400, 401, 403 y 404 en operaciones cuyo contrato documente esos resultados, con expectativas verificables y sin cambiar el comportamiento de la API para acomodar la prueba.
- **RF-004**: La colección DEBE ofrecer configuración separada para los entornos local y de integración continua, incluyendo la URL base y las variables necesarias para identidades sintéticas.
- **RF-005**: La colección y sus entornos versionados NO DEBEN contener contraseñas, tokens, secretos, datos personales reales ni URLs de producción. El entorno de Newman y las variables de k6 con credenciales sintéticas DEBEN generarse solo en tiempo de ejecución y no deben imprimirse en reportes ni persistir tras la ejecución.
- **RF-006**: Las pruebas funcionales DEBEN poder ejecutarse localmente con Newman sin cuenta de pago, workspace compartido ni servicio alojado de Postman.
- **RF-007**: GitHub Actions DEBE ejecutar la colección con Newman en cada pull request y reportar el resultado como verificación requerida del flujo.
- **RF-008**: La solución DEBE incluir perfiles k6 de humo, carga y estrés que ejerciten el mismo conjunto de endpoints funcionales definidos en RF-002 y RF-003.
- **RF-009**: Cada perfil k6 DEBE medir latencia de solicitudes y tasa de errores y aplicar los umbrales estrictos p95 < 500 ms y tasa de errores < 1 %; el incumplimiento de cualquiera debe producir resultado fallido.
- **RF-010**: GitHub Actions DEBE ejecutar el perfil de humo de k6 en cada pull request. Los perfiles completos de carga y estrés DEBEN poder iniciarse bajo demanda y NO DEBEN ejecutarse automáticamente en cada pull request.
- **RF-011**: Los flujos funcionales y de carga DEBEN usar datos e identidades sintéticos en una base PostgreSQL `sigep_test` aislada, vacía al inicio de cada ejecución y eliminada al terminar. La misma preparación reproducible DEBE estar disponible en local y CI y no puede modificar datos institucionales o productivos.
- **RF-012**: La ejecución DEBE exponer resultados comprensibles para revisión, incluidos los endpoints probados, estado de cada comprobación, métricas y fallos, sin revelar secretos.
- **RF-013**: Las herramientas y servicios de prueba DEBEN ser gratuitos o de código abierto y no depender de cuentas de pago ni workspaces compartidos de Postman.
- **RF-014**: La API y las pruebas asociadas DEBEN poder ejecutarse localmente con Docker antes de su ejecución en la nube, de acuerdo con la constitución del proyecto.

### Entidades clave

- **Colección funcional**: Conjunto versionado de solicitudes HTTP y aserciones derivado del contrato OpenAPI.
- **Entorno de prueba**: Configuración local o de integración continua que define URL base y referencias a variables externas no secretas.
- **Perfil k6**: Escenario de humo, carga o estrés que recorre los endpoints funcionales seleccionados y aplica umbrales de rendimiento.
- **Ejecución de pruebas**: Corrida de Newman o k6 con entorno, endpoints, resultado y métricas observadas.
- **Datos sintéticos**: Registros e identidades de prueba aislados que permiten repetir flujos sin datos reales.

## Criterios de éxito

### Resultados medibles

- **CE-001**: La colección versionada cubre todos los flujos solicitados y sus operaciones se pueden rastrear al contrato OpenAPI de `/api-docs`.
- **CE-002**: Newman puede ejecutar localmente los flujos funcionales sin iniciar sesión en Postman ni depender de servicios de pago.
- **CE-003**: Cada pull request ejecuta Newman y k6 humo y publica resultados; cualquier fallo de aserción o umbral deja el estado de verificación en fallo.
- **CE-004**: Los casos funcionales incluyen comprobaciones para los cuatro estados solicitados: 400, 401, 403 y 404.
- **CE-005**: Los tres perfiles k6 miden los mismos endpoints seleccionados y registran p95 y tasa de errores frente a p95 < 500 ms y errores < 1 %.
- **CE-006**: Los perfiles de carga y estrés se pueden iniciar bajo demanda y no consumen tiempo de ejecución de cada pull request.
- **CE-007**: Una revisión del repositorio y de los resultados confirma que no se guardan secretos ni datos reales y que las pruebas se ejecutan sobre datos sintéticos aislados.

## Suposiciones

- `/api-docs` ofrece la interfaz y el contrato OpenAPI cuya fuente versionada actual es `server/openapi.json`; el contrato existente define los métodos, rutas y estados observables.
- La colección derivará del contrato las operaciones pertinentes al alcance de esta funcionalidad; no se exige incluir operaciones no relacionadas con autenticación, catálogo o solicitudes académicas.
- `server/docker-compose.test.yml` inicia PostgreSQL para pruebas; desde `server/`, `npm run db:init` inicializa el esquema y `npm run db:seed:demo` crea identidades sintéticas y `server/.sigep-local/cuentas-academicas.tsv` con contraseñas aleatorias.
- Un generador de entorno convierte el TSV en la configuración efímera de Newman y en variables de k6 para cada ejecución, tanto local como CI. La base y las credenciales desaparecen al terminar el trabajo.
- Las identidades sintéticas usan dominios `.test` y DNI del rango `990080xx`; no se usan credenciales institucionales ni de producción.
- El entorno de integración continua será aislado y no usará servicios externos de pago ni datos productivos.
- Los umbrales son estrictos: p95 igual a 500 ms o tasa de errores igual a 1 % no los satisface.
- La carga y el estrés se inician manualmente o por una acción explícita de flujo de trabajo; el perfil de humo es el único perfil k6 requerido por cada pull request.
