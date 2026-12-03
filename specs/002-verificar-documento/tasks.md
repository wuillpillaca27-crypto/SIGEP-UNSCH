# Tareas

- [X] T001 Conectar la consulta pública con registros emitidos e historial. Evidencia: `server/src/verificacion-documentos.js`, `server/prisma/schema.prisma`
- [X] T002 Habilitar el formulario, los enlaces QR y los resultados. Evidencia: `client/app/verificar-documento/page.tsx`, `client/app/services/documentos.service.ts`
- [X] T003 Preparar el registro de prueba y verificar los flujos. Evidencia: `server/src/verificacion-documentos.js`, `client/app/__tests__/services/documentos.service.test.ts`; resultados manuales registrados en esta sección.``

Las pruebas de Express y SQLite verificaron el registro emitido, la fecha, los campos públicos y el rechazo de códigos desconocidos, inválidos, aprobados, anulados o de tipo incompatible. Edge a 390 px verificó el enlace directo, el enlace pegado, el código desconocido, el formato inválido y el tipo incompatible. TypeScript y ESLint aprobaron.
