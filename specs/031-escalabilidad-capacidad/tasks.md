# Tareas: Escalabilidad de SIGEP para 15 000 a 20 000 personas

**Entrada**: artefactos de diseño de `specs/031-escalabilidad-capacidad/`

**Prerrequisitos**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/resumen-capacidad.md](contracts/resumen-capacidad.md), [contracts/ejecucion.md](contracts/ejecucion.md) y [quickstart.md](quickstart.md)

**Pruebas**: las pide la especificación (RF-016 y CE-009) y la constitución. Las pruebas Jest se escriben antes de la implementación de cada historia y se ejecutan con `npm test` en `server/`. El cliente se prueba con `npm test`, nunca con `npx jest`.

**Regla de cierre**: ninguna tarea de código se marca hecha sin `npm test` en `server/` correcto. Cada fase termina con `probar-todo.ps1` con 5 [OK].

## Formato

`- [ ] T### [P?] [US#] Descripción con ruta de archivo`

- `[P]` indica que la tarea se puede hacer en paralelo: archivos distintos y sin dependencias pendientes.
- `[US#]` identifica la historia de [spec.md](spec.md). Las fases de Preparación, Fundamentos y Pulido no llevan esta etiqueta.
- Las fases de historia siguen el orden de dependencias, no el número: US3 va antes que US1 porque la medición necesita 600 cuentas y hoy la siembra admite como máximo 200.

---

## Fase 1: Preparación

**Propósito**: trabajar en una rama propia con una línea base verde y la arquitectura documentada.

- [X] T001 Crear la rama `031-escalabilidad-capacidad` desde `main` e incorporar en ella la rama `chore-probar-todo` mediante merge (aporta `probar-todo.ps1`), sin modificar `main`. Conservar `specs/031-escalabilidad-capacidad/`.
  Evidencia: `probar-todo.ps1`.
- [X] T002 Ejecutar `probar-todo.ps1` en la rama nueva y registrar en `specs/031-escalabilidad-capacidad/quickstart.md` el resultado y los totales de Jest server y client. Si no hay 5 [OK], detenerse e informar.
  Evidencia: `probar-todo.ps1`, `specs/031-escalabilidad-capacidad/quickstart.md`.
- [X] T003 Medir la línea base con el perfil `humo` actual y registrar CPU, memoria y versión de Docker del equipo en `specs/031-escalabilidad-capacidad/quickstart.md`; la línea base con el perfil `capacidad` se toma en T024.
  Evidencia: `specs/031-escalabilidad-capacidad/quickstart.md`.
- [X] T004 [P] Actualizar `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md` con Nginx, N réplicas × P procesos, PgBouncer, Redis (estado efímero y caché), PostgreSQL y observabilidad, según [plan.md](plan.md). La constitución exige hacerlo antes de implementar.
  Evidencia: `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md`.
- [X] T005 [P] Actualizar `docs/02-arquitectura-software/componentes-arquitectonicos.md` (réplicas, procesos, caché y estado compartido) y `docs/03-diseno-de-software/operacion-postgresql.md` (PgBouncer, presupuesto de conexiones e índices).

---

  Evidencia: `docs/02-arquitectura-software/componentes-arquitectonicos.md`, `docs/03-diseno-de-software/operacion-postgresql.md`.
## Fase 2: Fundamentos

**Propósito**: punto de entrada único y opciones de réplicas en el entorno de pruebas, sin cambiar el resultado de las corridas actuales.

**⚠️ CRÍTICO**: ninguna historia puede empezar hasta completar esta fase.

- [X] T006 Crear `server/nginx/nginx.test.conf`: `resolver 127.0.0.11 valid=10s ipv6=off` y `upstream sigep_api { zone; least_conn; server api:8000 resolve; keepalive 64; }`, con `proxy_http_version 1.1`, `X-Forwarded-For` y `/api/` sin reescritura. Sin `limit_req` (research R1).
  Evidencia: `server/nginx/nginx.test.conf`.
- [X] T007 En `server/docker-compose.test.yml`:
  - añadir el servicio `entrada` (`nginx:1.29-alpine`, puerto `127.0.0.1:18000:80` y healthcheck);
  - en `api`, retirar `ports`, añadir `deploy.replicas: ${SIGEP_API_REPLICAS:-1}` y `SIGEP_TRUST_PROXY=1`;
  - sustituir el `tmpfs` por el volumen `documentos-prueba` (`driver_opts type=tmpfs`);
  - pasar `SIGEP_API_REPLICAS` y `SIGEP_API_PROCESOS` al entorno de `api` para que la API valide su presupuesto de conexiones (B3).

  Aplicar `data-model.md` `Configuración.SIGEP_API_REPLICAS` (research R2 y R14).
  Evidencia: `server/docker-compose.test.yml`.
