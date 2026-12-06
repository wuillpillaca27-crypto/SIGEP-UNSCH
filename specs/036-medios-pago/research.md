# Research: Módulo de Medios de Pago de SIGEP-UNSCH

## R1 — Importe oficial estructurado

- **Decision**: Agregar `ConfiguracionTramite.monto Decimal?` (`DECIMAL(12,2)`) como importe cobrable. Null significa que el trámite no requiere pago; un valor debe ser positivo. `costos String?` continúa como descripción normativa, no como monto. Pago toma snapshot del valor al crearse; el servidor ignora montos del cliente.
- **Rationale**: `costos` es texto libre de hasta 2,000 caracteres (`server/prisma/schema.prisma`, `server/src/administracion.js`); no identifica un único importe verificable. La columna aditiva preserva registros existentes y queda nula hasta que se configure un importe oficial.
- **Alternatives considered**: Parsear texto libre (ambiguo); aceptar monto del cliente (inseguro); convertir costos existentes (puede fabricar valores). Descartadas.

## R2 — Rol Tesorería

- **Decision**: Añadir `tesoreria` al enum `Rol` con migración. Proteger panel y rutas por rol. Un tesorero no puede validar pagos de su propia solicitud. Solo administrador modifica la configuración de medios; Tesorería/estudiante solo consultan.
- **Rationale**: Es decisión explícita del responsable. `puedeAprobar` corresponde a autorizaciones académicas, no a identificar al validador financiero. El layout `/admin` actual restringe a administrador/operador, por lo que se necesita navegación y autorización acotadas.
- **Alternatives considered**: Reutilizar `puedeAprobar` o conceder acceso administrativo general a Tesorería. Descartadas.

## R3 — Solicitud y ciclo del pago

- **Decision**: Relación uno-a-muchos entre Solicitud y Pago para conservar intentos rechazados. Crear pago `pendiente_pago`; cuando el estudiante envía operación/comprobante, pasa a `pendiente_validacion`; Tesorería inicia revisión (`en_revision`) y aprueba/observa/rechaza. Observado se corrige en el mismo Pago; rechazado es terminal y requiere otro intento. Solo un pago aprobado permite presentar una solicitud cuyo monto esté configurado.
- **Rationale**: La solicitud actual permanece en borrador hasta `POST /api/solicitudes/:id/presentar`, que ya realiza historial, auditoría y notificación en transacción. La compuerta allí conserva el flujo de trámites sin pago.
- **Alternatives considered**: Sobrescribir el intento rechazado (pierde evidencia); permitir presentar antes de pagar (contradice FR-016). Descartadas.

## R4 — Comprobantes

- **Decision**: Reusar `SIGEP_UPLOAD_DIR`, patrón de nombre UUID, permisos de archivo, descarga autenticada/no-store y control de titularidad de `server/src/solicitudes.js`. Validar contenido PDF/JPEG/PNG hasta 10 MB. Recibir el comprobante como cuerpo binario directo con MIME permitido y límite Express raw; guardar metadatos en Pago; no registrar recibos como requisitos académicos ni agregar parser/dependencia.
- **Rationale**: Los adjuntos actuales son privados pero su validador académico solo admite PDF. La validación nueva debe permanecer aislada para no ampliar formatos de documentos no relacionados.
- **Alternatives considered**: Servir el volumen públicamente, mezclar comprobantes con requisitos académicos o crear otro volumen. Descartadas.

## R5 — Auditoría compatible

- **Decision**: Actualizar Pago e insertar HistorialPago, Notificacion y Auditoria en una misma transacción. Para auditoría usar `entidad="pago"`, `entidadId=solicitudId` y guardar `pagoId`/transición en detalles, preservando FK actual de Auditoria a Solicitud. No incluir DNI, operación, archivo ni ruta.
- **Rationale**: Usar el ID de Pago en `Auditoria.entidadId` violaría su relación actual con Solicitud. La utilidad `crearNotificacion` existente admite el cliente transaccional.
- **Alternatives considered**: Cambiar la FK global o emitir registros fuera de transacción. Descartadas por impacto transversal y riesgo de inconsistencias.

## R6 — Configuración institucional

- **Decision**: Un registro único por modalidad; administrador edita y estudiante/Tesorería consultan. Disponibilidad requiere activación y campos oficiales completos; los demás se devuelven como “no disponible”. No se invocan ni simulan billeteras o bancos.
- **Rationale**: Evita datos inventados, privilegios excesivos e integraciones externas no aprobadas.
- **Alternatives considered**: Datos demo visibles o confirmación bancaria simulada. Descartadas explícitamente.

## R7 — Observabilidad y capacidad

- **Decision**: Reutilizar el middleware global actual. Logs y métricas solo usan patrón de ruta, método y estado; no incluir datos personales. Validar endpoints de lectura/transición con el perfil de capacidad existente; la transferencia de archivo queda fuera del p95.
- **Rationale**: `server/src/middleware/observabilidad.js` ya produce métricas HTTP y logs JSON sin IDs concretos de URL. Spec 031 establece objetivo compartido p95 <500 ms, errores <1%; la meta de 220 recorridos/s sigue propuesta y no cubre documentos.
- **Alternatives considered**: Etiquetas con DNI/operación o declarar una capacidad nueva no medida. Descartadas.

## R8 — Contrato, CI y dependencias

- **Decision**: Mantener OpenAPI como contrato, verificar colección con `node tests/postman/generar-coleccion.js --check`, reutilizar Jest/cobertura y CI existentes; no instalar paquetes.
- **Rationale**: Los scripts del servidor y cliente ya ejecutan Jest con cobertura; el servidor ya expone `test:api:coleccion:check` y CI ejecuta ambas suites.
- **Alternatives considered**: Añadir proveedor o paquete externo de pago/verificación. No es necesario para la aceptación.

## R9 — Datos de prueba

- **Decision**: Fixtures sintéticos claramente rotulados. No backfill de montos, teléfonos, cuentas, CCI o QR. Los datos oficiales ausentes quedan listados como pendientes institucionales.
- **Rationale**: La constitución exige fuentes aprobadas y distinción de datos de demostración.
