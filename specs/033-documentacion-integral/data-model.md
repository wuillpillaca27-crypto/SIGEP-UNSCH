# Modelo de contenido: Documentación técnica integral

Este modelo describe las unidades editoriales y su trazabilidad; no introduce tablas ni modelos de ejecución en SIGEP.

## Entidades

### Sección documental

- **Propósito**: Unidad temática de la guía integral.
- **Atributos**: título, contenido en español, anclas de índice, rutas citadas, comandos/fragmentos citados y fuentes de respaldo.
- **Validaciones**: el título aparece en el índice; las anclas resuelven; las rutas y comandos actuales existen en `main` o se marcan como históricos; no contiene secretos.
- **Relaciones**: una sección puede citar una o más fuentes y puede corresponder a una o más especificaciones.

### Fuente de respaldo

- **Propósito**: Archivo versionado, especificación o evidencia que sustenta una afirmación.
- **Atributos**: ruta o identificador de spec, rama/revisión consultada, afirmación respaldada y tipo de evidencia (actual, histórica, estimada).
- **Validaciones**: toda afirmación técnica sobre estado actual debe tener fuente identificable; si no la tiene, se elimina o se etiqueta con su incertidumbre.
- **Relaciones**: una fuente puede respaldar varias afirmaciones y se asocia con una o más secciones.

### Especificación documentada

- **Propósito**: Registro del catálogo de especificaciones del proyecto y la obligación de mantener la guía.
- **Atributos**: número, título, ruta versionada, estado sustentado por el repositorio y secciones de documentación afectadas.
- **Validaciones**: no presentar una spec como integrada si no está en la fuente consultada; al incorporar una spec nueva, revisar sus impactos documentales.
- **Relaciones**: una spec puede afectar varias secciones; una sección puede resumir varias specs.

### Referencia navegable

- **Propósito**: Enlace desde un README o desde el índice hacia la guía o una sección.
- **Atributos**: texto visible, ruta relativa, destino.
- **Validaciones**: destino existente y navegable desde el archivo que contiene el enlace.
- **Relaciones**: cada README de entrada apunta al documento integral; cada sección principal se enlaza desde el índice.

## Flujo editorial

1. Identificar afirmaciones, rutas, versiones y fragmentos del borrador.
2. Contrastar cada elemento con `main` y registrar su fuente.
3. Corregir datos actuales; etiquetar resultados históricos o estimaciones y sus límites; eliminar afirmaciones sin sustento útil.
4. Revisar secretos, contraseñas y valores de configuración antes de conservar ejemplos.
5. Actualizar índice, enlaces de entrada y secciones afectadas por nuevas specs.
6. Registrar evidencia de aceptación sin modificar código.

## Matriz inicial de trazabilidad de las 17 secciones

| N.º | Sección | Fuentes de contraste en `main` |
|---|---|---|
| 1 | Introducción | `README.md`, carpetas y specs presentes en `main`, reporte de capacidad de spec 031 |
| 2 | SDD y constitución | `.specify/memory/constitution.md`, `.specify/templates/`, scripts Spec Kit |
| 3 | Catálogo de especificaciones | `specs/001-*` a `specs/032-*`, `spec.md` de cada carpeta |
| 4 | Arquitectura y stack | `client/package.json`, `server/package.json`, Dockerfiles, `deploy/docker-compose.prod.yml`, documentos `docs/01`–`docs/04` |
| 5 | Estructura del repositorio | Árbol de archivos versionados de `main` |
| 6 | Backend | `server/package.json`, `server/src/`, `server/openapi.json` |
| 7 | Frontend | `client/package.json`, `client/app/`, `client/next.config.ts` |
| 8 | Base de datos | `server/prisma/schema.prisma`, `server/prisma/migrations/`, scripts de `server/` |
| 9 | Seguridad | `server/src/identidad.js`, middleware y almacén, configuración de `deploy/`, `.gitignore` |
| 10 | Pruebas | `tests/`, `client/`, `server/`, `probar-todo.ps1` |
| 11 | CI/CD | `.github/workflows/` |
| 12 | Producción | `deploy/docker-compose.prod.yml`, Dockerfiles, `deploy/nginx/nginx.conf`, `deploy/pgbouncer/` |
| 13 | Observabilidad | `server/src/middleware/observabilidad.js`, `deploy/observabilidad/`, compose de producción |
| 14 | Capacidad | `specs/031-escalabilidad-capacidad/resultados/RESULTADO-CAPACIDAD.md`, `informe.md`, reportes referenciados y spec 032 |
| 15 | Comandos de operación | `package.json` raíz y de `client/`/`server/`, scripts `tests/`, `deploy/`, `probar-todo.ps1` |
| 16 | Problemas y soluciones | Historial de Git alcanzable desde `main`, specs y configuración versionada citadas |
| 17 | Próximos pasos | Specs y workflows presentes en `main`; propuestas futuras se rotulan como plan, no como estado integrado |

**Pendientes al inicio de la implementación**: validar cada ruta y afirmación citada en el borrador; confirmar especialmente los nombres exactos de los JSON/logs de capacidad y separar datos de estado actual de propuestas futuras.

## Discrepancias verificadas durante la implementación

- La capacidad se cita desde `specs/031-escalabilidad-capacidad/resultados/RESULTADO-CAPACIDAD.md`; los archivos optimizados presentes son `specs/031-escalabilidad-capacidad/resultados/k6-capacidad-4replicas-OPTIMIZADO.txt` y `specs/031-escalabilidad-capacidad/resultados/resumen-capacidad-cap031-4r-despues.json`. Se excluyeron referencias antiguas del informe cuyos nombres no corresponden a archivos existentes.
- Las rutas de diseño incluyen dos directorios distintos y versionados: `docs/03-diseno-de-software/` y `docs/03-diseno-de-software/`; se conservan ambas grafías.
- `README.md` raíz no tenía contenido versionado en la revisión local de `main`; se creó una portada documental con enlaces a la guía integral y al índice C4.
- `docs/04-modelo-c4/` tenía cuatro diagramas y no un README; se creó un índice con enlaces relativos.
