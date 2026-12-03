# Tareas
- [X] T001 Migrar los registros académicos sin cambiar identificadores ni claves históricas.
  Evidencia: `server/prisma/migrations/20261126010000_multiples_programas/migration.sql` y `server/prisma/schema.prisma`.
- [X] T002 Consultar y autorizar por matrícula en server/src/solicitudes.js y exponer administración de registros.
  Evidencia: `server/src/solicitudes.js`, `server/src/administracion.js` y sus pruebas.
- [X] T003 Adaptar el asistente y agregar la sección privada Mis programas académicos.
  Evidencia: `client/app/mis-tramites/sesion.tsx`, `client/app/mis-tramites/programas/` y `server/src/identidad.js`.
- [X] T004 Sembrar múltiples matrículas de demostración y verificar permisos y recorridos en PostgreSQL.
  Evidencia: `server/scripts/sembrar-demo.js`, `server/src/solicitudes.test.js` y `specs/022-unificar-demostracion-matriculas/evidencia/casos-e2e.json`.
