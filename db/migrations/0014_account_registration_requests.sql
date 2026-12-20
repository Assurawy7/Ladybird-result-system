-- 0014 verified self-service account registration requests.
-- No account or child access is created until an Administrator approves the request.
CREATE TABLE IF NOT EXISTS account_registration_requests (
  id TEXT PRIMARY KEY,
  account_type TEXT NOT NULL CHECK (account_type IN ('STAFF','PARENT')),
  full_name TEXT NOT NULL,
  phone TEXT NULL,
  email TEXT NULL,
  admission_no TEXT NULL,
  child_name TEXT NULL,
  relationship TEXT NOT NULL DEFAULT 'Guardian',
  request_ip_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PROCESSING','APPROVED','REJECTED')),
  reviewed_by TEXT NULL,
  reviewed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((phone IS NOT NULL AND btrim(phone)<>'') OR (email IS NOT NULL AND btrim(email)<>'')),
  CHECK (account_type <> 'PARENT' OR (admission_no IS NOT NULL AND child_name IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_registration_requests_pending ON account_registration_requests(status,created_at);
CREATE UNIQUE INDEX IF NOT EXISTS ux_registration_pending_email ON account_registration_requests(lower(email)) WHERE status='PENDING' AND email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_registration_pending_phone ON account_registration_requests(phone) WHERE status='PENDING' AND phone IS NOT NULL;
