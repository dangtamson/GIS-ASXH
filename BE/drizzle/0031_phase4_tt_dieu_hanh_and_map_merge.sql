-- Phase 4: Rename command dashboard feature to "TT Điều hành",
-- disable standalone /ho-ngheo/ban-do (merged into TT Điều hành),
-- and set TT Điều hành as default landing feature in system_configs.

DO $$
DECLARE
  target_schema text;
BEGIN
  CREATE TEMP TABLE IF NOT EXISTS pg_temp.tt_dieu_hanh_features (
    workspace_id uuid,
    feature_uuid text
  ) ON COMMIT DROP;

  TRUNCATE pg_temp.tt_dieu_hanh_features;

  FOREACH target_schema IN ARRAY ARRAY['bandoansinhcongdong', 'gisasxh']
  LOOP
    IF to_regclass(format('%I.features', target_schema)) IS NOT NULL THEN
      EXECUTE format(
        'UPDATE %I.features
           SET name = ''TT Điều hành'',
               description = ''Trung tâm điều hành bản đồ số an sinh xã hội 2D'',
               order_index = 0,
               enabled = true
         WHERE path IN (''/ho-ngheo/dashboard-dieu-hanh'', ''/dashboard-dieu-hanh-ho-ngheo'')',
        target_schema
      );

      EXECUTE format(
        'UPDATE %I.features
           SET enabled = false
         WHERE path = ''/ho-ngheo/ban-do''',
        target_schema
      );

      EXECUTE format(
        'INSERT INTO pg_temp.tt_dieu_hanh_features (workspace_id, feature_uuid)
         SELECT workspace_id, uuid::text
         FROM %I.features
         WHERE path = ''/ho-ngheo/dashboard-dieu-hanh''
           AND enabled = true',
        target_schema
      );
    END IF;
  END LOOP;

  IF to_regclass('public.system_configs') IS NOT NULL THEN
    UPDATE public.system_configs sc
    SET general = jsonb_set(
          COALESCE(sc.general, '{}'::jsonb),
          '{defaultFeatureId}',
          to_jsonb(tt.feature_uuid),
          true
        ),
        updated_at = NOW()
    FROM (
      SELECT DISTINCT ON (workspace_id) workspace_id, feature_uuid
      FROM pg_temp.tt_dieu_hanh_features
    ) tt
    WHERE sc.workspace_id = tt.workspace_id
      AND NULLIF(TRIM(COALESCE(sc.general->>'defaultFeatureId', '')), '') IS NULL;
  END IF;
END $$;
