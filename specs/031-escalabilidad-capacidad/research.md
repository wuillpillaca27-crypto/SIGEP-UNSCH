# Investigación: Escalabilidad de SIGEP para 15 000 a 20 000 personas

Decisiones de la Fase 0. No queda ningún "NEEDS CLARIFICATION" en el contexto técnico.

Comprobado el 2026-12-01 en Docker:

- `nginx:1.29-alpine` (1.29.8) acepta `upstream { zone; least_conn; server api:8000 resolve; keepalive; }` con `nginx -t`.
- `alpine:3.22` instala PgBouncer 1.24.0.
- `@prisma/adapter-pg` 7.8.0 solo nombra sentencias si se pasa `statementNameGenerator`, que SIGEP no usa. El esquema viaja como `schemaName` en las consultas, no como parámetro de arranque.

## R1. Balanceo en Nginx

- **Decisión**: Un `upstream sigep_api` con `zone`, `least_conn`, `server api:8000 resolve` y `keepalive 64`, que usa el `resolver 127.0.0.11 valid=10s` existente. Se aplica en producción y en el nuevo Nginx de pruebas. El cliente Next.js conserva su `proxy_pass` con variable.
- **Razón**: `resolve` vuelve a consultar el DNS de Docker y añade o retira réplicas sin reiniciar Nginx (HU2-6). `least_conn` reparte mejor que el orden aleatorio del resolver, y `keepalive` evita abrir una conexión TCP por petición, que cuesta CPU a 660 peticiones/s.
- **Alternativas**: `proxy_pass` con variable, como hoy, reparte al azar y no admite `keepalive`. Una lista fija de servidores obliga a regenerar la configuración por cada N. HAProxy y Traefik añadirían otra herramienta.

## R2. Réplicas con Compose

- **Decisión**: `deploy.replicas: ${SIGEP_API_REPLICAS:-1}` en el servicio `api` de ambos Compose, sin `container_name` ni puertos publicados en `api`. En pruebas, el puerto 127.0.0.1:18000 pasa al nuevo servicio `entrada`, un Nginx.
- **Razón**: Compose v2 respeta `deploy.replicas` sin Swarm, y el nombre `api` resuelve a todas las réplicas. Un puerto publicado en `api` impediría tener más de una.
- **Alternativas**: `docker compose up --scale` obliga a pasar la opción en cada comando y en el workflow de producción.

## R3. Procesos por réplica (modo cluster)

- **Decisión**: Nuevo módulo `server/src/procesos.js`. Si `SIGEP_API_PROCESOS` es mayor que 1, el proceso principal crea P trabajadores que ejecutan la API actual y repone uno caído tras 1 segundo, con un máximo de 5 reposiciones por minuto. `src/index.js` lo invoca al inicio. Con P = 1 el comportamiento es idéntico al actual.
- **Razón**: Node.js usa un solo hilo de CPU y `bcryptjs` es JavaScript puro. Con varios procesos se aprovechan más núcleos sin multiplicar contenedores ni conexiones a Redis y Nginx. `node:cluster` viene con Node.js, sin dependencias nuevas.
- **Alternativas**: PM2 sería una dependencia nueva. Usar solo réplicas Docker duplica la memoria base de cada contenedor.

## R4. Métricas con varios procesos

- **Decisión**: Con P > 1, un trabajador que recibe `/metrics` pide por IPC al principal el resultado de `AggregatorRegistry.clusterMetrics()` de `prom-client` y lo devuelve. Se añade `sigep_peticiones_por_proceso_total{proceso}` para comprobar el reparto entre procesos. Prometheus descubre las réplicas con `dns_sd_configs` (tipo A, nombre `api`, puerto 8000), y cada réplica aparece como una instancia distinta.
- **Razón**: Sin agregación, cada consulta de Prometheus mostraría solo un trabajador al azar y los contadores saltarían. Se conservan los nombres y etiquetas de la spec 029.
- **Alternativas**: Un puerto de métricas solo del principal obligaría a cambiar el objetivo y la regla de Nginx.

## R5. Estado compartido entre procesos

