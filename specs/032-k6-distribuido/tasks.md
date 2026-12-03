# Tareas: Pruebas de capacidad distribuidas desde GitHub Actions

**Entrada**: artefactos de diseño de `specs/032-k6-distribuido/`

**Prerrequisitos**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/) y [quickstart.md](quickstart.md)

**Pruebas**: las piden la especificación (CE-002, CE-006, CE-009) y la constitución. Las pruebas de Jest se escriben antes de la implementación de cada historia y se ejecutan con `npm test` en `server/`, con cobertura. El cliente no se toca, pero `probar-todo.ps1` ejecuta sus pruebas con `npm test`, nunca con `npx jest`.

**Regla de cierre**: ninguna tarea de código se marca hecha sin `npm test` correcto en `server/`. Cada historia termina con `probar-todo.ps1` con 5 [OK], que se ejecuta sin otras pruebas en paralelo, porque comparten los puertos 55432 y 18000.

**Citas al modelo**: `data-model.md` → `Configuración.<campo>`, `CuentaDerivada.<campo>`, `Ejecución.<campo>`, `ResultadoParcial.<campo>` y `ResultadoCombinado.<campo>` remiten a las tablas y secciones homónimas de [data-model.md](data-model.md).

## Formato

`- [ ] T### [P?] [US#] Descripción con ruta de archivo`

- `[P]` indica que la tarea se puede hacer en paralelo: archivos distintos y sin dependencias pendientes.
- `[US#]` identifica la historia de [spec.md](spec.md). Las fases de Preparación, Fundamentos y Pulido no llevan esta etiqueta.
- Las fases de historia siguen el orden de dependencias, no el número:
  - US3 (cuentas) y US2 (salvaguardas) van antes que US1 (workflow), que las usa;
  - US4 (combinación) va antes que US1 y US5, que publican su resultado.

---

## Fase 1: Preparación

**Propósito**: línea base verde y arquitectura documentada antes de implementar.

- [X] T001 Comprobar que la rama `032-k6-distribuido` contiene la spec 031 integrada desde `main` y ejecutar `probar-todo.ps1`. Registrar el resultado (5 [OK] y totales de Jest server y client) en el «Registro de evidencias» de `specs/032-k6-distribuido/quickstart.md`. Si no hay 5 [OK], detenerse e informar.
  Evidencia: `probar-todo.ps1`, `specs/032-k6-distribuido/quickstart.md`.
- [X] T002 [P] Añadir a `docs/02-arquitectura-software/componentes-arquitectonicos.md` el componente «Generador de carga distribuido»:
  - ejecutores de GitHub con k6 por segmentos;
  - combinador;
  - cuentas derivadas de una semilla;
  - modo `SIGEP_SERVIDOR_PRUEBAS`.
  La constitución exige documentarlo antes de implementar.
  Evidencia: `docs/02-arquitectura-software/componentes-arquitectonicos.md`.
- [X] T003 [P] Añadir a `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md` la relación «Ejecutores de GitHub Actions → HTTPS → Nginx del servidor de pruebas» y su límite: solo servidores de pruebas propios, nunca producción en uso.

---

  Evidencia: `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md`.
## Fase 2: Fundamentos (bloquean todas las historias)

**Propósito**: derivación de cuentas y perfil configurable, compartidos por la siembra, k6, la combinación y la simulación.

- [X] T004 [P] Escribir `server/scripts/cuentas-derivadas.test.js`. Debe cubrir:
  - vectores fijos de `contrasena(semilla, n)` con una semilla sintética;
  - `correo(n)` y `dni(n)` según `data-model.md` → `CuentaDerivada.email` y `CuentaDerivada.dni`;
  - `rangoDeSegmento(i, N, vus)` sin solapes, con cobertura de los `N·⌈V/N⌉` usuarios virtuales y rechazo por encima de 20 000;
  - `validarSemilla` según `data-model.md` → `Configuración.SIGEP_CARGA_SEMILLA`;
  - semillas distintas dan contraseñas distintas;
  - la copia de k6 (`tests/k6/cuentas-derivadas.js`, cargada como texto y evaluada con `crypto` de Node simulando `k6/crypto`) produce los mismos vectores.
  Evidencia: `server/scripts/cuentas-derivadas.test.js`, `tests/k6/cuentas-derivadas.js`.
