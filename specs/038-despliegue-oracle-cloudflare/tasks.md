# Tareas: Despliegue público de SIGEP-UNSCH en Oracle Cloud

**Entrada**: Documentos de diseño en `specs/038-despliegue-oracle-cloudflare/`  
**Prerrequisitos**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/` y `quickstart.md`.

**Organización**: tareas agrupadas por historia para poder validar cada resultado independientemente. Las tareas de prueba se ejecutan antes de implementar la conducta que cubren.

## Fase 1: Preparación compartida

**Propósito**: establecer evidencia actual y perfil ARM64 antes de modificar el compose.

- [ ] T001 [P] Registrar el estado base de imágenes, puertos, recursos, pools y workflow existentes en `specs/038-despliegue-oracle-cloudflare/research.md`, incluyendo referencias a `deploy/docker-compose.prod.yml`, `deploy/.env.prod.example` y Dockerfiles.
- [ ] T002 Verificar y fijar referencias de imagen con versiones/digests ARM64 para PostgreSQL, Redis, Nginx, Node, Alpine/PgBouncer, Prometheus, Grafana, exporters y cloudflared en `deploy/docker-compose.prod.yml`, `server/Dockerfile`, `client/Dockerfile` y `deploy/pgbouncer/Dockerfile`; validar `Instancia.shape`, `Instancia.ocpu`, `Instancia.memoryGb`, `Instancia.architecture`, `Instancia.osRelease`, `Instancia.bootStorageGb` e `Instancia.region` según [data-model.md](data-model.md#instancia-de-producción).
- [ ] T003 Configurar el perfil base A1 con réplicas, procesos, pools PostgreSQL/PgBouncer y límites CPU/RAM en `deploy/docker-compose.prod.yml` y `deploy/.env.prod.example`; ajustar `ConfiguracionDespliegue.apiReplicas`, `ConfiguracionDespliegue.apiProcesses`, `ConfiguracionDespliegue.apiPool`, `ConfiguracionDespliegue.pgBouncerPool`, `ConfiguracionDespliegue.pgBouncerMaxClients`, `ConfiguracionDespliegue.cpuMemoryLimits`, `ConfiguracionDespliegue.imageRefs`, `ConfiguracionDespliegue.publicUrl`, `ConfiguracionDespliegue.tunnelMode`, `ConfiguracionDespliegue.backupFrequency` y `ConfiguracionDespliegue.retentionDays` conforme a [data-model.md](data-model.md#configuración-de-despliegue).

## Fase 2: Base de verificación y controles

**Propósito**: validar localmente el compose y los controles comunes antes de completar cada historia pública.

- [ ] T004 [P] Crear pruebas de validación de Compose/puertos/ARM64/tags no flotantes en `tests/despliegue/compose-produccion.test.js` y conectarlas al runner npm/Jest de servidor en `server/package.json`.
- [ ] T005 [P] Crear pruebas de que los secretos no aparecen en plantillas, argumentos, logs o workflow y de que producción no activa cuentas demo en `tests/despliegue/secretos-produccion.test.js`.
- [ ] T006 Extender el job de producción de `.github/workflows/produccion.yml` para ejecutar las pruebas T004–T005, `docker compose config`, validación ARM64 de imágenes y revisión del presupuesto de recursos usando solo fixtures efímeras fuera del workspace.

## Fase 3: HU1 — Publicar SIGEP mediante túnel (P1)

**Meta**: exponer el portal por HTTPS sin abrir puertos de aplicación en la VM y ofrecer Quick Tunnel solo para demostración.

**Prueba independiente**: con el compose local y token ficticio, verificar que el túnel nombrado enruta al Nginx interno sin publicar 80/443, PostgreSQL o Redis; validar endpoints públicos permitidos y bloqueo de `/metrics`, `/api-docs` y Grafana. El Quick Tunnel debe generar una URL temporal y quedar claramente diferenciado del modo estable.

### Pruebas para HU1

- [ ] T007 [P] [US1] Añadir pruebas del compose para túnel nombrado/rápido, ausencia de puertos publicados y destinos permitidos en `tests/despliegue/tunel-publicacion.test.js`.
- [ ] T008 [P] [US1] Añadir pruebas de HTTP público para portal, salud, acceso/login y bloqueo de rutas internas en `tests/despliegue/verificacion-publica.test.js` y actualizar fixture del endpoint público en `tests/despliegue/fixtures/`.

### Implementación HU1

- [ ] T009 [US1] Agregar servicio Cloudflare Tunnel nombrado y servicio/perfil aislado Quick Tunnel en `deploy/docker-compose.prod.yml`; mapear solo hostname a Nginx y validar `Tunel.mode`, `Tunel.status`, `Tunel.hostname`, `Tunel.localService` y `Tunel.startedAt` de [data-model.md](data-model.md#túnel-de-publicación).
- [ ] T010 [US1] Añadir `TUNNEL_TOKEN` como variable obligatoria solo para túnel nombrado y configurar `cloudflared` para consumirlo desde entorno, sin exponer token en comando/log; documentar únicamente el nombre de variable, nunca un valor, en `deploy/docker-compose.prod.yml` y `deploy/.env.prod.example`.
- [ ] T011 [US1] Mantener Nginx como destino interno y bloquear `/metrics`, `/api-docs` y Grafana en la ruta pública; comprobar que no hay mapeos host para 80/443/5432/6379 en `deploy/docker-compose.prod.yml` y `deploy/nginx/nginx.conf`.
- [ ] T012 [US1] Extender el verificador para comprobar root, `/api/sigep/salud` (proxy a `/api/salud`), acceso/login y rechazo de rutas operativas en `deploy/verificar.js` según [contracts/despliegue-y-superficie-publica.md](contracts/despliegue-y-superficie-publica.md).
- [ ] T013 [P] [US1] Documentar creación de túnel nombrado, hostname propio, token protegido, Quick Tunnel temporal/URL cambiante y diagnóstico en `deploy/README.md`.

## Fase 4: HU2 — Instalar y actualizar la instancia (P1)

**Meta**: instalar por primera vez o actualizar con orden controlado, migraciones versionadas y verificación de salud.

**Prueba independiente**: probar el script contra un stack local efímero; el caso exitoso actualiza y queda saludable, y los casos de variable ausente, migración fallida o health check fallido salen con error sin borrar volúmenes.

### Pruebas para HU2

- [ ] T014 [P] [US2] Escribir pruebas de instalación, actualización, migración, fallo de salud, sanitización de secretos y preservación de volúmenes en `tests/despliegue/desplegar.test.js`.

### Implementación HU2

- [ ] T015 [US2] Crear `deploy/desplegar.sh` con validación de Ubuntu/ARM64, Docker/Compose, variables obligatorias, referencia de código autorizada, build, `up -d`, espera de migración/salud y salida no exitosa ante cualquier fase fallida.
- [ ] T016 [US2] Garantizar que la actualización aplique `prisma migrate deploy` antes de declarar éxito y que no ejecute `prisma db push`, `down --volumes`, reset ni eliminación de volúmenes en `deploy/desplegar.sh` y `deploy/docker-compose.prod.yml`.
- [ ] T017 [US2] Registrar versión de fuente, imágenes, migración, salud, etapa y error sanitizado en el resumen del despliegue; implementar `EjecucionDespliegue.sourceRef`, `EjecucionDespliegue.startedAt`, `EjecucionDespliegue.imageRefs`, `EjecucionDespliegue.migrationStatus`, `EjecucionDespliegue.healthStatus`, `EjecucionDespliegue.previousRef`, `EjecucionDespliegue.finalStatus` y `EjecucionDespliegue.sanitizedError` según [data-model.md](data-model.md#ejecución-de-despliegue), en `deploy/desplegar.sh`.
- [ ] T018 [US2] Documentar primera instalación, actualización, inspección de estado, lectura segura de logs y recuperación tras fallo en `deploy/README.md` y `specs/038-despliegue-oracle-cloudflare/quickstart.md`.

## Fase 5: HU3 — Proteger secretos, accesos y cuentas (P1)

**Meta**: habilitar la operación pública sin credenciales demo, filtración de secretos ni acceso directo a servicios privados.

**Prueba independiente**: escanear configuración/artefactos/logs de pruebas; probar la configuración de firewall para SSH por CIDR y puertos internos cerrados; confirmar que la ruta pública no expone administración ni métricas.

### Pruebas para HU3

- [ ] T019 [P] [US3] Añadir pruebas de configuración segura que fallen si hay secreto real en plantillas, salida de scripts/workflows, cuenta demo habilitada o puertos internos publicados en `tests/despliegue/seguridad-infraestructura.test.js`.

### Implementación HU3

- [ ] T020 [US3] Actualizar `deploy/generar-secretos.js` y `deploy/.env.prod.example` para requerir valores institucionales fuera del código, reservar el túnel para `TUNNEL_TOKEN`, mantener permisos restrictivos y no sobrescribir secretos existentes.
- [ ] T021 [US3] Verificar que producción desactive la siembra demo y que `deploy/verificar.js` rechace credenciales de demostración sin imprimir valores sensibles en `deploy/docker-compose.prod.yml` y `deploy/verificar.js`.
- [ ] T022 [US3] Documentar reglas UFW y Oracle Security List/NSG con SSH por clave y CIDR administrativo, procedimiento de verificación de puertos desde una red externa, salida requerida por Cloudflare Tunnel, puertos de aplicación cerrados y actualizaciones automáticas de seguridad en `docs/05-documentacion-integral/README.md`.
- [ ] T023 [US3] Añadir comprobaciones CI de configuración de firewall documentada, endpoints privados, ausencia de secretos y modo producción sin demos en `.github/workflows/produccion.yml` y `tests/despliegue/seguridad-infraestructura.test.js`.
- [ ] T024 [US3] Crear workflow SSH manual solo si el entorno de GitHub `produccion` puede exigir aprobadores; usar `environment: produccion`, permisos mínimos y GitHub Secrets en `.github/workflows/desplegar-produccion.yml`; de lo contrario registrar que el despliegue manual local sigue siendo el camino soportado.

## Fase 6: HU4 — Respaldar, restaurar y medir (P1)

**Meta**: comprobar recuperación desde una copia fuera del host y publicar evidencia prudente de salud/capacidad del A1.

**Prueba independiente**: crear dump de datos de prueba, copiarlo a destino montado institucional, restaurarlo en PostgreSQL aislado y validar consistencia; luego ejecutar verificador público y humo k6 breve con la configuración A1 registrada.

### Pruebas para HU4

- [ ] T025 [P] [US4] Añadir pruebas de generación diaria, copia completa, rotación de siete días, verificación de checksum y manejo de fallos sin borrar la última copia válida en `tests/despliegue/respaldos.test.js`.
- [ ] T026 [P] [US4] Añadir prueba de restauración aislada que valide consultas/conteos de control y rechace restauración sobre el stack productivo en `tests/despliegue/restauracion.test.js`.
- [ ] T027 [P] [US4] Añadir prueba de reporte de humo que exija fecha, hardware/configuración, resultado y limitación de interpretación sin tokens/cookies en `tests/despliegue/informe-humo.test.js`.

### Implementación HU4

- [ ] T028 [US4] Configurar la copia a una ruta institucional montada y provista por la UNSCH, validar que sea separada de la VM y que no exija un servicio contratado, en `deploy/docker-compose.prod.yml`, `deploy/.env.prod.example` y `deploy/respaldar-fuera-del-host.sh`; no inventar endpoint ni credenciales.
- [ ] T029 [US4] Implementar verificación de checksum, tipo, estado del volcado, copia remota y retención de siete días para `Respaldo.createdAt`, `Respaldo.sizeBytes`, `Respaldo.checksum`, `Respaldo.kind`, `Respaldo.localPath`, `Respaldo.remotePath`, `Respaldo.pgDumpStatus`, `Respaldo.remoteCopyStatus` y `Respaldo.retentionDays` en `deploy/respaldar-fuera-del-host.sh` conforme a [data-model.md](data-model.md#respaldo-y-validación-de-restauración).
- [ ] T030 [US4] Crear un procedimiento automatizable de ensayo en PostgreSQL aislado que compruebe `EnsayoRestauracion.at`, `EnsayoRestauracion.isolatedTarget`, `EnsayoRestauracion.backupChecksum`, `EnsayoRestauracion.consistencyChecks` y `EnsayoRestauracion.result` según [data-model.md](data-model.md#respaldo-y-validación-de-restauración), en `deploy/probar-restauracion.sh`.
- [ ] T031 [US4] Configurar un perfil de humo k6 público con carga conservadora y exportación de informe en `tests/k6/` y `server/package.json`; cubrir `InformeHumo.checkedAt`, `InformeHumo.publicUrl`, `InformeHumo.concurrency`, `InformeHumo.duration`, `InformeHumo.version`, `InformeHumo.instanceResources`, `InformeHumo.composeLimits`, `InformeHumo.availability`, `InformeHumo.latency`, `InformeHumo.errorRate` e `InformeHumo.interpretationLimits` según [data-model.md](data-model.md#informe-de-humocapacidad).
- [ ] T032 [US4] Registrar mediciones del hardware A1 y explicar que 15 000–20 000 personas se demostraron en hardware diferente, sin extrapolar resultados, en `docs/05-documentacion-integral/README.md` y `specs/038-despliegue-oracle-cloudflare/quickstart.md`.
- [ ] T033 [US4] Añadir al workflow una validación de backup/restore con datos efímeros y un humo de URL pública solo manual/autorizado, sin desplegar ni ejecutar carga en PR, en `.github/workflows/produccion.yml`.

## Fase 7: Pulido y documentación transversal

**Propósito**: completar la guía institucional, trazabilidad y validación de fin a fin.

- [ ] T034 [P] Actualizar `docs/05-documentacion-integral/README.md` con cuenta Oracle, cuota A1, VM/Ubuntu, claves SSH, CIDR, dominio, ambos modos de túnel, despliegue/actualizaciones, firewall, respaldos, restauración y solución de problemas.
- [ ] T035 [P] Añadir spec 038, requisitos, tareas, contratos y enlaces de evidencia a `docs/05-documentacion-integral/matriz-trazabilidad-sdd.md`.
- [ ] T036 [P] Registrar en `specs/038-despliegue-oracle-cloudflare/quickstart.md` comandos reales y resultados de pruebas, perfil de capacidad medido, resultado de `probar-todo.ps1` (cinco `[OK]`), `verificar-sdd.ps1` (cero pendientes), destino/CIDR faltantes y advertencia del benchmark externo.
- [ ] T037 Ejecutar `npx prisma generate` y suites `npm test` de servidor/cliente más las validaciones de Docker/Compose e infraestructura indicadas en `specs/038-despliegue-oracle-cloudflare/quickstart.md`; corregir fallos atribuibles a esta spec.
- [ ] T038 Ejecutar `powershell -ExecutionPolicy Bypass -File .\probar-todo.ps1` y `.\verificar-sdd.ps1`; exigir cinco `[OK]` y cero pendientes, registrando resultados reales en `specs/038-despliegue-oracle-cloudflare/quickstart.md`.

---

## Dependencias y orden de ejecución

### Dependencias por fase

- **Fase 1**: T001–T003 establecen inventario, arquitectura y presupuesto; T002 precede a T003 para no limitar recursos sobre referencias de imagen sin verificar.
- **Fase 2**: T004 y T005 pueden empezar tras T001; T006 depende de las pruebas T004–T005. Esta fase bloquea la exposición pública.
- **HU1 (Fase 3)**: depende de Fase 2 y del perfil base de T002–T003.
- **HU2 (Fase 4)**: depende de Fase 2 y T003; no requiere hostname externo para validar instalación local.
- **HU3 (Fase 5)**: depende de T004–T006; se completa antes de permitir acceso público de HU1. T024 es opcional y no bloquea el script local.
- **HU4 (Fase 6)**: respaldo/restauración pueden validarse localmente después de T003; URL pública/k6 dependen de HU1. T028 requiere que la UNSCH proporcione la ruta montada y sus permisos; este dato bloquea solo la copia institucional y el despliegue productivo.
- **Pulido (Fase 7)**: depende de las historias cuya evidencia se publique; T037–T038 son verificaciones finales.

### Grafo de historias

```text
Preparación → Fundacional → HU2 Instalación local → HU3 Seguridad
                                   ↓                  ↓
                                   └──────────────→ HU1 Publicación pública
