-- Dynamic Support Targets for Social Assistance Fundraising Programs
-- Supports any dynamically defined target type (e.g., Cầu dân sinh, Nhà Đại đoàn kết, Điểm trường, Hộ khó khăn...),
-- geographic coordinates, photos (via files table + optional image_url), dynamic custom_fields JSONB, and bulk Excel import.

DO $$
DECLARE
  target_schema text;
BEGIN
  FOREACH target_schema IN ARRAY ARRAY['bandoansinhcongdong', 'gisasxh']
  LOOP
    IF to_regclass(format('%I.social_assistance_programs', target_schema)) IS NOT NULL THEN
      EXECUTE format(
        'CREATE TABLE IF NOT EXISTS %I.social_assistance_program_targets (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          workspace_id uuid NOT NULL REFERENCES %I.workspaces(uuid) ON DELETE CASCADE,
          program_id uuid NOT NULL REFERENCES %I.social_assistance_programs(id) ON DELETE CASCADE,
          name varchar(255) NOT NULL,
          target_type varchar(120) NOT NULL DEFAULT ''Đối tượng hỗ trợ'',
          ward_code varchar(32),
          ward_name varchar(150),
          address text,
          latitude double precision,
          longitude double precision,
          estimated_budget numeric(18, 2),
          raised_amount numeric(18, 2) NOT NULL DEFAULT 0,
          quantity_label varchar(150),
          description text,
          image_url text,
          custom_fields jsonb NOT NULL DEFAULT ''{}''::jsonb,
          status varchar(32) NOT NULL DEFAULT ''NEEDING_SUPPORT'' CHECK (status IN (''NEEDING_SUPPORT'', ''IN_PROGRESS'', ''COMPLETED'')),
          sort_order integer NOT NULL DEFAULT 0,
          created_by uuid REFERENCES %I.accounts(uuid) ON DELETE SET NULL,
          updated_by uuid REFERENCES %I.accounts(uuid) ON DELETE SET NULL,
          created_at timestamptz(6) DEFAULT now(),
          updated_at timestamptz(6) DEFAULT now()
        )',
        target_schema, target_schema, target_schema, target_schema, target_schema
      );

      EXECUTE format(
        'CREATE INDEX IF NOT EXISTS idx_sa_program_targets_workspace_program ON %I.social_assistance_program_targets(workspace_id, program_id)',
        target_schema
      );

      EXECUTE format(
        'CREATE INDEX IF NOT EXISTS idx_sa_program_targets_workspace_type ON %I.social_assistance_program_targets(workspace_id, target_type)',
        target_schema
      );

      EXECUTE format(
        'CREATE INDEX IF NOT EXISTS idx_sa_program_targets_workspace_ward ON %I.social_assistance_program_targets(workspace_id, ward_code)',
        target_schema
      );

      EXECUTE format(
        'CREATE INDEX IF NOT EXISTS idx_sa_program_targets_workspace_status ON %I.social_assistance_program_targets(workspace_id, status)',
        target_schema
      );
    END IF;
  END LOOP;
END $$;
