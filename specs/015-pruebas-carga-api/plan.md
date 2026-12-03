# Plan retrospectivo: pruebas de carga de la API

**Estado**: reconstrucción documental a partir de artefactos rastreados; no representa evidencia de corridas de la Spec 015.

## Artefactos verificables

Actualmente existen generadores de colección y entorno Postman en `tests/postman/generar-coleccion.js` y `tests/postman/generar-entorno.js`, la colección versionada en `tests/postman/coleccion-api.json` y perfiles k6 en `tests/k6/`. Los scripts actuales incluyen trabajo de specs posteriores (por ejemplo, `specs/026-pruebas-api/` y `specs/032-k6-distribuido/`); no se atribuyen retroactivamente a 015 sin historial demostrable.

Los resultados de capacidad que sí están versionados están en `specs/031-escalabilidad-capacidad/resultados/`; pertenecen a esa spec y no prueban una ejecución original de 015.

## Decisiones reconstruidas

- Tratar archivos ejecutables presentes como evidencia de existencia, no como prueba de que cumplan los umbrales originales.
- Usar informes versionados únicamente para la spec que los registra.
- Dejar abiertas las tareas de resultados y trazabilidad temporal cuando no haya evidencia localizable.

## Pendiente de cierre

Contrastar cada requisito original de 015 con historial verificable y documentar si los artefactos actuales satisfacen su contrato. No se localizó PR asociable de forma concluyente.
