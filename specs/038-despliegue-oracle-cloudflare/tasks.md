# Tareas: Puesta en marcha y cierre de brechas del despliegue AWS

**Entrada**: Estado real reportado y decisiones registradas en `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/` y `quickstart.md`.

**Criterio de estado**: marcar `[X]` únicamente para hechos completados que el operador reportó; dejar tareas sin marcar cuando no haya evidencia o quede implementación pendiente.

## Fase 1: Despliegue existente y verificación recibida

**Propósito**: registrar la demostración desplegada sin convertir el estado reportado en resultados de pruebas no ejecutadas.

- [X] T001 [P] Registrar cuenta AWS Free plan nueva, crédito inicial, duración y región Ohio, y las alternativas Oracle/Azure/equipo propio en `specs/038-despliegue-oracle-cloudflare/plan.md`.
- [X] T002 Documentar instancia EC2 `t8i.small`, Ubuntu 24.04 LTS x86_64, gp3 30 GB, swap 4 GB, Docker 29 y Compose en `specs/038-despliegue-oracle-cloudflare/plan.md`.
- [X] T003 [P] Registrar llave ed25519 local no exportada y grupo de seguridad con SSH solo desde IPv4 `/32`, sin puertos de ingreso web/DB/Redis, en `specs/038-despliegue-oracle-cloudflare/contracts/despliegue-y-superficie-publica.md`.
- [X] T004 Registrar consulta de IP del administrador, reemplazo de la regla si cambia IPv4/IPv6 y ausencia de cambio de tipo al editar una regla AWS en `specs/038-despliegue-oracle-cloudflare/quickstart.md`.
- [X] T005 Registrar contenedor `cloudflare/cloudflared:2026.10.0`, red host, política de reinicio, destino localhost y URL Quick Tunnel temporal en `specs/038-despliegue-oracle-cloudflare/plan.md`.
- [X] T006 Registrar cómo obtener la URL desde los logs, actualizar `SIGEP_ORIGEN_PUBLICO` y verificar el portal tras reiniciar en `specs/038-despliegue-oracle-cloudflare/quickstart.md`.
- [X] T007 [P] Registrar configuración de un proceso, pools, cachés, puerto local, intervalo de respaldo, build secuencial en tmux y observabilidad desactivada en `specs/038-despliegue-oracle-cloudflare/plan.md`.
- [X] T008 Registrar generación de secretos con openssl en el servidor y archivo modo `600`, sin valores en Git, en `specs/038-despliegue-oracle-cloudflare/quickstart.md`.
- [X] T009 Registrar seed demo ejecutado en contenedor temporal sin modificar `sembrar-demo.js` y credenciales solo en `~/sigep-cuentas` modo `700/600` en `specs/038-despliegue-oracle-cloudflare/plan.md`.
- [X] T010 Registrar el resultado reportado: servicios saludables y migraciones finalizadas con código 0 en `specs/038-despliegue-oracle-cloudflare/quickstart.md`.
- [X] T011 Registrar portal HTTP 200 local y por el túnel, y `/metrics` HTTP 404, en `specs/038-despliegue-oracle-cloudflare/contracts/despliegue-y-superficie-publica.md`.
- [X] T012 Registrar detención de instancia cuando no se usa, AWS Budgets y nota de que EBS persiste/consume crédito mientras la instancia está detenida en `specs/038-despliegue-oracle-cloudflare/quickstart.md`.

## Fase 2: Evidencia faltante de esta demostración

**Propósito**: completar la evidencia que no se incluyó en el estado compartido.

- [X] T013 [P] Obtener el informe de k6 de esta instancia y registrar solicitudes/s, p95, errores, duración, fecha y límites en `specs/038-despliegue-oracle-cloudflare/quickstart.md`; si no hubo prueba, dejar explícito “capacidad de esta EC2 no medida”. No reutilizar cifras de otro hardware.
- [ ] T014 Verificar desde un origen externo el cierre de los puertos no SSH y el rechazo de SSH desde una dirección no autorizada; registrar evidencia sin divulgar la dirección del administrador en `specs/038-despliegue-oracle-cloudflare/quickstart.md`.
  Pendiente justificado: requiere escanear la IP pública desde una red ajena a la del administrador, y esa IP no se guarda en el repositorio. Destino: el operador de AWS ejecuta la comprobación y la anota en `quickstart.md`.
- [X] T015 Verificar externamente `/api-docs` y Grafana además de `/metrics`, y registrar estados observados en `specs/038-despliegue-oracle-cloudflare/quickstart.md`.
- [ ] T016 Probar que el respaldo periódico se creó, validar su integridad y ensayar restauración en un entorno aislado; registrar el resultado y el destino de copia en `specs/038-despliegue-oracle-cloudflare/quickstart.md`.
  Pendiente justificado: requiere entrar por SSH a la instancia y un entorno aislado para restaurar; no se autorizó ese acceso en esta entrega. Destino: ensayo del operador antes de confiar en los respaldos, registrado en `quickstart.md`.

