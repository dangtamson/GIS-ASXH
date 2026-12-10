export type PermissionLabelEntry = {
  name: string;
  description: string;
};

export const PERMISSION_LABELS_VI: Record<string, PermissionLabelEntry> = {
  // Workspace & Thành viên
  "workspace.view": { name: "Xem không gian làm việc", description: "Xem danh sách và thông tin không gian làm việc" },
  "workspace.read": { name: "Xem không gian làm việc", description: "Xem chi tiết không gian làm việc" },
  "workspace.create": { name: "Tạo không gian làm việc", description: "Tạo mới không gian làm việc" },
  "workspace.update": { name: "Cập nhật không gian làm việc", description: "Chỉnh sửa thông tin và cấu hình không gian làm việc" },
  "workspace.delete": { name: "Xóa không gian làm việc", description: "Xóa không gian làm việc" },
  "workspace.member.view": { name: "Xem thành viên không gian làm việc", description: "Xem danh sách thành viên trong không gian làm việc" },
  "workspace.member.read": { name: "Xem thành viên không gian làm việc", description: "Xem danh sách thành viên trong không gian làm việc" },
  "workspace.member.create": { name: "Thêm thành viên không gian làm việc", description: "Thêm tài khoản vào không gian làm việc" },
  "workspace.member.update": { name: "Cập nhật thành viên không gian làm việc", description: "Thay đổi vai trò hoặc đơn vị của thành viên" },
  "workspace.member.delete": { name: "Xóa thành viên không gian làm việc", description: "Gỡ thành viên khỏi không gian làm việc" },
  "workspace.member.manage": { name: "Quản lý thành viên không gian làm việc", description: "Thêm, sửa và gỡ thành viên trong không gian làm việc" },

  // Tài khoản & Quản trị RBAC
  "account.view": { name: "Xem tài khoản", description: "Xem thông tin tài khoản người dùng" },
  "account.create": { name: "Tạo tài khoản", description: "Tạo mới tài khoản người dùng" },
  "account.update": { name: "Cập nhật tài khoản", description: "Chỉnh sửa thông tin tài khoản người dùng" },
  "account.delete": { name: "Xóa tài khoản", description: "Xóa tài khoản người dùng" },
  "admin.account.view": { name: "Xem quản trị tài khoản", description: "Xem danh sách và trạng thái toàn bộ tài khoản" },
  "admin.account.create": { name: "Tạo tài khoản quản trị", description: "Tạo mới tài khoản người dùng từ trang quản trị" },
  "admin.account.update": { name: "Cập nhật tài khoản quản trị", description: "Chỉnh sửa vai trò và trạng thái tài khoản" },
  "admin.account.delete": { name: "Xóa tài khoản quản trị", description: "Xóa hoặc vô hiệu hóa tài khoản từ trang quản trị" },
  "admin.rbac.view": { name: "Xem cấu hình phân quyền", description: "Xem nhóm quyền, danh sách quyền và chức năng hệ thống" },
  "admin.rbac.create": { name: "Tạo cấu hình phân quyền", description: "Tạo mới nhóm quyền, quyền hoặc gán quyền" },
  "admin.rbac.update": { name: "Cập nhật cấu hình phân quyền", description: "Chỉnh sửa nhóm quyền, quyền và chức năng hệ thống" },
  "admin.rbac.delete": { name: "Xóa cấu hình phân quyền", description: "Xóa nhóm quyền, quyền hoặc thu hồi gán quyền" },
  "audit.read": { name: "Xem nhật ký hệ thống", description: "Tra cứu lịch sử thao tác và nhật ký kiểm toán hệ thống" },

  // Đơn vị & Danh mục
  "organization.view": { name: "Xem đơn vị", description: "Xem danh sách cơ quan, đơn vị hành chính" },
  "organization.create": { name: "Tạo đơn vị", description: "Thêm mới cơ quan, đơn vị hành chính" },
  "organization.update": { name: "Cập nhật đơn vị", description: "Chỉnh sửa thông tin và phạm vi địa bàn của đơn vị" },
  "organization.delete": { name: "Xóa đơn vị", description: "Xóa cơ quan, đơn vị hành chính" },
  "category.view": { name: "Xem danh mục", description: "Xem các nhóm danh mục và mục danh mục hệ thống" },
  "category.create": { name: "Tạo danh mục", description: "Thêm mới loại danh mục hoặc giá trị danh mục" },
  "category.update": { name: "Cập nhật danh mục", description: "Chỉnh sửa loại danh mục hoặc giá trị danh mục" },
  "category.delete": { name: "Xóa danh mục", description: "Xóa loại danh mục hoặc giá trị danh mục" },

  // Văn bản, Tập tin & Thông báo
  "document.view": { name: "Xem văn bản", description: "Xem danh sách và chi tiết văn bản" },
  "document.create": { name: "Tạo văn bản", description: "Thêm mới văn bản vào hệ thống" },
  "document.update": { name: "Cập nhật văn bản", description: "Chỉnh sửa thông tin văn bản" },
  "document.delete": { name: "Xóa văn bản", description: "Xóa văn bản khỏi hệ thống" },
  "file.view": { name: "Xem tập tin", description: "Xem, xem trước và tải xuống tập tin đính kèm" },
  "file.create": { name: "Tải lên tập tin", description: "Tải lên tập tin, ảnh hiện trạng và tài liệu đính kèm" },
  "file.update": { name: "Cập nhật tập tin", description: "Chỉnh sửa thông tin tập tin đính kèm" },
  "file.delete": { name: "Xóa tập tin", description: "Xóa tập tin đính kèm khỏi hệ thống" },
  "notification.view": { name: "Xem thông báo", description: "Xem danh sách thông báo của tài khoản" },
  "notification.create": { name: "Tạo thông báo", description: "Tạo và gửi thông báo trong hệ thống" },
  "notification.update": { name: "Cập nhật thông báo", description: "Đánh dấu đã đọc hoặc chỉnh sửa thông báo" },
  "notification.delete": { name: "Xóa thông báo", description: "Xóa thông báo khỏi hệ thống" },

  // Quản lý Hộ nghèo / Cận nghèo & GIS
  "poverty.household.view": { name: "Xem danh sách hộ", description: "Xem danh sách hộ nghèo, hộ cận nghèo trong phạm vi quản lý" },
  "poverty.household.create": { name: "Thêm mới hộ", description: "Tạo mới hồ sơ hộ nghèo, hộ cận nghèo" },
  "poverty.household.update": { name: "Cập nhật thông tin hộ", description: "Chỉnh sửa thông tin hồ sơ hộ nghèo, hộ cận nghèo" },
  "poverty.household.delete": { name: "Xóa hộ", description: "Xóa hoặc ngừng theo dõi hồ sơ hộ" },
  "poverty.household.import": { name: "Nhập Excel danh sách hộ", description: "Nhập hàng loạt hồ sơ hộ từ tệp Excel" },
  "poverty.household.export": { name: "Xuất Excel danh sách hộ", description: "Xuất danh sách hộ ra tệp Excel" },
  "poverty.household.detail.view": { name: "Xem chi tiết hộ", description: "Xem nhân khẩu, lịch sử rà soát, hỗ trợ, ảnh thực địa và biến động của hộ" },
  "poverty.household.detail.update": { name: "Cập nhật chi tiết hộ", description: "Cập nhật nhân khẩu, hoàn cảnh, đánh giá, hỗ trợ và ảnh thực địa của hộ" },
  "poverty.ward_overview.view": { name: "Xem thông tin chung xã/phường", description: "Xem chỉ tiêu dân số và tổng số hộ theo năm của xã/phường" },
  "poverty.ward_overview.create": { name: "Tạo thông tin chung xã/phường", description: "Thêm mới chỉ tiêu tổng quan theo năm của xã/phường" },
  "poverty.ward_overview.update": { name: "Cập nhật thông tin chung xã/phường", description: "Chỉnh sửa chỉ tiêu tổng quan và liên kết công khai của xã/phường" },
  "poverty.ward_overview.delete": { name: "Xóa thông tin chung xã/phường", description: "Xóa bản ghi thông tin chung của xã/phường" },
  "poverty.ward_area.view": { name: "Xem danh sách ấp/khu vực", description: "Xem danh sách ấp, khóm, khu vực thuộc xã/phường" },
  "poverty.ward_area.create": { name: "Tạo ấp/khu vực", description: "Thêm mới ấp, khóm, khu vực thuộc xã/phường" },
  "poverty.ward_area.update": { name: "Cập nhật ấp/khu vực", description: "Chỉnh sửa thông tin ấp, khóm, khu vực" },
  "poverty.ward_area.delete": { name: "Xóa ấp/khu vực", description: "Xóa ấp, khóm, khu vực" },
  "poverty.map.read": { name: "Xem bản đồ số", description: "Xem bản đồ GIS hộ nghèo, mật độ và vị trí hộ" },
  "poverty.map.create_household": { name: "Thêm hộ trực tiếp trên bản đồ", description: "Tạo mới hồ sơ hộ từ giao diện bản đồ số" },
  "poverty.map.update_position": { name: "Cập nhật tọa độ hộ trên bản đồ", description: "Kéo thả hoặc cập nhật tọa độ vị trí hộ trên bản đồ số" },
  "poverty.dashboard.read": { name: "Xem tổng quan hộ nghèo", description: "Xem bảng tổng quan, chỉ số và biểu đồ thống kê hộ nghèo" },
  "poverty.report.read": { name: "Xem báo cáo hộ nghèo", description: "Xem số liệu báo cáo tổng hợp và chi tiết hộ nghèo" },
  "poverty.report.export": { name: "Xuất báo cáo hộ nghèo", description: "Xuất tệp Excel báo cáo tổng hợp và chi tiết hộ nghèo" },

  // An sinh xã hội
  "social_assistance.request.view": { name: "Xem yêu cầu hỗ trợ ASXH", description: "Xem danh sách hồ sơ đề nghị hỗ trợ an sinh xã hội" },
  "social_assistance.request.create": { name: "Tạo yêu cầu hỗ trợ ASXH", description: "Tạo mới yêu cầu hỗ trợ thay mặt hộ dân" },
  "social_assistance.request.review": { name: "Rà soát và xử lý yêu cầu ASXH", description: "Xác minh, yêu cầu bổ sung thông tin, phân công hoặc từ chối hồ sơ" },
  "social_assistance.program.view": { name: "Xem chương trình ASXH", description: "Xem danh sách và chi tiết chương trình an sinh xã hội" },
  "social_assistance.program.manage": { name: "Quản lý chương trình ASXH", description: "Tạo, cập nhật, công khai hoặc đóng chương trình an sinh xã hội" },
  "social_assistance.pledge.view": { name: "Xem đăng ký ủng hộ", description: "Xem danh sách đăng ký và cam kết ủng hộ từ nhà tài trợ" },
  "social_assistance.pledge.reconcile": { name: "Xác nhận và đối soát ủng hộ", description: "Xác nhận tiếp nhận và đối soát nguồn lực ủng hộ bằng tiền hoặc hiện vật" },
  "social_assistance.allocation.view": { name: "Xem phân bổ hỗ trợ ASXH", description: "Xem danh sách phân bổ hỗ trợ cho hồ sơ đã xác minh" },
  "social_assistance.allocation.manage": { name: "Quản lý phân bổ hỗ trợ ASXH", description: "Lập kế hoạch, phê duyệt, trao hỗ trợ và đối soát thực hiện" },
  "social_assistance.distribution_batch.view": { name: "Xem đợt phân bổ theo địa bàn", description: "Xem danh sách đợt và công văn phân bổ hỗ trợ theo địa bàn" },
  "social_assistance.distribution_batch.manage": { name: "Quản lý đợt phân bổ theo địa bàn", description: "Tạo và chỉnh sửa bản nháp đợt hoặc công văn phân bổ hỗ trợ" },
  "social_assistance.distribution_batch.publish": { name: "Công khai và đóng đợt phân bổ", description: "Công khai hoặc đóng đợt và công văn phân bổ hỗ trợ" },
  "social_assistance.beneficiary.view": { name: "Xem danh sách thụ hưởng riêng tư", description: "Xem danh sách hộ và người thụ hưởng trong phạm vi địa bàn hoặc đơn vị" },
  "social_assistance.beneficiary.manage": { name: "Quản lý danh sách thụ hưởng riêng tư", description: "Thêm mới và cập nhật danh sách hộ, người thụ hưởng trong phạm vi được phân quyền" },
  "social_assistance.report.read": { name: "Xem báo cáo điều phối ASXH", description: "Xem số liệu tổng hợp tiếp nhận, tài trợ, phân bổ và kết quả hỗ trợ" },
  "social_assistance.publication.manage": { name: "Duyệt kết quả ASXH công khai", description: "Xem trước, lập nháp và phê duyệt công khai số liệu kết quả an sinh" },
  "social_assistance.portal.manage": { name: "Cấu hình cổng ASXH công khai", description: "Quản lý đường dẫn công khai và bật/tắt các phân hệ trên cổng công khai" }
};

export function resolvePermissionLabelVi(code: string): PermissionLabelEntry {
  const known = PERMISSION_LABELS_VI[code];
  if (known) {
    return known;
  }

  return {
    name: `Quyền truy cập (${code})`,
    description: `Quyền thao tác tự động đồng bộ cho mã chức năng ${code}`
  };
}
