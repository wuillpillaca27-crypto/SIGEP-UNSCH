# Plan de implementación: Despliegue público Oracle Cloud y Cloudflare

**Rama**: `038-despliegue-oracle-cloudflare` | **Fecha**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Entrada**: `specs/038-despliegue-oracle-cloudflare/spec.md`

## Resumen

Adecuar el despliegue existente con Docker Compose a una VM ARM64 de 2 OCPU y 12 GB, conservar la arquitectura actual y publicar solo el portal mediante Cloudflare Tunnel. El diseño mantiene secretos fuera del repositorio, reduce réplicas/pools/memoria para el perfil Always Free, agrega despliegue repetible, resguardo recuperable y verificaciones automatizadas. No se habilitan servicios con costo sin aprobación.

## Contexto técnico

**Lenguaje y versión**: Node.js 24 para imágenes del portal y API; shell Bash para la operación Linux; YAML para Compose y GitHub Actions.

**Dependencias principales**: Docker Engine y Compose plugin; imágenes existentes de Node, PostgreSQL, Redis, Nginx y PgBouncer; imágenes de observabilidad ya usadas; `cloudflared` para Cloudflare Tunnel; Prisma CLI ya incluida en la imagen de construcción; k6 ya disponible en la suite del repositorio.

**Almacenamiento**: PostgreSQL en volumen persistente de Compose, documentos en volumen persistente y dumps `pg_dump` diarios. La copia diaria fuera de la VM requiere un destino institucional existente y sin costo adicional; destino y acceso quedan como prerrequisito operativo por confirmar antes de desplegar.

**Pruebas**: Compose `config`/`build`/health checks locales; Jest existente; pruebas automatizadas de despliegue y rutas; prueba de restauración aislada; `deploy/verificar.js` extendido; k6 en modo humo. La evidencia de capacidad se limita a la VM y los recursos registrados.

**Plataforma objetivo**: Ubuntu LTS ARM64 sobre Oracle Cloud Ampere A1 (máximo 2 OCPU y 12 GB Always Free); Docker Engine/Compose. Flujo de trabajo de CI en GitHub Actions.

**Tipo de proyecto**: Aplicación web existente, empaquetada por servicios Compose; esta spec cambia configuración operativa, publicación y documentación, no divide ni rediseña servicios.

**Metas de rendimiento**: Mantener la VM dentro de sus límites de 2 OCPU/12 GB incluyendo el sistema operativo; documentar el resultado real de k6 sin extrapolarlo al benchmark histórico de 15 000–20 000 personas.

**Restricciones**: Sin etiquetas `latest`; verificar ARM64 para toda imagen; no abrir puertos entrantes 80/443/5432/6379; SSH por clave y CIDR administrativo; secretos solo en archivos protegidos locales/GitHub Secrets; migraciones `prisma migrate deploy`; nunca `db push` ni borrado de volúmenes en producción; no crear recursos pagados.

**Alcance**: Compose de producción, plantillas y generación de secretos, scripts `deploy/`, workflow de producción, pruebas públicas/k6 y documentación integral/matriz de trazabilidad. No hay cambio de esquema de aplicación previsto.

## Verificación de conformidad con la constitución

- [X] Se parte de la spec 038, se mantiene Compose y se conserva la arquitectura documentada.
- [X] Se usan herramientas libres/gratuitas; cualquier cobro queda bloqueado hasta aprobación institucional explícita.
- [X] Los cambios se prueban localmente con Docker antes de cualquier despliegue.
- [X] Los secretos permanecen en `.env.prod` local o GitHub Secrets; solo `.env.prod.example` sin secretos se versiona.
- [X] Los componentes de despliegue se validan en GitHub Actions, agregando comprobaciones de Compose, ARM64, seguridad y modo túnel a los controles de producción.
- [X] Se conserva la observabilidad actual de la API y no se publica `/metrics`, `/api-docs` o Grafana.
- [X] La seguridad, la protección de datos, la restauración, la documentación en español y la evidencia de aceptación están en el diseño.
- [X] No se cambia el stack ni el esquema; se identifican scripts, controles, pruebas y evidencia requerida.

**Resultado de la puerta**: Conforme para pasar a diseño. El destino externo de respaldos permanece como prerrequisito de operación, no como dependencia de un servicio nuevo o de pago.

## Decisiones de estructura

El cambio se limita a la estructura ya existente:

```text
deploy/
├── docker-compose.prod.yml       # servicios, túnel y límites de recursos
├── .env.prod.example             # variables no secretas y valores seguros de referencia
├── desplegar.sh                  # instalación y actualización en Linux
├── verificar.js                  # comprobaciones de URL pública
├── verificar-capacidad.js        # o informe asociado a ejecución pública k6
├── respaldos/                    # copias locales temporales, excluidas de Git
└── observabilidad/               # configuración existente, acceso no público
tests/
├── k6/                           # conservar perfiles; agregar modo humo público si hace falta
└── despliegue/                   # validaciones no destructivas para CI/local
.github/workflows/
└── produccion.yml                # validar Compose/ARM64/seguridad y conservar el despliegue local de CI
docs/05-documentacion-integral/   # guía Oracle/Cloudflare/operación/recuperación
specs/038-despliegue-oracle-cloudflare/
├── research.md
├── data-model.md
├── contracts/
└── quickstart.md
```

**Decisión de estructura**: no se incorpora un nuevo proyecto ni servicio de aplicación. El workflow manual de despliegue por SSH es opcional y solo se agrega si el entorno de GitHub puede exigir aprobación `produccion`; la ruta base es instalación/actualización ejecutada por operador en la VM.

## Seguimiento de complejidad

No se detecta incumplimiento de arquitectura ni necesidad de nuevos paquetes. El túnel es un servicio lateral de Compose; la operación y las verificaciones reutilizan scripts y workflows existentes.
