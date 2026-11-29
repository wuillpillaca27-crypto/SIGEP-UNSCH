# Plan de implementación: Pruebas de API de SIGEP

**Rama**: `026-pruebas-api` | **Fecha**: 2026-11-29 | **Especificación**: [spec.md](spec.md)

## Resumen

Agregar pruebas funcionales de API con una colección Postman versionada y Newman, más perfiles de carga k6. Las colecciones se derivarán de `server/openapi.json` (el documento que sirve Swagger UI en `/api-docs`), y se guardarán en `tests/postman/`; los perfiles k6 vivirán en `tests/k6/`. Newman se ejecutará con `npx` sin instalación global; Newman y k6 tendrán rutas de ejecución por Docker. PostgreSQL `sigep_test` se iniciará desde `server/docker-compose.test.yml`, y cada job de GitHub Actions preparará su propia base vacía, aplicará migraciones, sembrará demostraciones y, si corresponde, cuentas de carga. Los jobs Newman y k6 humo serán independientes.

## Contexto técnico

**Lenguaje y versión**: JavaScript CommonJS en scripts auxiliares, Node.js 24; JavaScript de k6 en sus scripts.

**Dependencias principales**: API SIGEP existente, PostgreSQL 18.7, Docker Compose, OpenAPI 3 desde `server/openapi.json`, Newman invocado mediante `npx`, Grafana k6 en CLI/contenedor.

**Almacenamiento**: PostgreSQL efímero `sigep_test`; archivos de credenciales aleatorias en `server/.sigep-local/`, directorio ignorado por Git y eliminado al finalizar cada ejecución.

**Pruebas**: Newman para flujos HTTP y estados 400/401/403/404; k6 para humo, carga, estrés y el escenario separado del limitador de login.

**Plataforma objetivo**: ejecución local en Windows/Linux con Node.js y Docker; GitHub Actions sobre runners Ubuntu.

**Tipo de proyecto**: API Express existente y herramientas internas de pruebas de integración/rendimiento.

**Metas de rendimiento**: p95 < 500 ms y error < 1 % para humo y carga; estrés reporta estos límites sin bloquear. Humo: 2 VU/30 s. Carga: rampa 0→50/1 min, sostener 5 min, descenso/1 min. Estrés: niveles de 50, 100, 150 y 200 VU por 2 min.

**Restricciones**: datos exclusivamente sintéticos; credenciales aleatorias no versionadas ni impresas; sin Postman alojado, workspaces compartidos ni servicios de pago; base distinta por job; ningún script debe conectarse a datos institucionales o de producción.

**Alcance**: `tests/postman/`, `tests/k6/`, scripts auxiliares para derivación de colección y entorno efímero, ajustes necesarios a `server/scripts/sembrar-carga.js`, `server/package.json`, verificación automatizada de correspondencia OpenAPI y jobs separados en `.github/workflows/ci.yml`. No modificar reglas de negocio de los endpoints.

## Revisión de conformidad constitucional previa al diseño

- [x] El cambio comienza desde `specs/026-pruebas-api/spec.md` y conserva los contratos de negocio existentes.
- [x] Newman, k6, Node.js, PostgreSQL y Docker son herramientas ejecutables sin servicio de pago; no se introduce ningún servicio externo alojado.
- [x] PostgreSQL se ejecuta localmente mediante Docker Compose; el mismo flujo de preparación debe correr en CI.
- [x] Las credenciales derivadas de TSV y los entornos generados permanecen bajo `server/.sigep-local/`, ignorado por Git; en CI son efímeros.
- [x] Newman y k6 se planifican en jobs de GitHub Actions independientes, cada uno con verificación propia de servicio, datos y resultados.
- [x] k6 producirá métricas de latencia y errores para esta funcionalidad. **Excepción justificada de alcance**: esta spec no añadirá instrumentación ni `/metrics` a la API; la observabilidad de la API se abordará en la futura spec de Prometheus y Grafana. La excepción se limita al alcance de esta spec de pruebas y queda como dependencia de seguimiento; no cambia el principio constitucional.
- [x] Se mantiene el stack y se evitan cambios de reglas de negocio. La siembra de carga deberá generar contraseñas aleatorias y relaciones sintéticas con programas para que las identidades puedan completar solicitudes.

