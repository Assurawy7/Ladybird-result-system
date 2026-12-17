-- 0004_attendance_and_parent_portal  (ADDITIVE ONLY: new tables + one new column on a table created in 0002)
--
-- Daily attendance: one register per class per day, one mark per student (P present, A absent, L late, E excused).
-- A change to a saved mark is never silent: it is written to attendance_corrections (append-only).
-- Parent portal: separate login sessions and one-time reset codes for portal_accounts (created in 0002).
-- Announcements + in-app notifications for parents. (SMS / email / WhatsApp delivery arrive with the communications slice.)
-- student_id / class_arm_id / session_id / term_id are SOFT references into school_state (JSONB), as in the fees tables.

CREATE TABLE IF NOT EXISTS attendance_registers (
  id             TEXT PRIMARY KEY,
  class_arm_id   TEXT NOT NULL,
  att_date       DATE NOT NULL,
  session_id     TEXT NOT NULL,
  term_id        TEXT NOT NULL,
  taken_by       TEXT NOT NULL,
  taken_by_name  TEXT NOT NULL DEFAULT '',
  taken_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- one register per class per day
CREATE UNIQUE INDEX IF NOT EXISTS ux_attendance_register_day ON attendance_registers (class_arm_id, att_date);
CREATE INDEX IF NOT EXISTS idx_attendance_register_term ON attendance_registers (class_arm_id, session_id, term_id);

CREATE TABLE IF NOT EXISTS attendance_marks (
  register_id  TEXT NOT NULL REFERENCES attendance_registers (id) ON DELETE RESTRICT,
  student_id   TEXT NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('P', 'A', 'L', 'E')),
  note         TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (register_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_attendance_marks_student ON attendance_marks (student_id);

CREATE TABLE IF NOT EXISTS attendance_corrections (
  id                BIGSERIAL PRIMARY KEY,
  register_id       TEXT NOT NULL REFERENCES attendance_registers (id) ON DELETE RESTRICT,
  student_id        TEXT NOT NULL,
  old_status        TEXT NOT NULL,
  new_status        TEXT NOT NULL,
  reason            TEXT NOT NULL CHECK (length(btrim(reason)) >= 5),
  corrected_by      TEXT NOT NULL,
  corrected_by_name TEXT NOT NULL DEFAULT '',
  corrected_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION record_block_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% is append-only: % is not allowed', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_attendance_corrections_immutable ON attendance_corrections;
CREATE TRIGGER trg_attendance_corrections_immutable BEFORE UPDATE OR DELETE ON attendance_corrections FOR EACH ROW EXECUTE FUNCTION record_block_change();
DROP TRIGGER IF EXISTS trg_attendance_registers_nodelete ON attendance_registers;
CREATE TRIGGER trg_attendance_registers_nodelete BEFORE DELETE ON attendance_registers FOR EACH ROW EXECUTE FUNCTION record_block_change();

-- parents must change a temporary password at first sign-in
ALTER TABLE portal_accounts ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS portal_sessions (
  token_hash  TEXT PRIMARY KEY,
  account_id  TEXT NOT NULL REFERENCES portal_accounts (id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_agent  TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_portal_sessions_account ON portal_sessions (account_id);

-- one-time codes a member of staff hands to a parent who forgot their password (stored hashed, expire, single use)
CREATE TABLE IF NOT EXISTS portal_reset_codes (
  id          TEXT PRIMARY KEY,
  account_id  TEXT NOT NULL REFERENCES portal_accounts (id) ON DELETE CASCADE,
  code_hash   TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ NULL,
  created_by  TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_portal_reset_account ON portal_reset_codes (account_id);

CREATE TABLE IF NOT EXISTS announcements (
  id               TEXT PRIMARY KEY,
  title            TEXT NOT NULL,
  body             TEXT NOT NULL,
  audience         TEXT NOT NULL CHECK (audience IN ('PARENTS', 'CLASS')),
  class_arm_id     TEXT NULL,
  created_by       TEXT NOT NULL,
  created_by_name  TEXT NOT NULL DEFAULT '',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_announcement_class CHECK (audience <> 'CLASS' OR class_arm_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_announcements_created ON announcements (created_at);

CREATE TABLE IF NOT EXISTS portal_notifications (
  id          TEXT PRIMARY KEY,
  account_id  TEXT NOT NULL REFERENCES portal_accounts (id) ON DELETE CASCADE,
  kind        TEXT NOT NULL,
  title       TEXT NOT NULL,
  body        TEXT NOT NULL DEFAULT '',
  ref_id      TEXT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at     TIMESTAMPTZ NULL
);
CREATE INDEX IF NOT EXISTS idx_portal_notifications_account ON portal_notifications (account_id, created_at);
-- the same alert (e.g. "absent on 2 Dec") is never sent twice to the same parent
CREATE UNIQUE INDEX IF NOT EXISTS ux_portal_notifications_ref ON portal_notifications (account_id, kind, ref_id) WHERE ref_id IS NOT NULL;
