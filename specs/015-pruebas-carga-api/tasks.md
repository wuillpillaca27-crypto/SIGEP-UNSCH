# Tareas retrospectivas: pruebas de carga de la API

Las referencias siguientes confirman artefactos actuales, pero no atribuyen a la Spec 015 trabajo que aparece documentado en specs posteriores.

- [X] T001 Confirmar que existe una colección Postman versionada y un generador. **Evidencia:** `tests/postman/coleccion-api.json`, `tests/postman/generar-coleccion.js`.
- [X] T002 Confirmar que existen perfiles k6 y helpers de API. **Evidencia:** `tests/k6/perfiles.js`, `tests/k6/api.js`.
- [X] T003 Confirmar que hay informes de capacidad versionados en el repositorio. **Evidencia:** `specs/031-escalabilidad-capacidad/resultados/k6-capacidad.txt`; corresponde a Spec 031.
- [ ] T004 Verificar que una ejecución atribuible a Spec 015 cubrió las etapas 10, 25, 50 y 100 y evaluó los umbrales originales.
  Pendiente justificado: no se localizó informe de corrida atribuible a 015; los resultados existentes pertenecen a Spec 031. Cierre: localizar evidencia versionada de 015 o registrar el resultado como no disponible.
- [ ] T005 Completar la trazabilidad histórica entre PR, revisión del código y artefactos actuales.
  Pendiente justificado: no se localizó PR verificable ni historial suficiente para atribuir los archivos actuales a 015. Cierre: incorporar referencias verificables sin inferir fechas ni autoría.
- [ ] T006 Validar que las instrucciones y el entorno de prueba originales de 015 siguen siendo reproducibles.
  Pendiente justificado: no existe quickstart ni registro de corrida dentro de esta spec. Cierre: documentar una ejecución reproducible y sus condiciones, o registrar explícitamente que no pudo realizarse.