## Fase 0: investigación y decisiones

### Decisiones

1. **Fuente OpenAPI**: `server/openapi.json` es el contrato versionado que sirve `/api-docs`; un script en `tests/postman/` genera/actualiza la colección a partir de operaciones seleccionadas de ese documento y valida que cada método/ruta coincida con OpenAPI. La sincronización falla si falta el archivo, es inválido o una operación de la colección se desvía.
2. **Newman**: `npx --yes newman@6.2.3` en local y CI evita instalación global y fija la herramienta. Docker será una alternativa con la imagen Node.js oficial fijada por digest que ejecute ese mismo `npx`, con la colección y el entorno efímero montados; no se enviarán archivos de credenciales a imágenes ni se persistirán como artefactos.
3. **k6**: el ejecutable `k6` podrá usarse si está instalado localmente; Docker con una imagen oficial de k6 fijada por versión será el camino reproducible sin instalación local. CI usará el mismo perfil/script k6 en contenedor, con `BASE_URL` y credenciales por variables de entorno.
4. **Base y servicios**: cada job iniciará `server/docker-compose.test.yml` con proyecto/nombre aislado, esperará `pg_isready`, ejecutará `npm ci`, `npm run db:generate`, `npm run db:init` con `DATABASE_URL` dirigida a `sigep_test`, y `npm run db:seed:demo`. La API se levantará en el runner en puerto local; al salir, el job bajará y eliminará el contenedor y los datos temporales.
5. **Credenciales**: adaptar `sembrar-demo.js` para aceptar una ruta de TSV opcional bajo `.sigep-local`, manteniendo su ruta predeterminada para el uso existente. Los jobs de API usan una carpeta exclusiva por corrida (`server/.sigep-local/pruebas-api/<RUN_ID>/`), así no reemplazan credenciales de otra sesión local. El generador leerá ese TSV y creará el environment Newman fuera de Git con permiso restringido. Se limpiará solo la carpeta de esa corrida mediante `finally` local y pasos `if: always()` en CI. La salida CLI, reportes y artifacts no contendrán valores sensibles.
6. **Cuentas y límite de login para k6**: se ampliará `server/scripts/sembrar-carga.js` para generar identidades de estudiante autenticables con contraseña aleatoria, hash válido, matrícula sintética ligada a los programas de demo y un TSV efímero en `.sigep-local`. Se usará un ID de ejecución para evitar colisiones. Cada VU seleccionará una cuenta distinta y hará un login en `setup()`; k6 repartirá la cookie individual devuelta a cada VU. El limitador leerá `SIGEP_LOGIN_LIMITE` (predeterminado 10); en producción rechazará un valor explícito distinto de 10. Los perfiles de carga/estrés configurarán el proceso API local de pruebas con límite 50/200 respectivamente, suficiente para autenticar cada cuenta en setup desde la IP única del runner. Las pruebas del servidor verificarán el default 10, el override permitido en pruebas y el rechazo de un override no predeterminado en producción. El escenario de login se ejecutará con el valor predeterminado 10 en un proceso API limpio para verificar 429 en el intento 11.
7. **Jobs de CI**: `api-postman` y `api-k6-humo` serán jobs independientes, cada uno con servicio/base efímera, preparación de datos y proceso API propios. Newman y k6 se ejecutarán en cada PR. Un job adicional manual con `workflow_dispatch` permitirá seleccionar carga o estrés, sin ejecutarse en PR.
8. **Métricas de rendimiento**: k6 recolecta y reporta latencia p95, tasa de error, checks y duración de cada perfil. No se añadirá endpoint `/metrics` ni instrumentación de API en esta spec; ese trabajo se difiere a la futura spec de Prometheus y Grafana.

### Alternativas consideradas

- Newman global: descartado porque exige instalación global local y dificulta reproducir versión; `npx` fija versión por invocación.
- Postman Cloud/workspace: descartado por dependencia de cuenta, credenciales y servicio alojado, y porque contradice la especificación.
- Mantener contraseñas no autenticables en `sembrar-carga.js`: descartado porque el perfil de solicitudes requiere sesiones reales y cookies independientes por VU.
- Compartir una única base entre Newman y k6: descartado porque jobs concurrentes podrían contaminar datos y carreras de solicitudes.
- Colección manual sin comparación con OpenAPI: descartada porque podría quedar obsoleta si cambia el contrato.
- Instrumentar la API o añadir `/metrics` dentro de esta spec: diferido a la futura spec de Prometheus y Grafana; las métricas de rendimiento de estas pruebas provienen de k6.

