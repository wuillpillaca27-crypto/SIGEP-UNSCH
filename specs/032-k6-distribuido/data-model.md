# Modelo de datos: pruebas de capacidad distribuidas (spec 032)

No hay cambios en el esquema Prisma. Las entidades son configuración, datos sintéticos del servidor de pruebas y documentos JSON de resultado.

## Configuración

| Variable o entrada | Dónde | Valor por defecto | Validación |
|---|---|---|---|
| `base_url` | Entrada del workflow | — (obligatoria) | `https:`; sin usuario ni contraseña; host público (R10); puede incluir un prefijo de ruta (`/api/sigep`). |
| `generadores` | Entrada del workflow | 4 | Entero 1–5. |
| `perfil` | Entrada del workflow | `humo` | `humo` o `capacidad`. |
| `meta_por_segundo` | Entrada del workflow | 220 | Entero 1–220. |
| `confirmacion` | Entrada del workflow | — (obligatoria) | Igual al nombre de host de `base_url` (sin distinguir mayúsculas ni punto final). |
| `entorno_de_pruebas` | Entrada del workflow | `false` | Booleano. Solo desbloquea los dominios de producción institucional. |
| `SIGEP_DOMINIOS_PRODUCCION` | Variable del repositorio | `unsch.edu.pe` | Lista separada por comas. Cada dominio bloquea también sus subdominios. `unsch.edu.pe` se añade siempre. |
| `SIGEP_CARGA_SEMILLA` | Secreto del repositorio y `.env` del servidor de pruebas | — | ≥ 43 caracteres `[A-Za-z0-9_-]`. Nunca se imprime. |
| `SIGEP_SERVIDOR_PRUEBAS` | `.env` del servidor de pruebas | ausente | Solo `1` lo activa. No existe en el Compose de producción. |
| `SIGEP_LOGIN_LIMITE` | API | 10 | Distinto de 10 con `NODE_ENV=production` solo si `SIGEP_SERVIDOR_PRUEBAS=1`. |
| `SIGEP_CARGA_BCRYPT_COSTO` | Siembra | 10 (TSV) y 8 (derivadas) | Entero 4–12. |
| `INICIO_COMUN` | Variable de k6 (generador) | — | Epoch en ms; los generadores aceptan hasta 2 s de retraso. |
| `SEGMENTO` / `SEGMENTOS` | Variables de k6 (generador) | 0 / 1 | `0 ≤ SEGMENTO < SEGMENTOS ≤ 5`. |
| `META`, `DURACION_ESCALON_S`, `DURACION_SOSTENIDA_S` | Variables de k6 | 220, 120, 600 | Enteros positivos; la meta va de 1 a 220. |

## Cuenta derivada (servidor de pruebas)

| Campo | Valor |
|---|---|
| Número `n` | 1–20 000 |
| `usuarios.email` | `sigep-carga-<n>@carga.sigep.test` |
| `usuarios.dni` | `92` + `n` con 8 dígitos (`9200000001`…) |
| `usuarios.password` | bcrypt(`contraseña(n)`), con coste `SIGEP_CARGA_BCRYPT_COSTO` |
| `usuarios.rol` | `estudiante`, activo |
| `estudiantes` | Matrícula en el programa sintético, `codigoUniv` = `CARGA-<n>`, habilitada |
| `solicitudes` | Una en `borrador`, con 3 validaciones y su historial |

`contraseña(n) = base64url(HMAC-SHA256(semilla, "sigep-carga-v1:" + n))`, de 43 caracteres. Contrato en [contracts/cuentas-derivadas.md](contracts/cuentas-derivadas.md).

**Programa sintético**: nombre «Maestría sintética de carga SIGEP», facultad «Servidor de pruebas de carga», tipo `maestria`, activo, con 3 plantillas `SIGEP-CARGA-SINT-1` a `SIGEP-CARGA-SINT-3` (dos documentales y una académica) para `grado_maestro`.

**Transiciones de la siembra**:

```text
sin cuentas ──siembra──▶ sembradas(n) ──siembra con más n──▶ sembradas(n')
     ▲                     │  │
     │                     │  └─siembra con otra semilla──▶ rechazo «semilla distinta»
     └──--rollback-derivadas┘
```

## Ejecución distribuida

| Campo | Origen |
|---|---|
| `id` | `github.run_id` |
| `lanzadoPor` | `github.actor` |
| `aprobadoPor` | API de aprobaciones (perfil capacidad); `null` en humo |
| `dominio` | Host de `base_url` |
| `fecha` | Inicio común (ISO 8601) |
| `parametros` | `generadores`, `perfil`, `meta`, `entornoDePruebas` |
| `inicioComun` | Fijado por el trabajo `sincronizar` |
| `generadores[]` | Estado de cada segmento |

**Estado de un generador**: `completo` | `fallido` (k6 terminó con error o no hay parcial) | `tardio` (sesiones listas después de `inicioComun` + 2 s).

**Estado de la ejecución**:

```text
                 ┌─ algún generador no completo o falta una fase ─▶ INCOMPLETA
todos terminan ──┼─ alguna latencia base p95 > 250 ms ─────────────▶ NO CONCLUYENTE (red)
                 └─ en otro caso ──────────────────────────────────▶ DEFINITIVA (generador separado)
```

La meta solo puede declararse alcanzada en DEFINITIVA.

## Resultado parcial (por generador)

Contrato en [contracts/resumen-parcial.md](contracts/resumen-parcial.md).

| Campo | Regla |
|---|---|
| `estado` | `completo` o `tardio` (inicio real > inicio común + 2 s) |
| `programado` | Tasa del segmento en la fase (recorridos/s) |
| `iniciados` | Recorridos iniciados por el segmento en la fase |
| `peticiones` / `fallidas` | Entero ≥ 0; `fallidas` ≤ `peticiones` |
| `checksCorrectos` / `checksTotales` | Entero ≥ 0; correctos ≤ totales |
| `cuantilesMs` | `min`, 50, 75, 80, 85, 90–99 cada 0,5, 99,5, 99,9 y `max`, no decrecientes |

## Resultado combinado

Contrato en [contracts/resumen-distribuido.md](contracts/resumen-distribuido.md). Es el contrato del resumen de la spec 031 (`specs/031-escalabilidad-capacidad/contracts/resumen-capacidad.md`) con:

- `tipo`: `DEFINITIVA (generador separado)`, `INCOMPLETA` o `NO CONCLUYENTE (red)`;
- en cada fase, `p95Cota: { min, max }` y `generadores` (iniciados por segmento);
- un bloque `distribuida` con los datos de la ejecución.
