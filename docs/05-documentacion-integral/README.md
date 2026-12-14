# Documentación técnica completa – SIGEP-UNSCH

**Versión**: 1.0 · **Fecha**: 2 de diciembre de 2026 · **Spec**: [033-documentacion-integral](../../specs/033-documentacion-integral/spec.md)

## Índice

1. [Introducción](#1-introducción)
2. [Metodología SDD con Spec Kit](#2-metodología-sdd-con-spec-kit)
3. [Catálogo de especificaciones](#3-catálogo-de-especificaciones)
4. [Arquitectura y stack tecnológico](#4-arquitectura-y-stack-tecnológico)
5. [Estructura del repositorio](#5-estructura-del-repositorio)
6. [Backend y API](#6-backend-y-api)
7. [Frontend del portal](#7-frontend-del-portal)
8. [Base de datos](#8-base-de-datos)
9. [Seguridad](#9-seguridad)
10. [Pruebas](#10-pruebas)
11. [CI y CD](#11-ci-y-cd)
12. [Producción con Docker Compose y Nginx](#12-producción-con-docker-compose-y-nginx)
13. [Observabilidad](#13-observabilidad)
14. [Escalabilidad y capacidad](#14-escalabilidad-y-capacidad)
15. [Operación y comandos](#15-operación-y-comandos)
16. [Problemas y soluciones](#16-problemas-y-soluciones)
17. [Próximos pasos](#17-próximos-pasos)
18. [Medios de pago (spec 036)](#18-medios-de-pago-spec-036)
19. [Catálogo de trámites pagables (spec 037)](#19-catálogo-de-trámites-pagables-spec-037)
20. [Despliegue en AWS (spec 038)](#20-despliegue-en-aws-spec-038)
21. [Rediseño de Medios de Pago (spec 040)](#21-rediseño-de-medios-de-pago-spec-040)

[Matriz de trazabilidad SDD](matriz-trazabilidad-sdd.md): inventario archivo por archivo y relación con las specs. La carpeta canónica de diseño es `docs/03-diseno-de-software/`.

## 1. Introducción

SIGEP-UNSCH (Sistema Integral de Gestión y Validación de Grados, Títulos y Certificaciones) es el portal web de la Escuela de Posgrado de la Universidad Nacional de San Cristóbal de Huamanga. Permite a estudiantes de maestría, doctorado, segunda especialidad, diplomados y módulos iniciar y seguir sus trámites. También permite al personal administrativo revisarlos y a terceros verificar documentos.

El árbol de `main` auditado para esta edición contiene las especificaciones 001–032. La spec 033 registra esta documentación. La capacidad aproximada de 19 800 personas es una equivalencia de recorridos por segundo medida en una prueba orientativa; no representa 19 800 sesiones simultáneas ni una garantía de producción. La evidencia se detalla en la sección 14.

**Alcance de este documento**

- Metodología SDD y las especificaciones 001–032; esta documentación corresponde a la spec 033. Las propuestas futuras se identifican como pendientes y no como trabajo integrado.
- Arquitectura, código principal del servidor y del portal, base de datos y seguridad.
- Pruebas, CI/CD, producción con Docker, observabilidad y escalabilidad.
- Todos los comandos de operación usados y los problemas resueltos.

**Cómo leerlo**: las secciones 2–3 explican cómo se construye el sistema; 4–9, qué es; 10–14, cómo se verifica y despliega; 15–16, cómo operarlo. El código está en este repositorio; las rutas citadas permiten localizar sus fuentes.

## 2. Metodología SDD con Spec Kit

Todo cambio funcional nace de una especificación verificable en `specs/NNN-nombre/`, y luego pasa por plan, tareas, implementación y evidencia. Las reglas viven en la constitución `.specify/memory/constitution.md`, versión **1.4.0** (ratificada el 20 nov 2026, enmendada el 29 nov 2026).

### 2.1 Flujo de trabajo

1. `specify`: redacta `spec.md` con historias de usuario, requisitos (FR-xxx) y criterios de éxito (SC-xxx).
2. `clarify`: resuelve ambigüedades con preguntas y registra las respuestas en la spec.
3. `plan`: produce `plan.md`, `research.md`, `data-model.md`, `contracts/` y `quickstart.md`.
4. `tasks`: genera `tasks.md` con tareas numeradas (T001…), ordenadas y con dependencias.
5. `analyze`: verifica la coherencia entre spec, plan y tareas; los hallazgos CRITICAL o HIGH se corrigen antes de seguir.
6. `implement`: completa las tareas de la spec y registra evidencia de aceptación; el alcance de cada cambio determina si modifica código, documentación o ambos.
7. Verificación local con `probar-todo.ps1` (5 \[OK\]), commit en la rama de la spec, Pull Request y merge con los checks de GitHub Actions en verde.

En Codex, los comandos se invocan como `$speckit-specify`, `$speckit-plan`, `$speckit-tasks` y `$speckit-implement`, después de seleccionar la carpeta mediante `.specify/feature.json` o `SPECIFY_FEATURE_DIRECTORY`.

### 2.2 Principios de la constitución

| Principio | Regla clave |
| --- | --- |
| Especificaciones primero | Todo cambio empieza en `specs/` y sigue plan → tareas → implementación → verificación |
| Contratos y titularidad | El servidor valida identidad, titularidad y etapa de cada operación |
| Datos y diseño institucional | Fuentes oficiales UNSCH; datos de demostración identificados; accesible con teclado y en móvil |
| Evidencia | Una tarea se cierra solo con evidencia de su criterio de aceptación |
| Cambios mínimos | No reescribir código que funciona salvo que la spec lo pida, con pruebas antes y después |
| Stack y dependencias | Next.js 16, React 19, TypeScript, Tailwind 4; Node, Express 5 CommonJS, Prisma 7 + PostgreSQL, JWT, bcryptjs, Google OAuth |
| Seguridad | Nunca secretos ni `.env` en commits; validar entradas; no exponer hashes |
| Base de datos | Todo cambio de esquema = migración versionada; prohibido `db push`, reset o borrado |
| Verificación | Build y pruebas de la capa tocada sin errores antes de cerrar |
| Pruebas | Jest en `client/` y `server/`, con reporte de cobertura |
| Arquitectura documentada | Actualizar los documentos aplicables en `docs/01-analisis-de-sistema/`, `docs/02-arquitectura-software/`, `docs/03-diseno-de-software/`, `docs/03-diseno-de-software/` y `docs/04-modelo-c4/` antes de un cambio arquitectónico |
| Infraestructura | Solo herramientas gratuitas o libres; todo ejecutable con Docker en local; verificación en GitHub Actions; métricas y logs de la API |
| Idioma | Specs y documentación en español |

### 2.3 Convenciones de Git

- Una rama por spec: `NNN-nombre` (ej. `031-escalabilidad-capacidad`); arreglos en `fix-…` o `chore-…`.
- Los workflows CI y producción verifican cambios en pull requests; la protección de ramas se configura en GitHub y no queda definida por archivos de este repositorio.
- `.gitignore` excluye `.env`, `deploy/.env.prod`, `reportes/`, datos locales del servidor y archivos `.zip`; no se deben versionar valores secretos.
- `.gitattributes` fuerza saltos de línea LF en `*.sh` y `*.conf`.

### 2.4 Mantenimiento de esta documentación

Cada vez que se agregue una especificación, revisar qué secciones de esta guía afecta. Actualizar la sección correspondiente y el catálogo, comprobar las rutas, versiones, comandos y fragmentos contra el repositorio, y revisar que los enlaces sigan resolviendo. Registrar como históricos o pendientes los datos que no describan el estado actual. No copiar secretos, contraseñas ni valores de archivos `.env`.

## 3. Catálogo de especificaciones

Al redactar la edición 1.0, el árbol de `main` contenía 32 carpetas de especificación versionadas (001–032); la 033 corresponde a esta documentación. El estado de implementación de cada funcionalidad se determina por su evidencia y no solo por la existencia de su spec. Las carpetas contienen `spec.md` y, según la funcionalidad, `plan.md`, `tasks.md` y artefactos de diseño.

| Spec | Título de la spec | Resumen según la especificación |
| --- | --- | --- |
| 001 | Mis Trámites | Panel del estudiante: solicitudes, borradores, estado de expediente e historial |
| 002 | Verificación pública de documentos | Verificación pública por código o QR, sin datos personales |
| 003 | Acceso y administración de trámites | Login por DNI o correo; panel de revisión y administración por roles |
| 004 | Inicio de sesión institucional | Pantalla de ingreso institucional; sesión en cookies HttpOnly |
| 005 | Rediseñar secciones inferiores de la portada | Servicios académicos, recorrido en 4 etapas, avisos y pie institucional |
| 006 | Banner de autoridades de Posgrado | Banner original 3:1 con texto alternativo |
| 007 | Pruebas unitarias del frontend | Primera suite de pruebas del cliente |
| 008 | Documentación de análisis y arquitectura de SIGEP-UNSCH | Análisis, requisitos, decisiones y modelo C4 en las rutas de documentación indicadas abajo |
| 009 | Pruebas automatizadas del servidor con Jest | Suite y cobertura del servidor antes de refactorizar |
| 010 | Migrar pruebas frontend a Jest | Pruebas del cliente con Jest, MSW y cobertura |
| 011 | Migrar base de datos a PostgreSQL | Prisma 7 + PostgreSQL; SQLite descartado |
| 012 | Documentación Swagger de la API | Contrato OpenAPI y Swagger UI en `/api-docs` |
| 013 | Análisis de base de datos y caché | Comparación SQLite vs PostgreSQL y recomendación |
| 014 | CI con GitHub Actions | Pruebas del servidor y cliente en cada push y PR |
| 015 | Pruebas de carga de la API | Colección Postman derivada de OpenAPI |
| 016 | Solicitud de certificaciones habilitadas | Solicitud de diplomados y módulos según matrícula |
| 017 | Solicitudes académicas | Catálogo público, requisitos, plazos, costos y verificación |
| 018 | Corrección integral funcional de SIGEP-UNSCH | Demostraciones reproducibles solo en PostgreSQL local |
| 019 | Orientación académica pública | Catálogo filtrable de requisitos y documentos |
| 020 | Múltiples programas académicos | Una cuenta con varias matrículas; cada expediente ligado a una |
| 021 | Flujo integral de demostración | Cuenta integral, adjuntos y acuse de presentación |
| 022 | Trámites académicos con matrículas compatibles | El trámite usa la matrícula compatible correcta |
| 023 | Certificaciones integrales para entorno de desarrollo | Exploración y filtros de diplomados y programas |
| 024 | Mis Trámites integral | Conteos reales, observaciones, certificados y actividad |
| 025 | Siembra local de trámites académicos | Cuentas y programas locales de maestría, doctorado y segunda especialidad |
| 026 | Pruebas de API de SIGEP | Newman y k6 para humo, limitador y perfiles de carga |
| 027 | Estado de identidad compartido con Redis | Limitador de login y sesiones revocadas compartidos entre instancias |
| 028 | SIGEP en producción con Docker y Nginx | Stack de producción, secretos, respaldos y verificación |
| 029 | Observabilidad con Prometheus y Grafana | Prometheus, Grafana, exportadores y alertas |
| 030 | Ingresar con otra cuenta desde el asistente | Botón en el asistente que cierra sesión y conserva el trámite |
| 031 | Escalabilidad de SIGEP para 15 000 a 20 000 personas | Réplicas, PgBouncer, caché e índices; resultado orientativo en la sección 14 |
| 032 | Pruebas de capacidad distribuidas desde GitHub Actions | Carga desde varios runners de GitHub Actions con cuentas derivadas |
| 033 | Documentación técnica integral de SIGEP-UNSCH | Este documento y su regla de mantenimiento |
| 036 | Medios de pago | Registro de pagos y validación de Tesorería (sección 18) |
| 037 | Catálogo de trámites pagables | “Tramitar y pagar” por programa (sección 19) |
| 038 | Despliegue en AWS | Demostración en EC2 con Cloudflare Quick Tunnel (sección 20) |
| 039 | Acceso «Tramitar y pagar» | Entradas desde el menú, el inicio y Mis Trámites |
| 040 | Rediseño de Medios de Pago | Pantalla de pago con cuatro tarjetas (sección 21) |

## 4. Arquitectura y stack tecnológico

SIGEP es una arquitectura cliente-servidor en contenedores: Nginx es la única entrada, el portal Next.js sirve las páginas y varias réplicas idénticas de la API atienden `/api`. Redis comparte el estado entre réplicas y PgBouncer reparte las conexiones a PostgreSQL.

```mermaid
flowchart TD
    NAV["Navegador del usuario<br/>portal + cookie de sesión"] --> NGX["Nginx 1.29<br/>entrada única :8080"]
    NGX -- "páginas /" --> WEB["Portal Next.js 16<br/>React 19 · puerto 3000"]
    NGX -- "/api/sigep → /api" --> API["API Express 5 × 4<br/>Prisma 7 · puerto 8000"]
    API -- "sesiones" --> RED["Redis 8<br/>límite, revocadas, caché"]
    API -- "SQL" --> PGB["PgBouncer<br/>pool en modo transaction"]
    PGB --> PG[("PostgreSQL 18.7<br/>datos persistentes")]
    RES["Respaldo diario<br/>pg_dump · 7 días"] --> PG
    PRO["Prometheus<br/>+ exportadores PG, Redis"] -- "lee /metrics" --> API
    GRA["Grafana<br/>paneles API y Capacidad"] -- "consulta" --> PRO
```

*Vista de los servicios de producción; las réplicas de API y el perfil de observabilidad cambian la cantidad total de contenedores.*

El navegador solo habla con Nginx. Las réplicas de la API no guardan estado propio, por eso se pueden añadir o quitar sin cortar sesiones.

| Capa | Tecnología | Versión |
| --- | --- | --- |
| Portal | Next.js, React, TypeScript, Tailwind CSS | 16.4.3, 19.3.0, 6.0.3, 4.x |
| API | Node.js, Express (CommonJS) | 24, 5.3.x |
| Acceso a datos | Prisma + `@prisma/adapter-pg` + `pg` | 7.8.0, 8.22.0 |
| Base de datos | PostgreSQL | 18.7 |
| Pool de conexiones | PgBouncer | Imagen definida en `deploy/pgbouncer/Dockerfile` |
| Estado compartido y caché | Redis (`redis` cliente 6.4.0) | 8 |
| Identidad | jsonwebtoken, bcryptjs, google-auth-library | 9.0.3, 3.0.3, 11.3.4 |
| Documentación de API | OpenAPI + swagger-ui-express | 5.0.1 |
| Proxy | Nginx | 1.29-alpine |
| Métricas | prom-client, Prometheus, Grafana OSS | 15.1.3 |
| Pruebas | Jest, Testing Library, MSW, Newman, k6 | 30.5.2, 16.3.x, 2.15.x, 6.2.3, 2.4.0 |
| Contenedores | Docker, Docker Compose | Versiones definidas por el entorno; no fijadas en el repositorio |
| CI/CD | GitHub Actions | — |
| SDD | GitHub Spec Kit con Codex | Spec Kit 1.4.3; constitución 1.4.0 |

## 5. Estructura del repositorio

El repositorio es un monorepo con dos aplicaciones (`client/` y `server/`), la infraestructura en `deploy/`, las pruebas de API en `tests/` y la documentación SDD en `specs/` y `docs/`.

```text
SIGEP-UNSCH/
├─ README.md               entrada del repositorio y enlaces a documentación
├─ .github/workflows/      ci.yml, pruebas-api.yml, produccion.yml, capacidad-distribuida.yml
├─ .specify/memory/        constitution.md (v1.4.0)
├─ client/                 Portal Next.js 16 (React 19, TypeScript, Tailwind 4)
│  ├─ app/                 páginas: login, mis-tramites, grados-titulos, certificaciones,
│  │                       admin, ayuda, verificar-documento, informacion-del-portal
│  ├─ app/services/        un servicio por recurso de la API
│  ├─ app/lib/api.ts       cliente HTTP hacia /api/sigep/*
│  ├─ app/__tests__/       pruebas Jest del cliente
│  ├─ next.config.ts       proxy /api/sigep → SIGEP_API_URL; salida standalone
│  └─ Dockerfile
├─ server/                 API Node.js + Express 5 (CommonJS) + Prisma 7
│  ├─ src/                 index.js, identidad.js, solicitudes.js, administracion.js,
│  │                       catalogo-grados.js, revision-grados.js, orientacion.js,
│  │                       verificacion-documentos.js, almacen-efimero.js,
│  │                       cache-consultas.js, conexiones.js, procesos.js, middleware/
│  ├─ prisma/              schema.prisma + migrations/
│  ├─ scripts/             inicializar-base, sembrar-demo, sembrar-carga, sembrar-grados-dev
│  ├─ openapi.json         contrato servido en /api-docs
│  ├─ docker-compose.test.yml  entorno aislado de pruebas de API
│  ├─ nginx/nginx.test.conf    balanceador de réplicas en pruebas
│  └─ Dockerfile
├─ deploy/                 Producción con Docker Compose
│  ├─ docker-compose.prod.yml, docker-compose.servidor-pruebas.yml
│  ├─ nginx/nginx.conf, pgbouncer/, observabilidad/ (Prometheus, Grafana, alertas)
│  └─ generar-secretos.js, verificar.js, verificar-observabilidad.js, .env.prod.example
├─ tests/                  Orquestador y pruebas de API
│  ├─ ejecutar.js          levanta el entorno, siembra, corre Newman o k6 y limpia
│  ├─ postman/             colección (20 casos) y entornos
│  ├─ k6/                  api.js, perfiles.js, login-limitador.js, replicas.js,
│  │                       resumen-capacidad.js, cuentas-derivadas.js
│  └─ distribuida/         unión de resultados de varios runners (spec 032)
├─ specs/001…032/          especificaciones SDD versionadas en main
├─ docs/01-analisis-de-sistema/
├─ docs/02-arquitectura-software/
├─ docs/03-diseno-de-software/ y docs/03-diseno-de-software/
├─ docs/04-modelo-c4/         README.md y cuatro diagramas
├─ docs/05-documentacion-integral/README.md  esta guía
├─ probar-todo.ps1         ejecuta las 5 suites locales y muestra un resumen
├─ .gitattributes          LF en *.sh y *.conf
└─ .gitignore              exclusiones locales, datos generados y secretos
```

Los documentos de arquitectura incluyen análisis del sistema en `docs/01-analisis-de-sistema/`, arquitectura en `docs/02-arquitectura-software/`, materiales de diseño en `docs/03-diseno-de-software/` y `docs/03-diseno-de-software/`, y los cuatro niveles C4 en `docs/04-modelo-c4/`. Se debe conservar exactamente la grafía de cada ruta.

## 6. Backend y API

La API usa Express 5 en CommonJS y registra sus módulos de dominio sobre una misma aplicación. El modo cluster puede iniciar varios procesos por réplica. El puerto predeterminado es 8000; las rutas documentadas se mantienen en `server/openapi.json` y Swagger UI se sirve en `/api-docs`. La métrica `/metrics` se registra por separado.

### 6.1 Módulos de `server/src/`

| Archivo | Responsabilidad |
| --- | --- |
| `index.js` | Arranque: valida configuración de PostgreSQL, crea Prisma, configura CORS y protección de origen, registra módulos y manejo de errores |
| `identidad.js` | Login, sesiones JWT en cookie HttpOnly, logout con revocación y autenticación |
| `identidad-google.js` | Ingreso con Google OAuth cuando se configura |
| `solicitudes.js` | Borradores, presentación, adjuntos, constancia, subsanación, desistimiento y notificaciones |
| `revision-grados.js` | Bandeja de revisión, reportes, descargas y acciones del revisor |
| `administracion.js` | Configuración académica, programas, estudiantes, matrículas, usuarios, requisitos y auditoría |
| `catalogo-grados.js` | Catálogo público de programas y requisitos por trámite |
| `orientacion.js` | Solicitudes de orientación |
| `verificacion-documentos.js` | Verificación pública por código QR |
| `almacen-efimero.js` | Estado compartido mediante Redis, con respaldo en memoria ante indisponibilidad |
| `cache-consultas.js` | Caché de catálogos y perfiles de sesión |
| `conexiones.js` / `procesos.js` | Presupuesto de conexiones a PostgreSQL y coordinación de procesos |
| `middleware/observabilidad.js` | Métricas Prometheus y registro JSON por petición |
| `datos-demostracion.js` | Control de visibilidad de cuentas de demostración |

### 6.2 Rutas y contrato de la API

El contrato versionado en [`server/openapi.json`](../../server/openapi.json) es la fuente para los métodos y rutas completos. Incluye operaciones de salud, identidad, orientación, catálogo, solicitudes, revisión, administración y verificación. Ejemplos confirmados en ese contrato: `GET /api/salud`, `POST /api/auth/login`, `GET /api/solicitudes`, `GET /api/revision-grados` y `GET /api/documentos/verificar-qr/{codigo}`. La API sirve Swagger UI en `/api-docs`; las métricas se publican en `/metrics` dentro de la red del servicio.

### 6.3 Arranque (`server/src/index.js`)

El arranque valida `DATABASE_URL` antes de cargar la aplicación. PostgreSQL se conecta mediante Prisma y `@prisma/adapter-pg`. El proceso configura CORS, protección de origen, rutas de dominio, manejo de errores, salud y métricas. El host predeterminado es `127.0.0.1`, el puerto predeterminado es `8000`; Nginx se conecta al upstream de API en el puerto 8000. El módulo `procesos.js` puede coordinar procesos cluster. La API fija `keepAliveTimeout` en 65 segundos para superar el timeout de 60 segundos de Nginx.

### 6.4 Inicio de sesión (`server/src/identidad.js`)

La API acepta un DNI de 8 dígitos o un correo que pase su validación; limita la contraseña a 72 bytes por bcrypt y aplica el límite de login configurado (10 intentos por IP por minuto de forma predeterminada). La sesión es un JWT HS256 en cookie HttpOnly y el logout revoca su `jti`. El código vigente está en `server/src/identidad.js`; este documento no reproduce credenciales ni contraseñas de ejemplo.

## 7. Frontend del portal

El portal usa Next.js 16.4.3, React 19.3.0 y TypeScript 6.0.3. Las llamadas del cliente usan el helper `client/app/lib/api.ts`; Next.js reenvía las solicitudes de `/api/sigep/*` a la URL de API configurada (`SIGEP_API_URL`, con un destino local predeterminado). La configuración se encuentra en `client/next.config.ts`; la cookie de sesión se envía en el mismo origen.

### 7.1 Páginas principales

- Público: portada, login, orientación de grados y títulos, certificaciones, verificación de documentos, ayuda e información del portal.
- Estudiantes: inicio de solicitudes, Mis Trámites, consulta de expedientes, historial, observaciones y subsanación.
- Administración: pantallas de revisión y configuración académica bajo `client/app/admin/`.

Los nombres y ubicaciones vigentes están bajo `client/app/`; esta guía evita fijar un conteo de pantallas que puede cambiar.

### 7.2 Proxy hacia la API (`client/next.config.ts`)

La configuración valida que el destino sea HTTP o HTTPS y no contenga credenciales, consulta ni fragmento. El portal utiliza `/api/sigep/:path*` y lo reescribe al destino de API. En desarrollo, `SIGEP_API_URL` debe incluir `/api` cuando se use el servidor de pruebas (`http://127.0.0.1:18000/api`). La salida standalone se activa con `SIGEP_SALIDA_STANDALONE=1` para la imagen de producción.

### 7.3 Cliente HTTP (`client/app/lib/api.ts`)

El helper `api` concentra las peticiones `get`, `post`, `put`, `patch` y `delete`, incluye credenciales del mismo origen, normaliza errores de respuesta y devuelve el tipo `RespuestaApi<T>`. La implementación vigente es la fuente del comportamiento exacto.

### 7.4 Ingresar con otra cuenta

El asistente `client/app/grados-titulos/iniciar-solicitud/asistente.tsx` ofrece el botón “Ingresar con otra cuenta” cuando la matrícula no habilita el trámite. El manejador intenta cerrar la sesión, limita la espera y navega al login conservando el destino del trámite. Consulta la implementación actual para detalles de interfaz.

## 8. Base de datos

El runtime usa PostgreSQL 18.7 mediante Prisma 7.8.0 y `@prisma/adapter-pg`. El esquema actual de `server/prisma/schema.prisma` define 14 modelos y 8 enumeraciones. Los cambios del esquema se guardan en migraciones versionadas; la constitución prohíbe sustituirlas por `db push`, reset o borrado.

### 8.1 Modelos

Los modelos del esquema son `Usuario`, `Programa`, `ConfiguracionTramite`, `CambioAcademico`, `Estudiante`, `PlantillaRequisito`, `Solicitud`, `ValidacionRequisito`, `DocumentoSolicitud`, `ConsultaOrientacion`, `Notificacion`, `Revision`, `HistorialEstado` y `Auditoria`.

### 8.2 Enumeraciones principales

El esquema define `Rol`, `TipoPrograma`, `EstadoAcademico`, `TipoTramite`, `TipoRequisito`, `EstadoSolicitud`, `EstadoValidacion` y `AccionRevision`. Sus valores exactos se consultan en `server/prisma/schema.prisma` para evitar duplicar definiciones que puedan cambiar.

### 8.3 Migraciones

Las migraciones versionadas se encuentran en `server/prisma/migrations/`. Entre las que describen los cambios recientes están `20261120000000_grados_titulos`, `20261126000000_configuracion_academica`, `20261126010000_multiples_programas`, `20261126020000_orientacion_y_adjuntos`, `20261126030000_notificaciones_internas` y `20261201000000_indices_capacidad`.

### 8.4 Scripts de base de datos (`server/scripts/`)

Los comandos disponibles se declaran en `server/package.json`: `npm run db:init`, `npm run db:generate`, `npm run db:seed:demo`, `npm run db:seed:load` y `npm run db:seed:grados-dev`. Las cuentas de demostración y carga son datos locales de prueba; sus credenciales no se publican aquí. El script `server/scripts/sembrar-derivadas.js` calcula cuentas derivadas para las pruebas de capacidad distribuida sin guardar una lista de contraseñas.

## 9. Seguridad

| Control | Fuente vigente | Comportamiento documentado |
| --- | --- | --- |
| Sesiones | `server/src/identidad.js` | JWT HS256 en cookie HttpOnly; `jti` revocable; duración configurada por la API |
| Contraseñas | `server/src/identidad.js` | bcrypt y límite de entrada de 72 bytes; no publicar contraseñas ni hashes |
| Limitador de login | `server/src/identidad.js`, `server/src/almacen-efimero.js` | 10 intentos por IP por minuto de forma predeterminada; el modo de pruebas explícito tiene reglas propias |
| Estado compartido | `server/src/almacen-efimero.js` | Redis para compartir intentos y revocaciones; si no está disponible se usa memoria local y se registra el evento |
| Protección de origen | `server/src/index.js` | Rechaza escrituras de origen no autorizado o marcadas como `cross-site` |
| Tamaño de entrada | `server/src/index.js`, `deploy/nginx/nginx.conf` | JSON limitado a 32 KB, PDF de solicitud hasta 10 MB y cuerpo HTTP de Nginx hasta 12 MB |
| Cabeceras y superficie pública | `deploy/nginx/nginx.conf` | Cabeceras de seguridad; `/metrics` y `/api-docs` devuelven 404 desde el proxy público |
| Límite de solicitudes | `deploy/nginx/nginx.conf` | Límite de Nginx: 20 solicitudes/s por IP con ráfaga de 40 en `/api/sigep/` |
| Logs | `server/src/middleware/observabilidad.js`, `deploy/nginx/nginx.conf` | Registran método, patrón de ruta, estado y tiempos; evitan query string y cookies |
| Datos de demostración | `server/src/datos-demostracion.js` | Solo se exponen en el modo de demostración configurado |
| Secretos | `.gitignore`, `deploy/generar-secretos.js`, `deploy/*.env.example` | Los valores reales se mantienen en archivos locales ignorados; el repositorio contiene plantillas sin secretos |

El modo que permite un límite de login distinto del predeterminado requiere `SIGEP_SERVIDOR_PRUEBAS=1` cuando `NODE_ENV=production`; no se documentan valores de secretos ni contraseñas.

## 10. Pruebas

Las pruebas del servidor y del cliente usan Jest con cobertura; las verificaciones de API usan Newman y k6. Los comandos vigentes están definidos en `server/package.json`, `client/package.json` y `tests/`. `probar-todo.ps1` ejecuta cinco pasos: Jest server, Jest client, Newman, k6 humo y k6 limitador. Cada paso muestra `[OK]` si termina correctamente; los resultados dependen de que las cinco ejecuciones pasen.

| Tipo | Herramienta | Comando definido en el proyecto |
| --- | --- | --- |
| Servidor y cliente | Jest | `npm test` desde `server/` o `client/` |
| Contrato API | Newman | `npm run test:api:newman` desde `server/` |
| Humo y limitador | k6 | `npm run test:api:humo`, `npm run test:api:limitador` desde `server/` |
| Carga, estrés y capacidad | k6 | `npm run test:api:carga`, `npm run test:api:estres`, `npm run test:api:capacidad` desde `server/` |
| Réplicas y segmentos | k6 | `npm run test:api:replicas`, `npm run test:api:segmentos` desde `server/` |

El cliente ejecuta Jest mediante su script `npm test`, que configura `--experimental-vm-modules` y cobertura. Para verificar el resultado de cinco `[OK]`, ejecutar `probar-todo.ps1`; no se toma una ejecución histórica como prueba del estado actual.

### 10.1 Orquestador `tests/ejecutar.js`

Para Newman y k6, el orquestador crea un entorno Docker aislado, aplica las migraciones, prepara los datos de prueba y levanta los servicios necesarios. La corrida puede conservarse mediante `--conservar`; también admite configuración de réplicas, procesos y observabilidad. Los detalles vigentes de puertos y opciones están en `tests/ejecutar.js` y `server/docker-compose.test.yml`.

### 10.2 Perfiles de k6 (`tests/k6/perfiles.js`)

Los perfiles disponibles son humo, carga, estrés, capacidad y humo distribuido. Sus etapas, metas, umbrales y variables se definen en el archivo citado; esta guía no duplica el código ejecutable para evitar que diverja del perfil real.

### 10.3 Limitador de login (`tests/k6/login-limitador.js`)

La prueba verifica que los primeros diez intentos desde la IP de prueba no reciban 429 y que el undécimo sí lo reciba. No se publican contraseñas de prueba ni credenciales.

### 10.4 Colección Postman (`tests/postman/coleccion-api.json`)

La colección se genera y comprueba con los scripts `test:api:coleccion` y `test:api:coleccion:check` de `server/package.json`. El número de peticiones puede cambiar al actualizar el contrato; la colección versionada es la fuente del detalle.

### 10.5 Script único `probar-todo.ps1`

El script pausa temporalmente los contenedores ajenos, libera los puertos de prueba y ejecuta Jest para ambas aplicaciones, Newman, k6 humo y k6 limitador; luego reanuda los contenedores que pausó o detuvo. Registra un resumen de `[OK]` o `[FALLA]` y termina con error si algún paso falla. La ruta de reportes y cobertura se define en `probar-todo.ps1`.

## 11. CI y CD

Los workflows versionados están en `.github/workflows/`. Sus propios archivos son la fuente vigente para disparadores, permisos, jobs, imágenes y aprobaciones.

| Workflow | Disparador verificado en el archivo | Alcance |
| --- | --- | --- |
| `ci.yml` | Push y pull request | Jest para servidor y cliente; validación de workflows |
| `pruebas-api.yml` | Pull request y ejecución manual | Newman y perfiles k6 según el evento y la entrada seleccionada |
| `produccion.yml` | Pull request y push a `main` | Validación del Compose, imágenes, smoke checks y observabilidad |
| `capacidad-distribuida.yml` | Solo ejecución manual | Validación del destino, aprobación para capacidad, generadores y resumen combinado |

### 11.1 Capacidad distribuida (spec 032)

El workflow `capacidad-distribuida.yml` ejecuta k6 desde 1–5 generadores contra un servidor HTTPS propio y autorizado. Valida la dirección y confirmación del dominio, rechaza destinos no permitidos y requiere aprobación para el perfil de capacidad. El perfil humo no necesita esa aprobación. La implementación de las salvaguardas se encuentra en `tests/distribuida/` y las entradas completas en el workflow.

### 11.2 Secretos de GitHub

El workflow obtiene la semilla de cuentas derivadas desde un secreto de GitHub cuyo nombre es `SIGEP_CARGA_SEMILLA`. El valor no se guarda ni se imprime en esta documentación. Los ejemplos de ejecución deben usar el repositorio y servidor de pruebas autorizados; nunca publicar el valor del secreto.

## 12. Producción con Docker Compose y Nginx

La configuración de producción vive en `deploy/docker-compose.prod.yml`. Incluye PostgreSQL, Redis, migraciones, PgBouncer, API escalable, portal, Nginx y respaldo; el perfil `observabilidad` agrega Prometheus, exportadores y Grafana. Las réplicas, pools, puertos y perfiles se leen del Compose y de `deploy/.env.prod.example`. No se copian a esta guía valores de contraseñas, tokens ni archivos `.env`.

Nginx es la entrada HTTP del stack y balancea las réplicas de la API. El Compose enlaza los puertos de Prometheus y Grafana a loopback en el host; confirma los puertos actuales en el archivo antes de operar. El respaldo programado conserva copias según los parámetros del Compose. La implementación y sus verificadores están en `deploy/`.

### 12.1 Configuración

`deploy/.env.prod.example` es la plantilla versionada sin credenciales reales. Entre los nombres de configuración no sensibles están `SIGEP_ORIGEN_PUBLICO`, `SIGEP_PUERTO_HTTP`, `SIGEP_API_REPLICAS`, `SIGEP_API_PROCESOS`, `SIGEP_DB_POOL`, `SIGEP_PGBOUNCER_POOL`, `SIGEP_PGBOUNCER_MAX_CLIENTES`, `SIGEP_CACHE_TTL` y `SIGEP_CACHE_SESION_TTL`. Los valores de contraseñas y claves deben generarse localmente con `deploy/generar-secretos.js` y mantenerse fuera de Git.

### 12.2 Nginx (`deploy/nginx/nginx.conf`)

El archivo configura el límite de solicitudes, balanceo por conexiones disponibles, descubrimiento de réplicas por DNS de Docker, cabeceras de seguridad, proxy al portal y ocultamiento de `/metrics` y `/api-docs` en el acceso público. Consulta la configuración vigente en lugar de copiar fragmentos aquí.

### 12.3 PgBouncer (`deploy/pgbouncer/`)

El script `deploy/pgbouncer/iniciar.sh` genera su configuración a partir del entorno, valida el presupuesto de conexiones y arranca PgBouncer en modo `transaction`. `.gitattributes` conserva LF para archivos `.sh` y `.conf`.

### 12.4 Comandos de producción

Los comandos de Compose, verificación y apagado están descritos por `deploy/README.md` y los scripts `deploy/verificar.js` y `deploy/verificar-observabilidad.js`. Antes de ejecutarlos, usa una configuración local válida y protege los archivos de secretos. En producción no se deben borrar volúmenes de base de datos.

## 13. Observabilidad

La API registra métricas y eventos estructurados; Prometheus recoge la API y los exportadores de PostgreSQL, Redis y PgBouncer. Grafana consume Prometheus con dashboards versionados. Las configuraciones están bajo `server/src/middleware/observabilidad.js` y `deploy/observabilidad/`.

### 13.1 Métricas propias

La API incluye el contador `sigep_http_peticiones_total`, el histograma `sigep_http_duracion_segundos` y el contador `sigep_peticiones_por_proceso_total`, además de métricas por defecto de `prom-client`. La ruta de métricas no registra sus propias consultas y Nginx la oculta a internet.

### 13.2 Alertas

Las reglas están en `deploy/observabilidad/alertas.yml`; incluyen disponibilidad de API, errores 5xx, latencia p95, PostgreSQL y Redis. Los umbrales exactos se mantienen en ese archivo.

### 13.3 Paneles de Grafana

Los dashboards y la provisión se mantienen en `deploy/observabilidad/`. Para el acceso local y la cuenta configurada, consulta el Compose y la configuración local; esta guía no contiene credenciales ni comandos que las copien al portapapeles.

## 14. Escalabilidad y capacidad

La evidencia versionada de la spec 031 registra 220 recorridos/s durante 10 minutos, equivalentes a aproximadamente 19 800 personas según el modelo de un recorrido cada 90 s; el p95 sostenido fue 126,3 ms y los errores 0 %. Es una **medición orientativa** porque k6 y SIGEP compartían la misma laptop. La equivalencia no significa 19 800 sesiones simultáneas ni es una garantía de capacidad en producción.

**Modelo de cálculo**: personas equivalentes = recorridos/s × 90 s por recorrido. Los usuarios virtuales iniciaron sesión antes de la medición y reutilizaron su sesión; no se midieron 20 000 inicios de sesión en el mismo minuto.

### 14.1 Resultado sostenido registrado

| Fase | Recorridos/s | Personas equivalentes | p95 (ms) | Errores |
| --- | ---: | ---: | ---: | ---: |
| 40/s | 40,0 | 3 600 | 34,4 | 0 % |
| 80/s | 80,0 | 7 200 | 120,5 | 0 % |
| 120/s | 120,0 | 10 800 | 48,7 | 0 % |
| 160/s | 160,0 | 14 400 | 85,2 | 0 % |
| 200/s | 200,0 | 17 999 | 163,2 | 0 % |
| 220/s | 220,0 | 19 800 | 108,6 | 0 % |
| Sostenida 10 min a 220/s | 220,0 | 19 800 | 126,3 | 0 % |

Fuente: [`RESULTADO-CAPACIDAD.md`](../../specs/031-escalabilidad-capacidad/resultados/RESULTADO-CAPACIDAD.md). El informe describe los límites del entorno y diferencia esta medición de la definitiva.

### 14.2 Evolución documentada

El informe de spec 031 compara corridas de una réplica, cuatro réplicas sin optimizar y cuatro réplicas optimizadas. Los detalles y resultados se conservan en `specs/031-escalabilidad-capacidad/informe.md`; no se reproducen aquí cifras adicionales que no sean necesarias para interpretar la medición sostenida.

### 14.3 Cambios asociados a la spec 031

La spec 031 documenta réplicas tras Nginx, ajustes de keep-alive, creación única de clave JWT, caché Redis, PgBouncer, presupuesto de conexiones e índices por migración. Las rutas vigentes se consultan en `server/`, `deploy/` y `server/prisma/migrations/`.

### 14.4 Evidencia y límite

El resultado resumido está en `specs/031-escalabilidad-capacidad/resultados/RESULTADO-CAPACIDAD.md`. La corrida optimizada está respaldada por `k6-capacidad-4replicas-OPTIMIZADO.txt` y `resumen-capacidad-cap031-4r-despues.json`. El registro completo está en `specs/031-escalabilidad-capacidad/informe.md`.

La medición definitiva requiere generadores separados del servidor bajo prueba y un destino propio autorizado; el workflow `capacidad-distribuida.yml` (spec 032) brinda ese mecanismo. Sigue pendiente ejecutarla contra un servidor aislado.

## 15. Operación y comandos

Los comandos siguientes están pensados para PowerShell desde la raíz del repositorio y requieren Docker Desktop con el motor activo. Ejecútalos solo en el entorno local apropiado y revisa las rutas antes de limpiar recursos de Docker.

### 15.1 Preparar el entorno

```powershell
$raiz = git rev-parse --show-toplevel
Set-Location $raiz
cd server
npm ci
npm run db:generate
cd ..\client
npm ci
cd ..
```

### 15.2 Ejecutar el sistema de demostración

```powershell
cd server
node ../tests/ejecutar.js newman --conservar
cd ..\client
$env:SIGEP_API_URL = "http://127.0.0.1:18000/api"
npm run dev
```

El entorno de prueba publica Swagger y métricas mientras permanece activo. No imprimas ni copies al repositorio los datos de las cuentas generadas; las contraseñas de demostración no se incluyen en esta guía.

### 15.2.1 Levantar la API y el cliente en local

`iniciar-local.ps1` abre la API en `http://127.0.0.1:8000` y el portal en `http://localhost:3000` contra la base local `sigep_dev`. Desde la raíz del repositorio:

```powershell
powershell -ExecutionPolicy Bypass -File .\iniciar-local.ps1
```

Requisitos previos:

- PostgreSQL instalado en Windows, en el puerto 5432, con la base `sigep_dev`.
- `server/.env` con un `DATABASE_URL` que apunte a `localhost:5432/sigep` o `sigep_dev`; el script rechaza cualquier otro destino.
- Dependencias instaladas con `npm ci` en `server/` y en `client/`.
- Cuentas sintéticas creadas con `npm run db:seed:grados-dev` desde `server/`. Sus credenciales quedan en `%LOCALAPPDATA%\SIGEP-UNSCH`, fuera del repositorio.

El script inicia PostgreSQL si está detenido, aplica las migraciones pendientes, abre una ventana por componente y comprueba la salud, el origen permitido y el inicio de sesión. Si los puertos 8000 o 3000 ya están en uso, reutiliza esos procesos. Para terminar, se cierran las dos ventanas.

`iniciar-local.ps1` y `scripts/activar-demo.ps1` se guardan en UTF-8 **con** BOM, porque Windows PowerShell 5.1 daña los acentos sin él. El resto del código y la documentación se guarda sin BOM. El uso de `activar-demo.ps1` está en la [guía del despliegue](../../specs/038-despliegue-oracle-cloudflare/quickstart.md#activar-el-trámite-de-prueba).

### 15.3 Verificación

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\probar-todo.ps1
```

Los comandos de los perfiles carga, estrés, capacidad, réplicas y segmentos están en `server/package.json`. La capacidad local puede tardar varios minutos y es orientativa; úsala solo con el entorno de pruebas propio.

### 15.4 Limpieza del entorno de pruebas

Deja que `tests/ejecutar.js` realice su limpieza automática. Si se usó `--conservar`, consulta el nombre de proyecto de esa corrida y detén únicamente sus contenedores y red; no elimines contenedores por puerto sin verificar que pertenecen a la prueba.

### 15.5 Git y GitHub

Los comandos de Spec Kit y la selección de la carpeta funcional se describen en la sección 2 y en `AGENTS.md`. Revisa manualmente los conflictos antes de resolverlos; no sobrescribas `.gitignore` ni otros archivos sin comparar ambos cambios.

## 16. Problemas y soluciones

Incidentes de desarrollo anotados como antecedentes. Las correcciones indicadas describen el comportamiento/configuración vigente; la tabla no implica que los incidentes sigan activos.

| Síntoma | Causa | Solución |
| --- | --- | --- |
| PgBouncer no arranca tras `git pull` en Windows | Git convirtió `iniciar.sh` a CRLF; Alpine no lo ejecuta | `.gitattributes` con `*.sh text eol=lf` y `*.conf text eol=lf` (PR #10) |
| Archivos `k6-capacidad*.txt` aparecen como binarios en GitHub | `Tee-Object` de PowerShell 5 guarda en UTF-16 | Reconvertidos a UTF-8 sin BOM |
| Conflicto en `.gitignore` al fusionar la 030 | Dos ramas añadieron `reportes/` | Comparar ambos cambios y conservar las exclusiones necesarias; no sobrescribir el archivo sin revisión |
| `verificar-observabilidad.js` usa un número distinto de réplicas | El verificador recibe `SIGEP_API_REPLICAS` del entorno del proceso | Configurar explícitamente el valor de entorno requerido por la verificación |
| Réplicas que "se reiniciaban" bajo carga | Node cerraba conexiones a los 5 s y Nginx las reutilizaba hasta 60 s | `keepAliveTimeout = 65 000` en la API, `max_fails=3 fail_timeout=5s` en Nginx |
| Capacidad estancada en \~8 000 personas | Corría 1 réplica; luego CPU saturada por JWT y consultas | 4 réplicas, clave JWT única, caché, PgBouncer e índices |
| "Port is already allocated" 55432 o 18000 | Otra corrida o la BD de Jest ocupaba el puerto | Bloque de limpieza (sección 15.4); `probar-todo.ps1` lo hace solo |
| `Cannot find module '.prisma/client/default'` | `npm ci` borra el cliente Prisma generado | `npx prisma generate` después de cada `npm ci` |
| "Credenciales incorrectas" con cuentas demo | Se usaba la contraseña de una corrida anterior | Leer el `cuentas-academicas.tsv` de la corrida actual |
| "Error del servidor" en el asistente | `SIGEP_API_URL` sin `/api` final; la API respondía 404 | `$env:SIGEP_API_URL = "http://127.0.0.1:18000/api"` |
| Aviso `instant-shell-url-data` de Next.js 16 | `params` leído fuera de `<Suspense>` | `export const instant = false;` en `[tramite]/page.tsx` |
| "El trámite no corresponde a tu matrícula" | Comportamiento correcto: cuenta de maestría abriendo Doctor | Botón "Ingresar con otra cuenta" (spec 030) |
| `failed to connect to the docker API` | Docker Desktop cerrado | Abrir Docker Desktop y esperar al motor |
| Jest client falla con `npx jest` | El proyecto requiere las opciones definidas en el script del paquete | Usar `npm test` desde `client/` |
| Jest server con fallas aleatorias | `SIGEP_DEMOSTRACION=1` en la sesión y carga de otro stack | `Remove-Item Env:SIGEP_DEMOSTRACION`; pausar contenedores durante Jest |
| 502 de Nginx tras reconstruir | Nginx guardaba la IP antigua de los contenedores | `resolver 127.0.0.11 valid=10s` y destinos por variable |
| Job del limitador falla en CI | Docker creaba la carpeta de la corrida como root | `mkdirSync` al inicio en `ejecutar.js` (PR #3) |
| Timeout de `index.test` | prom-client tardaba en cargar antes de validar | Validar `DATABASE_URL` al inicio de `index.js` |
| `docker` no reconocido | Docker instalado por usuario, fuera del PATH | Añadir `%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin` al PATH |
| Basura subida al repo | Un `.zip` y PDFs en `server/uploads` | `git rm --cached` y entradas en `.gitignore` |

## 17. Próximos pasos

La spec 033 convierte este documento en la referencia técnica versionada. La spec 038 documenta una demostración en AWS (sección 20). La siguiente necesidad de capacidad registrada en `main` es realizar una medición definitiva desde generadores separados contra un servidor de pruebas propio y autorizado, usando las salvaguardas de la spec 032.

El despliegue de un servidor y cualquier proveedor externo son propuestas sujetas a una spec aprobada, verificación de costos y cumplimiento de la constitución. Este documento no afirma que Oracle Cloud, Cloudflare u otro servicio estén contratados, aprobados o disponibles gratuitamente.

Cada especificación nueva debe actualizar esta guía: revisar qué secciones afecta, contrastar los cambios con archivos versionados, corregir enlaces y ejemplos, y registrar la evidencia sin secretos ni valores de `.env`. Esta regla se mantiene en la sección 2.4 y en la spec 033.





## 18. Medios de pago (spec 036)

El módulo permite al estudiante registrar en SIGEP un pago previo a presentar solicitudes con monto configurado. El servidor toma el importe de `ConfiguracionTramite.monto`; no acepta un importe del cliente. Tesorería busca, revisa y decide sobre los pagos, y no puede validar una solicitud propia. Una aprobación habilita la presentación; un pago observado se corrige y reenvía como el mismo intento, y uno rechazado requiere crear otro. Los trámites sin monto conservan el flujo vigente.

Los comprobantes PDF, JPG y PNG se validan por su contenido y se limitan a 10 MB. Se guardan en el almacenamiento privado existente y solo los descarga el titular o Tesorería (excepto pagos propios). Cada creación, envío y transición registra historial, notificación y auditoría en transacción. La configuración institucional la modifica únicamente administración. Los datos de medios sin configuración se muestran como «no disponible».

La UNSCH debe proporcionar los datos oficiales antes de habilitar medios: números de Yape y Plin, cuentas bancarias, CCI, titulares, QR institucionales e instrucciones de caja. No se integran ni simulan Yape, Plin o bancos; la confirmación ocurre exclusivamente por validación de Tesorería.

Evidencia de esta continuación: `npx prisma generate` terminó correctamente; `npm test -- --runInBand` pasó en servidor (30 suites, 208 pruebas aprobadas y 1 omitida) y cliente (27 suites, 108 pruebas aprobadas); `node tests/postman/generar-coleccion.js --check` pasó con 23 solicitudes. Newman y humo no pudieron iniciar porque el entorno denegó acceso al socket de Docker. `npm run lint` conserva cinco errores en archivos base ajenos al módulo (`LayoutPublico.tsx`, `hooks/useFetch.ts`, `app/page.tsx`, `jest.config.js` y `jest.setup.ts`); no reportó errores en los archivos del módulo tras el ajuste. `npm run build` no pudo descargar Inter y Source Serif desde Google Fonts por falta de conexión. El flujo positivo Newman registrar → observar → reenviar → aprobar sigue pendiente de una fixture de pago aprobada y no se inventan datos institucionales para crearla.

## 19. Catálogo de trámites pagables (spec 037)

`ConfiguracionTramite` ahora tiene identificador propio y una relación de varios trámites por programa. Requisitos y nuevas solicitudes se vinculan a la configuración seleccionada; la migración realiza backfill por programa y tipo, preservando solicitudes antiguas. `GET /api/solicitudes/catalogo` publica exclusivamente configuraciones habilitadas de matrículas activas del estudiante autenticado. El monto permanece autoritativo en servidor; importe nulo se muestra como “Sin costo” y conserva la ruta ordinaria de solicitud.

La interfaz reutiliza los pagos de la spec 036. Mis Trámites muestra el estado más reciente por solicitud. No se agregaron logos externos ni integraciones con Yape, Plin o bancos: se emplean iconos genéricos y los datos oficiales solo proceden de la configuración administrativa. La revisión manual de teclado, lector de pantalla y anchos móviles queda registrada en `specs/037-catalogo-tramites-pagables/quickstart.md`.

El recorrido es: elegir el trámite en `/tramitar-y-pagar`, pagar en `/mis-tramites/pagos?solicitudId=…` y completar los requisitos en `/mis-tramites/solicitudes/continuar?solicitudId=…`, que abre el borrador exacto de la opción elegida. Mis Trámites, Mis solicitudes y Medios de Pago muestran el mismo estado y el enlace “Pagar” o “Ver pago” desde `client/app/mis-tramites/estado-pago.tsx`.

`server/src/migraciones-bom.test.js` falla si alguna migración empieza con BOM, porque PostgreSQL la rechaza. La migración `20261205120000_catalogo_tramites` ya está aplicada en producción: no se modifica ni se renombra.

## 20. Despliegue en AWS (spec 038)

La demostración corre en una instancia EC2 `t8i.small` con Docker Compose y se publica con Cloudflare Quick Tunnel, cuya URL cambia en cada reinicio. La operación, los secretos y la activación del trámite de prueba están en la [guía de la spec 038](../../specs/038-despliegue-oracle-cloudflare/quickstart.md).

El 14 de diciembre de 2026 se hizo una prueba ligera con k6: sin fallos hasta 15 solicitudes/s a la API y con respuestas 429 a 30/s, por el límite de Nginx de 20 solicitudes/s. La capacidad máxima del servidor no está medida; el resultado de la sección 14 corresponde a otro equipo. Siguen pendientes el ensayo de restauración de respaldos, el escaneo externo de puertos y el alta segura de administradores.

## 21. Rediseño de Medios de Pago (spec 040)

La pantalla muestra siempre Yape, Plin, Transferencia y Caja UNSCH. Un medio sin datos oficiales aparece deshabilitado con “No disponible”. El medio elegido muestra su QR o sus datos, los pasos, el aviso de monto exacto y el resumen. “Continuar” abre el registro del número de operación y del comprobante. Un pago enviado o aprobado queda en modo consulta, y uno observado muestra el motivo de Tesorería.

Los iconos son genéricos: los logotipos de Yape y Plin se retiraron porque no se pudo comprobar su origen ([detalle](../../specs/040-rediseno-medios-pago/research.md#origen-de-los-logotipos-retirados-2026-12-14)).

Faltan los datos oficiales de la UNSCH: números y titulares de Yape y Plin, banco, cuenta, CCI y titular, imágenes QR e instrucciones de Caja. Los carga un administrador en `/admin/configuracion/medios-pago`.
