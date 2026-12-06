# Contrato funcional de API — Medios de Pago

Contrato lógico para incorporar a OpenAPI. Todas las operaciones requieren sesión institucional. Respuestas nunca exponen rutas físicas.

## Permisos

| Operación | Estudiante titular | Tesorería | Administrador | Operador/docente |
|---|---:|---:|---:|---:|
| Consultar modalidades | Sí | Sí | Sí | No |
| Crear/enviar/reenviar pago | Sí | No | No | No |
| Buscar pagos | No | Sí | No | No |
| Descargar comprobante | Sí, propio | Sí, excepto solicitud propia | No | No |
| Decidir pago | No | Sí, excepto solicitud propia | No en v1 | No |
| Leer config. de medios | Sí | Sí | Sí | No |
| Crear/editar config. de medios | No | No | Sí | No |

## Rutas

### Medios institucionales

- `GET /api/pagos/medios`: enumera Yape, Plin, transferencia y caja, marca disponibilidad y devuelve datos oficiales/instrucciones; no configurados aparecen como no disponibles.
- `GET /api/pagos/medios/{modalidad}/qr`: entrega QR configurado sin exponer ruta, a estudiante autenticado, Tesorería o administrador.
- `GET /api/pagos/configuracion-medios`: administrador; lectura permitida a Tesorería.
- `PUT /api/pagos/configuracion-medios/{modalidad}`: solo administrador; valida campos requeridos por modalidad, guarda actor y fecha.

### Pagos del estudiante

- `GET /api/solicitudes/{solicitudId}/pagos`: solo dueño; devuelve intentos, monto, modalidad, número de operación, estado, motivo y fechas, sin ruta física.
- `POST /api/solicitudes/{solicitudId}/pagos`: crea `pendiente_pago`; body `{}` (no acepta monto ni propietario); toma monto oficial vigente y exige solicitud en borrador.
- `PATCH /api/pagos/{pagoId}/operacion`: JSON `{ "modalidad": "yape|plin|transferencia_bancaria|caja_unsch", "numeroOperacion": "..." }`, 1–100 caracteres. Solo para `pendiente_pago` u `observado`, por el estudiante titular. Operación duplicada por modalidad devuelve conflicto.
- `PUT /api/pagos/{pagoId}/comprobante`: cuerpo binario directo, `Content-Type` PDF/JPEG/PNG, máximo 10 MB. Solo para `pendiente_pago` u `observado`, por el titular; verifica firma y contenido. Cuando ya están operación y comprobante válidos, mueve a `pendiente_validacion`. Observado conserva el mismo Pago.
- `GET /api/pagos/{pagoId}/comprobante`: sirve archivo con `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`; titular o Tesorería no titular. Ruta privada nunca sale en JSON.

### Tesorería

- `GET /api/tesoreria/pagos?buscar=&estado=&modalidad=&desde=&hasta=&pagina=&limite=`: rol tesoreria; búsqueda por DNI, estudiante, trámite u operación; filtros, orden estable y paginación. Respuesta `{datos,pagina,limite,total}`.
- `GET /api/tesoreria/pagos/{pagoId}`: rol tesoreria, salvo si es titular de la solicitud; devuelve detalle, motivos e historial ordenado del pago y datos del expediente necesarios para revisión.
- `PATCH /api/tesoreria/pagos/{pagoId}/estado`: body `{ "estado": "en_revision|aprobado|observado|rechazado|anulado|reembolsado", "motivo": "..." }`. Valida rol, titularidad, transición y motivo. Cambio, historial, aviso y auditoría atómicos. No acepta monto, modalidad, operación ni archivo.
- `GET /api/tesoreria/pagos/reporte?desde=&hasta=&estado=`: conteos y montos por periodo/estado; sin DNI ni datos de comprobante.

### Integración de solicitud

- `POST /api/solicitudes/{solicitudId}/presentar`: contrato vigente. Si monto está configurado requiere pago aprobado; de lo contrario conserva flujo actual. Si no se aprobó, responde 409 `PAGO_NO_APROBADO`.

## Errores

- `400`: campos inválidos o firma/contenido no permitido.
- `401`: sesión ausente/inválida (formato actual).
- `403`: rol insuficiente, pago ajeno o autovalidación.
- `404`: solicitud/pago/archivo no visible para el actor.
- `409`: transición inválida, operación duplicada o presentación sin pago aprobado.
- `413`: archivo mayor a 10 MB.
- `422`: falta monto oficial o medio disponible.
- `503`: PostgreSQL no disponible (manejo global).

## OpenAPI y colección

Incorporar rutas, schemas, errores, multipart y respuestas en `server/openapi.json`; verificar colección con `node tests/postman/generar-coleccion.js --check`.