- [X] T005 Implementar `server/scripts/cuentas-derivadas.js` (CommonJS, puro) según [contracts/cuentas-derivadas.md](contracts/cuentas-derivadas.md) y `data-model.md` → `CuentaDerivada.email`, `CuentaDerivada.dni`, `CuentaDerivada.password` y `Configuración.SIGEP_CARGA_SEMILLA`:
  - `validarSemilla`, `contrasena`, `correo`, `dni`, `codigoUniv` y `rangoDeSegmento`;
  - prefijo de mensaje `sigep-carga-v1:`;
  - mensajes de error en español, sin mostrar nunca la semilla.
  Evidencia: `server/scripts/cuentas-derivadas.js`.
- [X] T006 [P] Implementar `tests/k6/cuentas-derivadas.js` (módulo de k6), equivalente a T005, con `crypto.hmac("sha256", semilla, mensaje, "base64rawurl")` de `k6/crypto`. Exporta `cuentaDerivada(n, semilla)` → `{ Correo, "Contraseña" }`, con los mismos campos que `leerCuentas` para reutilizar `iniciarSesiones`.
  Evidencia: `tests/k6/cuentas-derivadas.js`.
- [X] T007 [P] Ampliar `server/scripts/resumen-capacidad.test.js` con `configurar({ meta, duracionEscalonS, duracionSostenidaS })`:
  - por defecto, escalones 40–220, 120 s y 600 s, idénticos a la spec 031;
  - con meta 100, escalones proporcionales, sin repetidos y sin superar la meta;
  - con meta 20 y duraciones cortas, `etapas()` y `faseEn()` coherentes;
  - una meta fuera de 1–220 se rechaza (`data-model.md` → `Configuración.META`).
  Evidencia: `server/scripts/resumen-capacidad.test.js`.
- [X] T008 Implementar `configurar()` en `tests/k6/resumen-capacidad.js` (research R14), sin cambiar el comportamiento por defecto ni el texto del resumen de la spec 031. Hacer que `tests/k6/perfiles.js` lea `META`, `DURACION_ESCALON_S` y `DURACION_SOSTENIDA_S` (`data-model.md` → `Configuración.META`, `Configuración.DURACION_ESCALON_S` y `Configuración.DURACION_SOSTENIDA_S`).

**Punto de control**: `npm test` en `server/` correcto. `npm run test:api:capacidad` no se repite (25 min); su perfil por defecto queda cubierto por las pruebas de T007.

---

  Evidencia: `tests/k6/resumen-capacidad.js`, `tests/k6/perfiles.js`.
## Fase 3: Historia de usuario 3 - Cuentas de carga sin archivos de credenciales (P1)

**Objetivo**: el servidor de pruebas siembra 20 000 cuentas derivadas y acepta un límite de login elevado solo en modo explícito de servidor de pruebas.

**Prueba independiente**: sembrar 100 cuentas derivadas con una semilla de prueba en el PostgreSQL local y comprobar con Jest que inician sesión con la contraseña derivada, sin ningún archivo de cuentas.

### Pruebas (antes de implementar)

- [X] T009 [P] [US3] Escribir `server/scripts/servidor-pruebas.test.js`:
  - `resolverLimiteLogin` con `NODE_ENV=production`: sin `SIGEP_SERVIDOR_PRUEBAS`, rechaza un valor distinto de 10; con `SIGEP_SERVIDOR_PRUEBAS=1`, lo acepta; con cualquier otro valor de la variable, lo rechaza (`data-model.md` → `Configuración.SIGEP_SERVIDOR_PRUEBAS` y `Configuración.SIGEP_LOGIN_LIMITE`);
  - `deploy/docker-compose.prod.yml` y `deploy/.env.prod.example` no contienen `SIGEP_SERVIDOR_PRUEBAS` ni `SIGEP_CARGA_SEMILLA`.
  Evidencia: `server/scripts/servidor-pruebas.test.js`, `deploy/docker-compose.prod.yml`, `deploy/.env.prod.example`.
