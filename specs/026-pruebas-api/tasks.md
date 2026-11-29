# Tareas: Pruebas de API de SIGEP

**Entrada**: artefactos de diseño de `specs/026-pruebas-api/`
**Prerrequisitos**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

**Organización**: tareas agrupadas por historia para que cada incremento pueda implementarse y revisarse por separado. Los entornos Postman/k6 y credenciales son temporales; ninguna tarea crea archivos de secretos versionados.

## Formato

`- [ ] T### [P?] [US#] Descripción con ruta de archivo`

- `[P]` indica tareas paralelizables en archivos distintos sin dependencia pendiente.
- `[US#]` identifica la historia de usuario. Las fases Setup y Foundational no llevan etiqueta de historia.

## Phase 1: Setup (Infraestructura compartida)

**Propósito**: disponer de la misma base PostgreSQL desechable en local y en cada job de CI.

- [ ] T001 Ajustar `server/docker-compose.test.yml` para que el servicio `postgres:18.7` cree `sigep_test` sin volumen de datos persistente, mantenga credenciales de prueba no secretas, puerto local documentado y health check `pg_isready`; verificar que `docker compose down --volumes` destruye los datos del servicio.

---

## Phase 2: Foundational (Preparación segura de datos)

**Propósito**: preparar identidades sintéticas aisladas sin pisar credenciales de otras sesiones; bloquea los flujos funcionales y de carga.

- [ ] T002 Adaptar `server/scripts/sembrar-demo.js` para aceptar `SIGEP_CUENTAS_ACADEMICAS_PATH` solo bajo `server/.sigep-local/`, mantener la ruta predeterminada existente y escribir con permisos restringidos; aplicar los campos definidos en `data-model.md` para `CuentaDemostracion.dni`, `CuentaDemostracion.correo` y `CuentaDemostracion.contraseña`.
- [ ] T003 [P] Verificar en `server/.gitignore` que `.sigep-local/` y sus subdirectorios de ejecución no se versionen, y añadir una regla explícita para `/.sigep-local/pruebas-api/` si la regla actual no cubre la ruta; no ignorar ni versionar los environments públicos `tests/postman/entornos/*.json`.

**Checkpoint**: Compose inicia y destruye `sigep_test`; la siembra de demo puede generar credenciales por corrida sin sobrescribir el TSV estándar ni exponerlo en Git.

---

## Phase 3: User Story 1 - Ejecutar flujos funcionales de API (Priority: P1) 🎯 MVP

**Meta**: generar una colección Postman rastreable a OpenAPI y ejecutar login, catálogo, solicitudes de grado/certificación y errores con Newman, localmente y en PR.

**Prueba independiente**: iniciar PostgreSQL con Compose, aplicar migraciones, sembrar demo, levantar la API y correr Newman vía `npx`; todas las aserciones pasan con datos sintéticos y sin credenciales en el repo.

### Implementación de US1

- [ ] T004 [P] [US1] Crear `tests/postman/entornos/local.json` y `tests/postman/entornos/ci.json` con URL base/variables públicas únicamente; no incluir cuentas, contraseñas, JWT, cookies ni URLs de producción.
- [ ] T005 [US1] Implementar `tests/postman/generar-coleccion.js` para leer `server/openapi.json`, seleccionar las operaciones de login, catálogo y solicitudes del alcance, generar la colección Postman v2.1 y ofrecer un modo `--check` que falle si OpenAPI no existe, no se interpreta o la colección tiene método/ruta sin correspondencia.
- [ ] T006 [US1] Generar y versionar `tests/postman/coleccion-api.json` desde `server/openapi.json`; incluir login, consulta de catálogo de programas, opciones de grado/certificación, creación y seguimiento de solicitudes de ambos tipos y aserciones para 400/401/403/404 documentados en OpenAPI.
- [ ] T007 [US1] Implementar `tests/postman/generar-entorno.js` para leer el TSV indicado por `SIGEP_CUENTAS_ACADEMICAS_PATH`, seleccionar las identidades sintéticas necesarias y escribir el entorno Newman exclusivamente bajo `server/.sigep-local/pruebas-api/<RUN_ID>/`; aplicar los campos de `data-model.md` `CuentaDemostracion.correo`, `CuentaDemostracion.contraseña` y `CuentaDemostracion.dni`; no imprimir valores ni aceptar una ruta de salida fuera del directorio ignorado.
- [ ] T008 [US1] Añadir en `server/package.json` comandos para validar la sincronización OpenAPI, generar el environment temporal y ejecutar Newman mediante `npx --yes newman@6.2.3`, con `--bail` y sin instalar Newman globalmente.
- [ ] T009 [US1] Extender `.github/workflows/ci.yml` con un job `api-postman` independiente en cada pull request: levantar Compose con proyecto aislado, instalar dependencias, generar Prisma Client, ejecutar `npm run db:init` y `npm run db:seed:demo`, iniciar API local contra `sigep_test`, validar la colección, correr Newman y limpiar proceso, carpeta temporal y PostgreSQL aun si falla un paso.
- [ ] T010 [US1] Documentar en `specs/026-pruebas-api/quickstart.md` los comandos locales de Newman vía npx y Docker, la preparación de `sigep_test`, variables públicas, generación del environment efímero, fallos habituales y limpieza segura de la carpeta de la corrida.

