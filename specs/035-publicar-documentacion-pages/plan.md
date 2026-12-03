# Implementation Plan: Publicar documentación en GitHub Pages

**Branch**: `035-publicar-documentacion-pages` | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)

**Input**: [Especificación de publicación documental](spec.md)

## Summary

Publicar tres páginas estáticas en español desde las fuentes versionadas de documentación: inicio con el README técnico integral y su diagrama Mermaid, referencia OpenAPI de solo lectura y resultados de capacidad. Se generarán en una carpeta temporal con herramientas aisladas del portal y del servidor. Un workflow con permisos mínimos comprobará el artefacto y lo publicará en GitHub Pages. La página API cargará una copia del contrato sin `servers`, sin “Try it out” y sin validación remota.

## Technical Context

**Language/Version**: Node.js 24 para generación y comprobación estática; HTML, CSS y JavaScript para el sitio entregado.

**Primary Dependencies**: `markdown-it` y `markdown-it-anchor` para Markdown seguro con enlaces de encabezado; `mermaid` para diagramas con `securityLevel: "strict"`; `swagger-ui-dist` para los recursos locales de la referencia OpenAPI; acciones oficiales de GitHub Pages para cargar y desplegar el artefacto.

**Storage**: Archivos versionados de entrada y salida estática efímera en `$RUNNER_TEMP`; sin base de datos ni persistencia de datos de usuarios.

**Testing**: Verificación Node.js del artefacto y del JSON generado; comprobación de rutas y navegación; revisión automatizada de que no se publica `servers`, que no hay “Try it out”, que Swagger no llama a un validador remoto y que los recursos son locales. La vista previa de interfaz es opcional; la comprobación local del artefacto servido desde Docker/Nginx es obligatoria antes del despliegue, conforme a la constitución.

**Target Platform**: GitHub Pages para repositorio público y navegador de escritorio/móvil; GitHub Actions sobre runner Ubuntu para generación y publicación.

**Project Type**: Sitio estático de documentación, sin servidor de aplicación.

**Performance Goals**: Las tres páginas y sus recursos locales deben servirse como archivos estáticos; la primera vista no debe depender de compilación del portal ni solicitudes a la API SIGEP.

**Constraints**: Mantener el origen de archivos reducido a los tres documentos indicados y recursos locales requeridos; respetar la base URL de repositorios Pages; no copiar `.env`, cuentas, datos personales, aplicaciones ni archivos de toda la carpeta `docs/`; no publicar la lista `servers` del JSON. El flujo de push cubre solo las rutas establecidas en FR-007 y la ejecución manual permite la primera publicación si el cambio del workflow no coincide con ellas.

**Scale/Scope**: Tres rutas públicas (`/`, `/api/`, `/capacidad/`), fuentes de documentación versionadas, un workflow Pages y validación estática; no se despliega `client/` ni `server/`.

## Verificación de conformidad con la constitución

*Puerta obligatoria antes de Fase 0 y reevaluada luego del diseño de Fase 1.*

- [x] La propuesta deriva de Spec 035, preserva la arquitectura y no modifica el contrato ni el runtime de la API.
- [x] Se usan GitHub Pages para repositorio público y dependencias de código abierto; no se incorporan servicios de pago.
- [x] La salida estática se puede probar localmente en Docker con un servidor Nginx de solo lectura antes del despliegue.
- [x] El generador copia solo fuentes y recursos permitidos; el artefacto se inspecciona para detectar `.env`, secretos, cuentas o datos personales.
- [x] GitHub Actions ejecuta validaciones estáticas antes de desplegar; Pages es el único componente de infraestructura introducido.
- [x] No se implementa ni altera la API operativa; los requisitos de métricas y logs de la constitución no aplican a este portal estático.
- [x] Se respetan el español, la navegación accesible en móvil, la privacidad y la limitación de solo lectura de OpenAPI.
- [x] Las dependencias de generación quedan aisladas en `tools/pages/`, con lockfile y licencia revisada; no se cambia el stack de `client/` ni `server/`.

**Resultado de la puerta**: aprobado. La referencia de API es un documento renderizado localmente; no crea un endpoint ni se conecta al runtime. El uso de una vista transformada omite `servers` solo en la copia publicada, sin cambiar `server/openapi.json`.

## Diseño

### Generación del sitio

Un paquete aislado en `tools/pages/` convierte las fuentes a una salida indicada por `PAGES_OUTPUT_DIR` bajo `$RUNNER_TEMP`. Cada página se implementa en un módulo independiente dentro de `tools/pages/scripts/pages/`; el generador carga los módulos de esa carpeta y valida que haya una salida para cada ruta autorizada. El generador debe:

1. Leer solo `docs/05-documentacion-integral/README.md`, `specs/031-escalabilidad-capacidad/resultados/RESULTADO-CAPACIDAD.md` y `server/openapi.json`.
2. Renderizar Markdown con `markdown-it` sin HTML crudo y `markdown-it-anchor` para conservar encabezados, tablas, listas, bloques de código y anclas de la tabla de contenido. Los bloques `mermaid` pasan a contenedores locales que `mermaid` procesa en el navegador con seguridad estricta.
3. Reescribir enlaces Markdown que apunten a otros archivos del repositorio como enlaces de lectura a la rama `main` de GitHub, usando `GITHUB_SERVER_URL` y `GITHUB_REPOSITORY` en CI. Las anclas locales permanecen en la página. En una ejecución local, obtener la URL del remoto `origin` o aceptar una variable equivalente. No copiar los documentos enlazados al artefacto.
4. Crear `index.html`, `api/index.html` y `capacidad/index.html`, compartiendo navegación e identidad visual institucional; todos los enlaces a scripts, estilos, OpenAPI y Mermaid deben ser relativos a la base Pages.
5. Crear una copia de `openapi.json` para la vista, eliminar su propiedad de nivel superior `servers`, y conservar las operaciones, modelos y respuestas.
6. Inicializar Swagger UI desde recursos locales con `supportedSubmitMethods: []` y `validatorUrl: null`. El documento OpenAPI se solicita desde una ruta relativa del mismo sitio. No incluir CDN, URL de API o validadores remotos.
7. Fallar con un mensaje legible si falta una fuente requerida, el JSON es inválido o una ruta de entrada sale del repositorio.

Los recursos de `mermaid` y `swagger-ui-dist` se copian desde dependencias declaradas y bloqueadas en el lockfile de `tools/pages`; no se descargan desde CDN al visitar el sitio.

### Workflow y validación

`.github/workflows/pages.yml` usará los filtros exactos de FR-007 y `workflow_dispatch`. El job de generación recibe `contents: read`; el de despliegue recibe solo `pages: write` e `id-token: write`, publica en el entorno `github-pages` y comparte `concurrency.group: pages`. El job de construcción crea el directorio temporal, valida fuentes, genera HTML/OpenAPI, ejecuta las verificaciones de artefacto y lo pasa a `actions/upload-pages-artifact`. Solo después del éxito se ejecuta `actions/deploy-pages`.

Las verificaciones comprueban los tres `index.html`, enlaces/nav de las tres secciones, referencia al JSON local, ausencia de ejecución interactiva y servidores, ausencia de URLs externas en recursos de runtime, ausencia de archivos o patrones prohibidos, ausencia de bundles del portal/API, y conservación del diagrama Mermaid. La prueba de red automatizada verifica que el HTML/config generado no contiene destinos ejecutables ni validador externo; la vista previa manual confirma en navegador que Mermaid y la navegación funcionan.

Para la puerta local de infraestructura, servir el resultado generado en un contenedor Nginx sin escritura y revisar sus tres rutas. El workflow valida en cada publicación antes de liberar el artefacto; no se modifica `probar-todo.ps1`.

### Privacidad y límites de publicación

- No se copia el árbol completo del repositorio ni el árbol completo de `docs/`.
- El portal solo recibe los tres documentos seleccionados, el JSON OpenAPI transformado y los activos minificados locales estrictamente necesarios.
- Se inspecciona el contenido fuente seleccionado y el resultado antes de subir el artefacto. Cualquier dato personal encontrado en una fuente bloquea la publicación hasta que la fuente se corrija mediante su propio cambio documental.
- `server/openapi.json` sigue siendo la fuente canónica y no se modifica; la transformación solo afecta la copia del sitio y no conserva `servers`.
- No se publica la aplicación Next.js, servicios de API, datos de cuentas, secretos, `.env`, cobertura, logs ni colecciones con credenciales.

## Project Structure

### Documentation (this feature)

```text
specs/035-publicar-documentacion-pages/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    └── portal-estatico.md
```

### Source Code (repository root)

```text
.github/workflows/
└── pages.yml                         # Build, validate, upload and deploy Pages

tools/pages/
├── package.json                      # Isolated static-site tool dependencies
├── package-lock.json
├── assets/
│   └── estilos.css                    # Shared visual identity and responsive styles
└── scripts/
    ├── generar-sitio.mjs              # Sources → temporary static output
    ├── verificar-sitio.mjs            # Assertions over generated files
    ├── fuentes.mjs                    # Source allowlist and validation
    ├── plantilla.mjs                  # Shared shell and navigation
    ├── markdown.mjs                   # Safe Markdown rendering and repository links
    └── pages/
        ├── inicio.mjs                 # Integral documentation page
        ├── api.mjs                    # Read-only OpenAPI reference
        └── capacidad.mjs              # Capacity results page

tests/pages/
└── (fixtures and checks for generation, privacy and relative paths)

docs/05-documentacion-integral/README.md
specs/031-escalabilidad-capacidad/resultados/RESULTADO-CAPACIDAD.md
server/openapi.json                    # Read-only source; unchanged
```

**Structure Decision**: Sitio estático con generador y dependencias aisladas en `tools/pages/`, un workflow Pages dedicado y verificaciones específicas en `tests/pages/`. No se añade framework web ni se usa `client/` o `server/` para construir el sitio.

## Complexity Tracking

No hay incumplimientos de la constitución ni proyectos adicionales que requieran justificación.
