# Modelo de datos: Escalabilidad de SIGEP

Esta funcionalidad no crea tablas ni columnas. La única migración añade índices. El resto es configuración, estado efímero en Redis y datos sintéticos.

## Migración `20261201000000_indices_capacidad`

Identificador para citas: `Migracion.<Modelo>`, por ejemplo `Migracion.Solicitud`.

Solo crea índices (`CREATE INDEX`), sin cambios de datos. Se confirman con `EXPLAIN` (research R8).

| Modelo Prisma | `@@index` | Motivo |
|---|---|---|
| `Solicitud` | `[usuarioId, actualizadoEn]` | Listado por persona ordenado por fecha |
| `ValidacionRequisito` | `[solicitudId]` | Detalle del listado |
| `DocumentoSolicitud` | `[solicitudId]` | Detalle del listado |
| `HistorialEstado` | `[solicitudId]` | Detalle del listado |
| `PlantillaRequisito` | `[programaId, tipoTramite]` | Opciones de trámite |

Un candidato sin mejora medible no se incluye y la decisión queda en `informe.md`.

## Configuración

Identificador para citas: `Configuración.<Variable>`, por ejemplo `Configuración.SIGEP_API_REPLICAS`.

Variables de entorno. Ninguna es secreta salvo las contraseñas, que ya existen.

| Variable | Dónde | Predeterminado | Validación |
|---|---|---|---|
| `SIGEP_API_REPLICAS` | Compose, API, `ejecutar.js` | 1 | Entero 1–8 |
| `SIGEP_API_PROCESOS` | API | 1 | Entero 1–4 |
| `SIGEP_DB_POOL` | API | 10 | Entero 1–50 |
| `SIGEP_PGBOUNCER_POOL` | PgBouncer | 40 | Pool + 5 + 15 ≤ 100 |
| `SIGEP_PGBOUNCER_MAX_CLIENTES` | PgBouncer, API | 400 | ≥ réplicas × procesos × `SIGEP_DB_POOL` |
| `SIGEP_CACHE_TTL` | API | 60 | Entero 0–600 segundos; 0 desactiva |
| `SIGEP_CACHE_SESION_TTL` | API | 15 | Entero 0–60 segundos; 0 desactiva (R18) |
| `SIGEP_LOGIN_LIMITE` | API | 10 | Sin cambios: distinto de 10 impide arrancar en producción |
| `SIGEP_CARGA_CANTIDAD` | Siembra | 200 | Entero 1–20 000; `--count` prevalece |
| `SIGEP_CARGA_BCRYPT_COSTO` | Siembra | 10 | Entero 4–12; la siembra ya rechaza producción |
| `SIGEP_CAPACIDAD_VUS` | k6 | 600 | Entero ≥ 1, menor o igual que las cuentas del TSV |
| `BASE_URL` / `API_RUTA` | k6 | `http://entrada` / `/api` | URL absoluta / ruta que empieza por `/` |

Un valor inválido impide arrancar el componente con un mensaje que nombra la variable y el límite.

## Estado efímero en Redis

Identificador para citas: `EstadoRedis.<clave>`, con la clave tal como aparece en la tabla.

| Clave | Valor | Vigencia | Escritura |
|---|---|---|---|
| `sigep:login:{ip}` | Contador | 60 s desde el primer intento | Existente |
| `sigep:revocada:{jti}` | `1` | Hasta que vence el token | Existente |
| `sigep:orientacion:{ip}` | Contador | 60 s | Nueva, con el mismo método `contar` |
| `sigep:cache:generacion` | Entero | Sin vencimiento | `INCR` tras cada modificación de administración |
| `sigep:cache:{g}:catalogo:{tramite}` | JSON de la respuesta | `SIGEP_CACHE_TTL` | GET de catálogo con fallo de caché |
| `sigep:cache:{g}:catalogo:{tramite}:{programaId}` | JSON de la respuesta | `SIGEP_CACHE_TTL` | GET de detalle de catálogo |
| `sigep:cache:{g}:opciones:{usuarioId}:{grados\|certificaciones}` | JSON de la respuesta | `SIGEP_CACHE_TTL` | GET de opciones |
| `sigep:cache:{g}:sesion:{usuarioId}` | Perfil de la sesión (JSON) | `SIGEP_CACHE_SESION_TTL` | Petición autenticada con fallo de caché (R18) |

Reglas:

- Las opciones solo se leen con la clave del `usuarioId` autenticado.
- Las respuestas de error (4xx y 5xx) no se guardan.
- Si cambia la generación, las claves anteriores quedan sin uso y vencen solas.

## Datos sintéticos de capacidad

Identificador para citas: `DatosSinteticos.<Entidad>`, por ejemplo `DatosSinteticos.Usuario`.

Se crean por corrida en una sola transacción y en lotes de 1 000:

| Entidad | Cantidad | Contenido |
|---|---|---|
| `Usuario` | N (200 por defecto, máximo 20 000) | `sigep-load-{runId}-{n}@load.test`, rol estudiante, DNI `91000xxxxx`, hash compartido de la corrida |
| `Estudiante` | N | Programa demo de maestría y código `K6-{runId}-{n}` |
| `Solicitud` | N | `grado_maestro`, en `borrador`, con código `SIGEP-{uuid}` |
| `ValidacionRequisito` | N × plantillas activas | `pendiente` |
| `HistorialEstado` | N | `estadoDespues = borrador` |

El TSV conserva las columnas actuales (Cuenta, Correo, DNI, ProgramaId, Contraseña). Se escribe tras confirmar la transacción.

## Medición

Identificador para citas: `Medicion.<Concepto>`, con estos conceptos: `Escalon`, `FaseSostenida`, `TasaLograda`, `PersonasEquivalentes`, `Cumple`, `UltimoEscalonQueCumple` y `MetaAlcanzada`, en el orden de la tabla.

| Concepto | Definición |
|---|---|
| Escalón | Meseta de 2 min a 40, 80, 120, 160, 200 o 220 recorridos/s; las transiciones de 5 s no se evalúan |
| Fase sostenida | 10 min a 220 recorridos/s |
| Tasa lograda | `recorridos_iniciados{escalon}` / (tasa × duración) |
| Personas equivalentes | Recorridos/s logrados × 90 |
| Cumple | p95 < 500 ms, errores < 1 % y tasa lograda ≥ 99 % |
| Último escalón que cumple | El mayor escalón que cumple con todos los anteriores; "ninguno" si falla el primero |
| Meta alcanzada | Cumplen los seis escalones y la fase sostenida |

## Transiciones de una corrida de capacidad

| Desde | Evento | Hacia |
|---|---|---|
| Preparación | Validaciones, siembra, contenedores sanos y 600 sesiones | Medición |
| Preparación | Cualquier fallo, incluido un 429 al iniciar sesión | Fallida (código ≠ 0) |
| Medición | Terminan todas las fases | Resumen |
| Medición | Interrupción o error de k6 | Incompleta (código ≠ 0) |
| Resumen | Los registros contienen `redis_no_disponible` | Fallida (código ≠ 0) |
| Resumen | Resultado calculado, con o sin la meta alcanzada | Completa (código 0) |
| Cualquiera | Fin sin `--conservar` | Contenedores, volúmenes y credenciales eliminados |