- [X] T008 En `tests/ejecutar.js`:
  - añadir `--replicas` (1–8) y `--procesos` (1–4), que terminan con código 2 si son inválidas antes de crear contenedores;
  - exportar `SIGEP_API_REPLICAS` y `SIGEP_API_PROCESOS`;
  - esperar a `entrada` sana;
  - apuntar k6 y Newman a `http://entrada`.

  Aplicar `data-model.md` `Configuración.SIGEP_API_REPLICAS` y `data-model.md` `Configuración.SIGEP_API_PROCESOS` ([contracts/ejecucion.md](contracts/ejecucion.md)).
  Evidencia: `tests/ejecutar.js`.
- [X] T009 [P] Cambiar `baseUrl` a `http://entrada` en `tests/postman/entornos/ci.json` y confirmar `node tests/postman/generar-coleccion.js --check`.
  Evidencia: `tests/postman/entornos/ci.json`.
- [X] T010 [P] En `tests/k6/api.js`, sustituir el prefijo fijo `/api` por `BASE_URL` (predeterminado `http://entrada`) más `API_RUTA` (predeterminado `/api`), conservando las peticiones de `recorrido`. Aplicar `data-model.md` `Configuración.BASE_URL` y `data-model.md` `Configuración.API_RUTA`.
  Evidencia: `tests/k6/api.js`.
- [X] T011 Ejecutar `probar-todo.ps1`: deben salir 5 [OK] con la nueva `entrada`. Registrar el resultado en `quickstart.md`.

**Punto de control**: las corridas actuales pasan por Nginx sin cambiar sus resultados.

---

  Evidencia: `probar-todo.ps1`.
## Fase 3: Historia de usuario 3 - Preparar datos representativos (Prioridad: P1)

**Meta**: sembrar hasta 20 000 cuentas con matrícula y solicitud, sin datos parciales.

**Prueba independiente**: sembrar 20 000 cuentas en una base vacía en 5 minutos o menos, comprobar los conteos e iniciar sesión con las cuentas 1 y 20 000.

### Pruebas de US3

- [X] T012 [US3] En `server/scripts/sembrar-carga.test.js`, agregar pruebas de:
  - prioridad de `--count` sobre `SIGEP_CARGA_CANTIDAD`;
  - 200 por defecto en modo autenticable y 20 000 en el no autenticable;
  - rechazo de 0, 20 001 y valores no enteros;
  - `SIGEP_CARGA_BCRYPT_COSTO` fuera de 4–12.

  Aplicar `data-model.md` `Configuración.SIGEP_CARGA_CANTIDAD` y `data-model.md` `Configuración.SIGEP_CARGA_BCRYPT_COSTO`.
  Evidencia: `server/scripts/sembrar-carga.test.js`.
- [X] T013 [US3] Agregar en `server/scripts/sembrar-carga.test.js` una prueba contra PostgreSQL de pruebas, con el patrón de `src/test/postgres-suite.js`: sembrar 3 cuentas crea 3 usuarios, matrículas, solicitudes, validaciones e historiales, y un fallo forzado en el último lote no deja filas de la corrida ni el TSV.
  Evidencia: `server/scripts/sembrar-carga.test.js`.
- [ ] T014 [US3] Ejecutar `npm test` en `server/` y confirmar que T012-T013 fallan por falta de implementación.

  Pendiente justificado: no se localizo salida versionada que demuestre el resultado previo a implementar T012-T013. Cierre: recuperar el log del run o dejar la tarea abierta como evidencia historica no disponible.
### Implementación de US3

- [X] T015 [US3] En `server/scripts/sembrar-carga.js` (research R11):
  - elevar el máximo autenticable a 20 000 y leer `SIGEP_CARGA_CANTIDAD`;
  - generar una contraseña aleatoria por corrida y cifrarla una sola vez con `SIGEP_CARGA_BCRYPT_COSTO`;
  - insertar en una transacción, por lotes de 1 000 con `createMany`, usuarios, matrículas, solicitudes `borrador`, validaciones e historial;
  - escribir el TSV 0600 tras confirmar;
  - aceptar un cliente `prisma` inyectado para poder probarla con esquemas aislados (B2).

  Aplicar `data-model.md` `DatosSinteticos.Usuario`, `data-model.md` `DatosSinteticos.Estudiante`, `data-model.md` `DatosSinteticos.Solicitud`, `data-model.md` `DatosSinteticos.ValidacionRequisito` y `data-model.md` `DatosSinteticos.HistorialEstado`.
  Evidencia: `server/scripts/sembrar-carga.js`.
- [X] T016 [US3] Medir la siembra de 20 000 cuentas en la base de pruebas, iniciar sesión con las cuentas 1 y 20 000 y registrar el tiempo y los conteos (CE-007) en `quickstart.md`.

**Punto de control**: T012-T013 pasan y la siembra cumple CE-007.