- **Decisión**: El limitador de login y la revocación ya usan Redis mediante `almacen-efimero.js`. Se añade el método genérico `contar(espacio, clave, ventanaMs)`, con `registrarIntento` como alias de `contar("login", …)`, y el limitador de orientación pasa a usarlo con el espacio `orientacion`. Sigue admitiendo 20 por minuto e IP y conserva su respaldo en memoria.
- **Razón**: Cumple RF-012 y RF-014 sin una estructura nueva.
- **Riesgo aceptado**: Si Redis cae, cada proceso usa su memoria y los límites se multiplican por réplicas × procesos. Es el comportamiento degradado de la spec 027: se documenta y la alerta `RedisCaido` lo vigila. Las mediciones fallan si en los registros aparece `redis_no_disponible` (R12).

## R6. PgBouncer

- **Decisión**: Imagen propia `deploy/pgbouncer/Dockerfile` sobre `alpine:3.22` con el paquete `pgbouncer` (1.24). El arranque genera `userlist.txt` y `pgbouncer.ini` desde variables de entorno, sin archivos con contraseñas versionados.
  - Configuración: `pool_mode = transaction`, `max_prepared_statements = 200` y `auth_type = scram-sha-256`.
  - Tamaños: `default_pool_size = SIGEP_PGBOUNCER_POOL` (40 por defecto), `reserve_pool_size = 5` y `max_client_conn = SIGEP_PGBOUNCER_MAX_CLIENTES` (400).
  - Conexiones: `api` usa `pgbouncer:6432`. `migraciones`, `respaldo`, el exportador de PostgreSQL y los scripts de siembra conectan directo a `postgres:5432`. Las pruebas Jest del servidor siguen conectando directo.
- **Razón**: El modo transacción multiplexa hasta 32 procesos × 10 conexiones sobre 45 conexiones reales. Las transacciones interactivas de Prisma y `pg_advisory_xact_lock` son de transacción y funcionan en ese modo. Las sentencias sin nombre no dependen de la sesión. La imagen propia evita imágenes de terceros sin mantenimiento claro o con licencias cambiantes.
- **Alternativas**: El modo sesión no multiplexa. `edoburu/pgbouncer` y `bitnami/pgbouncer` dependen de terceros. Pgpool-II es más complejo.
- **Verificación**: Newman, k6 humo y las pruebas de concurrencia de borradores se ejecutan con PgBouncer (HU4-3). La spec 029 recibe `prometheuscommunity/pgbouncer-exporter`, Apache-2.0, en el perfil `observabilidad`.

## R7. Tamaño de los pools

- **Decisión**:
  - Cada proceso usa `new PrismaPg({ connectionString, max: SIGEP_DB_POOL })`, con 10 por defecto.
  - Al iniciar, la API valida `SIGEP_API_REPLICAS × SIGEP_API_PROCESOS × SIGEP_DB_POOL ≤ SIGEP_PGBOUNCER_MAX_CLIENTES` cuando la variable existe.
  - PostgreSQL arranca con `max_connections=100`, y el script de arranque de PgBouncer valida `POOL + 5 de reserva + 15 para migraciones, respaldo, exportador y administración ≤ 100`.
  - Ambas validaciones impiden el arranque con un mensaje explícito (HU4-2).
  - `tests/ejecutar.js` valida antes de crear contenedores.
- **Razón**: Con los máximos, 8 × 4 × 10 = 320 ≤ 400 clientes y 40 + 5 + 15 = 60 ≤ 100.

## R8. Índices

