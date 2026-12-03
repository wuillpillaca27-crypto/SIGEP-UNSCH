---
description: "Tareas para publicar la documentación de SIGEP-UNSCH en GitHub Pages"
---

# Tareas: Publicar documentación en GitHub Pages

**Documentos de entrada**: `specs/035-publicar-documentacion-pages/spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/portal-estatico.md`, `quickstart.md`.

**Pruebas**: La Spec 035 requiere verificaciones automatizadas en GitHub Actions y comprobar el artefacto, las rutas y los límites de privacidad. Por eso se incluyen pruebas estáticas bajo `tests/pages/`; no se compila ni se prueba `client/` o `server/`.

**Organización**: Las tareas se dividen por historia. Inicio, API y Capacidad se pueden construir como incrementos independientes; el workflow de publicación depende de que las tres páginas estén integradas.

## Fase 1: Setup

**Propósito**: Preparar las herramientas aisladas para construir el sitio.

- [X] T001 Crear el paquete aislado `tools/pages/package.json` y `tools/pages/package-lock.json` con Node 24, scripts `build` (`scripts/generar-sitio.mjs`) y `test` (`node --test` más `scripts/verificar-sitio.mjs`), y dependencias `markdown-it`, `markdown-it-anchor`, `mermaid` y `swagger-ui-dist`; registrar versiones bloqueadas y revisar licencias. Evidencia: `tools/pages/package.json`, `tools/pages/package-lock.json`; `npm.cmd install --prefix tools/pages` terminó con 0 vulnerabilidades reportadas.

---

## Fase 2: Fundamentos

**Propósito**: Establecer validación de fuentes y una plantilla estática común antes de construir las páginas.

- [X] T002 [P] Crear `tests/pages/fuentes.test.mjs` para verificar que el generador acepta únicamente las tres rutas documentales aprobadas y rechaza fuentes faltantes, OpenAPI inválido y rutas que salen del repositorio. Evidencia: `tests/pages/fuentes.test.mjs` contiene los casos de allowlist, ruta fuera de alcance, fuente ausente y JSON inválido.
- [X] T003 Implementar lectura de fuentes con lista permitida y validación de rutas en `tools/pages/scripts/fuentes.mjs`; aplicar las definiciones `Fuente documental.ruta`, `Fuente documental.formato` y `Fuente documental.contenido` de `data-model.md`. Evidencia: `tools/pages/scripts/fuentes.mjs`; `node --test tests/pages/fuentes.test.mjs tests/pages/plantilla.test.mjs` aprobó 6/6.
- [X] T004 [P] Crear `tests/pages/plantilla.test.mjs` para verificar navegación española común, enlaces relativos compatibles con la base URL del proyecto, estructura semántica y navegación por teclado. Evidencia: `tests/pages/plantilla.test.mjs` cubre idioma, navegación accesible, rutas relativas y foco/enlaces.
- [X] T005 Implementar `tools/pages/scripts/plantilla.mjs`, `tools/pages/scripts/markdown.mjs`, `tools/pages/scripts/generar-sitio.mjs` y `tools/pages/assets/estilos.css` con plantilla compartida, navegación, generación bajo `PAGES_OUTPUT_DIR` y carga automática de módulos de página; aplicar las definiciones `Publicación.baseUrl`, `Publicación.rutas`, `Publicación.activosLocales` y `Publicación.destinoTemporal` de `data-model.md`.
  Evidencia: `tools/pages/scripts/plantilla.mjs`, `markdown.mjs`, `generar-sitio.mjs`, `assets/estilos.css`; navegación relativa, enlaces al repositorio y salida temporal verificados por `tests/pages/plantilla.test.mjs` y `tests/pages/publicacion.test.mjs`.

**Punto de control**: El generador valida las entradas y puede producir el esqueleto estático compartido sin compilar `client/` o `server/`.

---

## Fase 3: Historia 1 - Consultar la documentación del proyecto (Prioridad: P1, MVP)

**Objetivo**: Mostrar el README técnico integral con Mermaid y conservar su índice y enlaces.

**Prueba independiente**: Generar el sitio con las fuentes actuales y verificar que `index.html` presenta las 17 secciones, los anchors del índice, el diagrama Mermaid procesable y enlaces a archivos del repositorio que apuntan a GitHub.

### Pruebas para Historia 1