- [X] T010 [P] [US3] Probar el modo `--derivadas` (implementado en `server/scripts/sembrar-derivadas.test.js`, archivo propio para no mezclar suites de PostgreSQL con la spec 031):
  - unitarias: semilla inválida; producción sin modo de pruebas; base no local sin modo de pruebas; base no local con modo de pruebas;
  - con PostgreSQL de pruebas y 100 cuentas: creación del programa sintético y sus 3 plantillas (`data-model.md` → «Programa sintético»); cuenta `n` con `CuentaDerivada.email`, `CuentaDerivada.dni` y `CuentaDerivada.password` válidas para `contrasena(n)`; matrícula, borrador, 3 validaciones e historial;
  - idempotencia (`ya_sembradas`), ampliar de 100 a 120, rechazo «semilla distinta» sin escrituras y `--rollback-derivadas`;
  - no se escribe ningún TSV.

  Evidencia: `server/scripts/sembrar-derivadas.test.js`.
### Implementación

- [X] T011 [US3] En `server/src/identidad.js` (`data-model.md` → `Configuración.SIGEP_SERVIDOR_PRUEBAS` y `Configuración.SIGEP_LOGIN_LIMITE`), ampliar `resolverLimiteLogin`: con `NODE_ENV=production` admite un valor distinto de 10 solo si `SIGEP_SERVIDOR_PRUEBAS === "1"` (research R8). En `server/src/index.js`, registrar al arrancar `{"nivel":"warn","evento":"servidor_de_pruebas_activo"}` cuando esté activo.
  Evidencia: `server/src/identidad.js`, `server/src/index.js`.
- [X] T012 [US3] Implementar en `server/scripts/sembrar-carga.js` (`data-model.md` → `CuentaDerivada.email`, `CuentaDerivada.dni`, `CuentaDerivada.password`, `Configuración.SIGEP_CARGA_SEMILLA` y `Configuración.SIGEP_SERVIDOR_PRUEBAS`) las opciones `--derivadas` y `--rollback-derivadas` según [contracts/cuentas-derivadas.md](contracts/cuentas-derivadas.md) y research R7 y R9:
  - guardas de destino con `SIGEP_SERVIDOR_PRUEBAS`;
  - programa sintético;
  - hashes con `node:worker_threads` (`os.availableParallelism()` hilos) y coste 8 por defecto (`data-model.md` → `Configuración.SIGEP_CARGA_BCRYPT_COSTO`);
  - lotes con `createMany`;
  - idempotencia por la cuenta 1;
  - salida JSON sin datos sensibles.
  El modo con TSV de la spec 031 no cambia.
  Evidencia: `server/scripts/sembrar-carga.js`.
- [X] T013 [P] [US3] Crear `deploy/docker-compose.servidor-pruebas.yml`, una capa sobre el Compose de producción que pasa a `api` `SIGEP_SERVIDOR_PRUEBAS`, `SIGEP_LOGIN_LIMITE` y `SIGEP_CARGA_SEMILLA`, y `deploy/.env.servidor-pruebas.example` sin valores secretos. Comprobar `docker compose -f deploy/docker-compose.prod.yml -f deploy/docker-compose.servidor-pruebas.yml config`.
  Evidencia: `deploy/docker-compose.servidor-pruebas.yml`, `deploy/.env.servidor-pruebas.example`.
- [X] T014 [US3] Medir en local la siembra de 20 000 cuentas derivadas (CE-008, menos de 5 min) contra el PostgreSQL de pruebas y registrar el tiempo y los núcleos en el «Registro de evidencias» de `specs/032-k6-distribuido/quickstart.md`.

**Punto de control**: `npm test` en `server/` correcto y `probar-todo.ps1` con 5 [OK]. El límite de login de producción sigue siendo 10 (T009).

