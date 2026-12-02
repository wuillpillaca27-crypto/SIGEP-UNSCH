# Guía de ejecución e interpretación: capacidad de SIGEP

## Requisitos

- Docker Desktop en ejecución y Node.js 24.
- k6, Newman, Prometheus, Grafana y PgBouncer no se instalan: corren en contenedores.
- Antes de cerrar la spec, la rama `chore-probar-todo` debe estar integrada para disponer de `probar-todo.ps1`.

## Regresión (obligatoria antes de cerrar cada tarea de código)

Desde la raíz del repositorio:

```powershell
powershell -ExecutionPolicy Bypass -File .\probar-todo.ps1
```

Resultado esperado: 5 [OK] (Jest server, Jest client, Newman, k6 humo y k6 limitador). En `client/` las pruebas se ejecutan con `npm test`, nunca con `npx jest`. En `server/`, `npm test` genera cobertura.

## Verificación de réplicas (la misma que en cada PR)

```powershell
cd server
npm run test:api:replicas
```

Resultado esperado: "Corrida replicas aprobada", con 2 réplicas × 2 procesos.

## Medición de capacidad

```powershell
cd server
npm run test:api:capacidad                                   # 1 réplica × 1 proceso (línea base)
npm run test:api:capacidad -- --replicas 4 --procesos 2      # escalado
npm run test:api:capacidad -- --replicas 4 --procesos 2 --observabilidad
```

La corrida tarda unos 22,5 minutos de medición, más la siembra de 20 000 cuentas y el inicio de sesión de 600 usuarios virtuales. Con `--observabilidad`, Grafana queda en http://127.0.0.1:13001 (tablero «SIGEP · Capacidad»). El comando muestra la ruta del archivo de acceso de la corrida, nunca la contraseña.

### Contra el servidor de pruebas aislado (medición definitiva)

1. En el servidor de pruebas, que nunca debe ser producción, se levanta SIGEP con base, Redis y cuentas propios, con `NODE_ENV` distinto de `production` y `SIGEP_LOGIN_LIMITE=600`.
2. Se siembran allí las cuentas y se copia el TSV al equipo generador por un canal seguro.
3. Desde otro equipo:

   ```powershell
   node tests/ejecutar.js capacidad --destino https://servidor-de-pruebas.example --cuentas C:\ruta\segura\cuentas.tsv
   ```

   Si la API está detrás del Nginx de producción, añade `-e API_RUTA=/api/sigep`.
4. Para lanzarlo desde GitHub Actions, se ejecuta «Pruebas de API» → `capacidad` con `destino`, después de guardar el TSV en base64 en el secreto `SIGEP_CAPACIDAD_CUENTAS`.

## Cómo leer el resumen

| Señal | Significado |
|---|---|
| Iniciados < 99 % con p95 bajo | El generador no tiene usuarios virtuales o CPU suficientes; el sistema puede no estar saturado. Sube `SIGEP_CAPACIDAD_VUS` o usa otro equipo. |
| p95 sube y la CPU de las réplicas está cerca del 100 % | La API es el cuello de botella: añade procesos o réplicas si quedan núcleos libres. |
| p95 sube, la CPU de la API es baja y hay espera en PgBouncer | La base es el cuello de botella: revisa el pool, los índices y la caché. |
| Errores 401 | Se perdieron sesiones (Redis o revocación). Revisa los registros de la corrida. |
| Errores 429 | Un límite por IP actúa durante la medición; el destino no está preparado para medir. |
| Errores 5xx o 503 | Hay conexiones agotadas o la base no está disponible; revisa `SIGEP_DB_POOL` y los registros. |

**Orientativa o definitiva**: en una laptop, k6 y SIGEP compiten por la misma CPU, así que el resultado es una cota inferior. Para comparar cambios, mide siempre en el mismo equipo y con las mismas condiciones. Solo se considera definitiva una medición contra el servidor de pruebas aislado con el generador en otro equipo.

**Equivalencia**: personas = recorridos/s logrados × 90. El resultado mide rendimiento sostenido con sesiones reutilizadas. No mide 20 000 conexiones abiertas ni el pico de inicios de sesión.

## Registro de evidencias

