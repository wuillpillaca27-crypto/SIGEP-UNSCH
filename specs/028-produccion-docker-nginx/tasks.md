# Tareas: SIGEP en producción con Docker y Nginx

- [x] T001 `client/Dockerfile` y `client/.dockerignore` (Next.js autónomo, sin root).
  Evidencia: `client/Dockerfile`, `client/.dockerignore`.
- [x] T002 `client/next.config.ts`: `output: "standalone"` condicionado a `SIGEP_SALIDA_STANDALONE=1`.
  Evidencia: `client/next.config.ts`.
- [x] T003 `server/Dockerfile`: etapa `construccion` con Prisma, imagen final depurada y carpeta de documentos para `node`.
  Evidencia: `server/Dockerfile`.
- [x] T004 `server/src/index.js`: `SIGEP_TRUST_PROXY` → `trust proxy`.
  Evidencia: `server/src/index.js`.
- [x] T005 `deploy/nginx/nginx.conf` (rutas, cabeceras, gzip, límites, logs JSON, `/metrics` y `/api-docs` ocultos).
  Evidencia: `deploy/nginx/nginx.conf`.
- [x] T006 `deploy/docker-compose.prod.yml` con postgres, redis, migraciones, api, client, nginx y respaldo.
  Evidencia: `deploy/docker-compose.prod.yml`.
- [x] T007 `deploy/generar-secretos.js` y `deploy/.env.prod.example`.
  Evidencia: `deploy/generar-secretos.js`, `deploy/.env.prod.example`.
- [x] T008 `deploy/verificar.js` (humo del despliegue).
  Evidencia: `deploy/verificar.js`.
- [x] T009 `.github/workflows/produccion.yml`.
  Evidencia: `.github/workflows/produccion.yml`.
- [x] T010 `deploy/README.md` (operación, respaldo y restauración).
  Evidencia: `deploy/README.md`.
- [ ] T011 Verificar en local: `up -d --build --wait` y `node verificar.js` con todo en ✔.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T011 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
- [ ] T012 Verificar persistencia: crear un dato, `down` + `up`, el dato sigue (CE-002).
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T012 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
- [ ] T013 Verificar que existe un respaldo en `deploy/respaldos/` (CE-003).
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T013 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
- [ ] T014 Verificar el workflow `Producción` en verde en el PR.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T014 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
