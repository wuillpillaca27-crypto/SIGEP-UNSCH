# Tareas
- [X] T001 Reutilizar el asistente y proteger elegibilidad y borradores en client/app/grados-titulos y server/src/solicitudes.js.
  Evidencia: `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`, `server/src/solicitudes.js` y `server/src/solicitudes.test.js`.
- [X] T002 Conservar el trámite al autenticar en client/app/login/page.tsx y server/src/identidad-google.js.
  Evidencia: `client/app/login/page.tsx` y `server/src/identidad-google.js` conservan el retorno de autenticacion.
- [X] T003 Aislar catálogo de demostración y enlazar verificación en server/src/catalogo-grados.js y client/app/grados-titulos/orientacion.tsx.
  Evidencia: `server/src/catalogo-grados.js` y `client/app/grados-titulos/orientacion.tsx` separan catalogo y orientacion publica.
- [X] T004 Verificar permisos, catálogo, retorno y solicitudes con Jest y build.
  Evidencia: `server/src/solicitudes.test.js` y `client/app/__tests__/certificaciones/asistente.test.tsx`; ejecucion Jest registrada en `specs/034-trazabilidad-sdd/evidencia-auditoria.md`.
- [X] T005 Verificar la recuperación tras un fallo de conexión en el asistente compartido.
  Evidencia: `client/app/__tests__/certificaciones/asistente.test.tsx` cubre errores de conexion, sesion y recuperacion del asistente.
- [X] T006 Distinguir errores de transporte, sesión, API y PostgreSQL. Verificar el arranque local con el motor vigente y probar los extremos HTTP.
  Evidencia: `server/src/index.js`, `server/src/index.test.js` y `server/src/identidad.test.js`.