---

  Evidencia: `specs/032-k6-distribuido/quickstart.md`, `probar-todo.ps1`.
## Fase 4: Historia de usuario 2 - Evitar pruebas accidentales o contra servidores ajenos (P1)

**Objetivo**: toda ejecución inválida se rechaza antes de la aprobación y de cualquier carga.

**Prueba independiente**: las pruebas de Jest de `validar-entradas.js` cubren cada rechazo de [contracts/workflow.md](contracts/workflow.md) con DNS y HTTPS simulados.

- [X] T015 [P] [US2] Escribir en `server/scripts/distribuida.test.js` (bloque «validar-entradas») un caso por fila de la tabla de rechazos de [contracts/workflow.md](contracts/workflow.md) (`data-model.md` → `Configuración.base_url`, `Configuración.confirmacion`, `Configuración.entorno_de_pruebas`, `Configuración.generadores`, `Configuración.meta_por_segundo`, `Configuración.SIGEP_DOMINIOS_PRODUCCION` y `Configuración.SIGEP_CARGA_SEMILLA`). Casos:
  - `unsch.edu.pe`, `sigep.unsch.edu.pe` y `UNSCH.EDU.PE.` bloqueados;
  - `unsch.edu.pe.example.com` permitido;
  - `entorno_de_pruebas` desbloquea;
  - un dominio extra en la variable;
  - IPv4 privada, de bucle local, de enlace local y CGNAT;
  - IPv6 `::1`, `fc00::/7` y `fe80::/10`;
  - salidas `segmentos`, `secuencia`, `host` y `ruta_api`;
  - la semilla nunca aparece en mensajes ni salidas.
  Evidencia: `server/scripts/distribuida.test.js`.
- [X] T016 [US2] Implementar `tests/distribuida/validar-entradas.js` (research R10; `data-model.md` → `Configuración.base_url`, `Configuración.confirmacion`, `Configuración.entorno_de_pruebas`, `Configuración.generadores`, `Configuración.perfil`, `Configuración.meta_por_segundo`, `Configuración.SIGEP_DOMINIOS_PRODUCCION` y `Configuración.SIGEP_CARGA_SEMILLA`):
  - función pura `validar(entradas, { resolver, comprobarHttps, env })` y CLI para GitHub Actions;
  - la CLI lee las entradas de variables de entorno y escribe en `$GITHUB_OUTPUT`;
  - comprueba el certificado con `GET <base_url>/salud` y la verificación TLS de Node;
  - errores en español.

**Punto de control**: `npm test` en `server/` correcto.

---

  Evidencia: `tests/distribuida/validar-entradas.js`.
## Fase 5: Historia de usuario 4 - Un único resultado definitivo por escalón (P1)

**Objetivo**: cada generador escribe su parcial y el combinador produce el resumen único con su estado.

**Prueba independiente**: combinar parciales sintéticos con valores conocidos y comprobar los recorridos/s, el p95 con su cota, los errores, las personas y el estado.

- [X] T017 [P] [US4] Escribir en `server/scripts/distribuida.test.js` (bloque «combinar»):
  - suma de iniciados y programados por fase;
  - errores a partir de recuentos (`data-model.md` → `ResultadoParcial.fallidas` y `ResultadoParcial.checksCorrectos`);
  - p95 conjunto igual al de cada generador cuando las distribuciones son idénticas, y dentro de `p95Cota` cuando son distintas (`data-model.md` → `ResultadoCombinado.p95Cota`);
  - estados `INCOMPLETA` (parcial ausente, `tardio` o fase faltante), `NO CONCLUYENTE (red)` (latencia base de 251 ms) y `DEFINITIVA` (`data-model.md` → `Ejecución.generadores` y `ResultadoCombinado.tipo`);
  - `metaAlcanzada` solo en DEFINITIVA;
  - Markdown con las secciones de [contracts/resumen-distribuido.md](contracts/resumen-distribuido.md);
  - la búsqueda de fugas detecta la semilla, `sigep_sesion=`, `eyJ…` y `@carga.sigep.test`.
  Evidencia: `server/scripts/distribuida.test.js`.
