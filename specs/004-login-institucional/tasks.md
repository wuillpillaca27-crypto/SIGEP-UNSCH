# Tareas

- [X] T001 Rediseñar el formulario y verificar acceso responsivo y enlaces. Evidencia: `client/app/login/page.tsx`, `client/app/login/institucional.module.css`
- [X] T002 Migrar el navegador a cookies y verificar acceso, titularidad y cierre. Evidencia: `server/src/identidad.js`, `server/src/identidad.test.js`
- [X] T003 Preparar OIDC, comprobar el estado sin credenciales y documentar el despliegue. Evidencia: `server/src/identidad-google.js`, `server/src/identidad-google.test.js`, `specs/004-login-institucional/quickstart.md`

Edge a 390 px verificó el formulario, los errores por campo, la visibilidad con teclado, el enlace de recuperación, el acceso por DNI y correo, la cookie HttpOnly y el cierre. Las pruebas de integración cubrieron titularidad, descarga, verificación, la revocación de sesión y el bloqueo de Google sin configuración. Pasaron ESLint y la compilación de producción. La autorización real en Google requiere las credenciales y los vínculos institucionales.
