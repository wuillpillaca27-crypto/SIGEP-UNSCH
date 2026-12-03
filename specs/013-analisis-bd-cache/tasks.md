# Tareas retrospectivas: análisis de base de datos y caché

Estas tareas reconstruyen el estado comprobable del repositorio. No atribuyen PR ni fechas de implementación.

- [X] T001 Identificar el esquema de persistencia vigente. **Evidencia:** `server/prisma/schema.prisma`.
- [X] T002 Identificar la implementación actual de catálogo y caché y sus pruebas. **Evidencia:** `server/src/catalogo-grados.js`, `server/src/cache-consultas.js`, `server/src/cache-consultas.test.js`.
- [ ] T003 Crear el análisis completo solicitado por la spec en `docs/02-arquitectura-software/analisis-base-datos-y-cache.md`.
  Pendiente justificado: falta el documento de análisis exigido; los artefactos actuales no demuestran que se haya redactado. Cierre: crear el documento contrastando el esquema, el catálogo, las pruebas y la arquitectura vigente.
- [ ] T004 Revisar las conclusiones con responsables institucionales y registrar una decisión sobre recomendaciones futuras.
  Pendiente justificado: no hay aprobación institucional versionada en el repositorio. Cierre: registrar la decisión y su evidencia en una spec aprobada.