---

  Evidencia: `specs/031-escalabilidad-capacidad/quickstart.md`, fila T016, registra 20 000 cuentas, conteos y login de extremos.
## Fase 4: Historia de usuario 1 - Medir la capacidad por escalones (Prioridad: P1) 🎯 MVP

**Meta**: perfil `capacidad` con seis escalones, fase sostenida y resumen por escalón.

**Prueba independiente**: ejecutar `npm run test:api:capacidad` con 1 × 1 y comprobar que el resumen cumple [contracts/resumen-capacidad.md](contracts/resumen-capacidad.md).

### Pruebas de US1

- [X] T017 [P] [US1] Crear `tests/k6/resumen-capacidad.js` en CommonJS (`module.exports`; k6 lo carga con `require`) con la lógica pura del resumen, sin dependencias de k6: fases, tasa lograda, personas, motivos, último escalón que cumple y meta. Crear también `server/scripts/resumen-capacidad.test.js`, que lo importa y cubre todo cumple, falla en 120 por iniciados, ninguno cumple, fase faltante (incompleta) y redondeo de personas. Aplicar `data-model.md` `Medicion.Cumple`, `data-model.md` `Medicion.TasaLograda`, `data-model.md` `Medicion.PersonasEquivalentes`, `data-model.md` `Medicion.UltimoEscalonQueCumple` y `data-model.md` `Medicion.MetaAlcanzada`.
  Evidencia: `tests/k6/resumen-capacidad.js`, `server/scripts/resumen-capacidad.test.js`.
- [ ] T018 [US1] Ejecutar `npm test` en `server/` y confirmar que T017 falla antes de implementar las funciones.

  Pendiente justificado: no se localizo salida versionada que demuestre el resultado previo a implementar T017. Cierre: recuperar el log del run o mantener la tarea abierta como evidencia historica no disponible.
### Implementación de US1

- [X] T019 [US1] Implementar las funciones de `tests/k6/resumen-capacidad.js` hasta que T017 pase.
  Evidencia: `tests/k6/resumen-capacidad.js`.
- [X] T020 [US1] En `tests/k6/api.js`, añadir `recorridoCapacidad(cookie)`: `GET /auth/perfil`, `GET /solicitudes/opciones` y `GET /solicitudes`, con comprobaciones de estado y de forma (RF-002).
  Evidencia: `tests/k6/api.js`.
- [X] T021 [US1] En `tests/k6/perfiles.js`, añadir el perfil `capacidad` (research R10):
  - `ramping-arrival-rate` con mesetas de 2 min (40–220), transiciones de 5 s y 10 min sostenidos;
  - `SharedArray` para el TSV;
  - `setup()` con 600 inicios de sesión en lotes de 20, que aborta ante 401 o 429;
  - etiqueta `escalon` al empezar cada iteración y contador `recorridos_iniciados`;
  - umbrales informativos por escalón;
  - `handleSummary` con `resumen-capacidad.js`, que escribe stdout y `resumen-capacidad.json` con los recorridos omitidos (C1);
  - antes de `setup()`, error si el TSV tiene menos cuentas que `SIGEP_CAPACIDAD_VUS` (C2).

  Aplicar `data-model.md` `Medicion.Escalon`, `data-model.md` `Medicion.FaseSostenida` y `data-model.md` `Configuración.SIGEP_CAPACIDAD_VUS`.
  Evidencia: `tests/k6/perfiles.js`.
- [X] T022 [US1] En `tests/ejecutar.js`:
  - añadir el comando `capacidad` con 20 000 cuentas, `SIGEP_LOGIN_LIMITE=600`, montaje de escritura para el JSON y datos del entorno (CPU, memoria, réplicas, procesos);
  - añadir `--destino` y `--cuentas`, que no levantan Docker;
  - fallar si `docker compose logs api` contiene `redis_no_disponible`.

  Aplicar `data-model.md` `Configuración.SIGEP_LOGIN_LIMITE` y las transiciones de corrida de `data-model.md` ([contracts/ejecucion.md](contracts/ejecucion.md)).
  Evidencia: `tests/ejecutar.js`.
- [X] T023 [P] [US1] Añadir `"test:api:capacidad": "node ../tests/ejecutar.js capacidad"` en `server/package.json`.
  Evidencia: `server/package.json`.
- [ ] T024 [US1] Ejecutar `npm run test:api:capacidad` con 1 × 1 en la laptop, comprobar el contrato del resumen y crear `specs/031-escalabilidad-capacidad/informe.md` con esta línea base comparada con la previa (~36 recorridos/s).
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T024 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.

**Punto de control**: hay resumen por escalón y la línea base está medida con el perfil nuevo.

---

## Fase 5: Historia de usuario 2 - Escalar la API horizontalmente sin perder protecciones (Prioridad: P1)

**Meta**: N réplicas × P procesos con limitador, revocación, orientación y documentos compartidos.