**Checkpoint**: Newman pasa todos los flujos y estados cubiertos; el job `api-postman` ejecuta en PR en una base aislada.

---

## Phase 4: User Story 2 - Detectar regresiones de rendimiento en cada PR (Priority: P1)

**Meta**: ejecutar k6 humo con 2 usuarios virtuales durante 30 segundos en los endpoints principales, con métricas de rendimiento y umbrales bloqueantes.

**Prueba independiente**: ejecutar el perfil humo sobre una API y base efímeras; confirmar checks de catálogo/solicitudes, p95 < 500 ms, error < 1 % y resultado no aprobado si un umbral falla.

### Implementación de US2

- [ ] T011 [P] [US2] Implementar en `tests/k6/api.js` los helpers HTTP de catálogo y solicitudes, comprobaciones de respuestas y lectura de cookies; mantener URL y credenciales en variables de entorno y evitar registrar valores sensibles.
- [ ] T012 [US2] Implementar `tests/k6/perfiles.js` con escenario humo de 2 VU por 30 s para los mismos endpoints funcionales que la colección; obtener cuentas distintas y sus cookies en `setup()`, definir thresholds estrictos `http_req_duration p(95)<500` y `http_req_failed rate<0.01`, y producir resumen legible con perfil, endpoints y resultado.
- [ ] T013 [US2] Añadir en `server/package.json` el comando local de k6 humo por CLI y su alternativa Docker con versión de imagen fijada; configurar variables de entorno de forma efímera y desactivar el reporte de uso externo de k6.
- [ ] T014 [US2] Extender `.github/workflows/ci.yml` con un job `api-k6-humo` independiente de Newman y Jest, con su propio PostgreSQL/API, migración y siembra de demostración; ejecutar el mismo script humo en contenedor k6 en cada PR, publicar solo resumen sanitizado y limpiar API, TSV, environment y Compose con `if: always()`.

**Checkpoint**: cada PR informa los resultados de Newman y k6 humo como verificaciones independientes; k6 humo bloquea cuando incumple sus umbrales.

---

## Phase 5: User Story 3 - Medir carga y estrés bajo demanda (Priority: P2)

**Meta**: generar cuentas únicas para los VU, ejecutar carga/estrés y medir por separado el limitador de login; proteger el default del limitador en producción.

**Prueba independiente**: ejecutar carga y estrés bajo demanda en base efímera; cada VU tiene sesión propia, los umbrales bloquean en carga pero solo se reportan en estrés; ejecutar el escenario separado con límite default y recibir 429 en el intento 11.

### Implementación de US3

