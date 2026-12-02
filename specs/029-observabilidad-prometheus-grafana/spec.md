# Especificación: Observabilidad con Prometheus y Grafana

**Rama**: `029-observabilidad-prometheus-grafana` · **Creada**: 2026-11-29 · **Estado**: Implementado, pendiente de verificación local

**Entrada**: "Recolectar las métricas de la API, PostgreSQL y Redis con Prometheus, visualizarlas en Grafana con dashboards versionados y alertas básicas, sin exponerlas a internet."

## Historias de usuario
### HU1 — Ver el estado de SIGEP en un tablero (P1)
**Aceptación**: con el perfil `observabilidad`, Grafana (http://127.0.0.1:3001) muestra al iniciar el tablero «SIGEP · API» con servicios activos, peticiones por estado, latencia p95 por ruta, tasa de 5xx, memoria y event loop de la API, conexiones de PostgreSQL y memoria de Redis.
### HU2 — Detectar problemas sin mirar el tablero (P2)
**Aceptación**: Prometheus carga las alertas API caída, errores 5xx > 1 %, p95 > 500 ms, PostgreSQL caído y Redis caído, visibles en http://127.0.0.1:9090/alerts.
### HU3 — Observabilidad segura y opcional (P1)
**Aceptación**: Prometheus y Grafana solo escuchan en `127.0.0.1`; Grafana exige usuario y contraseña aleatoria; `/metrics` sigue oculto en Nginx; sin el perfil, el despliegue no cambia ni consume esos recursos.

## Requisitos funcionales
- **RF-001**: Perfil Compose `observabilidad` con `prometheus`, `postgres-exporter`, `redis-exporter` y `grafana`.
- **RF-002**: Prometheus recolecta `api:8000/metrics` (red interna), los dos exportadores y a sí mismo cada 15 s; retención de 15 días en volumen propio.
- **RF-003**: `deploy/observabilidad/alertas.yml` define las 5 alertas de HU2 y se valida con `promtool` en CI.
- **RF-004**: Grafana se aprovisiona como código: origen de datos Prometheus y tablero `sigep-api.json` de solo lectura, como tablero de inicio, sin registro ni acceso anónimo ni telemetría.
- **RF-005**: `generar-secretos.js` agrega `GRAFANA_ADMIN_PASSWORD` a un `.env.prod` existente sin modificar los valores previos.
- **RF-006**: `deploy/verificar-observabilidad.js` comprueba objetivos en `up`, métricas de la API recolectadas, reglas cargadas, Grafana sano y protegido, y `/metrics` oculto.
- **RF-007**: El workflow `Producción` levanta el perfil y ejecuta la verificación.

## Fuera de alcance
Envío de alertas (correo/Telegram con Alertmanager), logs centralizados (Loki), métricas de Nginx, Grafana Cloud.

## Criterios de éxito
- **CE-001**: `node verificar-observabilidad.js` termina con todo en ✔ en local y en CI.
- **CE-002**: tras ejecutar Newman o navegar el portal, el tablero muestra tráfico por ruta y estado.

## Nota posterior (spec 031)

La spec 031 amplía esta observabilidad: Prometheus descubre cada réplica de la API por DNS (`dns_sd_configs`), se añade el exportador de PgBouncer y el tablero «SIGEP · Capacidad». Las métricas y alertas de esta spec conservan sus nombres. Ver `specs/031-escalabilidad-capacidad/`.