**Prueba independiente**: `npm run test:api:replicas` con 2 × 2 termina aprobado.

### Pruebas de US2

- [X] T025 [P] [US2] En `server/src/almacen-efimero.test.js`, probar `contar(espacio, clave, ventanaMs)` en memoria y con el Redis falso, con claves distintas por espacio, y comprobar que `registrarIntento` sigue igual. Aplicar `data-model.md` `EstadoRedis.sigep:orientacion:{ip}`.
  Evidencia: `server/src/almacen-efimero.test.js`.
- [X] T026 [P] [US2] En un nuevo `server/src/orientacion.test.js`, probar que el límite de 20 por minuto se aplica con un almacén compartido entre dos aplicaciones Express que lo usan a la vez.
  Evidencia: `server/src/orientacion-limite.test.js` prueba el limite compartido entre aplicaciones Express.
- [X] T027 [P] [US2] En un nuevo `server/src/procesos.test.js`, probar:
  - lectura y validación de `SIGEP_API_PROCESOS` (1–4);
  - con 1, sin `fork`;
  - reposición de un trabajador caído y el máximo de 5 reposiciones por minuto, con `cluster` simulado.

  Aplicar `data-model.md` `Configuración.SIGEP_API_PROCESOS`.
  Evidencia: `server/src/procesos.test.js`.
- [X] T028 [P] [US2] En `server/src/middleware/observabilidad.test.js`, probar `sigep_peticiones_por_proceso_total{proceso}` y la respuesta de `/metrics` agregada por IPC con un principal simulado. Los nombres y etiquetas de la spec 029 no cambian.
  Evidencia: `server/src/middleware/observabilidad.test.js`.
- [X] T029 [US2] Crear `tests/k6/replicas.js` según [contracts/ejecucion.md](contracts/ejecucion.md): revocación, orientación, documentos, reparto y dos `POST /api/solicitudes` simultáneos de la misma persona por réplicas distintas que devuelven el mismo borrador (A1); al final, el limitador tras 61 s. La caché se añade en T048. En `tests/ejecutar.js`, tras k6, detener y recrear una réplica y matar un trabajador; las peticiones por `entrada` deben seguir respondiendo 200 (A3).
  Evidencia: `tests/k6/replicas.js`, `tests/ejecutar.js`.
- [ ] T030 [US2] Ejecutar `npm test` en `server/` y confirmar que T025-T028 fallan por falta de implementación.

  Pendiente justificado: no se localizo salida versionada que demuestre el resultado previo a implementar T025-T028. Cierre: recuperar el log del run o mantener la tarea abierta como evidencia historica no disponible.
### Implementación de US2

- [X] T031 [US2] En `server/src/almacen-efimero.js`, añadir `contar` y redefinir `registrarIntento` como `contar("login", …)` con la misma clave Redis `sigep:login:{ip}` (research R5).
  Evidencia: `server/src/almacen-efimero.js`.
- [X] T032 [US2] En `server/src/orientacion.js`, sustituir el `Map` local por `almacen.contar("orientacion", req.ip, 60_000)`, con el almacén recibido desde `index.js`. Conservar los 20 permitidos y el mensaje 429.
  Evidencia: `server/src/orientacion.js`.
- [X] T033 [US2] Crear `server/src/procesos.js` y llamarlo al inicio de `server/src/index.js` (research R3). El principal repone los trabajadores y reenvía SIGTERM.
  Evidencia: `server/src/procesos.js`, `server/src/index.js`.
- [X] T034 [US2] En `server/src/middleware/observabilidad.js`, añadir la agregación por IPC con `AggregatorRegistry` cuando hay más de un proceso, y el contador por proceso (research R4).
  Evidencia: `server/src/middleware/observabilidad.js`.
- [X] T035 [US2] En `deploy/nginx/nginx.conf`, sustituir `$sigep_api` por el `upstream sigep_api` con `resolve`, `least_conn` y `keepalive`, conservando `limit_req`, la reescritura de `/api/sigep/` y las cabeceras (RF-013).
  Evidencia: `deploy/nginx/nginx.conf`.
- [X] T036 [US2] En `deploy/docker-compose.prod.yml`, añadir en `api` `deploy.replicas: ${SIGEP_API_REPLICAS:-1}`, `SIGEP_API_REPLICAS` y `SIGEP_API_PROCESOS`. Añadir las variables sin secretos en `deploy/.env.prod.example`. Aplicar `data-model.md` `Configuración.SIGEP_API_REPLICAS`.
  Evidencia: `deploy/docker-compose.prod.yml`, `deploy/.env.prod.example`.
- [X] T037 [US2] En `tests/ejecutar.js`, añadir el comando `replicas` (2 × 2 como mínimo), que pasa a k6 los nombres `<proyecto>-api-<i>`. En `server/package.json`, añadir `test:api:replicas`.
  Evidencia: `tests/ejecutar.js`, `server/package.json`.