- [X] T006 [P] [US1] Crear `tests/pages/inicio.test.mjs` para comprobar renderizado de `docs/05-documentacion-integral/README.md`, encabezados y anchors, conversión de fences Mermaid, enlaces internos y recursos Mermaid locales. Evidencia: `tests/pages/inicio.test.mjs` cubre secciones, anchor, Mermaid, enlaces al repositorio y referencias de scripts locales.

### Implementación para Historia 1

- [X] T007 [P] [US1] Implementar el módulo independiente `tools/pages/scripts/pages/inicio.mjs` para renderizar el README con `markdown-it` y `markdown-it-anchor`, HTML crudo deshabilitado, reescritura de enlaces del repositorio a la rama `main` y Mermaid local con `securityLevel: "strict"`; emitir `index.html` y copiar solo el activo Mermaid necesario.
  Evidencia: `tools/pages/scripts/pages/inicio.mjs`; `tests/pages/inicio.test.mjs` verifica las 17+ secciones, anchors, enlace a main y Mermaid local.

**Punto de control**: La página de inicio se puede generar y validar de forma independiente.

**Paralelismo de US1**: T006 puede ejecutarse en paralelo con T008 y T010 porque usan archivos de prueba separados; T007 sigue a T006 y también puede desarrollarse junto a T009 y T011.

---

## Fase 4: Historia 2 - Explorar la referencia API sin ejecutarla (Prioridad: P1)

**Objetivo**: Permitir explorar rutas y esquemas del OpenAPI sin conectar con servidores.

**Prueba independiente**: Generar `api/index.html` y el JSON derivado; comprobar que las rutas y esquemas se conservan, `servers` se elimina, la ejecución interactiva está desactivada y los recursos son locales.

### Pruebas para Historia 2

- [X] T008 [P] [US2] Crear `tests/pages/api.test.mjs` para verificar que la copia OpenAPI conserva `paths`, `components` e `info`, omite `servers`, y que la configuración de Swagger UI usa `supportedSubmitMethods: []`, `validatorUrl: null` y el JSON local. Evidencia: `tests/pages/api.test.mjs` comprueba además la versión OpenAPI y que el JSON fuente conserva su lista original.

### Implementación para Historia 2

- [X] T009 [P] [US2] Implementar el módulo independiente `tools/pages/scripts/pages/api.mjs` para transformar solo la copia pública de `server/openapi.json`, preservar `Documento OpenAPI.openapi`, `Documento OpenAPI.info`, `Documento OpenAPI.paths` y `Documento OpenAPI.components`, aplicar `Documento OpenAPI.servers`, `Documento OpenAPI.ejecucionInteractiva` y `Documento OpenAPI.validadorRemoto` según `data-model.md`, generar `api/index.html` y alojar localmente los activos de `swagger-ui-dist`.
  Evidencia: `tools/pages/scripts/pages/api.mjs`; `tests/pages/api.test.mjs` comprueba el contrato preservado, ausencia de `servers` y modo sin ejecución.

**Punto de control**: El JSON canónico `server/openapi.json` permanece intacto y la página API no ofrece acciones ejecutables.

**Paralelismo de US2**: T008 puede ejecutarse en paralelo con T006 y T010; T009 sigue a T008 y trabaja en su módulo propio.

---

## Fase 5: Historia 3 - Consultar resultados de capacidad (Prioridad: P2)

**Objetivo**: Mostrar el informe de capacidad respetando sus resultados y limitaciones.

**Prueba independiente**: Generar `capacidad/index.html` y comprobar que conserva el contenido, tablas, encabezados, advertencias y enlaces del informe.

### Pruebas para Historia 3

- [X] T010 [P] [US3] Crear `tests/pages/capacidad.test.mjs` para comparar el informe renderizado con `specs/031-escalabilidad-capacidad/resultados/RESULTADO-CAPACIDAD.md`, incluidos resultados, tablas y notas de alcance. Evidencia: `tests/pages/capacidad.test.mjs` comprueba resultados, tabla y limitación del documento fuente.

### Implementación para Historia 3

- [X] T011 [P] [US3] Implementar el módulo independiente `tools/pages/scripts/pages/capacidad.mjs` para renderizar el informe de capacidad con el diseño compartido y enlaces de repositorio correctos en `capacidad/index.html`.
  Evidencia: `tools/pages/scripts/pages/capacidad.mjs`; `tests/pages/capacidad.test.mjs` comprueba resultados, tabla y limitaciones.