## Fase 1: diseño

### Modelo de datos y artefactos

Ver [data-model.md](data-model.md). No se modifica el esquema PostgreSQL de producción: los datos son filas de prueba sembradas por ejecución y se eliminan al destruir `sigep_test`.

### Contratos de herramientas

Ver [contracts/ejecucion-cli.md](contracts/ejecucion-cli.md) para comandos locales/CI, archivos versionados frente a generados, perfiles k6, resultados y reglas de limpieza. Las operaciones HTTP se cotejan con `server/openapi.json`.

### Guía de ejecución

Ver [quickstart.md](quickstart.md). Documenta preparación Docker, Newman vía npx, k6 local o Docker, comprobación de resultados y eliminación del entorno.

### Estructura de proyecto

```text
tests/
├── postman/
│   ├── coleccion-api.json             # JSON versionado generado desde OpenAPI
│   ├── entornos/
│   │   ├── local.json                 # Solo URL/variables no sensibles
│   │   └── ci.json                    # Solo URL/variables no sensibles
│   ├── generar-coleccion.js
│   └── generar-entorno.js             # Archivo resultante solo en .sigep-local/
└── k6/
    ├── api.js                         # Flujos de catálogo y solicitudes
    ├── login-limitador.js             # Escenario separado del límite 429
    └── perfiles.js                    # Humo, carga y estrés

server/
├── docker-compose.test.yml            # Servicio PostgreSQL sigep_test
├── scripts/sembrar-carga.js           # Cuentas de carga aleatorias y vínculos sintéticos
└── .sigep-local/                      # TSV/entorno temporales ignorados por Git

.github/workflows/ci.yml               # Jobs API-Newman, API-k6 y ejecución manual
```

**Decisión de estructura**: las herramientas y recursos de prueba se mantienen fuera de `server/src`; los cambios de servidor se limitan a configurar el límite de login con protección de producción y preparar datos sintéticos, sin cambiar reglas de los controladores.

## Revisión de conformidad constitucional posterior al diseño

- [x] La especificación, colección y perfiles permanecen trazables al OpenAPI y a los endpoints existentes.
- [x] Herramientas sin costo ni servicios alojados de pago; los contenedores usan imágenes fijadas y descargables.
- [x] La base, el proceso API y las herramientas admiten ejecución local; la nube solo automatiza ese flujo en runners efímeros.
- [x] Los secretos son credenciales aleatorias temporales y no se versionan; los entornos JSON versionados solo llevan nombres/valores públicos.
- [x] PostgreSQL, sincronización OpenAPI, Newman y humo k6 tendrán verificaciones automatizadas en Actions.
- [x] Newman/k6 reportarán resultados sin exponer credenciales. **Excepción justificada**: no se implementa observabilidad propia de la API en `026-pruebas-api`; queda diferida a la futura spec de Prometheus y Grafana. La métrica de rendimiento aquí proviene de k6 y no se presenta como sustituto de la observabilidad de servicio.
- [x] No hay migración de datos institucionales ni cambio del esquema de producción; la verificación queda en Jest ya existente y pruebas de contrato/HTTP/rendimiento nuevas.

## Seguimiento de complejidad

| Área | Motivo | Decisión de menor complejidad |
|---|---|---|
| Generación de colección | Evitar deriva frente al OpenAPI | Generador pequeño que mapea operaciones seleccionadas y validador de rutas/métodos; no se añade Postman Cloud. |
| Identidades para carga | Login limita 10 intentos por IP y cada VU requiere cookie | `SIGEP_LOGIN_LIMITE` eleva el límite solo en perfiles de carga/estrés locales y cada VU conserva una cuenta y cookie únicas; prueba del límite aislada con el default 10. |
| Entornos efímeros | Los jobs pueden correr en paralelo | PostgreSQL y API propios por job; limpieza en condición `always()`. |
| Observabilidad | Constitución exige métricas en API | Difiere la instrumentación API a la futura spec de Prometheus y Grafana; las mediciones de carga pertenecen a k6. |
