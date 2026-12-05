ALTER TYPE "Rol" ADD VALUE IF NOT EXISTS 'tesoreria';
CREATE TYPE "ModalidadPago" AS ENUM ('yape', 'plin', 'transferencia_bancaria', 'caja_unsch');
CREATE TYPE "EstadoPago" AS ENUM ('pendiente_pago', 'pendiente_validacion', 'en_revision', 'aprobado', 'observado', 'rechazado', 'anulado', 'reembolsado');
ALTER TABLE "configuraciones_tramite" ADD COLUMN "monto" DECIMAL(12,2);
ALTER TABLE "configuraciones_tramite" ADD CONSTRAINT "configuraciones_tramite_monto_positivo" CHECK ("monto" IS NULL OR "monto" > 0);
CREATE TABLE "pagos" (
  "id" SERIAL PRIMARY KEY, "solicitudId" INTEGER NOT NULL REFERENCES "solicitudes"("id"),
  "monto" DECIMAL(12,2) NOT NULL CHECK ("monto" > 0), "modalidad" "ModalidadPago",
  "numeroOperacion" TEXT, "estado" "EstadoPago" NOT NULL DEFAULT 'pendiente_pago',
  "comprobanteRuta" TEXT, "comprobanteNombre" TEXT, "comprobanteMimeType" TEXT, "comprobanteBytes" INTEGER,
  "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "actualizadoEn" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "pagos_modalidad_numeroOperacion_key" ON "pagos"("modalidad", "numeroOperacion") WHERE "numeroOperacion" IS NOT NULL;
CREATE INDEX "pagos_solicitudId_creadoEn_idx" ON "pagos"("solicitudId", "creadoEn");
CREATE UNIQUE INDEX "pagos_intento_vigente_por_solicitud" ON "pagos"("solicitudId") WHERE "estado" IN ('pendiente_pago','pendiente_validacion','en_revision','observado','aprobado');
CREATE TABLE "historial_pagos" (
  "id" SERIAL PRIMARY KEY, "pagoId" INTEGER NOT NULL REFERENCES "pagos"("id"), "responsableId" INTEGER NOT NULL REFERENCES "usuarios"("id"),
  "estadoAntes" "EstadoPago", "estadoDespues" "EstadoPago" NOT NULL, "motivo" TEXT, "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "historial_pagos_pagoId_creadoEn_idx" ON "historial_pagos"("pagoId", "creadoEn");
CREATE TABLE "configuraciones_medios_pago" (
  "id" SERIAL PRIMARY KEY, "modalidad" "ModalidadPago" NOT NULL UNIQUE, "habilitado" BOOLEAN NOT NULL DEFAULT FALSE,
  "titular" VARCHAR(160), "telefono" VARCHAR(32), "alias" VARCHAR(120), "banco" VARCHAR(120), "numeroCuenta" VARCHAR(80), "cci" VARCHAR(40), "qrRuta" TEXT, "instrucciones" VARCHAR(2000),
  "actualizadoPorId" INTEGER NOT NULL REFERENCES "usuarios"("id"), "actualizadoEn" TIMESTAMP(3) NOT NULL
);
