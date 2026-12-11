# Guía de validación: TRAMITAR Y PAGAR

**Estado**: integración local de 037 completada y verificada; Jest de cliente/servidor y build pasan.

## Preparación

- Usar entorno local con datos sintéticos; no editar datos de producción.
- Configurar una cuenta estudiante elegible, otra con cada condición de bloqueo y otra con varias matrículas mixtas.
- Confirmar que montos y datos de medios usados para la prueba son fixtures identificados como no oficiales.
- 039 no añade migración; la integración de catálogo 037 sí requiere `20261205120000_catalogo_tramites`, después de `20261205000000_medios_pago`, si aún no están aplicadas.

## Recorridos a verificar

1. Abrir Mis Trámites mientras el resumen carga y cuando falla; el CTA debe permanecer disponible.
2. Activar «TRAMITAR Y PAGAR» desde menú, inicio o panel y confirmar que abre `/tramitar-y-pagar` sin crear una solicitud hasta elegir una opción.
3. Probar `sin_matricula`, `programa_inactivo`, `matricula_no_habilitada`, `tramite_deshabilitado`, `plantilla_no_publicada`, `sin_requisitos_activos` y el motivo general de opciones vacías; cada caso debe explicar la acción recomendada.
4. Probar varias matrículas donde al menos una es elegible; la opción válida debe seguir seleccionable y las otras explicar su motivo.
5. Probar sesión vencida, falta de red y error del servidor; deben ofrecer recuperación sin afirmar inelegibilidad.
6. Continuar un borrador existente, cargar requisito y comprobante, y comprobar estados de pago pendiente, observado, reenviado y aprobado con Tesorería.
7. Comprobar que el monto viene del servidor; solo la aprobación manual habilita presentar trámites con pago y los trámites sin monto siguen su comportamiento anterior.
8. Verificar que usuarios no titulares no pueden consultar ni descargar archivos del pago.

## Evidencia de verificación local

- La suite PostgreSQL usa `localhost` y la base `sigep_test`; crea un esquema `jest_*` temporal con migraciones y lo elimina al terminar. No se conectó a la base local de desarrollo `sigep` ni a producción. Las pruebas usan cuentas, montos y comprobantes sintéticos.
- Cliente: `cd client; npm.cmd test -- --runInBand` — **30 suites, 122 pruebas aprobadas**, cobertura generada.
- Servidor: `cd server; npm.cmd test -- --runInBand` — **35 suites, 229 pruebas aprobadas y 1 omitida**, cobertura generada.
- Recorrido integrado: `cd server; npm.cmd test -- --runInBand src/pagos-presentacion.test.js` — **4 pruebas aprobadas**. El caso completo recorrió requisito, registro de monto del servidor, comprobante, revisión y observación de Tesorería, corrección y reenvío del mismo pago, aprobación manual y presentación. También comprobó que un pago observado bloquea presentar.
- Usuario no habilitado: los casos de matrícula suspendida/sin habilitación y sin matrícula confirman motivo visible, CTA de ayuda y ausencia de opción de trámite no autorizada.
- Error de consulta: la prueba fuerza un fallo de opciones, comprueba `role=alert`, pulsa «Reintentar conexión» y confirma recuperación; el error no se presenta como inelegibilidad.
- CTA: la prueba de panel confirma destino `/tramitar-y-pagar`, una sola acción en el panel y disponibilidad aunque falle la carga del resumen. Las consultas usan roles y etiquetas accesibles.
- Servidor reporta además `Failed to collect coverage from server/src/index.js`: el colector intenta parsear un `return` de nivel superior (línea 12). Jest aun así terminó con código 0, y las 33 suites pasaron.
- Build: `cd client; npm.cmd run build` — **completado**, TypeScript pasó y se generaron 53 rutas, incluida `/tramitar-y-pagar`. Next mostró el aviso de lockfiles múltiples.
- Tras integrar 037 se regeneró Prisma Client con `cd server; npm.cmd run db:generate`; las pruebas finales se ejecutaron con ese cliente generado desde el esquema integrado.
- No se hizo una inspección manual con lector de pantalla ni medición de contraste; la comprobación accesible automatizada valida roles, etiquetas y destino del CTA.

## Plan de despliegue futuro (no ejecutado)

La rama local de integración es `039-tramitar-pagar-037`, creada desde `038-despliegue`. Al punto de integración, la base tenía cinco commits delante de `origin/038-despliegue`; el commit de 039 (`44fde7f83`) y el cherry-pick 037 (`be99b4933`) elevan a siete los commits que se enviarían si el remoto no avanzó. Confirmar rama destino y revisar los diffs antes de cualquier publicación. Los cambios pendientes de Spec 038 siguen en el árbol y no se incluyeron en el cherry-pick.

Commits del baseline de despliegue pendientes detectados:

1. `ab9df41e7` — Merge remote-tracking branch `origin/main` into `038-despliegue`.
2. `00125d7e1` — Merge pull request #18 from `wuillpillaca27-crypto/036-medios-de-pago`.
3. `cfdd598e5` — `feat(036): módulo de medios de pago con Tesorería, pruebas y documentación`.
4. `c3d75afcf` — `fix(036): quitar BOM de la migración de medios de pago`.
5. `0e288aba1` — `wip(036): avance parcial de implement de medios de pago (Codex)`.

Se agregan al baseline `44fde7f83` (`feat(039): publicar acceso tramitar y pagar`) y `be99b4933` (cherry-pick local de `094cc80b9`, catálogo pagable de 037). No se hizo push.

### Migraciones