## Fase 3: Preparación para producción institucional

**Propósito**: cerrar diferencias entre una demostración con cuentas de prueba y operación productiva.

- [ ] T017 Crear `crear-administrador` que dé de alta una única cuenta con contraseña aleatoria y nunca ejecute sembrado demo; agregar prueba del flujo en `server/scripts/crear-administrador.js` y su suite Jest correspondiente.
  Pendiente justificado: es una función nueva de administración, fuera del alcance de “Tramitar y pagar”. Destino: spec propia antes de usar el sistema en producción institucional.
- [ ] T018 Automatizar la validación de la política de ingreso SSH, puertos cerrados y actualizaciones de seguridad del host en GitHub Actions; agregar pruebas de configuración en `tests/despliegue/seguridad-infraestructura.test.js` y extender `.github/workflows/produccion.yml`.
  Pendiente justificado: añade reglas de CI para la infraestructura, fuera del alcance de “Tramitar y pagar”. Destino: spec propia antes de usar el sistema en producción institucional.
- [ ] T019 Definir un procedimiento seguro para mover/retener respaldos y restaurarlos fuera de la instancia, sin añadir un servicio con costo no aprobado, en `deploy/` y `docs/05-documentacion-integral/README.md`.
  Pendiente justificado: la UNSCH debe definir dónde y cuánto tiempo conservar los respaldos, sin un servicio con costo no aprobado. Destino: decisión institucional y, después, `deploy/` y la documentación integral.
- [ ] T020 Evaluar el túnel con nombre y dominio propio como mejora futura; si se implementa, mantener `TUNNEL_TOKEN` solo en `deploy/.env.prod` o GitHub Secrets y actualizar contrato/pruebas en `deploy/docker-compose.prod.yml` y `tests/despliegue/tunel-publicacion.test.js`.
  Pendiente justificado: es una mejora futura que necesita un dominio propio, todavía no disponible. Destino: reabrir cuando la UNSCH asigne el dominio.
- [X] T021 Actualizar las decisiones, modelo operativo, contratos, quickstart y esta lista de tareas para reflejar el despliegue real AWS en `specs/038-despliegue-oracle-cloudflare/`.
- [X] T022 Actualizar documentación integral y matriz de trazabilidad con el estado AWS, resultados comprobados y pendientes en `docs/05-documentacion-integral/README.md` y `docs/05-documentacion-integral/matriz-trazabilidad-sdd.md`.
- [ ] T023 Ejecutar pruebas automatizadas de Docker/Compose y producción y comprobar las cinco verificaciones `[OK]` de `probar-todo.ps1` y cero pendientes de `verificar-sdd.ps1`; registrar resultados reales en `specs/038-despliegue-oracle-cloudflare/quickstart.md`.
  Pendiente justificado: `probar-todo.ps1` dio 5 [OK] y `verificar-sdd.ps1` 0 pendientes el 14/12/2026; falta construir y probar las imágenes de producción con estos cambios, para no reemplazar el entorno local en uso. Destino: workflow `produccion.yml` al abrir el Pull Request.

## Dependencias

- Fase 1 refleja el despliegue ya realizado; las tareas marcadas `[X]` se basan en los hechos reportados por el operador.
- T013–T016 no bloquean la descripción de la demostración, pero sus resultados faltantes deben registrarse antes de afirmar capacidad medida o recuperación probada.
- T017–T019 deben completarse antes de llamar a este entorno producción institucional.
- T020 es una mejora futura y no bloquea la URL temporal de demostración.
- T022–T023 son cierre de documentación y validación del repositorio.

## Paralelismo

- T013, T014, T015 y T016 pueden ejecutarse por separado; T016 requiere acceso seguro al respaldo y entorno aislado.
- T017 (alta administrativa) y T018 (validaciones de host/CI) tocan archivos diferentes y pueden avanzar en paralelo.
- T022 y la recolección de evidencia de T013–T016 pueden avanzar en paralelo una vez que los resultados estén disponibles.

## Criterios independientes

- **Demostración pública**: portal 200 local y en Quick Tunnel; `/metrics` 404; todos los contenedores sanos y migración código 0.
- **Acceso**: solo SSH desde origen individual autorizado; no se abren puertos web/DB/Redis en el Security Group.
- **Producción**: una cuenta administrador separada, verificación CI de política del host y evidencia probada de backup/restauración.
- **Capacidad**: informe de k6 de esta EC2 o declaración explícita de que su capacidad no se midió; ningún resultado de otro hardware se atribuye a la instancia.
