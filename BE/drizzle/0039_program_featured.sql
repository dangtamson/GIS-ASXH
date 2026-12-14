ALTER TABLE "bandoansinhcongdong"."social_assistance_programs"
    ADD COLUMN IF NOT EXISTS "is_featured" boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "idx_social_assistance_programs_workspace_featured"
    ON "bandoansinhcongdong"."social_assistance_programs" ("workspace_id", "is_featured", "status");
