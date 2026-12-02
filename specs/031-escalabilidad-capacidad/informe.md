# Informe de capacidad y de índices: spec 031

Equipo de medición: laptop de desarrollo con Windows 11 y Docker Desktop, VM de Docker con 8 CPU y 7,7 GiB de memoria. k6 y SIGEP comparten la misma CPU, así que **todas las mediciones de este informe son orientativas**: indican una cota inferior y sirven para comparar cambios en las mismas condiciones. La medición definitiva (CE-001) requiere el servidor de pruebas aislado.

## 1. Índices del recorrido (T046–T047)

**Método**: base `sigep_test` con 20 000 cuentas de capacidad, cada una con matrícula, una solicitud en borrador, 3 validaciones e historial. Se registraron todas las sentencias de PostgreSQL (`log_min_duration_statement = 0`) mientras una cuenta hacía login, perfil, opciones y listado contra la API real. Después se ejecutó `EXPLAIN (ANALYZE, BUFFERS)` de cada forma de consulta con sus parámetros reales (13 formas). No se registran correos ni contraseñas.

| Consulta (endpoint) | Antes: plan | Antes | Después: plan | Después |
|---|---|---:|---|---:|
| `usuarios` por correo (login) | Index Scan `usuarios_email_key` | 0,22 ms | sin cambios | — |
| `usuarios` por id (perfil, cada petición autenticada) | Index Scan `usuarios_pkey` | 1,14 ms* | sin cambios | — |
| `estudiantes` por usuario (perfil y opciones) | Index Scan `estudiantes_usuarioId_programaId_key` | 0,16 ms | sin cambios | — |
| `solicitudes` por usuario, orden por actualización (listado) | **Seq Scan** sobre 20 000+ filas | 3,59 ms | Index Scan Backward `solicitudes_usuarioId_actualizadoEn_idx` | 0,18 ms |
| `validaciones_requisito` por solicitud (listado) | **Seq Scan** sobre 60 000 filas | 6,46 ms | Index Scan `validaciones_requisito_solicitudId_idx` | 0,20 ms |
| `historial_estados` por solicitud (listado) | **Seq Scan** sobre 20 000+ filas | 2,18 ms | Index Scan `historial_estados_solicitudId_idx` | 0,12 ms |
| `documentos_solicitud` por solicitud (listado) | Seq Scan (tabla vacía en la prueba) | 0,11 ms | Seq Scan (el planificador lo prefiere con 0 filas) | 0,09 ms |
| `plantillas_requisito` (opciones y listado) | Seq Scan sobre pocas filas | 0,02–0,17 ms | sin cambios | — |

\* Primera ejecución con la caché del buffer fría.

**Decisiones**:

- **Se añaden** `solicitudes(usuarioId, actualizadoEn)`, `validaciones_requisito(solicitudId)` y `historial_estados(solicitudId)`. Eliminan tres recorridos completos que crecen con el número de cuentas y bajan el coste del listado de unos 12 ms a 0,5 ms de base de datos por petición (CE-008).
- **Se añade** `documentos_solicitud(solicitudId)`. En la prueba la tabla estaba vacía, pero crece con un documento por requisito documental y se filtra siempre por solicitud, así que sin índice repetiría el problema de las validaciones.
- **Se descarta** `plantillas_requisito(programaId, tipoTramite)`. La tabla tiene pocas filas por programa y no crece con las cuentas; el recorrido completo cuesta 0,02 ms y el índice no aporta mejora medible.

Migración: `server/prisma/migrations/20261201000000_indices_capacidad/migration.sql` (solo `CREATE INDEX`). `prisma migrate diff` no detecta diferencias entre la migración y `schema.prisma`.

## 2. Capacidad (T024 y T060)

