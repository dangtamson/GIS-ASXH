-- Simplify Social Assistance module:
-- 1. Create lightweight social_assistance_dispatches table (Số công văn, Ngày ban hành, Tiêu đề, Nội dung, Chương trình, Trạng thái + file đính kèm trong bảng files).
-- 2. Standardize Social Assistance sidebar menu names (remove redundant "An sinh - " prefix) and hide overly complex/redundant screens.

DO $$
DECLARE
  target_schema text;
BEGIN
  FOREACH target_schema IN ARRAY ARRAY['bandoansinhcongdong', 'gisasxh']
  LOOP
    IF to_regclass(format('%I.workspaces', target_schema)) IS NOT NULL THEN
      EXECUTE format(
        'CREATE TABLE IF NOT EXISTS %I.social_assistance_dispatches (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          workspace_id uuid NOT NULL REFERENCES %I.workspaces(uuid) ON DELETE CASCADE,
          program_id uuid REFERENCES %I.social_assistance_programs(id) ON DELETE SET NULL,
          document_number varchar(100) NOT NULL,
          document_date date NOT NULL,
          title varchar(255) NOT NULL,
          content text NOT NULL,
          status varchar(20) NOT NULL DEFAULT ''PUBLISHED'' CHECK (status IN (''DRAFT'', ''PUBLISHED'')),
          created_by uuid REFERENCES %I.accounts(uuid) ON DELETE SET NULL,
          updated_by uuid REFERENCES %I.accounts(uuid) ON DELETE SET NULL,
          created_at timestamptz(6) DEFAULT now(),
          updated_at timestamptz(6) DEFAULT now()
        )',
        target_schema, target_schema, target_schema, target_schema, target_schema
      );

      EXECUTE format(
        'CREATE INDEX IF NOT EXISTS idx_sa_dispatches_workspace_date ON %I.social_assistance_dispatches(workspace_id, document_date DESC)',
        target_schema
      );

      EXECUTE format(
        'CREATE INDEX IF NOT EXISTS idx_sa_dispatches_workspace_status ON %I.social_assistance_dispatches(workspace_id, status)',
        target_schema
      );

      EXECUTE format(
        'CREATE INDEX IF NOT EXISTS idx_sa_dispatches_program ON %I.social_assistance_dispatches(program_id)',
        target_schema
      );
    END IF;

    IF to_regclass(format('%I.features', target_schema)) IS NOT NULL THEN
      -- 1. Chương trình vận động (includes public portal settings drawer)
      EXECUTE format(
        'UPDATE %I.features
           SET name = ''Chương trình vận động'',
               description = ''Đăng nhu cầu, chương trình vận động và cấu hình cổng công khai'',
               order_index = 1,
               enabled = true
         WHERE path = ''/an-sinh/chuong-trinh''',
        target_schema
      );

      -- 2. Yêu cầu hỗ trợ
      EXECUTE format(
        'UPDATE %I.features
           SET name = ''Yêu cầu hỗ trợ'',
               description = ''Tiếp nhận và phân công xử lý yêu cầu hỗ trợ của người dân'',
               order_index = 2,
               enabled = true
         WHERE path = ''/an-sinh/tiep-nhan''',
        target_schema
      );

      -- 3. Đăng ký ủng hộ
      EXECUTE format(
        'UPDATE %I.features
           SET name = ''Đăng ký ủng hộ'',
               description = ''Quản lý đăng ký ủng hộ từ doanh nghiệp và nhà hảo tâm'',
               order_index = 3,
               enabled = true
         WHERE path = ''/an-sinh/tai-tro''',
        target_schema
      );

      -- 4. Công văn hỗ trợ (simplified document + attachment upload)
      EXECUTE format(
        'UPDATE %I.features
           SET name = ''Công văn hỗ trợ'',
               description = ''Đăng tải và công khai công văn hỗ trợ kèm tệp đính kèm'',
               order_index = 4,
               enabled = true
         WHERE path = ''/an-sinh/phan-bo''',
        target_schema
      );

      -- Hide redundant/overly complex menus (routes remain accessible directly if needed)
      EXECUTE format(
        'UPDATE %I.features
           SET enabled = false
         WHERE path IN (''/an-sinh/cong-khai'', ''/an-sinh/duyet-ket-qua'', ''/an-sinh/dieu-phoi'')',
        target_schema
      );
    END IF;
  END LOOP;
END $$;
