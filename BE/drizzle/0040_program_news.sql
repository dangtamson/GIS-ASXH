-- News & Implementation Photo Gallery for Social Assistance Fundraising Programs
-- Allows officers to publish progress updates, activity news, and multiple attached photos per program.

CREATE TABLE IF NOT EXISTS "bandoansinhcongdong"."social_assistance_program_news" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "workspace_id" uuid NOT NULL REFERENCES "bandoansinhcongdong"."workspaces"("uuid") ON DELETE CASCADE,
    "program_id" uuid NOT NULL REFERENCES "bandoansinhcongdong"."social_assistance_programs"("id") ON DELETE CASCADE,
    "title" varchar(255) NOT NULL,
    "summary" text,
    "content" text NOT NULL,
    "published_date" date NOT NULL DEFAULT CURRENT_DATE,
    "location_text" varchar(255),
    "status" varchar(24) NOT NULL DEFAULT 'PUBLISHED' CHECK ("status" IN ('DRAFT', 'PUBLISHED')),
    "is_pinned" boolean NOT NULL DEFAULT false,
    "created_by" uuid REFERENCES "bandoansinhcongdong"."accounts"("uuid") ON DELETE SET NULL,
    "updated_by" uuid REFERENCES "bandoansinhcongdong"."accounts"("uuid") ON DELETE SET NULL,
    "created_at" timestamptz(6) DEFAULT now(),
    "updated_at" timestamptz(6) DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idx_sa_program_news_workspace_program"
    ON "bandoansinhcongdong"."social_assistance_program_news" ("workspace_id", "program_id");

CREATE INDEX IF NOT EXISTS "idx_sa_program_news_workspace_status_date"
    ON "bandoansinhcongdong"."social_assistance_program_news" ("workspace_id", "status", "published_date" DESC);
