# Investigación y decisiones

**Fecha**: 2026-12-05

## Configuraciones múltiples por programa

**Decisión**: convertir `Programa.configuracionTramite` de relación opcional singular en colección. `ConfiguracionTramite` tendrá PK estable (`id`), FK `programaId`, `tipoTramite`, `nombre`, `descripcion`, `habilitado`, `fuente`, `costos`, `plazos`, `procedimiento` y `monto`. Permitir varias filas incluso con el mismo tipo. `Solicitud` guardará la configuración de origen.

**Motivo**: schema actual usa `programaId` como PK, por lo que solo admite una fila. Una restricción única por tipo tampoco permite varios documentos de la misma categoría. La FK de solicitud evita inferir requisitos/importe de un tipo genérico o de una configuración que cambió posteriormente.

**Alternativas**: tabla de catálogo paralela duplicaría datos académicos; unicidad `(programaId,tipoTramite)` no cubre varias fichas del mismo tipo; ID en JSON o inferencia tardía no preservan integridad.

## Requisitos específicos

**Decisión**: añadir `PlantillaRequisito.configuracionTramiteId` opcional y usarlo para plantillas específicas. El backfill asociará datos existentes solo cuando su correspondencia sea inequívoca; los requisitos históricos conservarán sus relaciones y alcance actual. Al crear solicitud se copian validaciones de la configuración elegida. La implementación debe definir y probar el tratamiento de plantillas antiguas no específicas antes de publicación.

**Motivo**: hoy plantilla solo está vinculada por programa y tipo, insuficiente para requisitos independientes por cada configuración.

**Alternativas**: textos embebidos en configuración eliminan el motor actual de validaciones; relación únicamente por tipo mezcla opciones homónimas.

## Catálogo y autorización

**Decisión**: API autenticada de catálogo consulta solo matrículas elegibles del usuario, programas activos, configuraciones habilitadas y requisitos publicados. Búsqueda/filtro se aplican sobre datos devueltos, mientras que al iniciar/retomar el servidor vuelve a validar pertenencia de matrícula/configuración.

**Motivo**: `/api/solicitudes/opciones` actual infiere una sola opción según tipo de programa y no representa múltiples configuraciones. Filtrar solo en cliente expondría datos ajenos.

**Alternativas**: reutilizar silenciosamente respuesta antigua (no identifica opción); exponer todas las opciones (filtración); reemplazar contratos existentes sin adaptador (regresión).

## Pago y compatibilidad

**Decisión**: extender la creación de solicitud para referenciar configuración y resolver monto/requisitos del lado servidor. Reutilizar íntegramente las rutas/estados de Pago 036, su validación de comprobantes y su compuerta de presentación. Sin monto no crear Pago y seguir flujo actual. No aceptar monto enviado por cliente.

**Alternativas**: cálculo en cliente es manipulable; nuevo ciclo de Pago duplica reglas; modificar compuerta rompe validación existente.

## QR y experiencia

**Decisión**: usar configuración QR existente (administrada por administrador y validada por contenido), API de medios y componentes de `client/app/components/ui`; mostrar únicamente valores publicados. Iconos genéricos salvo recursos institucionales cargados. Sin llamadas a Yape, Plin o bancos.

**Alternativas**: datos demo en interfaz podrían parecer oficiales; almacenamiento QR alternativo duplicaría autorización.

## Migración y pruebas

**Decisión**: migración Prisma versionada y con backfill; conservar endpoints existentes o compatibilidad mientras se incorporan campos/rutas. Actualizar OpenAPI/Postman según cambios. Pruebas Jest para múltiples configuraciones, requisitos/montos aislados, titularidad, filtros, ciclo y regresión de 036.

**Alternativas**: `db push`/reset no preservan historial; inspección manual sola no produce evidencia reproducible.

## Pendiente de fuente oficial

No se codifican teléfonos, titulares, banco, cuenta, CCI, QR ni instrucciones inventadas. Tesorería confirma los pagos manualmente; no existe integración externa.