- [X] T038 [US2] En `.github/workflows/pruebas-api.yml`, añadir el trabajo `api-replicas`, que se ejecuta en cada `pull_request` con `node tests/ejecutar.js replicas --instalar` y un límite de 20 min.
  Evidencia: `.github/workflows/pruebas-api.yml`.
- [X] T039 [US2] Ejecutar `npm test` y `npm run test:api:replicas` en `server/` y registrar el resultado en `quickstart.md`.

**Punto de control**: con 2 × 2 se comparten las protecciones (CE-004, salvo la caché).

---

  Evidencia: `specs/031-escalabilidad-capacidad/quickstart.md`, fila T039/T045/T053, registra 14/14 comprobaciones.
## Fase 6: Historia de usuario 4 - Repartir y aprovechar las conexiones a la base de datos (Prioridad: P1)

**Meta**: PgBouncer, pools validados e índices justificados con `EXPLAIN ANALYZE`.

**Prueba independiente**: con 8 × 4 no hay errores de conexión, y los planes de ejecución del recorrido no recorren tablas completas.

### Pruebas de US4

- [X] T040 [P] [US4] En `server/src/index.test.js`, o en un módulo extraído `server/src/conexiones.js` con su prueba, probar la validación de `SIGEP_DB_POOL` (1–50) y que el inicio falla si réplicas × procesos × pool supera `SIGEP_PGBOUNCER_MAX_CLIENTES`, con un mensaje que nombra el límite. Aplicar `data-model.md` `Configuración.SIGEP_DB_POOL` y `data-model.md` `Configuración.SIGEP_PGBOUNCER_MAX_CLIENTES`.
  Evidencia: `server/src/index.test.js`, `server/src/conexiones.js`.
- [ ] T041 [US4] Ejecutar `npm test` en `server/` y confirmar que T040 falla antes de implementar.

  Pendiente justificado: no se localizo salida versionada que demuestre el resultado previo a implementar T040. Cierre: recuperar el log del run o mantener la tarea abierta como evidencia historica no disponible.
### Implementación de US4

- [X] T042 [US4] Implementar la validación y pasar `max: SIGEP_DB_POOL` a `PrismaPg` en `server/src/index.js` (research R7).
  Evidencia: `server/src/index.js`.
- [X] T043 [P] [US4] Crear `deploy/pgbouncer/Dockerfile` (`alpine:3.22` con `pgbouncer`) y `deploy/pgbouncer/iniciar.sh`, que genera `pgbouncer.ini` y `userlist.txt` desde variables, valida pool + 5 + 15 ≤ 100 y arranca en modo `transaction` con `max_prepared_statements=200`. Sin contraseñas en archivos versionados. Aplicar `data-model.md` `Configuración.SIGEP_PGBOUNCER_POOL` (research R6).
  Evidencia: `deploy/pgbouncer/Dockerfile`, `deploy/pgbouncer/iniciar.sh`.
- [X] T044 [US4] Añadir `pgbouncer` en `server/docker-compose.test.yml` y en `deploy/docker-compose.prod.yml`:
  - `api` usa `pgbouncer:6432`;
  - `migraciones`, `respaldo` y `postgres-exporter` siguen conectando directo;
  - `postgres` arranca con `-c max_connections=100`;
  - se pasa `SIGEP_PGBOUNCER_MAX_CLIENTES` a `api`.
  Evidencia: `server/docker-compose.test.yml`, `deploy/docker-compose.prod.yml`.
- [X] T045 [US4] Ejecutar `probar-todo.ps1` con PgBouncer y `npm run test:api:replicas`, cuya comprobación de borradores concurrentes pasa por PgBouncer (A1). Jest server sigue conectando directo, porque Prisma Migrate necesita un bloqueo de sesión. Registrar el resultado.
  Evidencia: `probar-todo.ps1`.
- [X] T046 [US4] Con 20 000 cuentas sembradas, capturar las consultas de login, perfil, opciones y listado (`DEBUG=prisma:query`) y ejecutar `EXPLAIN (ANALYZE, BUFFERS)`. Registrar planes y tiempos, sin datos personales, en `specs/031-escalabilidad-capacidad/informe.md`.
  Evidencia: `specs/031-escalabilidad-capacidad/informe.md`.
- [X] T047 [US4] Añadir en `server/prisma/schema.prisma` los `@@index` que justifique T046 y crear `server/prisma/migrations/20261201000000_indices_capacidad/migration.sql` solo con `CREATE INDEX`. Repetir `EXPLAIN` y registrar el antes y el después (CE-008). Aplicar `data-model.md` `Migracion.Solicitud`, `data-model.md` `Migracion.ValidacionRequisito`, `data-model.md` `Migracion.DocumentoSolicitud`, `data-model.md` `Migracion.HistorialEstado` y `data-model.md` `Migracion.PlantillaRequisito`. Un candidato sin mejora se descarta con su motivo.

