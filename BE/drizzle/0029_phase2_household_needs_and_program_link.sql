-- Phase 2: Add family situation & support needs to poor_households,
-- link household_supports to social_assistance_programs,
-- and hide standalone /ho-ngheo/bao-cao menu (exports merged into household management).

DO $$
DECLARE
  target_schema text;
BEGIN
  FOREACH target_schema IN ARRAY ARRAY['bandoansinhcongdong', 'gisasxh']
  LOOP
    IF to_regclass(format('%I.poor_households', target_schema)) IS NOT NULL THEN
      EXECUTE format(
        'ALTER TABLE %I.poor_households
           ADD COLUMN IF NOT EXISTS family_situation text,
           ADD COLUMN IF NOT EXISTS support_needs jsonb NOT NULL DEFAULT ''[]''::jsonb,
           ADD COLUMN IF NOT EXISTS support_need_note text',
        target_schema
      );
    END IF;

    IF to_regclass(format('%I.household_supports', target_schema)) IS NOT NULL THEN
      EXECUTE format(
        'ALTER TABLE %I.household_supports
           ADD COLUMN IF NOT EXISTS program_id uuid',
        target_schema
      );

      EXECUTE format(
        'CREATE INDEX IF NOT EXISTS idx_household_supports_program_id ON %I.household_supports (program_id)',
        target_schema
      );

      IF to_regclass(format('%I.social_assistance_programs', target_schema)) IS NOT NULL THEN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint c
          JOIN pg_namespace n ON n.oid = c.connamespace
          WHERE n.nspname = target_schema
            AND c.conname = 'household_supports_program_id_fkey'
        ) THEN
          EXECUTE format(
            'ALTER TABLE %I.household_supports
               ADD CONSTRAINT household_supports_program_id_fkey
               FOREIGN KEY (program_id)
               REFERENCES %I.social_assistance_programs(id)
               ON DELETE SET NULL',
            target_schema,
            target_schema
          );
        END IF;
      END IF;
    END IF;

    IF to_regclass(format('%I.features', target_schema)) IS NOT NULL THEN
      EXECUTE format(
        'UPDATE %I.features SET enabled = false WHERE path = ''/ho-ngheo/bao-cao''',
        target_schema
      );
    END IF;
  END LOOP;
END $$;
