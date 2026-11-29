# Modelo de datos: Pruebas de API de SIGEP

## Datos de ejecución

El diseño no agrega modelos ni migraciones de producción. Cada corrida parte de una base PostgreSQL `sigep_test` vacía, aplica el historial Prisma y carga registros sintéticos con los scripts existentes/adaptados. Toda la base desaparece al terminar.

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
| `SesionK6.usuarioVirtual` | Cada VU recibe una cuenta distinta durante el perfil. |
| `SesionK6.cookie` | Cookie propia devuelta por el login de esa cuenta; se reutiliza en sus solicitudes. |
| `ConfiguracionLimitador.limite` | Default 10; carga puede usar 50 y estrés 200 en ambiente de prueba. |
| `ConfiguracionLimitador.entorno` | En `production`, se rechaza una sobrescritura explícita distinta de 10. |

| Entidad de prueba | Campos/atributos relevantes | Relaciones y reglas | Persistencia |
|---|---|---|---|
| Cuenta de demostración | clave semántica, rol, DNI `990080xx`, correo `.test`, contraseña aleatoria | Las cuentas de estudiante pertenecen a programa(s); administrador/operador respaldan respuestas 403 y administración. | Datos en PostgreSQL por ejecución; TSV exclusivo bajo `server/.sigep-local/pruebas-api/<RUN_ID>/`. El uso existente de `db:seed:demo` conserva su ruta predeterminada. |
| Cuenta de carga | id de corrida, ordinal de VU, nombre, DNI sintético, correo único `.test`, hash bcrypt, contraseña aleatoria | Una cuenta distinta por VU; estudiante enlazado a programa y con acceso al tipo de solicitud de su perfil. Cuenta no se comparte entre usuarios virtuales. | PostgreSQL por job; TSV temporal ignorado por Git en la carpeta de ejecución; borrar solo esa carpeta. |
| Programa de demostración | id Prisma, nombre, tipo (grado/certificación), facultad, activo | Seed demo crea los programas/tipos que la API publica y sus requisitos; solicitudes hacen referencia a un programa habilitado. | Solo PostgreSQL efímero. |
| Solicitud funcional | id/código generado por API, tipo de trámite, programa, estudiante, estado, fecha | Se crea autenticado como titular; seguimiento consulta el estado con la misma cookie. Verificaciones de titularidad/respuesta 403 se hacen con cuenta distinta o endpoint del contrato que aplique. | PostgreSQL efímero; se aísla por usuario o se limpia entre ejecuciones. |
| Colección Postman | nombre/versión, operaciones (método/ruta), variables, scripts de pre/post respuesta, aserciones | Cada operación incluida debe existir en `server/openapi.json`; flujos encadenan login-cookie, catálogo, alta/seguimiento. Casos de error deben usar operaciones documentadas. | `tests/postman/coleccion-api.json`, versionado sin secretos. |
| Environment Postman | URL base y variables requeridas por colección | Plantillas local y CI solo tienen placeholders públicos. Un generador resuelve las cuentas desde TSV al inicio de ejecución. | JSON generado solo en `server/.sigep-local/`, no versionado y eliminado al terminar. |
| Perfil k6 | etiqueta (`humo`, `carga`, `estres`, `login-limitador`), VUs, etapas, endpoints, umbrales | Humo/carga bloquean por p95 >= 500 ms o errores >= 1 %. Estrés conserva resultados y advierte sin bloquear. Login-limitador separado mide 429 tras 10 intentos por IP. | Scripts versionados bajo `tests/k6/`; resultados locales o artifacts sanitizados en CI. |
| Métrica API | método, patrón de ruta, estado HTTP, contador y duración agregada | Etiquetas cardinalidad acotada: sin query string, IDs de solicitud/usuario, DNI, correo, cuerpo, token ni cookie. No incluye ruta `/metrics` en sí. | Memoria de proceso con salida local en formato de métricas; no se almacena en datos de negocio. |

## Transiciones de una ejecución

1. **Vacía → preparada**: inicia PostgreSQL, migra el schema, ejecuta `db:seed:demo` y produce TSV efímero.
2. **Preparada → API disponible**: inicia el servidor en `127.0.0.1` con URL local, firma JWT de prueba efímera y directorio temporal de documentos.
3. **API disponible → probada**: Newman ejecuta flujo funcional o k6 distribuye sesión entre VU; cada VU mantiene cookie propia. En modo carga, el generador añade cuentas autenticables de carga antes de arrancar k6.
4. **Probada → reportada**: se registra código de salida, endpoints, aserciones, p95 y tasa de errores; no se exporta environment ni se imprime credencial/token/cookie.
5. **Reportada → destruida**: detener API, cerrar procesos, eliminar environment/TSV temporal y bajar Compose eliminando volúmenes.

## Validaciones

- El script de generación de colección falla si OpenAPI no es JSON válido o una operación seleccionada no aparece con ese método y ruta.
- El TSV debe incluir suficientes cuentas para VU más sesiones administrativas; IDs/DNI/correos no colisionan con las cuentas demo.
- La siembra de carga falla cerrada si la URL no es PostgreSQL local de pruebas, NODE_ENV no es development, no hay programas de demo disponibles o el conteo solicitado supera el máximo establecido.
- Cada cookie y cuenta de carga se entrega exclusivamente al VU asignado; `setup()` hace como máximo un login por cuenta.
- El escenario de limitador comparte IP deliberadamente, envía diez intentos aceptados y verifica 429 a partir del siguiente intento; no corre junto con los perfiles principales.
- Los archivos temporales tienen permisos de usuario y no son elegibles para `git add`; limpieza corre también ante error o cancelación normal del proceso.
- La métrica API no agrega valores sensibles como etiquetas y las rutas parametrizadas usan el patrón de ruta, nunca el ID concreto.
