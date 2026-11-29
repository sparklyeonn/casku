-- Solo metadatos de revisiones explícitas. No altera fichas, evaluaciones, consentimientos ni correos.
CREATE TABLE "GestionIncidencia" (
 clave TEXT PRIMARY KEY, "eventoId" UUID NOT NULL REFERENCES "Evento"(id) ON DELETE RESTRICT,
 entidad TEXT NOT NULL CHECK(entidad IN ('INSCRIPCION','EVALUACION','CORREO')), "entidadId" TEXT NOT NULL, codigo TEXT NOT NULL,
 estado TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK(estado IN ('PENDIENTE','EN_REVISION','CERRADO')),
 revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0), huella TEXT NOT NULL,
 "responsableId" TEXT, "responsableNombre" TEXT, "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "GestionIncidencia_eventoId_estado_idx" ON "GestionIncidencia"("eventoId",estado);
CREATE TABLE "CambioIncidencia" (
 id UUID PRIMARY KEY, clave TEXT NOT NULL REFERENCES "GestionIncidencia"(clave) ON DELETE RESTRICT,
 revision INTEGER NOT NULL, "actorId" TEXT NOT NULL, "actorNombre" TEXT NOT NULL, "perfilActor" TEXT NOT NULL,
 accion TEXT NOT NULL CHECK(accion IN ('REVISAR','CERRAR','REABRIR')), motivo TEXT NOT NULL, huella TEXT NOT NULL,
 anterior TEXT NOT NULL, nueva TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(clave,revision)
);
CREATE FUNCTION conservar_revision_incidencia() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN RAISE EXCEPTION 'El historial de incidencias es inmutable'; END $$;
CREATE TRIGGER "CambioIncidencia_inmutable" BEFORE UPDATE OR DELETE ON "CambioIncidencia"
 FOR EACH ROW EXECUTE FUNCTION conservar_revision_incidencia();
