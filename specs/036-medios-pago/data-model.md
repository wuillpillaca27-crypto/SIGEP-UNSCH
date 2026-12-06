# Modelo de datos — Medios de Pago

## Convenciones

- PostgreSQL es la fuente de ejecución; los cambios de esquema se aplican mediante migraciones versionadas.
- `Decimal(12,2)` representa PEN. Solo el servidor determina el importe y lo copia al pago al iniciar el intento.
- La identidad propietaria se obtiene siempre desde `Solicitud.usuarioId`.
- Los archivos se guardan en el volumen privado existente. Nunca se persiste ni devuelve URL pública o contenido binario.

## Entidades

### ConfiguracionTramite (extensión)

| Campo | Tipo | Restricciones / significado |
|---|---|---|
| `monto` | `Decimal?` (`DECIMAL(12,2)`) | Null significa sin pago configurado; si se define debe ser mayor que cero. No se backfillea desde `costos`. |
| `costos` | `String?` existente | Texto normativo descriptivo; no es fuente de cálculo monetario. |

### Pago

| Campo | Tipo | Restricciones / significado |
|---|---|---|
| `id` | `Int` | Identificador autoincremental. |
| `solicitudId` | `Int` | FK obligatoria a Solicitud; índice para consulta por expediente. |
| `monto` | `Decimal(12,2)` | Snapshot positivo del importe oficial al crear el intento; el cliente no puede cambiarlo. |
| `modalidad` | `ModalidadPago` | `yape`, `plin`, `transferencia_bancaria`, `caja_unsch`. |
| `numeroOperacion` | `String?` | Nulo en `pendiente_pago`; requerido al enviar; trim y longitud 1–100. |
| `estado` | `EstadoPago` | Default `pendiente_pago`. |
| `comprobanteRuta` | `String?` | Ruta relativa privada, nunca enviada en respuestas. |
| `comprobanteNombre` | `String?` | Nombre normalizado de presentación, sin ruta. |
| `comprobanteMimeType` | `String?` | PDF, JPEG o PNG según contenido validado. |
| `comprobanteBytes` | `Int?` | 1–10,485,760 cuando existe comprobante. |
| `creadoEn` | `DateTime` | Fecha de creación. |
| `actualizadoEn` | `DateTime` | Fecha del último cambio. |

Relaciones: varios intentos por Solicitud para conservar rechazos; un Pago tiene varios HistorialPago. Solo un Pago aprobado habilita la presentación. Unicidad `UNIQUE(modalidad, numeroOperacion)` a escala institucional; PostgreSQL permite múltiples valores nulos para el pago aún no enviado. Índices adicionales por `(solicitudId, creadoEn)` y `(estado, actualizadoEn)`. Una restricción única parcial de PostgreSQL permite como máximo un intento vigente por solicitud en estados `pendiente_pago`, `pendiente_validacion`, `en_revision`, `observado` o `aprobado`; anulados, reembolsados y rechazados no cuentan como vigentes.

### HistorialPago

| Campo | Tipo | Restricciones / significado |
|---|---|---|
| `id` | `Int` | Identificador autoincremental. |
| `pagoId` | `Int` | FK obligatoria al Pago; índice por pago/fecha. |
| `responsableId` | `Int` | FK al Usuario que produjo el evento. |
| `estadoAntes` | `EstadoPago?` | Null solo al crear el intento. |
| `estadoDespues` | `EstadoPago` | Estado resultante. |
| `motivo` | `String?` | Máximo 2,000 caracteres; obligatorio al observar, rechazar, anular o reembolsar. |
| `creadoEn` | `DateTime` | Fecha; historial de solo inserción, sin rutas de edición o borrado. |

### ConfiguracionMedioPago