- [X] T018 [US4] Ampliar `tests/k6/perfiles.js`:
  - modo parcial (`PARCIAL_JSON`) que escribe [contracts/resumen-parcial.md](contracts/resumen-parcial.md), con `summaryTrendStats` ampliado con los cuantiles de research R4 solo en ese modo;
  - `inicioReal` y `estado` (`data-model.md` → `ResultadoParcial.estado`);
  - sin cookies ni datos de `setup_data` en la salida.
  Evidencia: `tests/k6/perfiles.js`.
- [X] T019 [US4] Implementar `tests/distribuida/combinar.js` según [contracts/resumen-distribuido.md](contracts/resumen-distribuido.md) (`data-model.md` → `ResultadoCombinado.tipo`, `ResultadoCombinado.p95Cota` y `Ejecución.generadores`):
  - p95 por interpolación de cuantiles y bisección, más la cota;
  - reutiliza `evaluar()` de `tests/k6/resumen-capacidad.js`;
  - bloque `distribuida` a partir de `--contexto` (`data-model.md` → `Ejecución.lanzadoPor`, `Ejecución.aprobadoPor`, `Ejecución.dominio`, `Ejecución.fecha` y `Ejecución.parametros`);
  - escribe `resumen-distribuido.json` y `.md`;
  - función `buscarFugas(carpeta, semilla)` y CLI.
  Evidencia: `tests/distribuida/combinar.js`, `tests/k6/resumen-capacidad.js`.
- [X] T020 [P] [US4] Implementar `tests/distribuida/latencia.js`: 20 peticiones secuenciales a `GET <base>/salud` y escritura de `latencia-<i>.json` (`data-model.md` → «Resultado parcial»: archivo `latencia-<i>.json`).

**Punto de control**: `npm test` en `server/` correcto.

---

  Evidencia: `tests/distribuida/latencia.js`.
## Fase 6: Historia de usuario 1 - Lanzar una medición definitiva desde la pestaña Actions (P1) 🎯 MVP

**Objetivo**: el workflow manual reparte el perfil entre 1 y 5 generadores sincronizados y publica el resumen combinado.

**Prueba independiente**: `actionlint` sin errores. Después, la ejecución real del perfil humo con 2 generadores contra un servidor de pruebas propio produce un único resumen DEFINITIVA (T026).

- [X] T021 [US1] Ampliar `tests/k6/api.js` y `tests/k6/perfiles.js` con la fuente de cuentas `CUENTAS=semilla`:
  - `CUENTA_INICIAL + exec.vu.idInInstance − 1` (`data-model.md` → `Configuración.SEGMENTO` y `Configuración.SEGMENTOS`);
  - la espera a `INICIO_COMUN` en `setup()` con `setupTimeout` de 15 min; por encima de 2 s de retraso, el generador sigue midiendo y marca su parcial `tardio` (`data-model.md` → `Configuración.INICIO_COMUN` y `ResultadoParcial.estado`);
  - el perfil `humo-distribuido` (1 recorrido/s en total durante 60 s, fase `humo`);
  - mensajes de error sin correos (401 → «revisa la semilla y la siembra»; 429 → «revisa SIGEP_SERVIDOR_PRUEBAS y limit_req»).
  Los perfiles locales con TSV no cambian.
  Evidencia: `tests/k6/api.js`, `tests/k6/perfiles.js`.
- [X] T022 [US1] Crear `.github/workflows/capacidad-distribuida.yml` según [contracts/workflow.md](contracts/workflow.md) y el diseño del plan:
  - entradas según `data-model.md` → `Configuración.perfil` y el resto de la tabla Configuración;
  - trabajos `validar`, `aprobacion` (`environment: capacidad-distribuida`, solo con capacidad), `sincronizar` (`INICIO_COMUN` = ahora + 6 min), `generador` (matriz desde `segmentos`, latencia, k6 con `--execution-segment` y `--execution-segment-sequence`, semilla por `-e SIGEP_CARGA_SEMILLA` sin valor, artefacto `parcial-<i>`, `timeout-minutes: 60`) y `combinar` (`if: always()`, aprobador por la API, búsqueda de fugas, `$GITHUB_STEP_SUMMARY`, artefacto `resumen-distribuido`);
  - `concurrency`;
  - permisos mínimos.
  Evidencia: `.github/workflows/capacidad-distribuida.yml`.