- **Decisión**: Ejecutar `EXPLAIN (ANALYZE, BUFFERS)` de las consultas reales, capturadas con `DEBUG=prisma:query` o reproducidas en SQL, con 20 000 cuentas sembradas. Se añaden índices en `20261201000000_indices_capacidad` y `@@index` en `schema.prisma`.
- **Candidatos ya identificados**: en `solicitudes` y sus tablas hijas no hay índice por la columna filtrada.

  | Tabla | Índice candidato | Consulta |
  |---|---|---|
  | `solicitudes` | `("usuarioId", "actualizadoEn")` | Listado por persona, ordenado |
  | `validaciones_requisito` | `("solicitudId")` | Detalle de cada solicitud |
  | `documentos_solicitud` | `("solicitudId")` | Detalle de cada solicitud |
  | `historial_estados` | `("solicitudId")` | Detalle de cada solicitud |
  | `plantillas_requisito` | `("programaId", "tipoTramite")` | Opciones |

  Login (`dni` y `email` únicos), perfil (clave primaria) y matrículas (único `usuarioId, programaId`) ya tienen índice.
- **Razón**: PostgreSQL no indexa las claves foráneas automáticamente. Solo se añade lo que el plan con datos muestre como recorrido completo (CE-008), y se registra el antes y el después en `informe.md`.

## R9. Caché en Redis

- **Decisión**: Módulo `server/src/cache-consultas.js` sobre el cliente Redis de `almacen-efimero`.
  - **Claves**: `sigep:cache:{generacion}:catalogo:{tramite}`, `…:catalogo:{tramite}:{programaId}` y `…:opciones:{usuarioId}:{grados|certificaciones}`.
  - **Vigencia**: `SIGEP_CACHE_TTL` segundos, 60 por defecto; 0 desactiva la caché.
  - **Invalidación**: toda modificación correcta de administración (`PATCH configuracion-academica`, `PATCH requisitos/:id/publicacion`, `POST programas`, `POST/PATCH matriculas` y `POST requisitos`) ejecuta `INCR sigep:cache:generacion` antes de responder.
  - **Uso**: solo se cachean las respuestas `GET` de catálogo y opciones. `POST /api/solicitudes` sigue calculando sus opciones desde la base.
- **Razón**: El contador de generación invalida todo en una operación atómica y compartida, sin `SCAN`. También resuelve la carrera "lectura antigua escrita tras la invalidación", porque esa escritura queda en una generación que ya no se usa. Los cambios de administración son raros, así que vaciar toda la caché es barato.
- **Fallo**: Sin Redis, o si falla una operación, se consulta la base. No hay caché local (RF-023). Si falla el `INCR`, el dato antiguo dura como máximo 60 s, como recoge un caso límite de la spec.
- **Alternativas**: Borrar por patrón no es atómico y es costoso. Una caché en memoria por proceso no se invalida entre réplicas.

## R10. Perfil k6 `capacidad`

- **Decisión**:
  - **Ejecutor**: `ramping-arrival-rate` con `timeUnit: 1s`, `startRate: 0` y etapas de transición de 5 s entre mesetas de 2 min (40 → 220), más 10 min a 220. En total son unos 22,5 min.
  - **Usuarios virtuales**: `preAllocatedVUs = maxVUs = SIGEP_CAPACIDAD_VUS`, 600 por defecto.
  - **Preparación**: `setup()` inicia sesión con 600 cuentas en lotes `http.batch` de 20 y aborta si alguna recibe 401 o 429.
  - **Escalón**: al empezar cada iteración se calcula según el tiempo transcurrido del escenario. Se etiqueta con `exec.vu.metrics.tags.escalon` (`40` … `220`, `transicion` o `sostenida`) y se incrementa el contador `recorridos_iniciados`.
  - **Umbrales**: informativos para cada submétrica `{escalon:X}`, con el mismo patrón que estrés.
  - **Cuentas**: el TSV se lee con `SharedArray` para no copiarlo en cada usuario virtual.
  - **Cálculo**: `handleSummary` calcula la tasa lograda (`recorridos_iniciados / (tasa × 120 s)`), las personas equivalentes y el veredicto.
  - **Salida**: el resumen va a stdout y a JSON en la carpeta de la corrida.
  - **Destino**: `BASE_URL` (predeterminado `http://entrada`) y `API_RUTA` (`/api`; `/api/sigep` detrás del Nginx de producción).
