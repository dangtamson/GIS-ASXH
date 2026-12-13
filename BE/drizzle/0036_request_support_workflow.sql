-- Add support completion detail fields to social_assistance_requests
-- and backfill automatic ward assignment from requester's ward_code.
ALTER TABLE bandoansinhcongdong.social_assistance_requests
  ADD COLUMN IF NOT EXISTS support_details TEXT,
  ADD COLUMN IF NOT EXISTS support_amount NUMERIC(14, 2),
  ADD COLUMN IF NOT EXISTS supported_at TIMESTAMPTZ(6);

UPDATE bandoansinhcongdong.social_assistance_requests
SET
  assigned_ward_code = ward_code,
  assignment_type = COALESCE(assignment_type, 'SURVEY'),
  assigned_at = COALESCE(assigned_at, created_at, NOW()),
  assignment_note = COALESCE(assignment_note, 'Tự động phân công theo địa bàn xã/phường người dân đăng ký')
WHERE assigned_ward_code IS NULL
  AND ward_code IS NOT NULL
  AND BTRIM(ward_code) <> '';
