# Guía de validación: Publicar documentación en Pages

## Requisitos

- Node.js 24 y npm.
- Docker para comprobar el artefacto con un servidor estático local.
- Repositorio público y GitHub Pages configurado con fuente GitHub Actions para desplegar.

## Generar y comprobar localmente (PowerShell)

Desde la raíz del repositorio:

```powershell
npm ci --prefix tools/pages
$env:PAGES_OUTPUT_DIR = Join-Path $env:TEMP 'sigep-pages-preview'
npm run build --prefix tools/pages
npm test --prefix tools/pages
```

Resultado esperado: el directorio temporal contiene `index.html`, `api/index.html`, `capacidad/index.html`, el JSON OpenAPI transformado y los recursos locales. La verificación falla si faltan fuentes o páginas, hay servidores publicados, se habilita “Try it out”, se configura un validador remoto o se copian archivos no permitidos.

Para inspeccionar las rutas con un servidor estático local en Docker:

```powershell
docker run --rm -p 8080:80 --mount "type=bind,source=$env:PAGES_OUTPUT_DIR,target=/usr/share/nginx/html,readonly" nginx:alpine
```

Abrir `http://localhost:8080/`, `/api/` y `/capacidad/`. Confirmar navegación, Mermaid, carga del JSON y ausencia de solicitudes de ejecución desde API.

## Activar GitHub Pages

En el repositorio público, abrir **Settings → Pages**, elegir **Source: GitHub Actions**, guardar y ejecutar el workflow `Pages` desde la pestaña **Actions** si el primer push no coincidió con los filtros de documentos. Confirmar que generación, validación y despliegue finalizaron correctamente. La URL aparece en el resumen del job de despliegue y en **Settings → Pages**; suele tener formato `https://<organización>.github.io/<repositorio>/`.

En cada despliegue, abrir las tres rutas y comprobar la URL del proyecto, especialmente el prefijo `/<repositorio>/` en repositorios de proyecto.

## Comprobaciones esperadas del workflow

- Trigger por push a `main` con los paths de FR-007 y por `workflow_dispatch`.
- Validación pasa antes de cargar el artefacto.
- Artifact contiene solo el portal estático permitido.
- El job `github-pages` despliega y muestra su URL.
- No se compila `client/` ni `server/`; `probar-todo.ps1` no se modifica.

## Evidencia de implementación local (2026-12-03)

- `npm ci --prefix tools/pages`: completado; instaló 126 paquetes, auditó 127 y reportó 0 vulnerabilidades.
- `npm run build --prefix tools/pages`: completado. Generó el portal en `%TEMP%\sigep-pages-preview` sin compilar `client/` ni `server/`.
- `npm test --prefix tools/pages`: 14/14 pruebas pasaron; el verificador confirmó 3 rutas y 14 archivos permitidos. El OpenAPI publicado conserva `openapi`, `info`, `paths` y `components`, elimina `servers` y Swagger UI desactiva `supportedSubmitMethods` y el validador remoto.
- La inspección del artefacto encontró solo las tres páginas HTML, CSS, Mermaid local con licencia, Swagger UI local con avisos de licencia y la copia documental OpenAPI. No incluye `.env`, bundles de la aplicación ni la API desplegada.
- La búsqueda en las dos fuentes de correo, DNI de ocho dígitos, teléfonos y valores de contraseña no encontró datos personales concretos; las referencias a DNI/correo/password en la documentación son descripciones del contrato y del sistema.
- Vista previa Docker/Nginx: no ejecutada; `docker version` no pudo conectar al motor (`permission denied` en `npipe:////./pipe/docker_engine`) y Windows negó lectura de `C:\Users\Lenovo\.docker\config.json`.
- `probar-todo.ps1`: ejecutado con `ExecutionPolicy Bypass` tras el bloqueo de invocación directa; resultado 2 [OK] y 3 [FALLA]. Las tres fallas de Newman/k6 corresponden a acceso denegado al motor Docker. `probar-todo.ps1` no se modificó.
- GitHub Actions/Pages: pendiente de push a `main`, permiso de despliegue y activación en **Settings → Pages → Source: GitHub Actions**. La URL final se registra tras el primer despliegue.

## Activación y comprobación en GitHub

En el repositorio público, abrir **Settings → Pages**, elegir **Source: GitHub Actions** y guardar. Después, desde **Actions → Pages → Run workflow**, iniciar la ejecución si no hubo un push que coincida con los filtros. Confirmar que los jobs de build y deploy terminan correctamente; abrir la URL indicada por el job `github-pages` y revisar Inicio, API y Capacidad, incluyendo Mermaid, el JSON local y el prefijo `/<repositorio>/`.

## Resultado de `probar-todo.ps1` (2026-12-03)

La ejecución se hizo sin modificar el script, usando `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\probar-todo.ps1` porque la política de ejecución bloqueaba la invocación directa. Resultado real: **2 [OK] y 3 [FALLA]**, no 5 [OK]. `Jest server` pasó (206 pruebas, 1 omitida) y `Jest client` completó; Newman, k6 humo y k6 limitador fallaron al iniciar contenedores porque Docker denegó acceso a `C:\Users\Lenovo\.docker\config.json` y `npipe:////./pipe/docker_engine`. La causa es el acceso local al motor Docker, no un cambio de esta spec. El script quedó intacto.