- [X] T023 [P] [US1] Añadir a `.github/workflows/produccion.yml` la validación `docker compose -f deploy/docker-compose.prod.yml -f deploy/docker-compose.servidor-pruebas.yml config` con un `.env` de prueba generado en el propio paso, porque la constitución exige verificar en CI cada componente de infraestructura. Añadir también a `.github/workflows/ci.yml` un paso `actionlint` (imagen Docker `rhysd/actionlint`, versión fijada) sobre `.github/workflows/`. Las pruebas de T004–T020 ya entran en `npm test` del trabajo `server`.

**Punto de control**: `npm test` en `server/` correcto, `actionlint` sin errores y `probar-todo.ps1` con 5 [OK].

---

  Evidencia: `.github/workflows/produccion.yml`, `.github/workflows/ci.yml`, `probar-todo.ps1`.
## Fase 7: Historia de usuario 5 - Comprobar el reparto en local antes de gastar una ejecución (P2)

**Objetivo**: simular 2 segmentos en Docker y comprobar que su suma equivale a la carga total.

**Prueba independiente**: `npm run test:api:segmentos` termina en menos de 10 min con «✔ La suma de los segmentos equivale a la carga total en todas las fases».

- [X] T024 [US5] Añadir a `tests/ejecutar.js` el comando `segmentos` (research R13):
  - entorno de la spec 031 con 1 réplica;
  - semilla aleatoria en memoria;
  - siembra de 40 cuentas derivadas;
  - N k6 en paralelo con `spawn` (`--segmentos N`, 2 por defecto, 1–5), con segmentos `i/N:(i+1)/N`, el mismo `INICIO_COMUN` y perfil corto (meta 20, escalones de 20 s y fase sostenida de 40 s);
  - `combinar.js` y comprobación de la suma por fase (tolerancia de 1 por segmento);
  - limpieza;
  - la semilla nunca se imprime.
  Añadir el script `test:api:segmentos` a `server/package.json`.
  Evidencia: `tests/ejecutar.js`, `server/package.json`.
- [X] T025 [US5] Ejecutar `npm run test:api:segmentos` con el equipo libre y registrar en el «Registro de evidencias» de `specs/032-k6-distribuido/quickstart.md` la duración, la suma por fase y el estado (CE-003, CE-007).

**Punto de control**: simulación aprobada.

---

  Evidencia: `specs/032-k6-distribuido/quickstart.md`.
## Fase 8: Historia de usuario 6 - Saber configurar, lanzar e interpretar (P2)

**Objetivo**: cualquier responsable puede configurar, lanzar y leer la medición siguiendo la guía.

**Prueba independiente**: seguir `quickstart.md` desde cero hasta el resumen del perfil humo (CE-001).

- [X] T026 [US6] Revisar `specs/032-k6-distribuido/quickstart.md` con los comandos y mensajes reales de la implementación: advertencia inicial, semilla, servidor de pruebas, entorno protegido, lanzamiento, lectura y simulación local. Enlazarla desde `tests/README.md` y `deploy/README.md`, sección del servidor de pruebas.
  Evidencia: `specs/032-k6-distribuido/quickstart.md`, `tests/README.md`, `deploy/README.md`.
- [ ] T027 [US6] Ejecución real del perfil humo con 2 generadores contra un servidor de pruebas propio, **lanzada por el usuario**. Registrar en el «Registro de evidencias» de `specs/032-k6-distribuido/quickstart.md` el estado del resumen, la latencia base, el tiempo total de la ejecución y el del trabajo `combinar` (CE-004, CE-005) y la revisión manual de fugas del registro y los artefactos (CE-001, CE-006). Si no hay servidor de pruebas disponible, dejarla pendiente con su motivo.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T027 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.

