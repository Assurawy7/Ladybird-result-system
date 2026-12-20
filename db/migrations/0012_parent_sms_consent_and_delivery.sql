-- 0012 parent SMS consent and delivery history. Additive only; do not apply to production until the approved migration batch.
ALTER TABLE portal_accounts ADD COLUMN IF NOT EXISTS sms_opt_in BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS parent_sms_deliveries (
  id TEXT PRIMARY KEY,
  announcement_id TEXT NOT NULL REFERENCES announcements(id) ON DELETE RESTRICT,
  account_id TEXT NOT NULL REFERENCES portal_accounts(id) ON DELETE RESTRICT,
  phone_snapshot TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('SENT','FAILED')),
  provider_reference TEXT NULL,
  failure_reason TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (announcement_id, account_id)
);
CREATE INDEX IF NOT EXISTS idx_parent_sms_announcement ON parent_sms_deliveries(announcement_id, status);
