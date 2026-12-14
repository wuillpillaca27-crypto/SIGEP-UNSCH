# Research: Rediseño visual de Medios de Pago

## Decisiones

- La ruta actual es `client/app/mis-tramites/pagos/page.tsx` y monta `MediosPago` para cada solicitud seleccionada.
- `MediosPago` ya obtiene perfil, trámite, monto, estados, configuración de medios y QR de los servicios actuales. Se conservan esas fuentes y handlers.
- La configuración de medios entrega `disponible`; la vista usa ese dato para habilitar o deshabilitar cada una de las cuatro tarjetas. No se crea endpoint ni lógica de elegibilidad de pago.
- El componente ya conserva registro del número de operación/comprobante y depende de Tesorería para aprobar. El rediseño no altera esa secuencia.
- No hay logos oficiales de medios: se muestran nombres e iconos genéricos en SVG propio.
- Se añade la navegación de Mis Trámites únicamente como estructura visual de la ruta; la opción activa es Medios de Pago.

## Sin cambios

No se requiere cambiar API, base de datos, migraciones, dependencias, variables de entorno ni servicios externos.

## Origen de los logotipos retirados (2026-12-14)

El commit `bdb7d43d2` añadió `client/public/pagos/yape.png` y `client/public/pagos/plin.png` con el mensaje “usar logos oficiales de pago”, pero sin fuente, enlace ni licencia.

| Archivo | Lo observado |
|---|---|
| `yape.png` | Es un JPEG con la extensión cambiada y arte promocional navideño; no tiene metadatos de autor. |
| `plin.png` | Es un PNG sin metadatos de autor ni origen. |

No se pudo comprobar que provengan de un kit oficial de marca. Se retiraron y se reemplazaron por iconos genéricos. Para volver a usar logotipos, la UNSCH debe entregar el kit oficial de cada marca con su autorización de uso.