**Punto de control**: las conexiones están acotadas y los índices justificados.

---

  Evidencia: `server/prisma/schema.prisma`, `server/prisma/migrations/20261201000000_indices_capacidad/migration.sql`.
## Fase 7: Historia de usuario 5 - Responder catálogos y opciones desde caché (Prioridad: P2)

**Meta**: caché de 60 s en Redis, invalidada por administración en todas las réplicas.

**Prueba independiente**: la segunda consulta no llega a la base y, tras un cambio de administración, la siguiente consulta en otra réplica ya lo refleja.

### Pruebas de US5

- [X] T048 [US5] En un nuevo `server/src/cache-consultas.test.js`, con el Redis falso, probar:
  - acierto y fallo;
  - vigencia de 60 s por defecto y 0 desactiva;
  - claves con la generación;
  - `invalidar()` incrementa la generación;
  - aislamiento de opciones por `usuarioId`;
  - con Redis caído, consulta a la base sin error ni caché local;
  - las respuestas 4xx y 5xx no se guardan.

  Añadir a `tests/k6/replicas.js` la comprobación de caché compartida. Aplicar `data-model.md` `Configuración.SIGEP_CACHE_TTL`, `data-model.md` `EstadoRedis.sigep:cache:generacion`, `data-model.md` `EstadoRedis.sigep:cache:{g}:catalogo:{tramite}`, `data-model.md` `EstadoRedis.sigep:cache:{g}:catalogo:{tramite}:{programaId}` y `data-model.md` `EstadoRedis.sigep:cache:{g}:opciones:{usuarioId}:{grados|certificaciones}`.
  Evidencia: `server/src/cache-consultas.test.js`, `tests/k6/replicas.js`.
- [X] T049 [P] [US5] En `server/src/administracion.test.js`, `server/src/catalogo-grados.test.js` y `server/src/solicitudes.test.js`, probar que cada modificación correcta de administración invalida antes de responder, que una modificación fallida no invalida, y que `POST /api/solicitudes` no usa la caché.
  Evidencia: `server/src/administracion.test.js`, `server/src/catalogo-grados.test.js`, `server/src/solicitudes.test.js`.
- [ ] T050 [US5] Ejecutar `npm test` en `server/` y confirmar que T048-T049 fallan antes de implementar.

  Pendiente justificado: no se localizo salida versionada que demuestre el resultado previo a implementar T048-T049. Cierre: recuperar el log del run o mantener la tarea abierta como evidencia historica no disponible.
### Implementación de US5

- [X] T051 [US5] Crear `server/src/cache-consultas.js` con la métrica `sigep_cache_consultas_total{resultado}` (research R9).
  Evidencia: `server/src/cache-consultas.js`.
- [X] T052 [US5] Usar la caché en las rutas GET de `server/src/catalogo-grados.js` y en `GET /opciones` y `/opciones-certificacion` de `server/src/solicitudes.js`. Llamar a `invalidar()` tras cada modificación correcta de `server/src/administracion.js` (configuración académica, publicación de requisitos, programas, matrículas y requisitos). Conectar todo en `server/src/index.js`.
  Evidencia: `server/src/catalogo-grados.js`, `server/src/solicitudes.js`, `server/src/administracion.js`, `server/src/index.js`.
- [X] T053 [US5] Ejecutar `npm test` y `npm run test:api:replicas` en `server/` (CE-005) y registrar el resultado.

**Punto de control**: la caché es compartida y correcta, y CE-004 se cumple completo.

---

  Evidencia: `specs/031-escalabilidad-capacidad/quickstart.md`, fila T039/T045/T053, registra la prueba de replicas.
## Fase 8: Historia de usuario 6 - Ver el cuello de botella durante la prueba (Prioridad: P2)

**Meta**: tablero de capacidad con métricas correctas por réplica.

**Prueba independiente**: con `--observabilidad` y 2 réplicas, el tablero muestra datos de ambas durante una medición.

- [X] T054 [US6] En `deploy/observabilidad/prometheus.yml`, recolectar `sigep-api` con `dns_sd_configs` (A, `api`, 8000) y añadir el trabajo `pgbouncer` (`pgbouncer-exporter:9127`). Validar con `promtool check config`.
  Evidencia: `deploy/observabilidad/prometheus.yml`.
- [X] T055 [P] [US6] Crear `deploy/observabilidad/grafana/dashboards/sigep-capacidad.json` con recorridos/s (≈ listado GET), p95 por ruta, CPU por réplica, conexiones de PostgreSQL, PgBouncer (clientes, servidores y espera) y aciertos de caché (research R15).
  Evidencia: `deploy/observabilidad/grafana/dashboards/sigep-capacidad.json`.
