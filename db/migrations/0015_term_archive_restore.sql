-- 0015_term_archive_restore
-- Preserve immutable archive snapshots while recording an explicit audited reopen.
CREATE TABLE IF NOT EXISTS term_archive_restores (
  archive_id TEXT PRIMARY KEY REFERENCES term_archives(id),
  restored_by TEXT NOT NULL,
  restored_by_name TEXT NOT NULL DEFAULT '',
  restored_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  restored_revision BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_term_archive_restores_restored_at
  ON term_archive_restores (restored_at DESC);

CREATE OR REPLACE FUNCTION ladybird_term_is_archived(p_session_id TEXT, p_term_id TEXT)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM term_archives a
    WHERE a.session_id = p_session_id AND a.term_id = p_term_id AND a.status = 'COMPLETE'
      AND NOT EXISTS (SELECT 1 FROM term_archive_restores r WHERE r.archive_id = a.id)
  );
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION ladybird_block_archived_term_write()
RETURNS trigger AS $$
DECLARE
  v_session_id TEXT;
  v_term_id TEXT;
  v_register_id TEXT;
  v_invoice_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'invoices' THEN
    v_session_id := COALESCE(NEW.session_id, OLD.session_id);
    v_term_id := COALESCE(NEW.term_id, OLD.term_id);
  ELSIF TG_TABLE_NAME = 'attendance_registers' THEN
    v_session_id := COALESCE(NEW.session_id, OLD.session_id);
    v_term_id := COALESCE(NEW.term_id, OLD.term_id);
  ELSIF TG_TABLE_NAME = 'attendance_marks' OR TG_TABLE_NAME = 'attendance_corrections' THEN
    v_register_id := COALESCE(NEW.register_id, OLD.register_id);
    SELECT session_id, term_id INTO v_session_id, v_term_id FROM attendance_registers WHERE id = v_register_id;
  ELSIF TG_TABLE_NAME = 'adjustments' OR TG_TABLE_NAME = 'invoice_items' THEN
    v_invoice_id := COALESCE(NEW.invoice_id, OLD.invoice_id);
    SELECT session_id, term_id INTO v_session_id, v_term_id FROM invoices WHERE id = v_invoice_id;
  ELSIF TG_TABLE_NAME = 'fee_structures' THEN
    v_session_id := COALESCE(NEW.session_id, OLD.session_id);
    v_term_id := COALESCE(NEW.term_id, OLD.term_id);
  ELSIF TG_TABLE_NAME = 'fee_structure_students' OR TG_TABLE_NAME = 'fee_structure_history' THEN
    SELECT session_id, term_id INTO v_session_id, v_term_id FROM fee_structures WHERE id = COALESCE(NEW.fee_id, OLD.fee_id);
  ELSIF TG_TABLE_NAME = 'payments' THEN
    v_invoice_id := COALESCE(NEW.invoice_id, OLD.invoice_id);
    SELECT session_id, term_id INTO v_session_id, v_term_id FROM invoices WHERE id = v_invoice_id;
  ELSIF TG_TABLE_NAME = 'payment_reversals' THEN
    SELECT i.session_id, i.term_id INTO v_session_id, v_term_id
      FROM payments p JOIN invoices i ON i.id = p.invoice_id WHERE p.id = COALESCE(NEW.payment_id, OLD.payment_id);
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('ladybird-term-archive'),
    hashtext(COALESCE(v_session_id, '') || ':' || COALESCE(v_term_id, '')));
  IF ladybird_term_is_archived(v_session_id, v_term_id) THEN
    RAISE EXCEPTION 'This academic term is archived and read-only' USING ERRCODE = '55000';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;