**Punto de control**: La página de capacidad se genera independientemente y no presenta la medición como garantía de producción.

**Paralelismo de US3**: T010 puede ejecutarse en paralelo con T006 y T008; T011 sigue a T010 y trabaja en su módulo propio.

---

## Fase 6: Historia 4 - Navegar y verificar la publicación (Prioridad: P2)

**Objetivo**: Navegar entre las tres páginas, publicar el sitio mediante GitHub Actions y documentar cómo activar/verificar Pages.

**Prueba independiente**: Verificar enlaces de navegación en las tres páginas y ejecutar el workflow de Pages para confirmar que genera, valida y publica el artefacto; la URL se obtiene del resumen del despliegue y de Settings � ’ Pages.

### Pruebas para Historia 4

- [X] T012 [P] [US4] Crear `tests/pages/publicacion.test.mjs` para comprobar que las tres páginas enlazan entre sí, los paths de build funcionan bajo el subdirectorio de Pages y el contrato del workflow conserva filtros, permisos, concurrencia y acciones requeridos. Evidencia: `tests/pages/publicacion.test.mjs` incluye integración del generador y aserciones del workflow Pages.

### Implementación para Historia 4

- [X] T013 [US4] Crear `.github/workflows/pages.yml` con push a `main` limitado a `docs/**`, `specs/031-*/resultados/**` y `server/openapi.json`, `workflow_dispatch`, `actions/checkout@v7`, `actions/setup-node@v7` con Node 24, `PAGES_OUTPUT_DIR` bajo `$RUNNER_TEMP`, ejecución de `npm ci --prefix tools/pages`, build y pruebas, carga con `actions/upload-pages-artifact`, despliegue con `actions/deploy-pages`, permisos por job, environment `github-pages` y concurrency group `pages`.
  Evidencia: `.github/workflows/pages.yml`; `tests/pages/publicacion.test.mjs` valida filtros, permisos, concurrencia, Node, artefacto y despliegue.
- [X] T014 [P] [US4] Actualizar `specs/035-publicar-documentacion-pages/quickstart.md` con los pasos finales para elegir Settings � ’ Pages � ’ Source: GitHub Actions, iniciar el workflow manualmente si hace falta y verificar la URL publicada en el resumen de Actions y Settings � ’ Pages.
  Evidencia: `specs/035-publicar-documentacion-pages/quickstart.md` documenta Settings → Pages, Run workflow y verificación de las tres rutas.

**Punto de control**: La publicación documenta la activación inicial y ofrece tres rutas estáticas bajo la URL de Pages del repositorio.

**Paralelismo de US4**: Una vez integradas las tres páginas, T012 y T014 pueden realizarse en paralelo; T013 implementa el workflow tras el contrato de prueba T012.

---

## Fase 7: Pulido y validación transversal

**Propósito**: Validar privacidad, artefacto, vista local y límites de alcance.

- [X] T015 [P] Crear `tests/pages/artefacto.test.mjs` para detectar archivos `.env`, patrones de secretos, archivos fuera de la lista permitida, bundles de `client/` o `server/`, listas `servers`, destinos ejecutables y referencias a CDN o validador remoto en el artefacto; la revisión manual de datos personales se registra en T018. Evidencia: `tests/pages/artefacto.test.mjs` contiene casos positivos y negativos para `.env`, servidores OpenAPI, recursos remotos y patrones de credenciales.
- [X] T016 Implementar `tools/pages/scripts/verificar-sitio.mjs` para inspeccionar el directorio final, fallar si falta una página o activo, comprobar la navegación y ejecutar las aserciones de privacidad y modo de solo lectura usadas por GitHub Actions.
  Evidencia: `tools/pages/scripts/verificar-sitio.mjs`; `tests/pages/artefacto.test.mjs` y `npm test --prefix tools/pages` (14/14) validan rutas, activos, navegación y privacidad.
- [ ] T017 Ejecutar `npm ci --prefix tools/pages`, `npm run build --prefix tools/pages`, `npm test --prefix tools/pages` y la vista previa de las tres rutas con Docker/Nginx en modo de solo lectura; registrar los resultados reales en `specs/035-publicar-documentacion-pages/quickstart.md` y resolver cualquier error del sitio.
  Pendiente justificado: `npm ci`, build y 14/14 pruebas completaron; la vista previa Docker/Nginx no pudo ejecutarse porque el motor Docker denegó el acceso al pipe local. Cierre: habilitar el motor y abrir las tres rutas en localhost.