- Este feature 039 no cambia el esquema y no agrega migración.
- El cambio previo de pagos agrega `server/prisma/migrations/20261205000000_medios_pago`. La versión desplegada debe ejecutar `prisma migrate deploy` mediante el servicio `migraciones` de Compose. Verificar primero el historial aplicado en la base destino y revisar la migración contra una copia restaurada; no usar `db push`, reset ni borrado.
- El commit `094cc80b9` agrega `server/prisma/migrations/20261205120000_catalogo_tramites`, posterior a la migración de pagos. Añade los tipos de trámite `constancia`, `certificado`, `duplicado` y `otro`; cambia la clave primaria de `configuraciones_tramite` a un `id` serial, conserva unicidad por id/programa/tipo y agrega/backfillea `configuracionTramiteId` y sus claves foráneas en requisitos y solicitudes. Aplicar en ese orden mediante `prisma migrate deploy` después de validar el respaldo restaurado.
- El commit añade `GET /api/solicitudes/catalogo`, soporta `configuracionTramiteId` al crear solicitudes y actualiza administración/OpenAPI. No cambia `deploy/nginx/nginx.conf`; las rutas quedan bajo el proxy API existente.
- Si la migración 036 todavía no está aplicada, requerir una ventana aprobada y respaldo verificado. No ejecutar nada contra producción como parte de esta implementación local.

### Respaldo antes de la ventana

1. Detener o poner en mantenimiento las escrituras y tomar un respaldo consistente con `pg_dump -Fc` de PostgreSQL.
2. Respaldar también el volumen `documentos` de `SIGEP_UPLOAD_DIR`; conservar juntos dump, archivos y manifiesto de fecha/checksums en almacenamiento protegido independiente del host.
3. Comprobar el dump con `pg_restore --list`, verificar checksums y ensayar restauración en una base aislada antes de autorizar la ventana. No incluir secretos o comprobantes en Git.

### Variables y ejecución

No se introduce variable nueva por 039. El Compose actual necesita `POSTGRES_PASSWORD`, `SIGEP_JWT_SECRET` y `SIGEP_ORIGEN_PUBLICO`. Revisar además los valores de operación configurables: `SIGEP_API_REPLICAS`, `SIGEP_API_PROCESOS`, `SIGEP_DB_POOL`, `SIGEP_PGBOUNCER_POOL`, `SIGEP_PGBOUNCER_MAX_CLIENTES`, `SIGEP_CACHE_TTL`, `SIGEP_CACHE_SESION_TTL`, `SIGEP_PUERTO_HTTP` y `SIGEP_RESPALDO_CADA_SEGUNDOS`. Mantener `.env.prod` con permisos restrictivos, no imprimirlo y no versionarlo. La imagen del cliente usa el argumento interno `SIGEP_API_URL`.

Tras respaldo y aprobación institucional: desplegar los cinco commits revisados, construir API y cliente, aplicar migraciones versionadas con Compose, esperar salud de servicios y verificar login, CTA, elegibilidad, carga privada del comprobante y revisión de Tesorería con una cuenta de prueba. Confirmar la aplicación de migración y conservar logs sin datos personales.

### Volver atrás

- Si falla la aplicación o la verificación, detener el rollout y regresar API/cliente a la imagen o SHA anterior conocido; preservar el volumen de documentos y la base actual.
- No revertir una migración aditiva mediante borrado ni ejecutar `migrate reset`. Si el código anterior es compatible, mantener la migración aplicada. Para pérdida o corrupción de datos, restaurar dump y volumen de documentos como una pareja consistente en instancia aislada, verificar y luego programar la recuperación aprobada; la restauración productiva requiere aprobación y ventana explícitas.
- La reversión de código no recupera archivos de documentos eliminados ni deshace acciones financieras. Conservar el respaldo previo y los registros de pagos para reconciliación.

Este procedimiento no autoriza push, despliegue ni acceso a la base de producción; requiere una aprobación operativa posterior.

## Integración 037 y verificación actual

- Se conservan el acceso «TRAMITAR Y PAGAR» del menú público, el botón del inicio y `/tramitar-y-pagar`. El panel ahora enlaza al mismo catálogo; retiré el enlace redundante a «Nueva solicitud» del panel y del submenú para evitar duplicar el acceso. Los botones por opción crean la solicitud con la configuración del catálogo y derivan a `/mis-tramites/pagos?solicitudId=…` o a solicitudes para trámites sin costo. El pago reutiliza `MediosPago` y los endpoints actuales.
- `npm.cmd run db:generate` en `server/` regeneró el cliente Prisma local después de integrar el nuevo esquema.
- Cliente: `npm.cmd test -- --runInBand` — **30 suites, 120 pruebas aprobadas**. Pruebas enfocadas de panel, pagos y catálogo: **3 suites, 8 pruebas aprobadas**.
- Servidor: `npm.cmd test -- --runInBand` — **35 suites, 229 pruebas aprobadas y 1 omitida**; los fixtures aplicaron las migraciones en esquemas temporales de `localhost/sigep_test`.
- Build: `npm.cmd run build` — **completado**; TypeScript y 53 páginas se generaron, incluida `/tramitar-y-pagar`. Next mostró únicamente el aviso existente por múltiples lockfiles.
- El primer intento de servidor/build usó un Prisma Client generado antes del esquema 037 y falló por incompatibilidad de tipos; después de `db:generate`, las pruebas y build finales pasaron.
- Nginx no cambió; la API sigue pasando por el proxy existente. No hubo push, despliegue ni acceso a producción.
