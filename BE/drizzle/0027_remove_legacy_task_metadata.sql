-- Remove legacy task management, task report, and '/' dashboard metadata
-- Preserves legacy PostgreSQL task tables/types/functions (non-destructive, Cách A).

DO $$
DECLARE
  schema_name TEXT;
  legacy_feature_predicate CONSTANT TEXT := $pred$
    code IN (
      'dashboard',
      'assigned_tasks',
      'received_tasks',
      'evaluations',
      'reports',
      'report_assigned_tasks',
      'report_received_tasks',
      'report_by_document',
      'report_by_organization',
      'report_by_field',
      'report_by_document_type',
      'report_task_detail'
    )
    OR group_name = 'reports'
    OR path = '/'
    OR path = '/bao-cao'
    OR path LIKE '/bao-cao/%'
    OR path = '/nhiem-vu-da-giao'
    OR path LIKE '/nhiem-vu-da-giao/%'
    OR path = '/nhiem-vu-duoc-giao'
    OR path LIKE '/nhiem-vu-duoc-giao/%'
    OR path = '/danh-gia'
    OR path LIKE '/danh-gia/%'
  $pred$;
BEGIN
  CREATE TEMP TABLE IF NOT EXISTS pg_temp.deleted_legacy_features (
    workspace_id UUID,
    feature_uuid TEXT
  ) ON COMMIT DROP;

  TRUNCATE pg_temp.deleted_legacy_features;

  FOREACH schema_name IN ARRAY ARRAY['bandoansinhcongdong', 'gisasxh'] LOOP
    IF to_regclass(format('%I.features', schema_name)) IS NOT NULL THEN
      -- 0. Record legacy feature UUIDs before deleting so shared system_configs cleanup is schema-safe
      EXECUTE format(
        'INSERT INTO pg_temp.deleted_legacy_features (workspace_id, feature_uuid) SELECT workspace_id, uuid::text FROM %I.features WHERE %s',
        schema_name,
        legacy_feature_predicate
      );

      -- 1. Remove workspace_features first (ON DELETE RESTRICT)
      IF to_regclass(format('%I.workspace_features', schema_name)) IS NOT NULL THEN
        EXECUTE format(
          'DELETE FROM %I.workspace_features WHERE feature_id IN (SELECT uuid FROM %I.features WHERE %s)',
          schema_name,
          schema_name,
          legacy_feature_predicate
        );
      END IF;

      -- 2. Remove role_features
      IF to_regclass(format('%I.role_features', schema_name)) IS NOT NULL THEN
        EXECUTE format(
          'DELETE FROM %I.role_features WHERE feature_id IN (SELECT uuid FROM %I.features WHERE %s)',
          schema_name,
          schema_name,
          legacy_feature_predicate
        );
      END IF;

      -- 3. Remove feature_sub_items
      IF to_regclass(format('%I.feature_sub_items', schema_name)) IS NOT NULL THEN
        EXECUTE format(
          'DELETE FROM %I.feature_sub_items WHERE feature_id IN (SELECT uuid FROM %I.features WHERE %s)',
          schema_name,
          schema_name,
          legacy_feature_predicate
        );
      END IF;

      -- 4. Remove legacy features
      EXECUTE format(
        'DELETE FROM %I.features WHERE %s',
        schema_name,
        legacy_feature_predicate
      );
    END IF;

    -- 5. Remove legacy task.* permissions
    IF to_regclass(format('%I.permissions', schema_name)) IS NOT NULL THEN
      IF to_regclass(format('%I.role_permissions', schema_name)) IS NOT NULL THEN
        EXECUTE format(
          'DELETE FROM %I.role_permissions WHERE permission_id IN (SELECT id FROM %I.permissions WHERE code LIKE ''task.%%'')',
          schema_name,
          schema_name
        );
      END IF;

      EXECUTE format(
        'DELETE FROM %I.permissions WHERE code LIKE ''task.%%''',
        schema_name
      );
    END IF;
  END LOOP;

  -- 6. Clear defaultFeatureId in public.system_configs ONCE after the loop,
  -- strictly for UUIDs that belonged to deleted legacy features.
  IF to_regclass('public.system_configs') IS NOT NULL THEN
    UPDATE public.system_configs sc
    SET general = sc.general - 'defaultFeatureId',
        updated_at = NOW()
    WHERE sc.general ? 'defaultFeatureId'
      AND NULLIF(TRIM(sc.general->>'defaultFeatureId'), '') IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM pg_temp.deleted_legacy_features df
        WHERE df.workspace_id = sc.workspace_id
          AND df.feature_uuid = TRIM(sc.general->>'defaultFeatureId')
      );
  END IF;
END
$$;