- [X] T018 Revisar manualmente las tres fuentes y el artefacto, confirmar que no contienen datos personales, que solo se publican las fuentes/recursos permitidos, que `server/openapi.json` y `probar-todo.ps1` no se modifican, y que no hay cambios funcionales en `client/` o `server/`.
  Evidencia: inspección de las fuentes y del artefacto temporal; solo se incluyen los tres documentos autorizados y recursos locales permitidos. La búsqueda de formatos de contacto e identificadores en ambas fuentes no encontró valores personales; las menciones a DNI/correo son descripciones de campos o del sistema. `server/openapi.json` y `probar-todo.ps1` sin cambios; no hay cambios funcionales en `client/` ni `server/`.
- [X] T019 Ejecutar `probar-todo.ps1` sin modificarlo, contar sus resultados `[OK]` y `[FALLA]`, y registrar el resultado real en `specs/035-publicar-documentacion-pages/quickstart.md`; investigar cualquier regresión atribuible al cambio.
  Evidencia: `probar-todo.ps1` ejecutado sin cambios; resultado 2 [OK] y 3 [FALLA] (Newman, k6 humo, k6 limitador), con error Docker de permisos documentado en `quickstart.md`. No se atribuyen al portal.
- [ ] T020 Ejecutar el workflow en GitHub Actions después de configurar Pages; comprobar los jobs de validación y despliegue, abrir Inicio/API/Capacidad en la URL del repositorio y registrar la dirección observada en `specs/035-publicar-documentacion-pages/quickstart.md`.
  Pendiente justificado: requiere activar Pages en GitHub, ejecutar el workflow y acceso al resumen de despliegue para registrar una URL real. Cierre: Settings → Pages → Source: GitHub Actions, correr el workflow y verificar las tres rutas publicadas.

---

## Dependencias y orden de ejecución

### Dependencias por fase

- **Setup (Fase 1)**: T001 prepara dependencias y comandos del generador.
- **Fundamentos (Fase 2)**: T002–T005 dependen de T001 y bloquean las historias.
- **Historias US1, US2 y US3**: dependen de T001 y T005; trabajan en módulos y pruebas separados y pueden construirse en paralelo una vez listos los fundamentos.
- **US4**: T012 depende de la existencia de los tres generadores (T007, T009 y T011); T013 utiliza los comandos del paquete preparados en T001 y se ejecuta después de integrar las tres páginas; T014 puede redactarse en paralelo con módulos de páginas.
- **Pulido**: T015–T018 dependen de las páginas integradas y el workflow; T019 requiere que Pages esté activado y el workflow desplegado.

### Oportunidades de paralelismo

- En Fundamentos, T002 y T004 son tareas de prueba en archivos distintos; T003 y T005 se ejecutan secuencialmente tras sus pruebas.
- Tras T005, los pares T006–T007, T008–T009 y T010–T011 pueden avanzar en paralelo porque usan módulos separados.
- T014 puede prepararse en paralelo con US1–US3, aunque la URL definitiva solo se registra después de T019.
- T015 puede desarrollarse en paralelo con US4; T016 se ejecuta después de T015 y antes de la validación final T017.

## Ejemplo de ejecución paralela

```text
Después de completar T001–T005:
  Grupo A: T006 � ’ T007 (Inicio)
  Grupo B: T008 � ’ T009 (API)
  Grupo C: T010 � ’ T011 (Capacidad)
Después, integrar US4 y el pulido transversal.
```

## Estrategia de implementación

### MVP

1. Completar setup y fundamentos (T001–T005).
2. Completar US1 (T006–T007) y validar la página Inicio localmente.
3. Completar US2 y US3 como incrementos independientes antes de activar publicación.
4. Completar US4, privacidad y workflow; desplegar solo después de pasar las comprobaciones.

### Entrega incremental

1. Plantilla, generador y controles de fuente listos.
2. Inicio/Mermaid validado.
3. API y Capacidad validadas por separado.
4. Workflow estático integrado, activación de Pages documentada y URL verificada.

### Conteo por fase

- Setup: 1 tarea.
- Fundamentos: 4 tareas.
- US1: 2 tareas.
- US2: 2 tareas.
- US3: 2 tareas.
- US4: 3 tareas.
- Pulido: 6 tareas.
- **Total: 20 tareas.**
