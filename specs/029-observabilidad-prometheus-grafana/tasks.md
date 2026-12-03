# Tareas: Observabilidad con Prometheus y Grafana

- [x] T001 `deploy/observabilidad/prometheus.yml` (API, PostgreSQL, Redis, Prometheus).
  Evidencia: `deploy/observabilidad/prometheus.yml`.
- [x] T002 `deploy/observabilidad/alertas.yml` (5 alertas).
  Evidencia: `deploy/observabilidad/alertas.yml`.
- [x] T003 Aprovisionamiento de Grafana: origen de datos y proveedor de tableros.
  Evidencia: archivos de aprovisionamiento en `deploy/observabilidad/grafana/provisioning/`.
- [x] T004 Tablero `sigep-api.json` (10 paneles).
  Evidencia: `deploy/observabilidad/grafana/dashboards/sigep-api.json` contiene el tablero versionado.
- [x] T005 Perfil `observabilidad` en `deploy/docker-compose.prod.yml` (+ zona horaria de Lima en respaldos).
  Evidencia: `deploy/docker-compose.prod.yml`.
- [x] T006 `generar-secretos.js` completa `GRAFANA_ADMIN_PASSWORD` sin tocar lo existente.
  Evidencia: `deploy/generar-secretos.js` genera la variable de administrador Grafana sin reemplazar valores existentes.
- [x] T007 `deploy/verificar-observabilidad.js`.
  Evidencia: `deploy/verificar-observabilidad.js`.
- [x] T008 Workflow `Producción`: `promtool` y verificación con el perfil activo.
  Evidencia: `.github/workflows/produccion.yml`, `deploy/verificar-observabilidad.js` y `deploy/observabilidad/prometheus.yml`.
- [ ] T009 Verificar en local con todo en ✔.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T009 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
- [ ] T010 Generar tráfico (Newman o navegación) y revisar el tablero.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T010 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
- [ ] T011 Fijar las versiones de las imágenes de observabilidad tras la verificación.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T011 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
