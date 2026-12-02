-- Spec 031: índices de las consultas del recorrido de capacidad (listado de solicitudes y su detalle).
-- Solo crea índices; no modifica datos. Justificación con EXPLAIN ANALYZE en specs/031-escalabilidad-capacidad/informe.md.

-- CreateIndex
CREATE INDEX "solicitudes_usuarioId_actualizadoEn_idx" ON "solicitudes"("usuarioId", "actualizadoEn");

-- CreateIndex
CREATE INDEX "validaciones_requisito_solicitudId_idx" ON "validaciones_requisito"("solicitudId");

-- CreateIndex
CREATE INDEX "documentos_solicitud_solicitudId_idx" ON "documentos_solicitud"("solicitudId");

-- CreateIndex
CREATE INDEX "historial_estados_solicitudId_idx" ON "historial_estados"("solicitudId");
