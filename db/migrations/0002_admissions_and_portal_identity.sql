-- 0002_admissions_and_portal_identity  (ADDITIVE ONLY - new tables, no existing table touched)
-- * admission_counters : atomic sequence per "PREFIX/YY" so two people can never be issued the same admission number.
-- * portal_accounts    : identities for PARENT and STUDENT logins. Deliberately NOT inside the staff user list
--                        (school_state.users) so these accounts can never be served the school record.
-- * guardian_students  : which children a parent account may see; created/verified by school staff.
-- Accounts are deactivated, never deleted (ON DELETE RESTRICT), so history stays intact.

CREATE TABLE IF NOT EXISTS admission_counters (
  counter_key TEXT PRIMARY KEY,
  last_n      BIGINT NOT NULL DEFAULT 0,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS portal_accounts (
  id            TEXT PRIMARY KEY,
  account_type  TEXT NOT NULL CHECK (account_type IN ('PARENT', 'STUDENT')),
  username      TEXT NULL,
  email         TEXT NULL,
  phone         TEXT NULL,
  password_hash TEXT NOT NULL,
  display_name  TEXT NOT NULL,
  student_id    TEXT NULL,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  verified_at   TIMESTAMPTZ NULL,
  created_by    TEXT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ NULL,
  CONSTRAINT chk_student_account_has_student CHECK (account_type <> 'STUDENT' OR student_id IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_portal_accounts_username ON portal_accounts (lower(username)) WHERE username IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_portal_accounts_email ON portal_accounts (lower(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_portal_accounts_phone ON portal_accounts (phone) WHERE phone IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_portal_accounts_student ON portal_accounts (student_id) WHERE account_type = 'STUDENT';

CREATE TABLE IF NOT EXISTS guardian_students (
  account_id    TEXT NOT NULL REFERENCES portal_accounts (id) ON DELETE RESTRICT,
  student_id    TEXT NOT NULL,
  relationship  TEXT NOT NULL DEFAULT 'Guardian',
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  verified_by   TEXT NULL,
  verified_at   TIMESTAMPTZ NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (account_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_guardian_students_student ON guardian_students (student_id);
