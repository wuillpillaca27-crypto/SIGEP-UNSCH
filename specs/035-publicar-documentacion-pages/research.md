# Investigación: publicación documental en GitHub Pages

Fecha: 2026-12-03

## Decisiones

### Publicar como artefacto estático con GitHub Actions

- **Decisión**: Construir los archivos en `$RUNNER_TEMP`, subirlos como artefacto de Pages y desplegarlos mediante el workflow personalizado requerido.
- **Razón**: La documentación requiere transformar Markdown y el JSON de OpenAPI. GitHub documenta el flujo de workflow personalizado como generación estática, carga con `actions/upload-pages-artifact` y despliegue con `actions/deploy-pages`; también documenta la publicación inicial y la fuente GitHub Actions en Settings → Pages.
- **Alternativas consideradas**: Publicación directa desde rama/carpeta `docs/` (no permite transformar las tres fuentes ni eliminar `servers`); compilar el portal Next.js (fuera de alcance y requiere servidor para la aplicación).
- **Fuentes**: [GitHub Docs: configuración de fuente Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [GitHub Docs: despliegue automático](https://docs.github.com/en/get-started/start-your-journey/deploying-your-website-automatically), [upload-pages-artifact](https://github.com/actions/upload-pages-artifact), [deploy-pages](https://github.com/actions/deploy-pages).

### Permisos mínimos y versiones de acciones

- **Decisión**: Separar generación y despliegue; usar lectura de contenido para generación y otorgar al job de despliegue `pages: write` e `id-token: write`. El despliegue usa el entorno `github-pages` y el grupo de concurrencia `pages`.
- **Razón**: `deploy-pages` documenta que Pages requiere `pages: write` y la emisión OIDC requiere `id-token: write`; GitHub recomienda asociar el deployment al entorno `github-pages`. Las versiones estables consultadas al planificar son `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-pages-artifact@v5` y `actions/deploy-pages@v5`. Los tags/versiones deben comprobarse y quedar bloqueados en el workflow al implementarlo.
- **Alternativas consideradas**: Permisos de escritura globales para todo el workflow (más amplios de lo necesario); workflow Pages integrado a CI de aplicación (mezcla alcance y permisos).
- **Fuentes**: [deploy-pages README y permisos](https://github.com/actions/deploy-pages#security-considerations), [upload-pages-artifact README](https://github.com/actions/upload-pages-artifact), [releases checkout](https://github.com/actions/checkout/releases), [releases setup-node](https://github.com/actions/setup-node/releases), [releases deploy-pages](https://github.com/actions/deploy-pages/releases).

### Renderizado Markdown y diagramas

- **Decisión**: Usar `markdown-it` con HTML crudo deshabilitado, `markdown-it-anchor` para los IDs de encabezado y alojar localmente `mermaid` para procesar bloques `mermaid` con `securityLevel: "strict"`.
- **Razón**: El renderizador permite generar HTML sin publicar un servidor y tratar el Markdown como contenido; la guía de seguridad del proyecto recomienda no habilitar HTML crudo y advierte sobre URLs peligrosas. El plugin de encabezados agrega IDs para que el índice interno funcione. Mermaid documenta `securityLevel: strict` como el nivel predeterminado que codifica etiquetas HTML y deshabilita acciones de clic. Los activos locales evitan que la página dependa de CDN.
- **Alternativas consideradas**: Dejar el diagrama como bloque de código sin renderizar (no satisface FR-002); cargar Mermaid desde CDN (dependencia externa en tiempo de visita); permitir HTML crudo en Markdown (amplía superficie de inyección); generar IDs con regex propia (arriesga discrepancias de slug y anchors).
- **Fuentes**: [markdown-it: seguridad](https://github.com/markdown-it/markdown-it/blob/master/docs/safety.md), [markdown-it-anchor](https://github.com/valeriangalliat/markdown-it-anchor), [Mermaid: uso y seguridad](https://mermaid.js.org/config/usage.html).

### Referencia OpenAPI sin ejecución

- **Decisión**: Copiar los activos de `swagger-ui-dist` al sitio, cargar `openapi.json` desde una ruta local, quitar `servers` de la copia de publicación, usar `supportedSubmitMethods: []` y desactivar el validador remoto con `validatorUrl: null`.
- **Razón**: Swagger UI documenta que una lista vacía de `supportedSubmitMethods` deshabilita “Try it out” sin quitar operaciones de la pantalla, y permite deshabilitar el validador asignándole `null`. `swagger-ui-dist` ofrece los activos listos para alojarse en sitio estático. El filtrado de `servers` evita sugerir un destino de API y se limita al artefacto público.
- **Alternativas consideradas**: Dejar habilitado “Try it out” apuntando al host local documentado (riesgo de confundirlo con el runtime); servir el JSON original sin retirar `servers` (mantiene una dirección que puede inducir solicitudes); cargar Swagger desde CDN (dependencia de red externa).
- **Fuentes**: [Swagger UI: configuración](https://swagger.io/docs/open-source-tools/swagger-ui/usage/configuration/), [Swagger UI: instalación estática](https://swagger.io/docs/open-source-tools/swagger-ui/usage/installation/), [swagger-ui-dist](https://www.npmjs.com/package/swagger-ui-dist).

### Paquete de herramientas separado

- **Decisión**: Mantener dependencias y scripts en `tools/pages/` con lockfile, usar Node 24 y no cambiar manifiestos de `client/` ni `server/`.
- **Razón**: Node es compatible con la automatización existente, y Mermaid actual documenta Node 22.12 o posterior para la distribución NPM. Aislar las dependencias limita el cambio de stack y evita que una publicación documental compile aplicaciones.
- **Alternativas consideradas**: Añadir dependencias al root o al cliente (acoplamiento a la aplicación); construir solo con el shell (dificulta transformar Markdown, Mermaid y OpenAPI con pruebas consistentes).
- **Fuentes**: [Mermaid: instalación y requisitos](https://mermaid.js.org/intro/getting-started.html).

### Enlaces a documentos fuera de las tres páginas

- **Decisión**: Mantener anclas de la página y convertir enlaces relativos a otros archivos del repositorio en enlaces a la vista de archivos de la rama `main`, con el repositorio detectado en CI y local.
- **Razón**: Preserva los enlaces documentales de la guía sin incluir al sitio copias no seleccionadas de documentos o carpetas.
- **Alternativas consideradas**: Copiar todo `docs/` o `specs/` (publica un alcance mayor al solicitado y complica el control de privacidad); dejar enlaces relativos (se rompen en Pages).

## Consecuencias y límites conocidos

- El Markdown se interpreta como contenido confiable versionado, pero HTML crudo no se procesa y el generador valida rutas y protocolo de enlaces.
- La página necesita JavaScript local para renderizar Swagger UI y Mermaid; texto y estructura base permanecen en HTML estático.
- La fuente de repositorio público debe revisarse antes de publicar si se agregan informes o documentación que pudieran incluir datos personales.
- GitHub Pages sirve el sitio; no ofrece proceso de servidor para la aplicación Next.js o API, que quedan fuera de este alcance.
