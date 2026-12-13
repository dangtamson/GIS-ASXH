-- Add optional donor_note field to social_assistance_pledges
ALTER TABLE bandoansinhcongdong.social_assistance_pledges
  ADD COLUMN IF NOT EXISTS donor_note TEXT;
