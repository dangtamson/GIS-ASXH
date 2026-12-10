-- Phase 4: Rename command dashboard feature to "TT Điều hành",
-- disable standalone /ho-ngheo/ban-do (merged into TT Điều hành),
-- and set TT Điều hành as default landing feature in system_configs.

DO $$
DECLARE
  target_schema text;
BEGIN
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

      IF to_regclass(format('%I.system_configs', target_schema)) IS NOT NULL THEN
        EXECUTE format(
          'UPDATE %I.system_configs sc
             SET general = jsonb_set(
                   COALESCE(sc.general, ''{}''::jsonb),
                   ''{defaultFeatureId}'',
                   to_jsonb(tt.uuid::text),
                   true
                 ),
                 updated_at = NOW()
           FROM (
             SELECT DISTINCT ON (workspace_id) workspace_id, uuid
             FROM %I.features
             WHERE path = ''/ho-ngheo/dashboard-dieu-hanh''
               AND enabled = true
           ) tt
           WHERE sc.workspace_id = tt.workspace_id
             AND NULLIF(TRIM(COALESCE(sc.general->>''defaultFeatureId'', '''')), '''') IS NULL',
          target_schema,
          target_schema
        );
      END IF;
    END IF;
  END LOOP;
END $$;