**Estado:** la comparación con 4 réplicas está en la §3. Las corridas A a D de esta tabla siguen pendientes. Las corridas del 2026-12-01 en este equipo no son válidas y no se publican cifras. La corrida A (1 × 1 sin caché) abortó en la preparación porque, al mismo tiempo, `probar-todo.ps1` pausó y luego detuvo sus contenedores (comparten los puertos 55432 y 18000). Las corridas B a D se cancelaron para no interferir. Cada medición necesita el equipo dedicado unos 25 minutos.

En la corrida abortada, con 1 réplica × 1 proceso, cada inicio de sesión de la preparación tardó entre 0,5 y 0,9 s con la API al 100 % de una CPU (bcrypt en JavaScript). Ese dato está contaminado, porque Jest corría a la vez, pero indica que la preparación de 600 sesiones con un solo proceso dura varios minutos; por eso `setupTimeout` es de 10 min.

Corridas previstas, en el mismo equipo y sin otras pruebas en paralelo:

| Corrida | Comando (desde `server/`) | Mide |
|---|---|---|
| A | `SIGEP_CACHE_TTL=0 npm run test:api:capacidad` | 1 × 1 con PgBouncer e índices, sin caché |
| B | `npm run test:api:capacidad` | 1 × 1 con caché (CE-002 frente a la línea base) |
| C | `npm run test:api:capacidad -- --replicas 2 --procesos 2` | Escalado dentro de 8 CPU |
| D | `npm run test:api:capacidad -- --replicas 8 --procesos 4` | Presupuesto de conexiones al máximo (CE-006) |

El resumen JSON de cada corrida queda en `server/.sigep-local/pruebas-api/resumen-capacidad-<RUN_ID>.json`. Como referencia, el perfil humo (2 usuarios virtuales) bajó de un p95 de 267,6 ms en la línea base a 33,6–37,9 ms con Nginx, PgBouncer, caché e índices.

## 3. Optimización con 4 réplicas: antes y después (T066–T072)

Mismo equipo, misma orden (`npm run test:api:capacidad -- --replicas 4`, 4 réplicas × 1 proceso, 20 000 cuentas, 600 usuarios virtuales) y sin otras pruebas en paralelo. Ambas mediciones son **orientativas**: k6 comparte la CPU con SIGEP.

- **Antes**: corrida `local-fa3dda44` del usuario, con PgBouncer, índices y caché de catálogos y opciones. La corrida `local-19b5d488`, también con 4 réplicas, dio un resultado equivalente.
- **Después**: corrida `cap031-4r-despues`, que añade la corrección del keep-alive, la clave JWT precalculada, la caché del perfil de sesión y `relationJoins` (research R18).

| Fase | Antes: logrado/s | Antes: p95 | Antes | Después: logrado/s | Después: p95 | Después |
|---|---:|---:|---|---:|---:|---|
| 40/s | 40,0 | 120,5 ms | Cumple | 40,0 | 34,4 ms | Cumple |
| 80/s | 80,0 | 452,8 ms | Cumple | 80,0 | 120,5 ms | Cumple |
| 120/s | 107,8 (89,9 %) | 3 222,9 ms | No cumple | 120,0 | 48,7 ms | Cumple |
| 160/s | 129,7 (81,1 %) | 2 842,4 ms | No cumple | 160,0 | 85,2 ms | Cumple |
| 200/s | 150,1 (75,1 %) | 2 331,5 ms | No cumple | 200,0 | 163,2 ms | Cumple |
| 220/s | 124,7 (56,7 %) | 3 072,1 ms | No cumple | 220,0 | 108,6 ms | Cumple |
| Sostenida 220/s, 10 min | 89,2 (40,5 %) | 4 895,0 ms | No cumple | 220,0 | 126,3 ms | Cumple |

En las dos corridas los errores fueron del 0,00 %. El último escalón que cumple pasa de **80/s (≈ 7 200 personas)** a **220/s sostenidos (≈ 19 800 personas)**, y la meta de la spec queda alcanzada en la laptop.

**CPU media**, en % de un núcleo:

- **Antes**: según la observación del usuario con `docker stats` (ese perfil aún no muestreaba recursos), cada réplica estaba al ~95–100 % y PostgreSQL al 130–167 %, con réplicas retiradas por Nginx durante varios segundos.
- **Después**: muestreo automático de la corrida.

