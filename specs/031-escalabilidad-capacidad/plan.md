# Plan de implementación: Escalabilidad de SIGEP para 15 000 a 20 000 personas

**Rama**: `031-escalabilidad-capacidad` (por crear desde `main`) | **Fecha**: 2026-12-01 | **Especificación**: [spec.md](spec.md)

## Resumen

Se escala la API de SIGEP en un solo servidor y se mide su capacidad. Las decisiones están en [research.md](research.md):

- **Escalado**: N réplicas (máximo 8) con P procesos cada una (máximo 4, mediante `node:cluster`), detrás de un `upstream` de Nginx con `resolve`.
- **Estado compartido**: Redis guarda el limitador de login, la revocación, el límite de orientación y una nueva caché de catálogos y opciones. La caché dura 60 s y se invalida por generación.
- **Base de datos**: PgBouncer en modo transacción, pools validados e índices añadidos por migración tras `EXPLAIN ANALYZE` con 20 000 cuentas.
- **Medición**: perfil k6 `capacidad` con seis escalones y una fase sostenida, resumen por escalón y tablero de Grafana.
- **Ejecución**: comandos con elección de réplicas y procesos, verificación de réplicas en cada PR e informe antes/después.

## Contexto técnico

**Lenguaje y versión**: Node.js 24 (servidor y scripts, CommonJS) y JavaScript de k6 2.4

**Dependencias principales**: las existentes (`express`, `@prisma/adapter-pg`, `pg`, `redis` y `prom-client`). Se añade el módulo integrado `node:cluster`, sin paquetes npm nuevos. Imágenes nuevas: PgBouncer 1.24 (construida sobre `alpine:3.22`) y `prometheuscommunity/pgbouncer-exporter`.

**Almacenamiento**: PostgreSQL 18.7 (`max_connections=100`) a través de PgBouncer; Redis 8 para estado efímero y caché

**Pruebas**: Jest 30 en `server/` (`npm test`, con cobertura) y `client/` (`npm test`, nunca `npx jest`); Newman y k6 en Docker con `tests/ejecutar.js`; `probar-todo.ps1`

**Plataforma objetivo**: Docker Compose en Linux, y en local con Docker Desktop sobre Windows

**Tipo de proyecto**: aplicación web (API Express + Next.js); la funcionalidad toca `server/`, `deploy/`, `tests/` y los workflows

**Metas de rendimiento**: 220 recorridos/s (660 peticiones/s) durante 10 min, con p95 < 500 ms, errores < 1 % y ≥ 99 % de recorridos iniciados, en el servidor de pruebas aislado. En la laptop basta con superar la línea base de ~36 recorridos/s.

**Restricciones**:

- Limitador de login y control de ráfagas de producción sin cambios.
- Máximo de 8 réplicas × 4 procesos.
- Solo herramientas gratuitas y de código abierto.
- Sin secretos versionados.
- `probar-todo.ps1` con 5 [OK].

**Escala**: 20 000 cuentas sintéticas, 600 usuarios virtuales y hasta 32 procesos de la API

## Verificación de conformidad con la constitución

*Revisada antes de la Fase 0 y después de la Fase 1.*

- [x] **Especificación primero**: la spec 031 está aclarada y los contratos HTTP de la API no cambian.
- [x] **Herramientas gratuitas o de código abierto**: Nginx, Redis, PostgreSQL, PgBouncer (ISC), pgbouncer-exporter (Apache-2.0), k6, Prometheus y Grafana. GitHub Actions usa ejecutores estándar, sin ejecutores de pago.
- [x] **Docker local antes de la nube**: todo se levanta con Compose. La medición definitiva usa un servidor de pruebas, no la nube de producción.
- [x] **Sin secretos versionados**: PgBouncer genera su `userlist.txt` al arrancar desde `POSTGRES_PASSWORD`. Las contraseñas de Grafana de pruebas y los TSV son efímeros y tienen permisos 0600. El TSV externo viaja como secreto cifrado de GitHub.
- [x] **Verificación de infraestructura en GitHub Actions**:
  - réplicas, procesos, limitador, revocación, caché y documentos: trabajo `api-replicas` en cada PR;
  - PgBouncer y 2 réplicas en producción: workflow `Producción`;
  - Prometheus con los nuevos objetivos: `verificar-observabilidad.js`.