| Campo | Tipo | Restricciones / significado |
|---|---|---|
| `id` | `Int` | Identificador. |
| `modalidad` | `ModalidadPago` | Única: un registro por modalidad. |
| `habilitado` | `Boolean` | Default false; requiere campos oficiales completos. |
| `titular` | `String?` | Máximo 160 caracteres. |
| `telefono` | `String?` | Máximo 32; destino Yape/Plin cuando aplique. |
| `alias` | `String?` | Máximo 120; identificador institucional opcional. |
| `banco` | `String?` | Máximo 120; transferencia bancaria. |
| `numeroCuenta` | `String?` | Máximo 80; cuenta institucional. |
| `cci` | `String?` | Máximo 40; CCI institucional. |
| `qrRuta` | `String?` | Referencia privada a QR, no ruta pública. |
| `instrucciones` | `String?` | Máximo 2,000 caracteres. |
| `actualizadoPorId` | `Int` | FK a Usuario; requiere rol administrador. |
| `actualizadoEn` | `DateTime` | Fecha del último cambio. |

Disponibilidad derivada: Yape/Plin requiere titular y teléfono o QR; transferencia requiere titular, banco, cuenta y CCI; caja UNSCH requiere instrucciones oficiales. Si falta un requisito o `habilitado=false`, indicar “no disponible”. Solo administrador puede mutar la configuración; Tesorería y estudiante consultan.

### Usuario, Rol y Solicitud (extensiones)

- Añadir `tesoreria` al enum `Rol` usado por `Usuario.rol`; mantener `Usuario.puedeAprobar` para su propósito académico existente.
- Agregar relación `Solicitud.pagos: Pago[]`.
- El titular se determina mediante `Solicitud.usuarioId`. Un usuario tesoreria no puede revisar ni validar pagos de sus propias solicitudes.
- Para presentación, si la configuración del trámite tiene `monto` distinto de null, exigir pago aprobado. Si es null, mantener el flujo actual.

## Estados y transiciones

| Estado actual | Actor / acción | Estado siguiente | Regla |
|---|---|---|---|
| — | Estudiante crea intento | `pendiente_pago` | Monto snapshot oficial; evento inicial en historial/notificación/auditoría. |
| `pendiente_pago` | Estudiante envía modalidad, operación y comprobante | `pendiente_validacion` | Solo si archivo y operación son válidos; operación única por modalidad. |
| `pendiente_pago` | Estudiante cancela intento | `anulado` | Motivo requerido; solicitud permanece borrador. |
| `pendiente_validacion` | Tesorería inicia revisión | `en_revision` | Denegar al rol tesoreria si es titular. |
| `en_revision` | Tesorería aprueba | `aprobado` | Habilita presentar; pago queda bloqueado para edición. |
| `en_revision` | Tesorería observa | `observado` | Motivo requerido. |
| `observado` | Estudiante corrige y reenvía | `pendiente_validacion` | Mismo Pago; vuelve a validación. |
| `en_revision` | Tesorería rechaza | `rechazado` | Motivo requerido; terminal. Estudiante puede crear otro Pago, manteniendo el anterior. |
| `pendiente_validacion`, `en_revision` | Tesorería anula | `anulado` | Motivo requerido; terminal. |
| `aprobado` | Tesorería registra reembolso ejecutado externamente | `reembolsado` | Motivo requerido; SIGEP solo lo registra, no transfiere dinero. |
| `rechazado`, `anulado`, `reembolsado` | Cualquier actor intenta editar | — | Denegar. |

Todo cambio (incluido inicio de revisión) actualiza Pago e inserta HistorialPago, Notificacion y Auditoria dentro de una transacción PostgreSQL. Si falla cualquiera, no persiste parte de la transición. La primera creación también registra el estado inicial. Una notificación al estudiante explica la nueva acción requerida. Las transiciones que aprueban bloquean la fila de Solicitud y verifican que no exista otro pago aprobado antes de confirmar, además de la restricción parcial de intento vigente.

## Auditoría y privacidad

`Auditoria.entidadId` actualmente referencia Solicitud. Los eventos de pago usan `entidad="pago"`, `entidadId=solicitudId` y colocan `pagoId`, estados y motivo en detalles, sin ampliar ni quitar esa FK. Nunca registrar DNI, número de operación, nombre/ruta de archivo ni contenido en métricas o logs.

## Migración

Migración aditiva: añadir `tesoreria` al enum `Rol`, `monto DECIMAL(12,2) NULL` a `configuraciones_tramite`, enums/tablas/FKs/índices, índice único parcial para un intento vigente por solicitud y constraint SQL para monto positivo no nulo. Sin backfill de montos. Sin `db push`, reset o borrado.
