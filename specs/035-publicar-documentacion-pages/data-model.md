# Modelo de datos: Portal documental de SIGEP-UNSCH

El sitio no administra cuentas ni persiste datos de personas. El modelo describe las fuentes y artefactos generados durante la construcción.

## Entidades

### Fuente documental

| Campo | Tipo | Regla |
|---|---|---|
| `ruta` | Ruta relativa del repositorio | Debe coincidir con una de las tres fuentes autorizadas por la Spec 035. |
| `formato` | Markdown o JSON | Markdown para Inicio y Capacidad; JSON OpenAPI para API. |
| `contenido` | Texto/objeto | Se lee en cada build; nunca se modifica el archivo fuente. |

Relación: tres fuentes documentales alimentan una publicación.

### Publicación estática

| Campo | Tipo | Regla |
|---|---|---|
| `baseUrl` | URL de Pages | Incluye el subdirectorio del repositorio cuando corresponde. |
| `rutas` | Lista de páginas | Exactamente `/`, `/api/` y `/capacidad/`. |
| `activosLocales` | Lista de recursos | HTML, CSS, JavaScript de Mermaid/Swagger UI y JSON OpenAPI transformado. |
| `destinoTemporal` | Ruta local del runner | Bajo `$RUNNER_TEMP`; se elimina con el runner al terminar. |

Relación: una publicación contiene las tres páginas, navegación y recursos locales; no incluye un servidor SIGEP ni la aplicación web.

### Documento OpenAPI público

| Campo | Tipo | Regla |
|---|---|---|
| `openapi` | Versión | Se conserva desde el archivo fuente. |
| `info`, `paths`, `components` | Objetos OpenAPI | Se conservan para exploración de contrato. |
| `servers` | Lista opcional | Se elimina exclusivamente de la copia incluida en Pages. |
| `ejecucionInteractiva` | Configuración visual | Deshabilitada para todos los métodos mediante configuración Swagger UI. |
| `validadorRemoto` | Configuración | Deshabilitado; el bundle y el JSON se alojan localmente. |

Relación: la copia pública se deriva del OpenAPI canónico; la eliminación de `servers` no altera `server/openapi.json`.

## Ciclo de vida

1. Un push autorizado o `workflow_dispatch` inicia el build.
2. El generador valida las tres fuentes y produce HTML, activos y OpenAPI transformado en una carpeta temporal.
3. Las verificaciones inspeccionan rutas, enlaces, seguridad, permisos y archivos del artefacto.
4. Solo el artefacto validado se carga y despliega en GitHub Pages.
5. Una fuente ausente, JSON inválido, ruta fuera de alcance o infracción de privacidad detiene la publicación.