- [x] **Observabilidad**: métricas agregadas por réplica, `sigep_cache_consultas_total`, `sigep_peticiones_por_proceso_total`, exportador de PgBouncer y tablero de capacidad. Los logs JSON por petición se conservan.
- [x] **Seguridad**:
  - Limitador de login intacto en producción, compartido entre procesos.
  - Límite de orientación compartido.
  - `SIGEP_CARGA_BCRYPT_COSTO` solo en la siembra, que ya rechaza producción.
  - Las opciones en caché se aíslan por persona.
  - `SIGEP_TRUST_PROXY=1` también en pruebas, donde la API solo es accesible dentro de la red de Compose.
- [x] **Base de datos**: la migración versionada solo añade índices y preserva los datos. No se usan `db push` ni reset.
- [x] **Cambios mínimos**:
  - `index.js` solo delega en `procesos.js` y lee `SIGEP_DB_POOL`.
  - `identidad.js` no cambia.
  - `almacen-efimero.js` gana `contar` y conserva `registrarIntento`.
  - La caché envuelve solo las rutas GET de catálogo y opciones.
  - Los comandos existentes conservan su comportamiento.
- [x] **Arquitectura documentada**: antes de implementar se actualizan `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md` (Nginx, réplicas, PgBouncer, Redis y observabilidad), `docs/02-arquitectura-software/componentes-arquitectonicos.md` y `docs/03-diseno-de-software/operacion-postgresql.md` (pool e índices). Hoy no recogen Nginx ni Redis.
- [x] **Dependencias justificadas**: solo dos imágenes Docker, por las razones de R6 y R15.
- [x] **Verificación de las capas tocadas**: `npm test` y build en `server/`; `client/` no se toca, pero `probar-todo.ps1` ejecuta sus pruebas.

**Resultado**: sin incumplimientos.

**Condición previa**: integrar `chore-probar-todo` en `main` antes de cerrar tareas, porque `probar-todo.ps1` no existe en `main`.

## Diseño

### 1. Medición (HU1)

- **Perfil** `capacidad` en `tests/k6/perfiles.js`, según R10 y [contracts/resumen-capacidad.md](contracts/resumen-capacidad.md).
- **Recorrido nuevo** `recorridoCapacidad(cookie)` en `tests/k6/api.js`: `GET /auth/perfil`, `GET /solicitudes/opciones` y `GET /solicitudes`, con comprobaciones de estado y de forma de la respuesta. El `recorrido` actual de humo, carga y estrés no cambia.
- **Rutas**: `BASE_URL` y `API_RUTA` sustituyen la ruta fija `/api` en `api.js`. Con los valores predeterminados, los perfiles actuales envían las mismas peticiones.

### 2. Escalado (HU2)

- **Procesos**: `server/src/procesos.js` y agregación de métricas en `middleware/observabilidad.js`, según R3 y R4.
- **Compose**: `deploy.replicas` en ambos archivos, según R2.
- **Nginx**: `upstream` con `resolve` en `deploy/nginx/nginx.conf` y en el nuevo `server/nginx/nginx.test.conf`, según R1. La configuración de pruebas no aplica `limit_req` y expone `/api/` y `/metrics` solo en la red interna.
- **Estado compartido**: el método `contar` de R5 se usa en `orientacion.js`.
- **Documentos**: volumen compartido en pruebas, según R14.
- **Prometheus**: `dns_sd_configs` para la API, según R4.

### 3. Datos (HU3)

- `sembrar-carga.js` según R11.
- Las pruebas de `sembrar-carga.test.js` se amplían para cubrir la prioridad de `--count` frente a la variable, el rango de 1 a 20 000, el valor predeterminado de 200, el coste de bcrypt y la ausencia de datos parciales ante un fallo.

### 4. Base de datos (HU4)

- PgBouncer y pools según R6 y R7. `index.js` valida el presupuesto de conexiones y su prueba vive en `index.test.js`.
- Índices según R8, con migración y registro en `informe.md`.

### 5. Caché (HU5)

- `server/src/cache-consultas.js` según R9, usado en `catalogo-grados.js`, en la ruta `GET /opciones` de `solicitudes.js` y en las rutas de modificación de `administracion.js`.
- Pruebas Jest: acierto, vigencia, invalidación por generación, aislamiento por persona, Redis caído (responde la base sin error) y errores no cacheados.

### 6. Observabilidad (HU6)

- Perfil `observabilidad` en el Compose de pruebas, tablero `sigep-capacidad.json`, exportador de PgBouncer y objetivos actualizados, según R15.
- Las alertas existentes ya suman o actúan por instancia; se comprueban con `promtool` en CI.

### 7. Ejecución e informe (HU7)

