-- Phase 5: Move Categories under System menu right below Thông tin hệ thống,
-- and consolidate Quản lý phân quyền + Quản lý nhóm quyền into one unified screen.

DO $$
DECLARE
  target_schema text;
BEGIN
  FOREACH target_schema IN ARRAY ARRAY['bandoansinhcongdong', 'gisasxh']
  LOOP
    IF to_regclass(format('%I.features', target_schema)) IS NOT NULL THEN
      EXECUTE format(
        'UPDATE %I.features
           SET name = ''Thông tin hệ thống'',
               order_index = 1
         WHERE path = ''/quan-tri/cau-hinh-he-thong''',
        target_schema
      );

      EXECUTE format(
        'UPDATE %I.features
           SET group_name = ''system'',
               order_index = 2
         WHERE path = ''/quan-tri/danh-muc''',
        target_schema
      );

      EXECUTE format(
        'UPDATE %I.features
           SET order_index = order_index + 1
         WHERE group_name = ''system''
           AND path NOT IN (''/quan-tri/cau-hinh-he-thong'', ''/quan-tri/danh-muc'')
           AND order_index >= 2',
        target_schema
      );

      EXECUTE format(
        'UPDATE %I.features
           SET name = ''Phân quyền & Nhóm quyền''
         WHERE path = ''/quan-tri/quan-ly-workspace-membership''',
        target_schema
      );

      EXECUTE format(
        'UPDATE %I.features
           SET enabled = false
         WHERE path = ''/quan-tri/quan-ly-nhom-quyen''',
        target_schema
      );
    END IF;
  END LOOP;
END $$;
