# Tareas: Redis para el estado de identidad

- [x] T001 Crear `server/src/almacen-efimero.js` con implementaciones en memoria y Redis, y respaldo ante fallo.
  Evidencia: `server/src/almacen-efimero.js`.
- [x] T002 Crear `server/src/almacen-efimero.test.js` (8 pruebas: memoria, Redis simulado y respaldo).
  Evidencia: `server/src/almacen-efimero.test.js`.
- [x] T003 Adaptar `server/src/identidad.js` para usar el almacén en el limitador, `autenticar` y `logout`.
  Evidencia: `server/src/identidad.js`.
- [x] T004 Añadir el servicio `redis` y `REDIS_URL` a `server/docker-compose.test.yml`.
  Evidencia: `server/docker-compose.test.yml`.
- [ ] T005 Instalar la dependencia: `npm install --save-exact redis` en `server/`.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T005 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
- [ ] T006 Verificar `npm test` con cobertura.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T006 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
- [ ] T007 Verificar `npm run test:api:limitador` y `npm run test:api:newman` con Redis.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T007 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
- [ ] T008 Verificar la degradación: con la corrida conservada (`-- --conservar`), detener `redis` y comprobar que `/api/salud` y el login siguen respondiendo y que aparece un solo aviso `redis_no_disponible` en `docker compose logs api`.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T008 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