- `tests/ejecutar.js`, `server/package.json` y `pruebas-api.yml`, según R12, R13, R16 y [contracts/ejecucion.md](contracts/ejecucion.md).
- `specs/031-escalabilidad-capacidad/informe.md` compara la línea base con el resultado tras cada mejora, en el mismo equipo: réplicas, procesos, PgBouncer, índices y caché.
- Interpretación en [quickstart.md](quickstart.md).

## Estrategia de pruebas

| Nivel | Qué cubre | Dónde |
|---|---|---|
| Jest server | Validación de variables, presupuesto de conexiones, `contar` y orientación compartida, caché, agregación de métricas, siembra y reposición de procesos | `server/src/*.test.js`, `server/scripts/sembrar-carga.test.js` |
| Integración Docker | Reparto, limitador, revocación, caché, documentos y orientación entre réplicas | `tests/k6/replicas.js`, trabajo `api-replicas` en cada PR |
| Regresión | Newman, humo y limitador a través de Nginx y PgBouncer | `probar-todo.ps1` y trabajos actuales |
| Producción local | 2 réplicas, PgBouncer y observabilidad | Workflow `Producción`, `verificar.js` y `verificar-observabilidad.js` |
| Capacidad | Escalones y fase sostenida | `npm run test:api:capacidad`, bajo demanda |

Se escriben antes de implementar las pruebas Jest de caché, de `contar`, del presupuesto de conexiones y de la siembra.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Algo de Prisma no compatible con PgBouncer en modo transacción | Newman, humo y las pruebas de concurrencia se ejecutan con PgBouncer. Si fallan, se revisa `max_prepared_statements` antes de cambiar de modo. |
| Una laptop de 8 núcleos no alcanza 220 recorridos/s | Se esperaba. CE-002 solo exige mejora local, y CE-001 queda pendiente hasta tener el servidor de pruebas. |
| Con Redis caído, los límites se multiplican por réplicas × procesos | Comportamiento documentado con la alerta `RedisCaido`; las mediciones fallan si ocurre. |
| La siembra de 20 000 cuentas supera el tiempo de la transacción | Lotes de 1 000, `timeout` de la transacción de 10 min y medición de CE-007. |
| Recorridos omitidos por un generador saturado | El resumen lo distingue (iniciados < 99 %) y la guía explica cómo leerlo. |

## Estructura del proyecto

```text
specs/031-escalabilidad-capacidad/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/resumen-capacidad.md, contracts/ejecucion.md
├── checklists/requirements.md
└── informe.md                         # se crea al medir

server/
├── src/index.js                       # delega en procesos.js, pool y presupuesto
├── src/procesos.js                    # nuevo: cluster y reposición
├── src/cache-consultas.js             # nuevo: caché con generación
├── src/almacen-efimero.js             # + contar()
├── src/orientacion.js                 # límite compartido
├── src/catalogo-grados.js, src/solicitudes.js, src/administracion.js
├── src/middleware/observabilidad.js   # agregación y peticiones por proceso
├── prisma/schema.prisma               # @@index
├── prisma/migrations/20261201000000_indices_capacidad/
├── scripts/sembrar-carga.js
├── nginx/nginx.test.conf              # nuevo
├── docker-compose.test.yml            # entrada, pgbouncer, réplicas y observabilidad
└── package.json                       # test:api:capacidad, test:api:replicas

deploy/
├── docker-compose.prod.yml            # pgbouncer, réplicas, exportador
├── pgbouncer/Dockerfile, pgbouncer/iniciar.sh   # nuevos
├── nginx/nginx.conf                   # upstream con resolve
├── observabilidad/prometheus.yml      # dns_sd y pgbouncer
├── observabilidad/grafana/dashboards/sigep-capacidad.json
├── verificar-observabilidad.js        # 2 instancias y PgBouncer
└── .env.prod.example                  # variables nuevas sin secretos

tests/
├── ejecutar.js                        # capacidad, replicas y opciones
├── k6/api.js, k6/perfiles.js, k6/replicas.js
├── postman/entornos/ci.json           # baseUrl http://entrada
└── README.md

.github/workflows/pruebas-api.yml, .github/workflows/produccion.yml
docs/02-arquitectura-software/, docs/03-diseno-de-software/, docs/04-modelo-c4/
```

**Decisión de estructura**: se siguen las carpetas actuales. La lógica nueva va en dos módulos pequeños (`procesos.js` y `cache-consultas.js`) para no reescribir los existentes.
