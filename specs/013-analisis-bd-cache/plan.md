# Plan retrospectivo: análisis de base de datos y caché

**Estado**: reconstrucción documental basada en el árbol actual; no acredita que la entrega original se implementara.

## Alcance y evidencia

La especificación original pide un análisis en `docs/02-arquitectura-software/analisis-base-datos-y-cache.md`. Ese archivo no existe en el árbol rastreado. El esquema vigente está en `server/prisma/schema.prisma`; el servicio de catálogo y su caché actual están en `server/src/catalogo-grados.js`, `server/src/cache-consultas.js` y `server/src/cache-consultas.test.js`. Estos archivos sirven como evidencia del estado actual, pero no sustituyen el documento que pide la spec.

## Decisiones que se pueden reconstruir

- Separar el motor vigente de cualquier recomendación de destino; verificar el proveedor en `server/prisma/schema.prisma`.
- Basar el análisis de caché en las consultas reales de `server/src/catalogo-grados.js` y las pruebas de `server/src/cache-consultas.test.js`.
- No inferir volúmenes históricos, resultados de migración, PR ni decisiones institucionales no incluidos en el repositorio.

## Pendiente de cierre

Redactar y revisar el análisis exigido por la spec, conciliándolo con la arquitectura actual descrita en `docs/02-arquitectura-software/`. Hasta entonces, la entrega se considera incompleta.