| Fase | API (4 réplicas) | API por réplica | PostgreSQL | PgBouncer | Redis | Nginx |
|---|---:|---:|---:|---:|---:|---:|
| 40/s | 97 | 24 | 23 | 8 | 12 | 14 |
| 120/s | 183 | 46 | 60 | 22 | 19 | 27 |
| 220/s | 282 | 71 | 107 | 23 | 23 | 45 |
| Sostenida | 216 | 54 | 81 | 11 | 24 | 35 |

**Consultas** (`pg_stat_statements`, corrida completa):

- El listado, ahora una sola consulta, concentra el 90 % del tiempo de base de datos (0,80 ms de media con carga).
- El perfil de sesión baja a 47 545 lecturas, que son fallos de caché, frente a unos 700 000 que habría hecho sin caché (3 por petición autenticada).
- El paso de 15 a 1 consulta por recorrido se midió aislado en research R18.

**Causa de los falsos reinicios**: ver research R18. La API cerraba las conexiones keep-alive antes que Nginx, y este retiraba réplicas sanas 10 s tras cada `ECONNRESET`. Con la corrección, la fase sostenida ya no se degrada (antes caía a 89/s; ahora mantiene 220/s).

**Pendiente**:

- La medición definitiva (CE-001, T062) sigue requiriendo el servidor aislado.
- Con la API ya lejos de su límite (71 % por réplica a 220/s), el siguiente techo en este equipo lo marcan PostgreSQL y el propio k6.

## 4. Resultados archivados

Las evidencias de cada corrida están en [`resultados/`](resultados/). Se revisaron antes de versionarlas: no contienen contraseñas, tokens, cookies, correos ni filas de `cuentas-*.tsv`. La única URL con credenciales es la ficticia de construcción del Dockerfile (`construccion:construccion@localhost`), y el SQL de `pg_stat_statements` está normalizado (`$1`, `$2`…), sin valores.

| Configuración (laptop, 20 000 cuentas, 600 usuarios virtuales) | Último escalón que cumple | Personas equivalentes | p95 en ese escalón | Errores | Evidencia |
|---|---|---:|---:|---:|---|
| 1 réplica × 1 proceso | 40/s | ≈ 3 600 | 15,0 ms / 52,9 ms | 0 % | [local-b3cc3499](resultados/pruebas-api-resumen-capacidad-local-b3cc3499.json), [local-c0eb367c](resultados/pruebas-api-resumen-capacidad-local-c0eb367c.json) |
| 4 réplicas × 1, antes de optimizar | 80/s | ≈ 7 200 | 452,8 ms / 112,0 ms | 0 % | [local-fa3dda44](resultados/pruebas-api-resumen-capacidad-local-fa3dda44.json), [local-19b5d488](resultados/pruebas-api-resumen-capacidad-local-19b5d488.json) |
| 4 réplicas × 1, después de optimizar (§3) | **220/s sostenido 10 min** | **≈ 19 800** | **126,3 ms** | **0 %** | [cap031-4r-despues](resultados/pruebas-api-resumen-capacidad-cap031-4r-despues.json) (con CPU por fase y consultas costosas), [log completo](resultados/capacidad-4replicas-despues.log) |

Verificaciones de producción local (4 réplicas, con observabilidad):

- [`verificar-produccion.txt`](resultados/verificar-produccion.txt) comprueba:
  - las cabeceras de seguridad;
  - que `/metrics` y `/api-docs` no son públicos;
  - que las cuentas de demostración no inician sesión;
  - que se rechazan peticiones de otros orígenes.
- [`verificar-observabilidad.txt`](resultados/verificar-observabilidad.txt) comprueba:
  - que Prometheus recolecta las 4 réplicas, PgBouncer, PostgreSQL y Redis;
  - que hay 5 reglas de alerta cargadas;
  - que Grafana exige iniciar sesión.
