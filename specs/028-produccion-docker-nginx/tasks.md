# Tareas: SIGEP en producción con Docker y Nginx

- [x] T001 `client/Dockerfile` y `client/.dockerignore` (Next.js autónomo, sin root).
- [x] T002 `client/next.config.ts`: `output: "standalone"` condicionado a `SIGEP_SALIDA_STANDALONE=1`.
- [x] T003 `server/Dockerfile`: etapa `construccion` con Prisma, imagen final depurada y carpeta de documentos para `node`.
- [x] T004 `server/src/index.js`: `SIGEP_TRUST_PROXY` → `trust proxy`.
- [x] T005 `deploy/nginx/nginx.conf` (rutas, cabeceras, gzip, límites, logs JSON, `/metrics` y `/api-docs` ocultos).
- [x] T006 `deploy/docker-compose.prod.yml` con postgres, redis, migraciones, api, client, nginx y respaldo.
- [x] T007 `deploy/generar-secretos.js` y `deploy/.env.prod.example`.
- [x] T008 `deploy/verificar.js` (humo del despliegue).
- [x] T009 `.github/workflows/produccion.yml`.
- [x] T010 `deploy/README.md` (operación, respaldo y restauración).
- [ ] T011 Verificar en local: `up -d --build --wait` y `node verificar.js` con todo en ✔.
- [ ] T012 Verificar persistencia: crear un dato, `down` + `up`, el dato sigue (CE-002).
- [ ] T013 Verificar que existe un respaldo en `deploy/respaldos/` (CE-003).
- [ ] T014 Verificar el workflow `Producción` en verde en el PR.