- [ ] T015 [P] [US3] Ampliar `server/src/identidad-limitador.test.js` para verificar valor predeterminado 10, sobrescritura permitida en pruebas, rechazo de sobrescritura no predeterminada en producción y HTTP 429 al intento posterior al límite; restaurar variables de entorno por caso.
- [ ] T016 [US3] Hacer configurable en `server/src/identidad.js` el máximo del limitador mediante `SIGEP_LOGIN_LIMITE`, con valor predeterminado 10 y validación de entero positivo; en `NODE_ENV=production`, rechazar un valor explícito distinto de 10. Aplicar `data-model.md` `ConfiguracionLimitador.limite` y `ConfiguracionLimitador.entorno`.
- [ ] T017 [P] [US3] Ampliar `server/scripts/sembrar-carga.test.js` para comprobar credenciales aleatorias, correo/DNI únicos, contraseña con hash, asociación a programa y TSV aislado de hasta 200 cuentas; aplicar `data-model.md` `CuentaCarga.dni`, `CuentaCarga.correo`, `CuentaCarga.contraseña` y `CuentaCarga.programaId`.
- [ ] T018 [US3] Adaptar `server/scripts/sembrar-carga.js` para sembrar hasta 200 cuentas de estudiante autenticables, con contraseña aleatoria y hash bcrypt, correos `.test`, DNI sintéticos y relación a programas demo; escribir credenciales bajo `.sigep-local/pruebas-api/<RUN_ID>/` usando los campos de `data-model.md` `CuentaCarga.dni`, `CuentaCarga.correo`, `CuentaCarga.contraseña` y `CuentaCarga.programaId`.
- [ ] T019 [US3] Ampliar `tests/k6/api.js` y `tests/k6/perfiles.js` para cargar las credenciales del TSV generado, asignar una cuenta única a cada VU, autenticar exactamente una vez por cuenta en `setup()` y reutilizar su cookie en los recorridos; aplicar los campos `data-model.md` `SesionK6.usuarioVirtual` y `SesionK6.cookie`.
- [ ] T020 [US3] Añadir a `tests/k6/perfiles.js` el escenario de carga (rampa 0→50 en 1 min, sostener 5 min, descenso 1 min) y estrés (niveles 50/100/150/200 VU, 2 min cada uno); carga falla por p95 >= 500 ms o error >= 1 %, estrés registra ambos umbrales sin fallar por ellos.
- [ ] T021 [US3] Crear `tests/k6/login-limitador.js` para probar en una corrida separada diez intentos permitidos y HTTP 429 en el intento 11; no definir `SIGEP_LOGIN_LIMITE`, iniciar un proceso API limpio con valor predeterminado 10 y no mezclar métricas de login con los perfiles de catálogo/solicitudes.
- [ ] T022 [US3] Añadir a `server/package.json` comandos locales de carga, estrés y limitador que usen k6 por CLI o Docker, generen `RUN_ID`, creen las credenciales de carga antes del proceso API y destruyan solo los temporales de esa corrida al finalizar.
- [ ] T023 [US3] Extender `.github/workflows/ci.yml` con ejecución manual `workflow_dispatch` para seleccionar carga o estrés, usar job/base/API efímeros independientes, configurar `SIGEP_LOGIN_LIMITE=50` para carga o `200` para estrés exclusivamente en el proceso API de prueba, ejecutar script k6 y limpiar recursos aun en fallo.
- [ ] T024 [US3] Añadir en `.github/workflows/ci.yml` un job independiente en cada pull request para el escenario `login-limitador.js`, con base/API efímeros propios y sin sobrescritura de `SIGEP_LOGIN_LIMITE`; publicar estado y logs sanitizados sin incluir TSV, entorno, contraseña ni cookie.

**Checkpoint**: carga y estrés se inician bajo demanda y no corren en cada PR; límite de producción permanece en 10; el caso separado detecta el 429 esperado.

---

## Phase 6: Polish y preocupaciones transversales

**Propósito**: confirmar trazabilidad, seguridad y limpieza en todos los modos de ejecución.

- [ ] T025 Revisar `tests/postman/coleccion-api.json`, `tests/k6/*.js`, environments versionados y artefactos de `.github/workflows/ci.yml` para confirmar que no contienen contraseñas, JWT, cookies, DNI/correos reales, URLs productivas ni archivos temporales; corregir y documentar el resultado en `specs/026-pruebas-api/quickstart.md`.
- [ ] T026 Validar los pasos completos de `specs/026-pruebas-api/quickstart.md` localmente con PostgreSQL Compose y revisar que el flujo limpia solo `server/.sigep-local/pruebas-api/<RUN_ID>/` y destruye `sigep_test`; no modificar ni borrar otras carpetas bajo `.sigep-local`.
- [ ] T027 Revisar `.github/workflows/ci.yml` para confirmar jobs independientes de Newman/k6, perfiles manuales fuera del PR, permisos mínimos y limpieza `if: always()`; registrar evidencias y límites conocidos en `specs/026-pruebas-api/quickstart.md`.

