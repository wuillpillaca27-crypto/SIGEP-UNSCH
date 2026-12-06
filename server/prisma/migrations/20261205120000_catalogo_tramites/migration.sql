ALTER TYPE "TipoTramite" ADD VALUE 'constancia';
ALTER TYPE "TipoTramite" ADD VALUE 'certificado';
ALTER TYPE "TipoTramite" ADD VALUE 'duplicado';
ALTER TYPE "TipoTramite" ADD VALUE 'otro';

ALTER TABLE "configuraciones_tramite"
  ADD COLUMN "id" SERIAL,
  ADD COLUMN "nombre" TEXT,
  ADD COLUMN "descripcion" TEXT;

UPDATE "configuraciones_tramite"
SET "nombre" = CASE "tipoTramite"::TEXT
  WHEN 'grado_maestro' THEN 'Grado de Maestro'
  WHEN 'grado_doctor' THEN 'Grado de Doctor'
  WHEN 'titulo_segunda_especialidad' THEN 'Título de Segunda Especialidad'
  WHEN 'certificado_diplomado' THEN 'Certificado de Diplomado'
  WHEN 'certificacion_modulos' THEN 'Certificación por Módulos'
  ELSE "tipoTramite"::TEXT
END;

ALTER TABLE "configuraciones_tramite"
  ALTER COLUMN "nombre" SET NOT NULL,
  DROP CONSTRAINT "configuraciones_tramite_pkey",
  ADD CONSTRAINT "configuraciones_tramite_pkey" PRIMARY KEY ("id"),
  ADD CONSTRAINT "configuraciones_tramite_id_programaId_tipoTramite_key" UNIQUE ("id", "programaId", "tipoTramite");

ALTER TABLE "plantillas_requisito" ADD COLUMN "configuracionTramiteId" INTEGER;
UPDATE "plantillas_requisito" AS requisito
SET "configuracionTramiteId" = configuracion."id"
FROM "configuraciones_tramite" AS configuracion
WHERE configuracion."programaId" = requisito."programaId"
  AND configuracion."tipoTramite" = requisito."tipoTramite";

ALTER TABLE "plantillas_requisito"
  ADD CONSTRAINT "plantillas_requisito_configuracionTramiteId_programaId_tipoTramite_fkey"
  FOREIGN KEY ("configuracionTramiteId", "programaId", "tipoTramite")
  REFERENCES "configuraciones_tramite"("id", "programaId", "tipoTramite")
  ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "plantillas_requisito_configuracionTramiteId_idx"
  ON "plantillas_requisito"("configuracionTramiteId");

ALTER TABLE "solicitudes" ADD COLUMN "configuracionTramiteId" INTEGER;
UPDATE "solicitudes" AS solicitud
SET "configuracionTramiteId" = configuracion."id"
FROM "configuraciones_tramite" AS configuracion
WHERE configuracion."programaId" = solicitud."programaId"
  AND configuracion."tipoTramite" = solicitud."tipoTramite";

ALTER TABLE "solicitudes"
  ADD CONSTRAINT "solicitudes_configuracionTramiteId_programaId_tipoTramite_fkey"
  FOREIGN KEY ("configuracionTramiteId", "programaId", "tipoTramite")
  REFERENCES "configuraciones_tramite"("id", "programaId", "tipoTramite")
  ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "solicitudes_configuracionTramiteId_idx"
  ON "solicitudes"("configuracionTramiteId");
