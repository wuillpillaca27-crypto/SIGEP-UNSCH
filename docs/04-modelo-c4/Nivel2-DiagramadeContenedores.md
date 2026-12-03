# C4 — Nivel 2: Contenedores

## Resumen

El diagrama muestra las unidades ejecutables/de datos observadas y su comunicación. Cliente, API y persistencia se presentan como contenedores lógicos del repositorio, no como afirmación de que estén desplegados en máquinas separadas.

## Implementado hoy

```mermaid
flowchart LR
  Usuario["Personas usuarias (HU-001; specs/001, 002 y 003)"]
  Web["Cliente web Next.js 16 / React 19 (RF-DOC-001, 002, 003, 006; client/app)"]
  API["API Express 5 / Node.js CommonJS (RF-DOC-001 a 005; server/src/index.js)"]
  Datos["PostgreSQL mediante Prisma 7 y adaptador PrismaPg (RF-DOC-001-003; server/prisma/schema.prisma; server/src/index.js)"]
  Google["Google OAuth (FR-005; server/src/identidad-google.js)"]

  Usuario -->|"navegación e interacción"| Web
  Web <-->|"HTTP; API cliente en client/app/lib/api.ts"| API
  API <-->|"consultas y escrituras Prisma"| Datos
  API <-->|"flujo OAuth si está configurado"| Google
```

### Límites y trazabilidad

- **Cliente web**: stack de `client/package.json`; páginas y servicios en `client/app/`. Origen: `specs/001-mis-tramites/spec.md`, `002-verificar-documento`, `003-acceso-y-panel`, `004-login-institucional`, `005-redisenar-secciones-inferiores-home` y `006-banner-autoridades`.
- **API**: aplicación Express compuesta desde `server/src/index.js`; endpoints agrupados por archivos bajo `server/src/`. Origen y mapeo: `docs/01-analisis-de-sistema/03-requisitos-funcionales.md`.
- **Datos**: `server/prisma/schema.prisma` declara `provider = "postgresql"`; `server/prisma.config.ts` entrega `DATABASE_URL` a Prisma 7 y `server/src/index.js` instancia `PrismaPg`. SQLite es solo origen de migración y no es un fallback.
- **Google OAuth**: servicio externo referido por `google-auth-library`; flujo de `server/src/identidad-google.js`, conforme a `specs/004-login-institucional/spec.md` FR-005. Su disponibilidad depende de configuración.

Las relaciones indican llamadas/comunicación visibles en el diseño del código; no expresan redes, hosting ni persistencia remota no comprobados.

## Despliegue escalable (specs 028, 029 y 031)

En Docker Compose (`deploy/docker-compose.prod.yml` y, para pruebas, `server/docker-compose.test.yml`), los contenedores lógicos anteriores se ejecutan así:

En el entorno de pruebas, `api` se construye desde `server/Dockerfile` y espera a que `postgres` supere su health check antes de iniciar; la aplicación publica `GET /metrics` para Prometheus. Esto describe la configuración versionada de prueba, no confirma que Docker esté ejecutándose en el entorno local.

```mermaid
flowchart LR
  Usuario["Personas usuarias"]
  Nginx["Nginx 1.29: único punto de entrada; upstream sigep_api con resolve y least_conn"]
  Web["Cliente Next.js"]
  API["API Express: N réplicas (SIGEP_API_REPLICAS, máx. 8) × P procesos node:cluster (SIGEP_API_PROCESOS, máx. 4)"]
  PgB["PgBouncer 1.24 (modo transacción)"]
  Datos["PostgreSQL 18 (max_connections=100)"]
  Redis["Redis 8: limitador de login y de orientación, sesiones revocadas, caché de catálogos y opciones (60 s)"]
  Docs["Volumen de documentos compartido"]
  Obs["Prometheus + Grafana (perfil observabilidad, solo 127.0.0.1)"]

  Usuario --> Nginx
  Nginx --> Web
  Nginx -->|"/api/sigep/ → /api/"| API
  Web -->|"HTTP interno"| API
  API --> PgB --> Datos
  API <--> Redis
  API <--> Docs
  Obs -.->|"/metrics por réplica (DNS)"| API
  Obs -.-> PgB
  Obs -.-> Datos
  Obs -.-> Redis
```

- Todas las réplicas y procesos comparten base de datos, Redis y documentos; no hay estado de sesión en memoria salvo el respaldo degradado cuando Redis no responde (spec 027).
- Las migraciones, los respaldos y el exportador de PostgreSQL conectan directamente con PostgreSQL; solo la API pasa por PgBouncer.
- El presupuesto de conexiones (réplicas × procesos × `SIGEP_DB_POOL` ≤ `SIGEP_PGBOUNCER_MAX_CLIENTES`) se valida al arrancar.
- Decisiones y medición: `specs/031-escalabilidad-capacidad/`.

## Medición distribuida contra un servidor de pruebas (spec 032)

```mermaid
flowchart LR
  Resp["Responsable de calidad
(lanza a mano; un revisor aprueba la capacidad)"]
  GHA["GitHub Actions (ubuntu-latest)
validar → aprobación → sincronizar"]
  Gen["Generadores k6 1..5
(un segmento de carga cada uno)"]
  Comb["Trabajo combinar
(resumen JSON + Markdown)"]
  NginxP["Nginx del servidor de pruebas (HTTPS)"]
  APIP["API SIGEP en modo SIGEP_SERVIDOR_PRUEBAS=1
(cuentas derivadas de la semilla)"]
  Resp --> GHA --> Gen
  Gen -->|"HTTPS, inicio común"| NginxP --> APIP
  Gen -->|"parciales"| Comb
```

- Solo se dirige a servidores de pruebas propios, nunca a producción en uso: el flujo bloquea `unsch.edu.pe` y sus subdominios salvo que se marque explícitamente un entorno de pruebas, y exige HTTPS público, una confirmación escrita y la aprobación de un revisor para el perfil capacidad.
- La semilla de las cuentas de carga vive solo como secreto del repositorio y en el `.env` del servidor de pruebas.
- El modo `SIGEP_SERVIDOR_PRUEBAS` nunca se activa en el despliegue de producción.
- Decisiones: `specs/032-k6-distribuido/`.

## Objetivo Sprint 2

Capas internas separadas no se agregan como contenedores actuales; la caché en Redis y Swagger/OpenAPI ya existen (specs 012 y 031). Si se aprueba una arquitectura futura, se documentará por separado antes de implementarla.

## Trazabilidad y fuentes

`client/package.json`, `client/app/lib/api.ts`, estructura de `client/app/`, `server/package.json`, `server/src/index.js`, módulos de `server/src/`, `server/prisma.config.ts`, `server/prisma/schema.prisma`, specs `001`–`006` y `docs/01-analisis-de-sistema/03-requisitos-funcionales.md`.