- **Razón**: Con 3 peticiones por recorrido y p95 cercano a 800 ms bajo saturación, 220 recorridos/s requieren unos 530 usuarios virtuales, y 600 deja margen. Los recorridos omitidos aparecen cuando faltan usuarios virtuales. `dropped_iterations` no indica el escalón, así que la tasa lograda se calcula con el contador propio.
- **Código de salida**: los umbrales informativos no fallan la corrida. Un error en `setup()`, una interrupción o un resumen sin todos los escalones sí la fallan (RF-006).

## R11. Siembra masiva

- **Decisión**: En modo autenticable, la cantidad sale de `--count`, después de `SIGEP_CARGA_CANTIDAD` y, si no hay ninguno, vale 200. El máximo sube a 20 000.
  - **Transacción**: inserta por lotes de 1 000 con `createMany` usuarios, matrículas, una solicitud `borrador` de `grado_maestro` por cuenta, sus validaciones (una por plantilla activa del programa demo) e historial.
  - **Contraseña**: una aleatoria por corrida, cifrada una vez con `SIGEP_CARGA_BCRYPT_COSTO`, que vale 10 por defecto, admite de 4 a 12 y existe solo en este script, que ya rechaza producción.
  - **Credenciales**: el TSV se escribe después de confirmar la transacción, con permisos 0600, en la ruta de la corrida.
  - **Modo no autenticable**: sin cambios.
- **Razón**: Cifrar 20 000 contraseñas con bcrypt llevaría decenas de minutos, mientras que una sola tarda menos de 1 s, lo que permite cumplir CE-007. La transacción única evita datos parciales (HU3-4).

## R12. Orquestación (`tests/ejecutar.js`)

- **Comandos**: se añaden `capacidad` y `replicas`, y las opciones `--replicas N` (1–8), `--procesos P` (1–4), `--observabilidad`, `--destino URL` y `--cuentas TSV`.
  - Los comandos existentes usan 1 × 1 y el mismo flujo, ahora a través de `entrada`. El entorno de Newman (`tests/postman/entornos/ci.json`) y k6 pasan a `http://entrada`.
  - `capacidad` siembra 20 000 cuentas y define `SIGEP_LOGIN_LIMITE=600`.
  - Con `--destino`, no levanta Docker y ejecuta solo k6 contra ese destino con el TSV indicado, que nunca se copia al repositorio.
  - Al terminar, `capacidad` y `replicas` revisan `docker compose logs api` y fallan si aparece `redis_no_disponible`.
  - El informe añade CPU (`nproc`), memoria, réplicas, procesos y cuentas.
- **Scripts npm**: `server/package.json` añade `test:api:capacidad` y `test:api:replicas`. Las opciones se pasan después de `--`.

## R13. Verificación de réplicas en cada PR

- **Decisión**:
  - **Ejecución**: nuevo `tests/k6/replicas.js` (1 usuario virtual, 1 iteración, todas las comprobaciones obligatorias), ejecutado por `node tests/ejecutar.js replicas --replicas 2 --procesos 2` en un trabajo nuevo de `pruebas-api.yml` para cada PR. Recibe la lista de nombres de contenedor de cada réplica (`<proyecto>-api-<i>`, resolubles en la red de Compose) para hablar con cada una sin pasar por Nginx.
  - **Qué comprueba**:
    - limitador de login a través de `entrada` y alternando réplicas;
    - límite de orientación en 21 envíos;
    - revocación (sesión iniciada en la réplica 1, cerrada en la 2, rechazada en todas);
    - caché (opciones leídas en la 2, matrícula modificada por un administrador en la 1, nueva lectura en la 2);
    - documento subido en la 1 y descargado en la 2;
    - reparto: `sigep_peticiones_por_proceso_total` mayor que 0 en todos los procesos de todas las réplicas.
  - **Workflow `Producción`**: levanta 2 réplicas, y `verificar-observabilidad.js` exige 2 objetivos `sigep-api` activos y el objetivo de PgBouncer.

## R14. Documentos entre réplicas

- **Decisión**: En pruebas, el `tmpfs` por contenedor se sustituye por el volumen `documentos-prueba` (`driver_opts type=tmpfs`), compartido por las réplicas y efímero. En producción, el volumen `documentos` ya es común.