Preparación → Fundacional → HU4 Respaldo/restauración aislada
HU1 + HU2 + HU3 + HU4 → Pulido y validación final
```

Aunque todas las historias son P1, no se habilita el hostname público hasta completar los controles de seguridad de HU3.

## Oportunidades de paralelismo

- T001 puede ejecutarse en paralelo con T004/T005 porque solo lee/inventa inventario en `research.md` y los otros escriben pruebas.
- T007 y T008 son pruebas en archivos distintos; T013 documenta Quick Tunnel y puede avanzar en paralelo con esas pruebas.
- En HU2, T014 (pruebas) puede avanzar en paralelo con la guía T018; T015/T016 se implementan en secuencia por modificar el flujo del mismo script.
- En HU4, T025, T026 y T027 cubren archivos separados y pueden desarrollarse en paralelo. T028/T029 comparten ruta de respaldo y son secuenciales.
- T034, T035 y T036 editan documentos distintos y pueden avanzar en paralelo cuando exista evidencia verificada.

### Ejemplo paralelo: HU4

```text
Task: "Pruebas de copia diaria/retención/checksum en tests/despliegue/respaldos.test.js"
Task: "Prueba de restauración aislada en tests/despliegue/restauracion.test.js"
Task: "Prueba de informe k6 sin secretos en tests/despliegue/informe-humo.test.js"
```

## Estrategia de implementación

### MVP

1. Completar preparación y controles fundacionales.
2. Desplegar localmente con recursos A1, migración y health checks por HU2.
3. Completar HU3 y verificar endpoints privados y puertos cerrados.
4. Publicar HU1 con túnel nombrado y dominio institucional; Quick Tunnel es solo demo.
5. Completar HU4 con destino institucional provisto y prueba aislada de restauración.

### Entrega incremental

1. Compose ARM64 reproducible y presupuesto A1 validado localmente.
2. Instalación/actualización recuperable y segura.
3. Túnel HTTPS con acceso público solo al portal y API funcional prevista.
4. Copia externa y restauración probada; informe de humo/capacidad de A1.
5. Documentación, matriz y comprobaciones completas de aceptación.

## Formato validado

Cada tarea usa checkbox, ID secuencial, marcador `[P]` solo donde se identificó paralelismo, etiqueta `[USn]` para tareas de historia y una ruta de archivo concreta. Las tareas que implementan campos restringidos citan la sección exacta y los nombres canónicos `Entidad.campo` en `data-model.md`.
