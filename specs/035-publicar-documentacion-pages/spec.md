# Feature Specification: Publicar documentación en GitHub Pages

**Feature Branch**: `035-publicar-documentacion-pages`

**Created**: 2026-12-03

**Status**: Draft

**Input**: User description: "Publicar en GitHub Pages gratis, desde un repositorio público, la documentación técnica integral, la referencia OpenAPI en modo de solo lectura y los resultados de capacidad, con navegación en español, controles de privacidad, despliegue automatizado y sin publicar la aplicación ni su API real."

## Clarifications

### Session 2026-12-03

- Q: ¿Cómo debe tratar la página API la URL local `http://127.0.0.1:8000` que aparece en el OpenAPI? → A: Ocultarla en la vista publicada y conservar rutas y esquemas (supuesto seguro adoptado para continuar la planificación).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consultar la documentación del proyecto (Priority: P1)

Una persona interesada en SIGEP-UNSCH abre el sitio público y consulta la documentación técnica integral, incluido el diagrama de arquitectura Mermaid.

**Why this priority**: Es el contenido principal del portal y permite conocer el sistema sin instalarlo.

**Independent Test**: Abrir la página de inicio publicada, recorrer la documentación y confirmar que el diagrama se presenta como diagrama y que los enlaces internos funcionan.

**Acceptance Scenarios**:

1. **Given** que la publicación terminó correctamente, **When** una persona abre la página de inicio, **Then** ve la documentación integral renderizada en español.
2. **Given** que la documentación contiene un diagrama Mermaid, **When** se muestra la página de inicio, **Then** el diagrama aparece legible y no solo como código fuente sin procesar.

---

### User Story 2 - Explorar la referencia de la API sin ejecutarla (Priority: P1)

Una persona desarrolladora consulta los contratos de la API para comprender sus rutas y modelos, sin enviar solicitudes a un servidor SIGEP real.

**Why this priority**: Hace accesible la referencia técnica y evita que la documentación pública se convierta en una vía de acceso a servicios o datos reales.

**Independent Test**: Abrir la página API y comprobar que carga la definición OpenAPI versionada, que las operaciones no se pueden ejecutar y que la página no genera solicitudes a una API real.

**Acceptance Scenarios**:

1. **Given** que existe la definición OpenAPI del proyecto, **When** la persona abre API, **Then** ve sus rutas, parámetros, esquemas y respuestas documentados.
2. **Given** que una operación aparece en la referencia, **When** la persona la inspecciona, **Then** la interfaz no ofrece “Try it out” ni permite enviar solicitudes.
3. **Given** que el sitio está publicado, **When** se carga API, **Then** no se contacta el dominio de una API real ni se muestran credenciales o datos de cuentas.

---

### User Story 3 - Consultar resultados de capacidad (Priority: P2)

Una persona interesada en el rendimiento revisa el informe de capacidad y sus límites documentados.

**Why this priority**: Publica evidencia técnica útil para revisión sin presentar las mediciones como garantía de producción.

**Independent Test**: Abrir Capacidad y confirmar que se renderiza el informe versionado, incluidos sus resultados y limitaciones.

**Acceptance Scenarios**:

1. **Given** que el informe está versionado, **When** la persona abre Capacidad, **Then** puede leer el contenido de `RESULTADO-CAPACIDAD.md`.
2. **Given** que el informe explica límites de las mediciones, **When** se presenta en el sitio, **Then** esos límites y notas se conservan.

---

### User Story 4 - Navegar y verificar la publicación (Priority: P2)

Una persona puede moverse entre Inicio, API y Capacidad. Una persona con permisos de administración puede activar Pages y verificar la dirección publicada.

**Why this priority**: La navegación hace descubribles las tres áreas, y las instrucciones permiten mantener el sitio disponible desde el repositorio público.

**Independent Test**: Usar los enlaces de navegación desde cada página y seguir la guía de activación hasta confirmar que la URL pública sirve las tres páginas.

**Acceptance Scenarios**:

1. **Given** que la persona está en cualquiera de las páginas, **When** usa la navegación, **Then** puede acceder a Inicio, API y Capacidad.
2. **Given** que Pages aún no está activado, **When** una persona administradora sigue la guía, **Then** configura `Settings → Pages → Source: GitHub Actions` y puede identificar dónde verificar la URL.
3. **Given** que se publica un cambio documental o se solicita ejecución manual, **When** se completa el flujo de publicación, **Then** se actualiza el sitio sin compilar el portal Next.js ni la API.

### Edge Cases