## R15. Observabilidad en el entorno de medición

- **Decisión**: Se añade el perfil `observabilidad` a `server/docker-compose.test.yml`. Reutiliza `deploy/observabilidad/` (Prometheus, Grafana con sus tableros, exportadores de PostgreSQL, Redis y PgBouncer) en `127.0.0.1:19090` y `127.0.0.1:13001`.
  - La contraseña de Grafana se genera por corrida y se guarda en la carpeta de la corrida con permisos 0600. Solo se imprime su ruta.
  - Nuevo tablero `deploy/observabilidad/grafana/dashboards/sigep-capacidad.json`:
    - recorridos/s ≈ `rate(sigep_http_peticiones_total{ruta="/api/solicitudes/",metodo="GET"})`, porque el listado es el último paso del recorrido;
    - p95 por ruta;
    - CPU por réplica (`rate(sigep_process_cpu_seconds_total)` por instancia);
    - conexiones a PostgreSQL por estado;
    - clientes, servidores y espera de PgBouncer;
    - aciertos y fallos de caché (`sigep_cache_consultas_total{resultado}`).

## R16. Ejecución externa desde GitHub Actions

- **Decisión**: `workflow_dispatch` añade `capacidad` y las entradas `replicas`, `procesos` y `destino`.
  - Si `destino` está vacío, se mide en el ejecutor con Docker.
  - Si tiene valor, el TSV se toma del secreto cifrado `SIGEP_CAPACIDAD_CUENTAS` (base64), se escribe en una carpeta temporal 0600 y se borra al terminar.
  - El trabajo falla si alguna cuenta recibe 429 en la preparación.
  - `timeout-minutes: 45`.
- **Razón**: Producción no admite 600 logins desde una IP (`SIGEP_LOGIN_LIMITE` debe ser 10), así que el destino no puede ser producción por construcción, y el fallo lo evidencia (RF-029).

## R17. Hallazgos de la implementación (2026-12-01)

- **Métricas con `node:cluster`**: `prom-client` solo instala en el trabajador el listener IPC que responde al principal al crear un `AggregatorRegistry`. Sin él, `/metrics` agotaba el tiempo. `middleware/observabilidad.js` lo crea en cada trabajador.
- **Réplica que muere de golpe**: con `server api:8000 resolve`, Nginx 1.29.8 no reintenta en otra réplica ante `connect() failed (113: Host is unreachable)`. Se pierde una petición por proceso de Nginx hasta que marca el servidor caído y el DNS lo retira (≤ 10 s). La verificación de réplicas lo mide (1 de 20 en la corrida aprobada) y exige que después todo responda 200. Una parada ordenada no lo provoca. Se documenta en `deploy/README.md`.
- **`opciones`**: en cada matrícula, `id` es el del programa y `matriculaId` el de la matrícula. La verificación de caché usa `matriculaId`.


## R18. Optimización tras la medición con 4 réplicas (2026-12-01)

**Falsos reinicios.** Ninguna réplica se reinició: `RestartCount` = 0 y sin OOM. La caída de memoria (~250 → ~90 MiB) y de CPU (~1 %) durante unos segundos ocurría porque Nginx retiraba la réplica:

- Node cierra las conexiones keep-alive inactivas a los 5 s (`keepAliveTimeout` por defecto), mientras que el `upstream` de Nginx las conserva hasta 60 s.
- Cuando Nginx escribía en una conexión que Node acababa de cerrar, recibía `ECONNRESET`. Reintentaba el GET en otra réplica (k6 no veía errores), pero marcaba la réplica como caída 10 s (`max_fails=1` y `fail_timeout=10s` por defecto).
- Sin tráfico, la réplica quedaba ociosa y el GC liberaba memoria, mientras las otras tres absorbían su carga.

La saturación hace la carrera más probable, porque el temporizador de keep-alive se dispara con retraso cuando el bucle de eventos va cargado.

Corrección:

- **API:** `keepAliveTimeout` de 65 s y `headersTimeout` de 66 s, por encima de los 60 s de Nginx.
- **Nginx (pruebas y producción):** `keepalive_timeout 60s` y `max_fails=3 fail_timeout=5s`.
- **Healthcheck de la API:** usa `wget` de BusyBox en lugar de `node -e`. Arrancar un proceso Node cada 5 s costaba ~0,1 s de CPU y, con la réplica saturada, podía superar el límite de tiempo.

Descartado: `--max-old-space-size`. El heap no pasa de ~300 MiB y no hubo OOM ni errores no capturados en los logs.

**CPU por petición** (`--cpu-prof` en una API aislada, 60 recorridos/s durante 60 s, 3 600 recorridos, CPU de la cgroup de cada contenedor):

| Cambio acumulado | API (CPU-s) | PostgreSQL (CPU-s) | PgBouncer (CPU-s) | Consultas SQL | p95 |
|---|---:|---:|---:|---:|---:|
| Sin caché de sesión (clave JWT ya precalculada) | 60,1 | 24,4 | 10,2 | 54 047 | 115 ms |
| + caché del perfil de sesión (15 s) | 40,0 | 10,7 | 4,3 | 21 682 | 12,7 ms |
| + `relationJoins` (listado en 1 consulta) | 38,1 | 8,4 | 2,4 | 3 629 | 10,9 ms |

Hallazgos del perfil:

- **`jwt.verify` (~10 % de la CPU de la API).** `jsonwebtoken` 9 intenta en cada llamada interpretar el secreto (texto) como clave pública con `createPublicKey`; falla y lo convierte en clave simétrica. Con un `KeyObject` creado una sola vez (`createSecretKey`), ese coste desaparece. El algoritmo (HS256), el emisor, la audiencia y la expiración no cambian.
- **9 de las 15 consultas por recorrido eran el perfil de la sesión.** `autenticar` buscaba usuario, matrículas y programas (3 consultas) en cada petición autenticada. El tiempo de ejecución en PostgreSQL es mínimo (~0,03 ms por consulta). Su CPU se va en el coste fijo de cada sentencia: PgBouncer en modo transacción obliga a sentencias sin nombre, que se analizan y planifican cada vez. Por eso la palanca es el número de consultas, no su plan.
- **Caché de sesión.**
  - `cache.obtener("sesion:<id>")` guarda el perfil durante `SIGEP_CACHE_SESION_TTL` segundos (15 por defecto, 0-60, 0 la desactiva), con la misma generación que la caché de consultas.
  - Desactivar una cuenta o cambiar matrículas o programas desde administración la invalida al instante en todas las réplicas.
  - La revocación del token (logout) se consulta en Redis en cada petición, en paralelo con la caché. Si Redis falla, la sesión se rechaza.
  - Un cambio hecho directamente en la base (scripts) tarda como máximo la vigencia en verse.
  - El perfil contiene nombre, DNI y correo: se guarda solo en el Redis interno, igual que las sesiones revocadas, y vence solo.
- **`relationJoins`.** El listado (solicitudes con programa, validaciones con plantilla, documentos e historial) pasa de 6 consultas a 1 con `LATERAL JOIN` y agregación JSON. El tiempo de ejecución por listado no cambia (~0,24 ms), pero se ahorran 5 viajes y 5 análisis por petición. Es una vista previa de Prisma 7.8 y cambia la estrategia por defecto de todas las consultas con relaciones; la batería completa de Jest pasa sin cambios.
- **Descartado: leer la generación y el valor de la caché con un script Lua** (un viaje a Redis en lugar de dos). No cambió la CPU medida (38,1 CPU-s) ni el p95.
- **Lo que queda en la API** es sobre todo escritura en sockets (respuestas HTTP y Redis), Prisma, Express y el log JSON por petición (~2,5 %), que se mantiene por la constitución.

**Consultas costosas.** `pg_stat_statements` se activa solo en el Compose de pruebas (`shared_preload_libraries`). Cada corrida de capacidad la reinicia antes de medir y guarda las 10 consultas con más tiempo total en `consultas-costosas.json`. El texto está normalizado por PostgreSQL (`$1`, `$2`…) y no contiene valores.