| Comprobación | Fecha | Resultado |
|---|---|---|
| Línea base previa (laptop, 1 × 1) | 2026-12-01 | ~36 recorridos/s dentro de umbrales; ~57 máximo con p95 de 813 ms y 0 % de errores (medición anterior a esta spec, con otro script) |
| T002: `probar-todo.ps1` en la rama nueva | 2026-12-01 | 5 [OK]: Jest server 18 suites (106 correctas, 1 omitida), Jest client 26 suites / 76 pruebas, Newman, k6 humo (p95 267,6 ms, 0 % errores) y k6 limitador (429 en el undécimo) |
| T003: equipo | 2026-12-01 | Windows 11, Docker Desktop 29.9.3, VM de Docker con 8 CPU y 7,7 GiB |
| T011: humo con `entrada` + PgBouncer (1 × 1) | 2026-12-01 | Aprobado: p95 37,9 ms, 0 % errores |
| T016: siembra de 20 000 cuentas (CE-007) | 2026-12-01 | 54 s; 20 000 usuarios, matrículas, solicitudes e historiales y 60 000 validaciones; login correcto con cuentas del conjunto |
| T039/T045/T053: `npm run test:api:replicas` (2 × 2) | 2026-12-01 | Aprobado: 14/14 comprobaciones (revocación, orientación 21.º = 429, caché compartida, documento entre réplicas, borradores concurrentes por PgBouncer, reparto en los 2 procesos de cada réplica, limitador 11.º = 429); trabajador repuesto; réplica eliminada: 1 de 20 peticiones con 502 transitorio y, tras 12 s, 100 % correctas; réplica recreada con 30 peticiones recibidas |
| Jest server tras la implementación | 2026-12-01 | 23 suites, 155 correctas y 1 omitida, con cobertura |
| Producción local 2 × 2 + observabilidad (T057) | 2026-12-01 | `verificar.js` y `verificar-observabilidad.js` correctos: 2 instancias `sigep-api`, PgBouncer, PostgreSQL y Redis recolectados; tablero «SIGEP · Capacidad» cargado (12 paneles) con series de CPU por réplica, PgBouncer, conexiones y peticiones por proceso |
| T046–T047: `EXPLAIN ANALYZE` antes y después | 2026-12-01 | Ver `informe.md`: listado de 12 ms a 0,5 ms de base de datos |
| Capacidad tras cada mejora (T024, T060) | Pendiente | La corrida del 2026-12-01 se invalidó al coincidir con `probar-todo.ps1` (mismos puertos); ver `informe.md` |
| Capacidad 4 × 1, antes (`local-fa3dda44`, corrida del usuario) | 2026-12-01 | Cumple hasta 80/s (≈ 7 200 personas); se satura hacia 130-150/s y la fase sostenida cae a 89/s, con p95 de 4,9 s; 0 % de errores |
| T066–T072: capacidad 4 × 1, después (`cap031-4r-despues`, en `resultados/`) | 2026-12-01 | Meta alcanzada: todos los escalones y 10 min a 220/s (≈ 19 800 personas), con p95 ≤ 163 ms y 0 % de errores. A 220/s, API al 71 % por réplica y PostgreSQL al 107 %. Ver `informe.md` §3 |
| Regresión tras T066–T071 | 2026-12-01 | `probar-todo.ps1` con 5 [OK], ejecutado por el usuario (Jest server, Jest client, Newman, k6 humo y k6 limitador). Antes, Jest server 25/25 suites (164 correctas, 1 omitida) y Jest client 26/26 (76) |
| Medición definitiva (CE-001, T062) | Pendiente | Requiere el servidor de pruebas aislado y un segundo equipo generador |
| T063: `probar-todo.ps1` final | 2026-12-01 | 5 [OK] sobre el código de la rama: Jest server 23/23 suites (155 correctas, 1 omitida), Jest client 26/26 suites (76), Newman aprobado, k6 humo p95 33,6 ms, k6 limitador con 429 en el undécimo. `docker compose config` válido con 1 y 8 réplicas y con el perfil `observabilidad` |
| T064: alcance y constitución v1.4.0 | 2026-12-01 | Sin cambios en `client/`; sin secretos, `.env` ni TSV versionados; limitador de login (10) y `limit_req` de producción intactos; contratos HTTP sin cambios; migración que solo añade índices; herramientas gratuitas (PgBouncer ISC, pgbouncer-exporter Apache-2.0). Conforme, salvo las mediciones pendientes |