---

## Fase 9: Pulido y aspectos transversales

- [X] T028 Ejecutar `npm test` en `server/` (con cobertura), `probar-todo.ps1` (5 [OK]), `actionlint` y `docker compose config` de producción, con y sin `docker-compose.servidor-pruebas.yml`. Registrar los resultados en `specs/032-k6-distribuido/quickstart.md` (CE-009).
  Evidencia: `probar-todo.ps1`, `specs/032-k6-distribuido/quickstart.md`.
- [X] T029 Revisar el diff de la rama:
  - sin secretos, `.env`, TSV ni semillas versionados;
  - limitador de login (10) y `limit_req` de producción intactos;
  - sin carga en push ni en PR;
  - contratos HTTP sin cambios;
  - sin migraciones;
  - solo herramientas gratuitas.
  Registrar la conformidad con la constitución v1.4.0 en `specs/032-k6-distribuido/quickstart.md`.
  Evidencia: `specs/032-k6-distribuido/quickstart.md`.
- [ ] T030 Medición definitiva con el perfil capacidad (4 generadores, 220/s) contra el servidor de pruebas, **lanzada y aprobada por el usuario**. Copiar el resumen a `specs/032-k6-distribuido/resultados/` y anotarlo en `specs/031-escalabilidad-capacidad/informe.md` como CE-001/T062 de la spec 031. Si no hay servidor disponible, dejarla pendiente.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T030 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.

---

## Dependencias y orden de ejecución

| Fase | Depende de |
|---|---|
| Preparación (T001–T003) | Ninguna |
| Fundamentos (T004–T008) | Preparación |
| US3 Cuentas (T009–T014) | Fundamentos |
| US2 Salvaguardas (T015–T016) | Fundamentos; independiente de US3 |
| US4 Combinación (T017–T020) | Fundamentos (T008) |
| US1 Workflow (T021–T023) | US3 (T005–T006), US2 (T016) y US4 (T018–T020) |
| US5 Simulación (T024–T025) | US3 (T012) y US4 (T019) |
| US6 Guía (T026–T027) | US1; T027 requiere un servidor de pruebas del usuario |
| Pulido (T028–T030) | Todo lo anterior; T030 requiere el servidor y la aprobación del usuario |

## Oportunidades de paralelismo

```text
Preparación: T002 y T003.
Fundamentos: T004, T006 y T007 en paralelo; luego T005 y T008.
Entre historias, tras Fundamentos: US3 (T009–T014), US2 (T015–T016) y US4 (T017–T020) son archivos distintos.
  Única coordinación: T015 y T017 comparten server/scripts/distribuida.test.js (bloques separados).
US3: T009, T010 y T013 en paralelo.
US4: T017 y T020 en paralelo.
US1: T023 en paralelo con T021–T022.
```

## Estrategia de implementación

1. **MVP** (T001–T023):
   - cuentas derivadas;
   - salvaguardas;
   - combinación;
   - workflow.
   Con esto ya se puede lanzar el perfil humo contra un servidor de pruebas.
2. **Confianza local** (US5): la simulación de 2 segmentos valida el reparto antes de gastar una ejecución real.
3. **Operación** (US6 y Pulido): guía verificada, evidencias y medición definitiva.

Cada incremento termina con `npm test` y, al cerrar cada historia, `probar-todo.ps1` con 5 [OK].

## Ajustes tras /speckit.analyze (2026-12-02)

- **C1**: T023 valida en CI el Compose del servidor de pruebas.
- **I1**: RF-006a permite una sola petición de salud antes de la aprobación.
- **I2**: un generador tardío sigue midiendo y marca su parcial `tardio`.
- **F1–F5**: citas al modelo de datos completadas; `ResultadoParcial` definido en data-model.md.
- **G1**: la simulación admite `--segmentos N`.
- **G2**: T027 y T030 registran CE-004 y CE-005.
