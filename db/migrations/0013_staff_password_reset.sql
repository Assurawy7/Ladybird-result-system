-- 0013 staff self-service password recovery. Additive only; install with the consolidated migration batch.
CREATE TABLE IF NOT EXISTS staff_password_reset_codes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  used_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_staff_password_reset_user ON staff_password_reset_codes(user_id, created_at DESC);
