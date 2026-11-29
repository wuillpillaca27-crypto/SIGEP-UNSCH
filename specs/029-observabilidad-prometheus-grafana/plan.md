# Plan: Observabilidad con Prometheus y Grafana

## Decisiones
1. **Perfil opcional**: un servidor pequeño del plan gratuito puede no tener memoria para todo; `--profile observabilidad` lo activa.
2. **Sin exposición pública**: puertos en `127.0.0.1` (Prometheus 9090, Grafana 3001). En el servidor: `ssh -L 3001:127.0.0.1:3001 usuario@servidor`.
3. **Métricas existentes**: se reutilizan los nombres de la spec 026 (`sigep_http_peticiones_total`, `sigep_http_duracion_segundos`, métricas de proceso con prefijo `sigep_`); la API no cambia.
4. **Exportadores oficiales**: `postgres-exporter` (Prometheus Community) y `redis_exporter`.
5. **Todo como código**: configuración, alertas, origen de datos y tablero versionados en `deploy/observabilidad/`.
6. **Imágenes**: etiqueta `latest` en esta primera versión; fijar versiones exactas tras verificar (tarea pendiente).

## Conformidad constitucional
- [x] Herramientas gratuitas y de código abierto.
- [x] Se ejecuta en local con Docker.
- [x] Contraseña de Grafana solo en `.env.prod`.
- [x] Verificado en el workflow `Producción` (`promtool` + verificación de humo).
- [x] Cumple el principio de observabilidad: métricas recolectadas, visualizadas y con alertas.
