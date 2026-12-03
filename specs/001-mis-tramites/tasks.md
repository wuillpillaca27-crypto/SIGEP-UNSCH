# Tareas

- [x] T001 Integrar el acceso y el resumen de estudiante. Evidencia: `client/app/mis-tramites/page.tsx`, `client/app/mis-tramites/sesion.tsx`.
- [x] T002 Diferenciar y enlazar las seis vistas. Evidencia: páginas bajo `client/app/mis-tramites/` (`nueva-solicitud`, `solicitudes`, `programas`, `expedientes`, `historial`, `subsanacion`).
- [x] T003 Verificar navegación, carga, acceso y subsanación. Evidencia: `client/app/__tests__/mis-tramites/panel.test.tsx`, `client/app/__tests__/mis-tramites/seguimiento.test.tsx`, `server/src/solicitudes.test.js`; flujos manuales registrados en esta sección.

## Verificación

Edge verificó el acceso en la misma página, el panel y las seis secciones a 390 px. Una observación de demostración se subsanó con un PDF, cambió a En revisión y quedó registrada en el historial. La búsqueda y el ancho de escritorio se verificaron a 1440 px. TypeScript, ESLint de los archivos modificados y los prerrequisitos de Spec Kit pasaron.

## Phase 1: Convergence

- [ ] T004 Guiar Nueva Solicitud al asistente compatible con el programa autenticado según el criterio 2 (partial).
  Pendiente justificado: La tarea quedó marcada como parcial en la convergencia previa; la evidencia disponible cubre solo parte del criterio. Cierre: completar todo el criterio de aceptación indicado en specs/001-mis-tramites/spec.md y registrar su prueba.
- [ ] T005 Habilitar reintento del resumen y recuperación de listados tras fallos de la API según los criterios 1 y 2 (partial).
  Pendiente justificado: La tarea quedó marcada como parcial en la convergencia previa; la evidencia disponible cubre solo parte del criterio. Cierre: completar todo el criterio de aceptación indicado en specs/001-mis-tramites/spec.md y registrar su prueba.

Edge comprobó las seis vistas a 390 px, el acceso desde Nueva Solicitud, el enlace al asistente de módulos y la recuperación del resumen tras bloquear y restablecer la API. Pasaron TypeScript, ESLint y las dos pruebas de integración del servidor.

## Phase 2: Convergence

- [ ] T006 Restablecer el submenú móvil al cerrarlo o navegar y verificar los seis enlaces en escritorio y móvil según el criterio 5 (partial).
  Pendiente justificado: La tarea quedó marcada como parcial en la convergencia previa; la evidencia disponible cubre solo parte del criterio. Cierre: completar todo el criterio de aceptación indicado en specs/001-mis-tramites/spec.md y registrar su prueba.

En Edge se abrió cada opción desde el desplegable con sesión de estudiante a 390 y 1440 px. Las doce navegaciones llegaron a su vista, sin desbordamiento, y en móvil el menú se cerró después de cada selección. ESLint y TypeScript aprobaron.