- La definición OpenAPI no está disponible o no es JSON válido: la publicación debe fallar con un error identificable y no sustituirla por contenido vacío.
- El informe de capacidad no está presente: la publicación debe fallar claramente y no mostrar una página que parezca válida pero esté incompleta.
- La ruta del repositorio incluye un subdirectorio de proyecto: los enlaces, recursos y navegación deben conservar la base URL correcta de GitHub Pages.
- Un documento Markdown incluye enlaces o imágenes relativos: su comportamiento debe ser correcto o su limitación debe quedar documentada.
- La descripción OpenAPI incluye direcciones de servidor: la vista pública debe ocultar la lista `servers`, bloquear la ejecución interactiva y no enviar tráfico a esos destinos.
- Un cambio solo en código de aplicación no coincide con los filtros de publicación documental; una solicitud manual permite regenerar el sitio cuando haga falta.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sitio MUST ofrecer tres páginas navegables y en español: Inicio, API y Capacidad.
- **FR-002**: Inicio MUST presentar el contenido de `docs/05-documentacion-integral/README.md` renderizado, incluidos sus enlaces y el diagrama Mermaid.
- **FR-003**: API MUST presentar `server/openapi.json` con sus operaciones y modelos en una interfaz de consulta.
- **FR-004**: API MUST estar en modo de solo lectura: ocultará la lista `servers`, no mostrará ni habilitará “Try it out”, no ejecutará operaciones ni enviará solicitudes a servidores.
- **FR-005**: Capacidad MUST presentar `specs/031-escalabilidad-capacidad/resultados/RESULTADO-CAPACIDAD.md` renderizado.
- **FR-006**: Las tres páginas MUST compartir navegación visible y operable con teclado, identidad institucional básica y diseño legible en escritorio y móvil.
- **FR-007**: El workflow MUST activarse con push a `main` que modifique `docs/**`, `specs/031-*/resultados/**` o `server/openapi.json`, y mediante `workflow_dispatch`.
- **FR-008**: El proceso MUST generar los archivos estáticos en una carpeta temporal y desplegarlos en GitHub Pages sin compilar `client/` ni `server/`.
- **FR-009**: El workflow MUST estar en `.github/workflows/pages.yml`, utilizar `actions/upload-pages-artifact` y `actions/deploy-pages`, los permisos mínimos `contents: read`, `pages: write` e `id-token: write`, y el grupo de concurrencia `pages`.
- **FR-010**: El contenido público MUST excluir secretos, `.env`, cuentas, contraseñas, tokens y datos personales; MUST evitar publicar el portal Next.js y la API operativa.
- **FR-011**: La documentación de esta spec MUST explicar cómo activar Pages seleccionando GitHub Actions como fuente y cómo comprobar la URL publicada.
- **FR-012**: La verificación MUST ejecutarse en GitHub Actions y comprobar que las tres páginas, los enlaces requeridos y el modo sin ejecución interactiva están presentes.
- **FR-013**: La publicación MUST usar herramientas gratuitas compatibles con un repositorio público y no requerir servicios de pago.
- **FR-014**: `probar-todo.ps1` MUST permanecer sin modificaciones; su resultado se informará tal como ocurra y no se declarará cinco `[OK]` si alguna comprobación falla.

### Key Entities

- **Portal documental**: Conjunto público de páginas Inicio, API y Capacidad.
- **Fuente documental**: Documento Markdown o definición OpenAPI versionada que alimenta una página.
- **Publicación**: Versión estática del portal generada desde los archivos fuente y alojada en la URL de Pages del repositorio.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Una persona puede acceder desde la navegación a las tres páginas, con todas las etiquetas y textos de interfaz en español.
- **SC-002**: Las páginas Inicio y Capacidad muestran el contenido de sus documentos fuente sin perder encabezados, enlaces ni bloques de código relevantes.
- **SC-003**: La definición OpenAPI se puede explorar y no se envía ninguna solicitud a un servidor SIGEP desde la página API.
- **SC-004**: Una publicación iniciada por cambios documentales o manualmente termina con las tres páginas estáticas disponibles en GitHub Pages.
- **SC-005**: La revisión del artefacto publicado no encuentra archivos `.env`, secretos, credenciales, datos personales ni la aplicación operativa.
- **SC-006**: Los pasos documentados permiten a una persona administradora activar Pages y confirmar la URL final del sitio.

## Assumptions

- El repositorio será público y la organización permite GitHub Pages con fuente GitHub Actions.
- Los documentos Markdown y `server/openapi.json` son las fuentes autoritativas; no se copiarán manualmente a fuentes divergentes.
- La documentación de capacidad mantiene las limitaciones de sus resultados y no representa una promesa de servicio en producción.
- El portal y la API reales requieren infraestructura con servidor y quedan fuera de esta publicación; su despliegue se tratará en la spec de Oracle Cloud.
- La protección de la API documental se resuelve deshabilitando la ejecución interactiva y evitando destinos reales, sin necesidad de publicar credenciales.
- El flujo de verificación no debe cambiar los cinco resultados esperados de `probar-todo.ps1`; si el entorno hace fallar alguna comprobación, se conserva y comunica el resultado real.
