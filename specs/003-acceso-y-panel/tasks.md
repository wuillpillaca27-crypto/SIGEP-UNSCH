# Tareas

- [X] T001 Conectar el ingreso principal y proteger el panel. Evidencia: `server/src/identidad.js`, `client/app/admin/layout.tsx`
- [X] T002 Integrar catálogos, expedientes, auditoría y reportes. Evidencia: `server/src/administracion.js`, `server/src/solicitudes.js`, `client/app/admin/`
- [X] T003 Verificar permisos y el recorrido desde solicitud hasta verificación. Evidencia: `server/src/identidad.test.js`, `server/src/solicitudes.test.js`, `server/src/administracion.test.js`; flujo verificado y registrado en esta sección.

Edge verificó DNI de administrador, correo de estudiante, retorno a la ruta solicitada, 14 vistas y rechazo del panel a estudiantes. La API local verificó alta de cuenta y programa, ingreso por ambos identificadores, aislamiento de expedientes y consulta pública posterior al registro de emisión. Pasaron TypeScript, ESLint de archivos afectados y las dos pruebas de integración.
