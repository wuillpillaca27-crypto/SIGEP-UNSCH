# Modelo de datos – Spec 037

Se reutilizan `Programa`, `Estudiante` (matrícula), `PlantillaRequisito`, `Solicitud` y las entidades de pago de spec 036.

## ConfiguracionTramite (evolución)

| Campo | Semántica | Regla |
|---|---|---|
| `id` | PK estable | Nueva identidad; backfill de la configuración actual. |
| `programaId` | FK a Programa | Obligatorio; múltiples configuraciones por programa. |
| `tipoTramite` | Categoría (`grado_maestro`, `grado_doctor`, `titulo_segunda_especialidad`, `certificado_diplomado`, `certificacion_modulos`, `constancia`, `certificado`, `duplicado`, `otro`) | Se puede repetir por programa; las categorías generales habilitan trámites no atados al tipo de grado del programa. |
| `nombre` | Nombre publicado | Requerido para habilitar en catálogo. |
| `descripcion` | Descripción breve | No inferir si falta. |
| `habilitado` | Publicación | Solo habilitados aparecen. |
| `fuente`, `costos`, `plazos`, `procedimiento` | Datos normativos | Solo valores institucionales; mantener validación de fuente. |
| `monto` | Decimal opcional | Fuente de importe del servidor; nulo equivale a “Sin costo”. |

Relación `Programa 1:N ConfiguracionTramite`. Índice por programa, publicación y tipo; sin unicidad por tipo.

## PlantillaRequisito (evolución)

Conserva identidad, programa, tipo, código, nombre, descripción, categoría, obligatoriedad, orden, vigencia y validaciones. Añade FK opcional `configuracionTramiteId` para requisitos específicos. La implementación asociará plantillas nuevas con configuración y definirá backfill conservador para las antiguas, sin cambiar validaciones históricas.

## Solicitud (evolución)

Añade FK opcional de compatibilidad `configuracionTramiteId`. Toda solicitud nueva del catálogo la guarda y debe coincidir con su programa y tipo. Las existentes conservan su valor nulo y su flujo. Al crear o retomar, validar que usuario, matrícula, configuración y programa concuerden.

## Entidades de pago reutilizadas

- `Pago`: pertenece a Solicitud; mantiene monto congelado en servidor, modalidad, operación, estado y metadatos del comprobante privado.
- `HistorialPago`, `Notificacion`, `Auditoria`: registro transaccional de cambios de 036.
- `ConfiguracionMedioPago`: fuente administrada de datos y QR; no añadir datos inventados ni seed con valores presentados como oficiales.
- `Estudiante`: relación usuario-programa usada para limitar catálogo y expedientes.

## Integridad y privacidad

1. Solo matrículas propias, elegibles y de programas activos originan opciones.
2. Solo configuraciones habilitadas y requisitos publicados se presentan.
3. El monto lo resuelve el servidor; se ignora cualquier monto del cliente.
4. Un trámite nulo de monto no crea Pago y conserva flujo actual.
5. QR y datos de medios provienen de configuración administrada.
6. Titularidad, acceso a comprobantes y transición de estados permanecen sujetos a 036.
