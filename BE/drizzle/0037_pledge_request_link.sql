-- Allow public pledges to link directly to a verified social_assistance_request (or to a program)
ALTER TABLE bandoansinhcongdong.social_assistance_pledges
  ALTER COLUMN program_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS request_id UUID REFERENCES bandoansinhcongdong.social_assistance_requests(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_social_assistance_pledges_request
  ON bandoansinhcongdong.social_assistance_pledges(request_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'social_assistance_pledges_target_check'
      AND conrelid = 'bandoansinhcongdong.social_assistance_pledges'::regclass
  ) THEN
    ALTER TABLE bandoansinhcongdong.social_assistance_pledges
      ADD CONSTRAINT social_assistance_pledges_target_check
      CHECK (program_id IS NOT NULL OR request_id IS NOT NULL);
  END IF;
END $$;
