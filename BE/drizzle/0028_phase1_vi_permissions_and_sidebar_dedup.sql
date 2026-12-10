-- Phase 1: Translate permission names & descriptions to Vietnamese and
-- deduplicate sidebar feature entries sharing /an-sinh/phan-bo.

DO $$
DECLARE
  schema_name TEXT;
  duplicate_feature_predicate CONSTANT TEXT := $pred$
    code IN ('social_assistance_distribution_orders', 'social_assistance_beneficiaries')
  $pred$;
BEGIN
  FOREACH schema_name IN ARRAY ARRAY['bandoansinhcongdong', 'gisasxh'] LOOP
    -- 1. Deduplicate /an-sinh/phan-bo sidebar feature rows (respecting workspace_features ON DELETE RESTRICT)
    IF to_regclass(format('%I.features', schema_name)) IS NOT NULL THEN
      IF to_regclass(format('%I.workspace_features', schema_name)) IS NOT NULL THEN
        EXECUTE format(
          'DELETE FROM %I.workspace_features WHERE feature_id IN (SELECT uuid FROM %I.features WHERE %s)',
          schema_name,
          schema_name,
          duplicate_feature_predicate
        );
      END IF;

      IF to_regclass(format('%I.role_features', schema_name)) IS NOT NULL THEN
        EXECUTE format(
          'DELETE FROM %I.role_features WHERE feature_id IN (SELECT uuid FROM %I.features WHERE %s)',
          schema_name,
          schema_name,
          duplicate_feature_predicate
        );
      END IF;

      IF to_regclass(format('%I.feature_sub_items', schema_name)) IS NOT NULL THEN
        EXECUTE format(
          'DELETE FROM %I.feature_sub_items WHERE feature_id IN (SELECT uuid FROM %I.features WHERE %s)',
          schema_name,
          schema_name,
          duplicate_feature_predicate
        );
      END IF;

      EXECUTE format(
        'DELETE FROM %I.features WHERE %s',
        schema_name,
        duplicate_feature_predicate
      );

      -- Rename social_assistance_pledges to "An sinh - Đăng ký ủng hộ"
      EXECUTE format(
        'UPDATE %I.features SET name = ''An sinh - Đăng ký ủng hộ'', description = ''Rà soát và đối soát đăng ký ủng hộ từ nhà tài trợ'', updated_at = NOW() WHERE code = ''social_assistance_pledges''',
        schema_name
      );
    END IF;

    -- 2. Translate permissions table to Vietnamese
    IF to_regclass(format('%I.permissions', schema_name)) IS NOT NULL THEN
      EXECUTE format(
        $sql$
        UPDATE %I.permissions AS p
        SET name = v.name,
            description = v.description
        FROM (VALUES
          ('workspace.view', 'Xem không gian làm việc', 'Xem danh sách và thông tin không gian làm việc'),
          ('workspace.read', 'Xem không gian làm việc', 'Xem chi tiết không gian làm việc'),
          ('workspace.create', 'Tạo không gian làm việc', 'Tạo mới không gian làm việc'),
          ('workspace.update', 'Cập nhật không gian làm việc', 'Chỉnh sửa thông tin và cấu hình không gian làm việc'),
          ('workspace.delete', 'Xóa không gian làm việc', 'Xóa không gian làm việc'),
          ('workspace.member.view', 'Xem thành viên không gian làm việc', 'Xem danh sách thành viên trong không gian làm việc'),
          ('workspace.member.read', 'Xem thành viên không gian làm việc', 'Xem danh sách thành viên trong không gian làm việc'),
          ('workspace.member.create', 'Thêm thành viên không gian làm việc', 'Thêm tài khoản vào không gian làm việc'),
          ('workspace.member.update', 'Cập nhật thành viên không gian làm việc', 'Thay đổi vai trò hoặc đơn vị của thành viên'),
          ('workspace.member.delete', 'Xóa thành viên không gian làm việc', 'Gỡ thành viên khỏi không gian làm việc'),
          ('workspace.member.manage', 'Quản lý thành viên không gian làm việc', 'Thêm, sửa và gỡ thành viên trong không gian làm việc'),
          ('account.view', 'Xem tài khoản', 'Xem thông tin tài khoản người dùng'),
          ('account.create', 'Tạo tài khoản', 'Tạo mới tài khoản người dùng'),
          ('account.update', 'Cập nhật tài khoản', 'Chỉnh sửa thông tin tài khoản người dùng'),
          ('account.delete', 'Xóa tài khoản', 'Xóa tài khoản người dùng'),
          ('admin.account.view', 'Xem quản trị tài khoản', 'Xem danh sách và trạng thái toàn bộ tài khoản'),
          ('admin.account.create', 'Tạo tài khoản quản trị', 'Tạo mới tài khoản người dùng từ trang quản trị'),
          ('admin.account.update', 'Cập nhật tài khoản quản trị', 'Chỉnh sửa vai trò và trạng thái tài khoản'),
          ('admin.account.delete', 'Xóa tài khoản quản trị', 'Xóa hoặc vô hiệu hóa tài khoản từ trang quản trị'),
          ('admin.rbac.view', 'Xem cấu hình phân quyền', 'Xem nhóm quyền, danh sách quyền và chức năng hệ thống'),
          ('admin.rbac.create', 'Tạo cấu hình phân quyền', 'Tạo mới nhóm quyền, quyền hoặc gán quyền'),
          ('admin.rbac.update', 'Cập nhật cấu hình phân quyền', 'Chỉnh sửa nhóm quyền, quyền và chức năng hệ thống'),
          ('admin.rbac.delete', 'Xóa cấu hình phân quyền', 'Xóa nhóm quyền, quyền hoặc thu hồi gán quyền'),
          ('audit.read', 'Xem nhật ký hệ thống', 'Tra cứu lịch sử thao tác và nhật ký kiểm toán hệ thống'),
          ('organization.view', 'Xem đơn vị', 'Xem danh sách cơ quan, đơn vị hành chính'),
          ('organization.create', 'Tạo đơn vị', 'Thêm mới cơ quan, đơn vị hành chính'),
          ('organization.update', 'Cập nhật đơn vị', 'Chỉnh sửa thông tin và phạm vi địa bàn của đơn vị'),
          ('organization.delete', 'Xóa đơn vị', 'Xóa cơ quan, đơn vị hành chính'),
          ('category.view', 'Xem danh mục', 'Xem các nhóm danh mục và mục danh mục hệ thống'),
          ('category.create', 'Tạo danh mục', 'Thêm mới loại danh mục hoặc giá trị danh mục'),
          ('category.update', 'Cập nhật danh mục', 'Chỉnh sửa loại danh mục hoặc giá trị danh mục'),
          ('category.delete', 'Xóa danh mục', 'Xóa loại danh mục hoặc giá trị danh mục'),
          ('document.view', 'Xem văn bản', 'Xem danh sách và chi tiết văn bản'),
          ('document.create', 'Tạo văn bản', 'Thêm mới văn bản vào hệ thống'),
          ('document.update', 'Cập nhật văn bản', 'Chỉnh sửa thông tin văn bản'),
          ('document.delete', 'Xóa văn bản', 'Xóa văn bản khỏi hệ thống'),
          ('file.view', 'Xem tập tin', 'Xem, xem trước và tải xuống tập tin đính kèm'),
          ('file.create', 'Tải lên tập tin', 'Tải lên tập tin, ảnh hiện trạng và tài liệu đính kèm'),
          ('file.update', 'Cập nhật tập tin', 'Chỉnh sửa thông tin tập tin đính kèm'),
          ('file.delete', 'Xóa tập tin', 'Xóa tập tin đính kèm khỏi hệ thống'),
          ('notification.view', 'Xem thông báo', 'Xem danh sách thông báo của tài khoản'),
          ('notification.create', 'Tạo thông báo', 'Tạo và gửi thông báo trong hệ thống'),
          ('notification.update', 'Cập nhật thông báo', 'Đánh dấu đã đọc hoặc chỉnh sửa thông báo'),
          ('notification.delete', 'Xóa thông báo', 'Xóa thông báo khỏi hệ thống'),
          ('poverty.household.view', 'Xem danh sách hộ', 'Xem danh sách hộ nghèo, hộ cận nghèo trong phạm vi quản lý'),
          ('poverty.household.create', 'Thêm mới hộ', 'Tạo mới hồ sơ hộ nghèo, hộ cận nghèo'),
          ('poverty.household.update', 'Cập nhật thông tin hộ', 'Chỉnh sửa thông tin hồ sơ hộ nghèo, hộ cận nghèo'),
          ('poverty.household.delete', 'Xóa hộ', 'Xóa hoặc ngừng theo dõi hồ sơ hộ'),
          ('poverty.household.import', 'Nhập Excel danh sách hộ', 'Nhập hàng loạt hồ sơ hộ từ tệp Excel'),
          ('poverty.household.export', 'Xuất Excel danh sách hộ', 'Xuất danh sách hộ ra tệp Excel'),
          ('poverty.household.detail.view', 'Xem chi tiết hộ', 'Xem nhân khẩu, lịch sử rà soát, hỗ trợ, ảnh thực địa và biến động của hộ'),
          ('poverty.household.detail.update', 'Cập nhật chi tiết hộ', 'Cập nhật nhân khẩu, hoàn cảnh, đánh giá, hỗ trợ và ảnh thực địa của hộ'),
          ('poverty.ward_overview.view', 'Xem thông tin chung xã/phường', 'Xem chỉ tiêu dân số và tổng số hộ theo năm của xã/phường'),
          ('poverty.ward_overview.create', 'Tạo thông tin chung xã/phường', 'Thêm mới chỉ tiêu tổng quan theo năm của xã/phường'),
          ('poverty.ward_overview.update', 'Cập nhật thông tin chung xã/phường', 'Chỉnh sửa chỉ tiêu tổng quan và liên kết công khai của xã/phường'),
          ('poverty.ward_overview.delete', 'Xóa thông tin chung xã/phường', 'Xóa bản ghi thông tin chung của xã/phường'),
          ('poverty.ward_area.view', 'Xem danh sách ấp/khu vực', 'Xem danh sách ấp, khóm, khu vực thuộc xã/phường'),
          ('poverty.ward_area.create', 'Tạo ấp/khu vực', 'Thêm mới ấp, khóm, khu vực thuộc xã/phường'),
          ('poverty.ward_area.update', 'Cập nhật ấp/khu vực', 'Chỉnh sửa thông tin ấp, khóm, khu vực'),
          ('poverty.ward_area.delete', 'Xóa ấp/khu vực', 'Xóa ấp, khóm, khu vực'),
          ('poverty.map.read', 'Xem bản đồ số', 'Xem bản đồ GIS hộ nghèo, mật độ và vị trí hộ'),
          ('poverty.map.create_household', 'Thêm hộ trực tiếp trên bản đồ', 'Tạo mới hồ sơ hộ từ giao diện bản đồ số'),
          ('poverty.map.update_position', 'Cập nhật tọa độ hộ trên bản đồ', 'Kéo thả hoặc cập nhật tọa độ vị trí hộ trên bản đồ số'),
          ('poverty.dashboard.read', 'Xem tổng quan hộ nghèo', 'Xem bảng tổng quan, chỉ số và biểu đồ thống kê hộ nghèo'),
          ('poverty.report.read', 'Xem báo cáo hộ nghèo', 'Xem số liệu báo cáo tổng hợp và chi tiết hộ nghèo'),
          ('poverty.report.export', 'Xuất báo cáo hộ nghèo', 'Xuất tệp Excel báo cáo tổng hợp và chi tiết hộ nghèo'),
          ('social_assistance.request.view', 'Xem yêu cầu hỗ trợ ASXH', 'Xem danh sách hồ sơ đề nghị hỗ trợ an sinh xã hội'),
          ('social_assistance.request.create', 'Tạo yêu cầu hỗ trợ ASXH', 'Tạo mới yêu cầu hỗ trợ thay mặt hộ dân'),
          ('social_assistance.request.review', 'Rà soát và xử lý yêu cầu ASXH', 'Xác minh, yêu cầu bổ sung thông tin, phân công hoặc từ chối hồ sơ'),
          ('social_assistance.program.view', 'Xem chương trình ASXH', 'Xem danh sách và chi tiết chương trình an sinh xã hội'),
          ('social_assistance.program.manage', 'Quản lý chương trình ASXH', 'Tạo, cập nhật, công khai hoặc đóng chương trình an sinh xã hội'),
          ('social_assistance.pledge.view', 'Xem đăng ký ủng hộ', 'Xem danh sách đăng ký và cam kết ủng hộ từ nhà tài trợ'),
          ('social_assistance.pledge.reconcile', 'Xác nhận và đối soát ủng hộ', 'Xác nhận tiếp nhận và đối soát nguồn lực ủng hộ bằng tiền hoặc hiện vật'),
          ('social_assistance.allocation.view', 'Xem phân bổ hỗ trợ ASXH', 'Xem danh sách phân bổ hỗ trợ cho hồ sơ đã xác minh'),
          ('social_assistance.allocation.manage', 'Quản lý phân bổ hỗ trợ ASXH', 'Lập kế hoạch, phê duyệt, trao hỗ trợ và đối soát thực hiện'),
          ('social_assistance.distribution_batch.view', 'Xem đợt phân bổ theo địa bàn', 'Xem danh sách đợt và công văn phân bổ hỗ trợ theo địa bàn'),
          ('social_assistance.distribution_batch.manage', 'Quản lý đợt phân bổ theo địa bàn', 'Tạo và chỉnh sửa bản nháp đợt hoặc công văn phân bổ hỗ trợ'),
          ('social_assistance.distribution_batch.publish', 'Công khai và đóng đợt phân bổ', 'Công khai hoặc đóng đợt và công văn phân bổ hỗ trợ'),
          ('social_assistance.beneficiary.view', 'Xem danh sách thụ hưởng riêng tư', 'Xem danh sách hộ và người thụ hưởng trong phạm vi địa bàn hoặc đơn vị'),
          ('social_assistance.beneficiary.manage', 'Quản lý danh sách thụ hưởng riêng tư', 'Thêm mới và cập nhật danh sách hộ, người thụ hưởng trong phạm vi được phân quyền'),
          ('social_assistance.report.read', 'Xem báo cáo điều phối ASXH', 'Xem số liệu tổng hợp tiếp nhận, tài trợ, phân bổ và kết quả hỗ trợ'),
          ('social_assistance.publication.manage', 'Duyệt kết quả ASXH công khai', 'Xem trước, lập nháp và phê duyệt công khai số liệu kết quả an sinh'),
          ('social_assistance.portal.manage', 'Cấu hình cổng ASXH công khai', 'Quản lý đường dẫn công khai và bật/tắt các phân hệ trên cổng công khai')
        ) AS v(code, name, description)
        WHERE p.code = v.code
        $sql$,
        schema_name
      );
    END IF;
  END LOOP;
END
$$;
