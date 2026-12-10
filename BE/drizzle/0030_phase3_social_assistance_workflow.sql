-- Phase 3: Add assignment columns to social_assistance_requests,
-- add donor_address to social_assistance_pledges,
-- and disable standalone /an-sinh/dieu-phoi menu (consolidated into /an-sinh/phan-bo).

DO $$
DECLARE
  target_schema text;
BEGIN
  FOREACH target_schema IN ARRAY ARRAY['bandoansinhcongdong', 'gisasxh']
  LOOP
    IF to_regclass(format('%I.social_assistance_requests', target_schema)) IS NOT NULL THEN
      EXECUTE format(
        'ALTER TABLE %I.social_assistance_requests
           ADD COLUMN IF NOT EXISTS assigned_ward_code varchar(20),
           ADD COLUMN IF NOT EXISTS assigned_organization_id uuid,
           ADD COLUMN IF NOT EXISTS assignment_type varchar(32),
           ADD COLUMN IF NOT EXISTS assigned_by uuid,
           ADD COLUMN IF NOT EXISTS assigned_at timestamp(6) with time zone,
           ADD COLUMN IF NOT EXISTS assignment_note text',
        target_schema
      );

      EXECUTE format(
        'CREATE INDEX IF NOT EXISTS idx_sa_requests_assigned_ward
           ON %I.social_assistance_requests (workspace_id, assigned_ward_code)',
        target_schema
      );

      IF to_regclass(format('%I.organizations', target_schema)) IS NOT NULL THEN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint c
          JOIN pg_namespace n ON n.oid = c.connamespace
          WHERE n.nspname = target_schema
            AND c.conname = 'sa_requests_assigned_organization_fkey'
        ) THEN
          EXECUTE format(
            'ALTER TABLE %I.social_assistance_requests
               ADD CONSTRAINT sa_requests_assigned_organization_fkey
               FOREIGN KEY (assigned_organization_id)
               REFERENCES %I.organizations(uuid)
               ON DELETE SET NULL',
            target_schema,
            target_schema
          );
        END IF;
      END IF;

      IF to_regclass(format('%I.accounts', target_schema)) IS NOT NULL THEN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint c
          JOIN pg_namespace n ON n.oid = c.connamespace
          WHERE n.nspname = target_schema
            AND c.conname = 'sa_requests_assigned_by_fkey'
        ) THEN
          EXECUTE format(
            'ALTER TABLE %I.social_assistance_requests
               ADD CONSTRAINT sa_requests_assigned_by_fkey
               FOREIGN KEY (assigned_by)
               REFERENCES %I.accounts(uuid)
               ON DELETE SET NULL',
            target_schema,
            target_schema
          );
        END IF;
      END IF;
    END IF;

    IF to_regclass(format('%I.social_assistance_pledges', target_schema)) IS NOT NULL THEN
      EXECUTE format(
        'ALTER TABLE %I.social_assistance_pledges
           ADD COLUMN IF NOT EXISTS donor_address text',
        target_schema
      );
    END IF;

    IF to_regclass(format('%I.features', target_schema)) IS NOT NULL THEN
      EXECUTE format(
        'UPDATE %I.features SET enabled = false WHERE path = ''/an-sinh/dieu-phoi''',
        target_schema
      );
    END IF;
  END LOOP;
END $$;