---

## Dependencias y orden de ejecución

### Dependencias por fase

- **Setup (Fase 1)**: T001 prepara PostgreSQL de prueba y ciclo de vida efímero.
- **Foundational (Fase 2)**: T002-T003 dependen de T001 y bloquean generación/uso seguro de las cuentas.
- **US1 (Fase 3)**: depende de T001-T003; es el incremento MVP.
- **US2 (Fase 4)**: depende de T001-T003 y reutiliza el patrón de datos y el catálogo/solicitudes de US1; T011 precede a T012-T014.
- **US3 (Fase 5)**: depende de T001-T003 y de utilidades k6 de T011/T012. T015 precede a T016 para configurar el límite; T017 precede a T018 para la siembra; T019-T021 consumen las sesiones y perfiles; T022-T024 integran CLI y workflows al terminar sus escenarios.
- **Polish (Fase 6)**: T025-T027 dependen de las historias que se entreguen.

### Orden de historias

- **US1 (P1)**: puede iniciar después de Foundational y entregar la primera colección API verificable.
- **US2 (P1)**: puede avanzar tras Foundational en paralelo con colección; sus cambios de workflow se integran después de T009 porque ambos editan `.github/workflows/ci.yml`.
- **US3 (P2)**: requiere utilidades k6 de US2 para compartir recorridos; la configuración del limitador y la siembra de cuentas pueden avanzar en paralelo con la colección antes de integrar workflow.

### Oportunidades de paralelismo

- T004 puede desarrollarse en paralelo con T005; ambos tienen rutas distintas. T006 depende de T005.
- T011 puede avanzar en paralelo con T015-T17, pues trabajan en archivos distintos. T012 depende de T011.
- T015 y T017 son pruebas en archivos distintos y pueden avanzarse en paralelo; T016 y T018 implementan después sus respectivas pruebas.
- T019 requiere T018 para leer las cuentas de carga. T021 puede implementarse en un archivo independiente cuando T016 esté listo; para su verificación necesita proceso API limpio y valor predeterminado 10.
- No paralelizar T009, T014, T023 y T024: todos modifican `.github/workflows/ci.yml`.

## Ejemplo de trabajo paralelo: US1 y cimientos de US3

```text
T004: Crear los environments públicos local y CI en tests/postman/entornos/.
T005: Implementar el generador y la comprobación OpenAPI en tests/postman/generar-coleccion.js.
T015: Añadir pruebas para SIGEP_LOGIN_LIMITE en server/src/identidad-limitador.test.js.
T017: Añadir pruebas de cuentas de carga y TSV en server/scripts/sembrar-carga.test.js.
```

## Estrategia de implementación

### MVP

1. Completar Setup y Foundational (T001-T003).
2. Entregar US1 (T004-T010): colección OpenAPI ejecutable con Newman y job PR.
3. Verificar Newman en local y Actions; luego continuar con k6 humo.

### Incrementos

1. US1 agrega pruebas funcionales reproducibles.
2. US2 incorpora humo k6 bloqueante a cada PR.
3. US3 habilita carga/estrés bajo demanda y verificación del limitador sin afectar producción.
4. Polish revisa secretos, limpieza y trazabilidad del contrato.

## Notas

- No agregar tareas para `/metrics` ni instrumentación de la API: la spec de Prometheus/Grafana queda fuera del alcance de `026-pruebas-api`, según la excepción justificada del plan.
- Cada pull request ejecuta `api-postman` y `api-k6-humo`; carga y estrés solo corren por `workflow_dispatch`.
- Las pruebas del limitador y perfiles k6 usan procesos/API efímeros y credenciales de prueba; producción conserva el default.
- Mantener sin cambios las reglas de negocio de catálogo y solicitudes.