- [X] T056 [US6] Añadir `pgbouncer-exporter` en `deploy/docker-compose.prod.yml` (perfil `observabilidad`) y el perfil `observabilidad` en `server/docker-compose.test.yml`, que reutiliza `deploy/observabilidad/` en `127.0.0.1:19090` y `127.0.0.1:13001`. En `tests/ejecutar.js`, añadir `--observabilidad`, que genera la contraseña de Grafana en un archivo 0600 de la corrida e imprime solo su ruta.
  Evidencia: `deploy/docker-compose.prod.yml`, `server/docker-compose.test.yml`, `tests/ejecutar.js`.
- [X] T057 [US6] En `deploy/verificar-observabilidad.js`, exigir tantos objetivos `sigep-api` activos como `SIGEP_API_REPLICAS` y el objetivo `pgbouncer`. En `.github/workflows/produccion.yml`, levantar con `SIGEP_API_REPLICAS=2`.
  Evidencia: `deploy/verificar-observabilidad.js`, `.github/workflows/produccion.yml`.
- [ ] T058 [US6] Ejecutar una medición corta con `--replicas 2 --observabilidad`, comprobar que el tablero muestra ambas réplicas y registrarlo en `quickstart.md`.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T058 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.

---

## Fase 9: Historia de usuario 7 - Ejecutar la medición e informar antes y después (Prioridad: P2)

**Meta**: ejecución manual en GitHub Actions e informe comparativo.

**Prueba independiente**: siguiendo solo [quickstart.md](quickstart.md), alguien del equipo obtiene un informe y sabe si es orientativo o definitivo.

- [X] T059 [US7] En `.github/workflows/pruebas-api.yml`, añadir al `workflow_dispatch` el perfil `capacidad` y las entradas `replicas`, `procesos` y `destino`. Con `destino`, leer el secreto `SIGEP_CAPACIDAD_CUENTAS` en una carpeta temporal 0600 y borrarlo al terminar. Subir el JSON del resumen como artefacto y fijar un límite de 45 min (research R16).
  Evidencia: `.github/workflows/pruebas-api.yml`.
- [ ] T060 [US7] Medir en la laptop, con las mismas condiciones de T024, cada mejora acumulada: réplicas, procesos, PgBouncer, índices y caché. Registrar siempre el resultado con 1 réplica, que es el que compara CE-002 con la línea base de T024, y además la mejor combinación que quepa en 8 núcleos y una corrida corta con 8 × 4 sin errores de conexión (CE-006, A2). Registrar la tabla antes/después en `informe.md`.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T060 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
- [X] T061 [P] [US7] Completar `specs/031-escalabilidad-capacidad/quickstart.md` con la lectura de resultados verificada con datos reales, y `tests/README.md` con los comandos nuevos.
  Evidencia: `specs/031-escalabilidad-capacidad/quickstart.md`, `tests/README.md`.
- [ ] T062 [US7] Medición definitiva (CE-001) contra el servidor de pruebas aislado, con el generador en otro equipo. Si no está disponible, dejarla pendiente en `quickstart.md` con su motivo.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T062 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.

---

## Fase 10: Pulido y aspectos transversales

- [X] T063 Ejecutar `npm test` en `server/` (con cobertura), `probar-todo.ps1` (5 [OK]) y `docker compose config` de ambos Compose con 1 y con 8 réplicas y con el perfil `observabilidad`, y registrar los resultados en `quickstart.md` (CE-009). El trabajo `api-replicas` valida también el Compose de pruebas con `--profile observabilidad config` (C3).
  Evidencia: `probar-todo.ps1`.
- [X] T064 Revisar el diff de la rama:
  - sin secretos, `.env` ni TSV versionados;
  - `client/` sin cambios;
  - limitador de login y `limit_req` de producción intactos;
  - contratos HTTP sin cambios.

  Registrar la conformidad con la constitución v1.4.0 en `quickstart.md`.
  Evidencia: `specs/031-escalabilidad-capacidad/quickstart.md`, fila T064, y el diff de alcance documentado.
- [X] T065 [P] Actualizar `specs/029-observabilidad-prometheus-grafana/` solo con una nota que remita a esta spec para los objetivos nuevos, y `deploy/README.md` con réplicas, procesos y PgBouncer.

---

  Evidencia: `deploy/README.md`.
## Fase 11: Optimización tras la primera medición con 4 réplicas (2026-12-01)

**Origen**: la corrida del usuario con 4 réplicas × 1 proceso (`local-fa3dda44`) cumplió hasta 80/s y se saturó hacia 130-150/s. Durante la prueba, `docker stats` mostraba cada réplica al ~95-100 % de CPU, PostgreSQL al 130-167 % y réplicas que parecían reiniciarse.

