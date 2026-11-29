# Tareas: Redis para el estado de identidad

- [x] T001 Crear `server/src/almacen-efimero.js` con implementaciones en memoria y Redis, y respaldo ante fallo.
- [x] T002 Crear `server/src/almacen-efimero.test.js` (8 pruebas: memoria, Redis simulado y respaldo).
- [x] T003 Adaptar `server/src/identidad.js` para usar el almacén en el limitador, `autenticar` y `logout`.
- [x] T004 Añadir el servicio `redis` y `REDIS_URL` a `server/docker-compose.test.yml`.
- [ ] T005 Instalar la dependencia: `npm install --save-exact redis` en `server/`.
- [ ] T006 Verificar `npm test` con cobertura.
- [ ] T007 Verificar `npm run test:api:limitador` y `npm run test:api:newman` con Redis.
- [ ] T008 Verificar la degradación: con la corrida conservada (`-- --conservar`), detener `redis` y comprobar que `/api/salud` y el login siguen respondiendo y que aparece un solo aviso `redis_no_disponible` en `docker compose logs api`.
