-- 0006_lock_archived_term_writes
-- Completed-term accounting and attendance rows remain in their original tables.
-- This migration only blocks new writes to terms with a completed immutable archive.

CREATE OR REPLACE FUNCTION ladybird_term_is_archived(p_session_id TEXT, p_term_id TEXT)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM term_archives
    WHERE session_id = p_session_id AND term_id = p_term_id AND status = 'COMPLETE'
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
    SELECT session_id, term_id INTO v_session_id, v_term_id
      FROM attendance_registers WHERE id = v_register_id;
  ELSIF TG_TABLE_NAME = 'adjustments' OR TG_TABLE_NAME = 'invoice_items' THEN
    v_invoice_id := COALESCE(NEW.invoice_id, OLD.invoice_id);
    SELECT session_id, term_id INTO v_session_id, v_term_id
      FROM invoices WHERE id = v_invoice_id;
  ELSIF TG_TABLE_NAME = 'fee_structures' THEN
    v_session_id := COALESCE(NEW.session_id, OLD.session_id);
    v_term_id := COALESCE(NEW.term_id, OLD.term_id);
  ELSIF TG_TABLE_NAME = 'fee_structure_students' OR TG_TABLE_NAME = 'fee_structure_history' THEN
    SELECT session_id, term_id INTO v_session_id, v_term_id
      FROM fee_structures WHERE id = COALESCE(NEW.fee_id, OLD.fee_id);
  ELSIF TG_TABLE_NAME = 'payments' THEN
    v_invoice_id := COALESCE(NEW.invoice_id, OLD.invoice_id);
    SELECT session_id, term_id INTO v_session_id, v_term_id
      FROM invoices WHERE id = v_invoice_id;
  ELSIF TG_TABLE_NAME = 'payment_reversals' THEN
    SELECT i.session_id, i.term_id INTO v_session_id, v_term_id
      FROM payments p JOIN invoices i ON i.id = p.invoice_id
      WHERE p.id = COALESCE(NEW.payment_id, OLD.payment_id);
  END IF;

  -- Serialize writes against archive creation for this exact term. The archive
  -- endpoint takes the same transaction-scoped lock before capturing records.
  PERFORM pg_advisory_xact_lock(
    hashtext('ladybird-term-archive'),
    hashtext(COALESCE(v_session_id, '') || ':' || COALESCE(v_term_id, ''))
  );

  IF ladybird_term_is_archived(v_session_id, v_term_id) THEN
    RAISE EXCEPTION 'This academic term is archived and read-only'
      USING ERRCODE = '55000';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_archive_lock_invoices ON invoices;
CREATE TRIGGER trg_archive_lock_invoices
  BEFORE INSERT OR UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION ladybird_block_archived_term_write();

DROP TRIGGER IF EXISTS trg_archive_lock_adjustments ON adjustments;
CREATE TRIGGER trg_archive_lock_adjustments
  BEFORE INSERT OR UPDATE ON adjustments
  FOR EACH ROW EXECUTE FUNCTION ladybird_block_archived_term_write();

DROP TRIGGER IF EXISTS trg_archive_lock_payments ON payments;
CREATE TRIGGER trg_archive_lock_payments
  BEFORE INSERT ON payments
  FOR EACH ROW EXECUTE FUNCTION ladybird_block_archived_term_write();

DROP TRIGGER IF EXISTS trg_archive_lock_reversals ON payment_reversals;
CREATE TRIGGER trg_archive_lock_reversals
  BEFORE INSERT ON payment_reversals
  FOR EACH ROW EXECUTE FUNCTION ladybird_block_archived_term_write();

DROP TRIGGER IF EXISTS trg_archive_lock_attendance_registers ON attendance_registers;
CREATE TRIGGER trg_archive_lock_attendance_registers
  BEFORE INSERT OR UPDATE ON attendance_registers
  FOR EACH ROW EXECUTE FUNCTION ladybird_block_archived_term_write();

DROP TRIGGER IF EXISTS trg_archive_lock_attendance_marks ON attendance_marks;
CREATE TRIGGER trg_archive_lock_attendance_marks
  BEFORE INSERT OR UPDATE OR DELETE ON attendance_marks
  FOR EACH ROW EXECUTE FUNCTION ladybird_block_archived_term_write();

DROP TRIGGER IF EXISTS trg_archive_lock_attendance_corrections ON attendance_corrections;
CREATE TRIGGER trg_archive_lock_attendance_corrections
  BEFORE INSERT ON attendance_corrections
  FOR EACH ROW EXECUTE FUNCTION ladybird_block_archived_term_write();

DROP TRIGGER IF EXISTS trg_archive_lock_invoice_items ON invoice_items;
CREATE TRIGGER trg_archive_lock_invoice_items
  BEFORE INSERT ON invoice_items
  FOR EACH ROW EXECUTE FUNCTION ladybird_block_archived_term_write();

DROP TRIGGER IF EXISTS trg_archive_lock_fee_structures ON fee_structures;
CREATE TRIGGER trg_archive_lock_fee_structures
  BEFORE INSERT OR UPDATE OR DELETE ON fee_structures
  FOR EACH ROW EXECUTE FUNCTION ladybird_block_archived_term_write();

DROP TRIGGER IF EXISTS trg_archive_lock_fee_structure_students ON fee_structure_students;
CREATE TRIGGER trg_archive_lock_fee_structure_students
  BEFORE INSERT OR UPDATE OR DELETE ON fee_structure_students
  FOR EACH ROW EXECUTE FUNCTION ladybird_block_archived_term_write();

DROP TRIGGER IF EXISTS trg_archive_lock_fee_structure_history ON fee_structure_history;
CREATE TRIGGER trg_archive_lock_fee_structure_history
  BEFORE INSERT ON fee_structure_history
  FOR EACH ROW EXECUTE FUNCTION ladybird_block_archived_term_write();
