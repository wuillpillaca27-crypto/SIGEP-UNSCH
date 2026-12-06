# Contrato API del catálogo

Todas las operaciones usan la autenticación institucional. El servidor valida titularidad y elegibilidad y no revela opciones de otros usuarios.

## `GET /api/solicitudes/catalogo`

Lista configuraciones habilitadas para las matrículas elegibles del usuario autenticado.

Respuesta `200` (forma ilustrativa):

```json
{
  "datos": [{
    "configuracionTramiteId": 12,
    "programa": { "id": 4, "nombre": "Programa" },
    "tipoTramite": "grado_maestro",
    "nombre": "Nombre institucional",
    "descripcion": "Descripción publicada",
    "requisitos": [{ "id": 18, "nombre": "Requisito", "descripcion": "Detalle", "obligatorio": true }],
    "plazo": "Plazo publicado",
    "monto": 125.00,
    "sinCosto": false,
    "matriculaId": 23
  }]
}
```

Cuando `monto` es nulo, devolver `sinCosto: true`. Búsqueda por nombre y filtro por tipo son filtros de presentación; nunca sustituyen autorización. Campos no publicados no se infieren.

## `POST /api/solicitudes`

Extiende el contrato actual con `configuracionTramiteId` y matrícula/selección necesaria. El servidor confirma asociación usuario-matrícula-programa, publicación, requisitos y configuración. Crea o retoma el expediente vinculado a esa configuración. No acepta monto autoritativo. Una opción sin monto sigue el flujo existente sin pago.

## Integración con pagos 036

Reutilizar `GET /api/pagos/medios`, `GET /api/solicitudes/{solicitudId}/pagos/configuracion`, `POST /api/solicitudes/{solicitudId}/pagos`, `PATCH /api/pagos/{pagoId}/operacion`, `PUT /api/pagos/{pagoId}/comprobante` y `GET /api/pagos/{pagoId}/comprobante`. Las respuestas de pago nunca exponen rutas físicas. El servidor conserva sus reglas de monto, validación de contenido, permisos y compuerta de presentación.

## Errores

`401` sesión inválida; `403`/`404` recurso no autorizado según patrón actual; `409` cambio de elegibilidad/configuración incompatible; `422` datos o configuración sin requisitos válidos. Errores de pago mantienen el contrato de spec 036.

Al implementar, sincronizar `server/openapi.json` y Postman cuando se añadan/cambien rutas o campos.
