# Contrato: Portal documental estático

## Rutas públicas

| Ruta | Contenido | Requisito |
|---|---|---|
| `/` | Documentación técnica integral derivada del README y diagrama Mermaid | Español; enlaces de sección locales; enlaces a otros archivos del repo apuntan a su vista en GitHub. |
| `/api/` | Swagger UI y copia transformada de OpenAPI | Operaciones y modelos visibles; `servers` ausente; sin “Try it out”; validador remoto desactivado. |
| `/capacidad/` | Informe de capacidad derivado de `RESULTADO-CAPACIDAD.md` | Conserva resultados, alcance y limitaciones del informe. |

Las rutas y activos deben funcionar tanto en un dominio de usuario como en el subdirectorio habitual de Pages para un repositorio de proyecto.

## Recursos servidos localmente

- `openapi.json`: copia del contrato que conserva rutas, respuestas y modelos, pero no contiene `servers`.
- Activos JS/CSS de Mermaid y Swagger UI: versiones de lockfile copiadas desde dependencias del paquete aislado.
- No se carga código de CDN ni se solicitan endpoints de la API SIGEP.

## Navegación y accesibilidad

- Enlaces comunes con etiquetas en español: **Inicio**, **API**, **Capacidad**.
- Navegación por teclado, foco visible, encabezados jerárquicos y diseño adaptable a móvil.
- Los enlaces externos a GitHub se identifican semánticamente y no modifican la navegación interna.

## Contrato de despliegue

- Fuente de Pages: GitHub Actions.
- Artefacto: salida estática generada en `$RUNNER_TEMP` y verificada antes de cargarla.
- Permisos por job: generación solo lectura (`contents: read`); publicación `pages: write` e `id-token: write`.
- Environment: `github-pages`; concurrency group: `pages`.
- El workflow se activa por los eventos y filtros especificados en FR-007.
