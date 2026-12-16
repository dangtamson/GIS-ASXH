-- Enable and promote Social Assistance Executive Overview Report menu item
UPDATE bandoansinhcongdong.features
SET
  name = 'Báo cáo tổng quan',
  description = 'Báo cáo tổng quan chương trình, đối tượng, kinh phí, tài trợ và yêu cầu hỗ trợ phục vụ chỉ đạo điều hành',
  enabled = true,
  order_index = 0,
  updated_at = NOW()
WHERE code = 'social_assistance_dashboard';

-- Ensure WARD_ADMIN also has social_assistance.report.read (strictly scoped to their ward by BE)
INSERT INTO bandoansinhcongdong.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM bandoansinhcongdong.roles r
CROSS JOIN bandoansinhcongdong.permissions p
WHERE r.code IN ('SUPER_ADMIN', 'ADMIN', 'CITY_ADMIN', 'CITY_ASXH_OFFICER', 'CITY_LEADER', 'WARD_ADMIN')
  AND p.code = 'social_assistance.report.read'
ON CONFLICT DO NOTHING;

-- Assign Báo cáo tổng quan feature to operational City & Ward roles in their matching workspace
INSERT INTO bandoansinhcongdong.role_features (role_id, feature_id)
SELECT r.id, f.uuid
FROM bandoansinhcongdong.roles r
INNER JOIN bandoansinhcongdong.features f
  ON f.workspace_id = r.workspace_id
 AND f.code = 'social_assistance_dashboard'
WHERE r.code IN ('SUPER_ADMIN', 'ADMIN', 'CITY_ADMIN', 'CITY_ASXH_OFFICER', 'CITY_LEADER', 'WARD_ADMIN')
ON CONFLICT DO NOTHING;