- [X] T066 Investigar los "reinicios": `RestartCount` = 0 y sin OOM en todas las réplicas. El log de Nginx muestra `recv() failed (104: Connection reset by peer)` seguido de `upstream server temporarily disabled`. Causa: Node cierra las conexiones keep-alive inactivas a los 5 s y Nginx las reutiliza hasta 60 s. Corregido en `server/src/index.js` (`keepAliveTimeout` 65 s, `headersTimeout` 66 s) y en ambos Nginx (`keepalive_timeout 60s`, `max_fails=3 fail_timeout=5s`). Healthcheck de la API con `wget` de BusyBox en lugar de `node -e` (research R18).
  Evidencia: `server/src/index.js`.
- [X] T067 Perfilar con `--cpu-prof` una API aislada a 60 recorridos/s y activar `pg_stat_statements` en el Compose de pruebas. Hallazgos: 15 consultas SQL por recorrido (9 son el perfil de la sesión) y ~10 % de CPU en `jwt.verify` por convertir el secreto en cada petición.
  Evidencia: `specs/031-escalabilidad-capacidad/informe.md` y resultados de capacidad versionados.
- [X] T068 Clave HMAC precalculada (`createSecretKey`) para firmar y verificar la sesión en `server/src/identidad.js`. Mismo algoritmo, emisor y audiencia.
  Evidencia: `server/src/identidad.js`.
- [X] T069 Caché del perfil de sesión en Redis (`SIGEP_CACHE_SESION_TTL`, 15 s por defecto, 0-60). La revocación se consulta en cada petición y una modificación de administración invalida la caché. Prueba: `server/src/identidad-cache-sesion.test.js`.
  Evidencia: `server/src/identidad-cache-sesion.test.js`.
- [X] T070 `previewFeatures = ["relationJoins"]` en `schema.prisma`: el listado pasa de 6 consultas a 1. Jest completo en verde.
  Evidencia: `server/prisma/schema.prisma`, `specs/031-escalabilidad-capacidad/quickstart.md` y `informe.md` documentan `relationJoins` y la mejora.
- [X] T071 Instrumentar el perfil `capacidad`: CPU y memoria por fase (`tests/recursos.js`, muestreo de `docker stats`) y las 10 consultas más costosas (`consultas-costosas.json`), ambos en el resumen JSON.
  Evidencia: `tests/recursos.js`.
- [X] T072 Repetir la medición con 4 réplicas y registrar la comparación antes/después en `informe.md`: de 80/s a 220/s sostenidos, con 0 % de errores.

---

  Evidencia: `specs/031-escalabilidad-capacidad/informe.md` y `resultados/k6-capacidad-4replicas-OPTIMIZADO.txt` registran 220/s sostenidos.
## Dependencias y orden de ejecución

| Fase | Depende de |
|---|---|
| Preparación (T001-T005) | Ninguna; T001 requiere aprobación del usuario para integrar |
| Fundamentos (T006-T011) | T001-T005 |
| US3 Datos (T012-T016) | Fundamentos |
| US1 Medición (T017-T024) | US3, para tener 600 o más cuentas |
| US2 Réplicas (T025-T039) | Fundamentos; puede avanzar en paralelo con US1 |
| US4 Base de datos (T040-T047) | US3 para T046; el resto solo Fundamentos |
| US5 Caché (T048-T053) | US2, porque T053 usa la verificación de réplicas |
| US6 Observabilidad (T054-T058) | US2 (métricas agregadas) y US4 (PgBouncer) |
| US7 Informe (T059-T062) | US1 y todas las mejoras que se miden |
| Pulido (T063-T065) | Todo lo anterior |

## Oportunidades de paralelismo

```text
Preparación: T004 y T005.
Fundamentos: T009 y T010, tras T006-T008.
US1:  T017 y T023 en paralelo; T020 junto a T019.
US2:  T025, T026, T027 y T028, que son archivos de prueba distintos.
US4:  T043 (PgBouncer) junto a T040-T042 (validación en la API).
US5:  T049 en paralelo con T048 (T048 edita también replicas.js).
US6:  T055 junto a T054.
Entre historias: US2 y US4 (sin T046-T047) junto a US1, si cada una edita archivos distintos;
coordinar los cambios en tests/ejecutar.js y server/docker-compose.test.yml.
```

## Estrategia de implementación

1. **MVP** (T001-T024): entrada única, siembra masiva y perfil `capacidad` con la línea base medida. Ya responde "cuánto aguanta hoy".
2. **Escalado seguro** (US2): réplicas y procesos con las protecciones compartidas y verificadas en cada PR. No se integra sin T038.
3. **Base de datos** (US4): PgBouncer e índices, que son necesarios con muchas réplicas y procesos.
4. **Caché** (US5) y **observabilidad** (US6): reducen carga y explican el cuello de botella.
5. **Informe** (US7): compara antes y después; la medición definitiva queda sujeta al servidor de pruebas.

Cada incremento termina con `probar-todo.ps1` con 5 [OK].
