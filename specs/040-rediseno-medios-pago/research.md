# Research: Rediseño visual de Medios de Pago

## Decisiones

- La ruta actual es `client/app/mis-tramites/pagos/page.tsx` y monta `MediosPago` para cada solicitud seleccionada.
- `MediosPago` ya obtiene perfil, trámite, monto, estados, configuración de medios y QR de los servicios actuales. Se conservan esas fuentes y handlers.
- La configuración de medios entrega `disponible`; la vista usará ese dato para decidir qué tarjetas presenta. No se crea endpoint ni lógica de elegibilidad de pago.
- El componente ya conserva registro del número de operación/comprobante y depende de Tesorería para aprobar. El rediseño no altera esa secuencia.
- No hay logos oficiales de medios adjuntos al repositorio; se mostrarán nombres e iconos genéricos existentes o SVG inline.
- Se añade la navegación de Mis Trámites únicamente como estructura visual de la ruta; la opción activa es Medios de Pago.

## Sin cambios

No se requiere cambiar API, base de datos, migraciones, dependencias, variables de entorno ni servicios externos.
