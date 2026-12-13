-- 0003_fees  (ADDITIVE ONLY - new tables/sequences/view; no existing table or row is touched)
--
-- School fees: categories, fee items (structures), student invoices, MANUAL payments
-- (cash / bank transfer / POS), approved adjustments, immutable receipts and reversals.
-- Decisions: D4 money is stored as whole KOBO in BIGINT (never floating point).
--            D5 there are NO online payments - nothing here stores gateway data or card/bank credentials.
--
-- student_id / class_arm_id / session_id / term_id are SOFT references to ids inside school_state (JSONB):
-- PostgreSQL cannot enforce a foreign key into JSON. Invoices therefore SNAPSHOT the names they need, so
-- history stays readable even if a student is later renamed or moved.
--
-- Money records are append-only: payments, payment_reversals, fee_structure_history and invoice_items can
-- never be updated or deleted (a mistake is corrected with a reversal / void, which is itself recorded).

CREATE SEQUENCE IF NOT EXISTS invoice_no_seq;
CREATE SEQUENCE IF NOT EXISTS receipt_no_seq;

CREATE TABLE IF NOT EXISTS fee_categories (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  description  TEXT NOT NULL DEFAULT '',
  active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_by   TEXT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_fee_categories_name ON fee_categories (lower(name));

-- A fee item the school charges. scope: ALL students, one CLASS, or an explicit list of STUDENTS (a group / individual).
CREATE TABLE IF NOT EXISTS fee_structures (
  id            TEXT PRIMARY KEY,
  category_id   TEXT NOT NULL REFERENCES fee_categories (id) ON DELETE RESTRICT,
  name          TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  amount_kobo   BIGINT NOT NULL CHECK (amount_kobo >= 0),
  scope         TEXT NOT NULL CHECK (scope IN ('ALL', 'CLASS', 'STUDENTS')),
  class_arm_id  TEXT NULL,
  session_id    TEXT NOT NULL,
  term_id       TEXT NULL,
  due_date      DATE NULL,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_by    TEXT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_structure_class CHECK (scope <> 'CLASS' OR class_arm_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_fee_structures_session ON fee_structures (session_id, term_id);

CREATE TABLE IF NOT EXISTS fee_structure_students (
  fee_id      TEXT NOT NULL REFERENCES fee_structures (id) ON DELETE RESTRICT,
  student_id  TEXT NOT NULL,
  PRIMARY KEY (fee_id, student_id)
);

-- Every change to a fee item is kept (configuration history).
CREATE TABLE IF NOT EXISTS fee_structure_history (
  id          BIGSERIAL PRIMARY KEY,
  fee_id      TEXT NOT NULL REFERENCES fee_structures (id) ON DELETE RESTRICT,
  changed_by  TEXT NULL,
  changed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  action      TEXT NOT NULL,
  snapshot    JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS invoices (
  id            TEXT PRIMARY KEY,
  invoice_no    TEXT NOT NULL UNIQUE,
  student_id    TEXT NOT NULL,
  student_name  TEXT NOT NULL,
  admission_no  TEXT NOT NULL DEFAULT '',
  class_arm_id  TEXT NULL,
  class_label   TEXT NOT NULL DEFAULT '',
  session_id    TEXT NOT NULL,
  session_name  TEXT NOT NULL DEFAULT '',
  term_id       TEXT NOT NULL,
  term_name     TEXT NOT NULL DEFAULT '',
  due_date      DATE NULL,
  created_by    TEXT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  void_at       TIMESTAMPTZ NULL,
  void_by       TEXT NULL,
  void_reason   TEXT NULL,
  CONSTRAINT chk_invoice_void CHECK ((void_at IS NULL AND void_reason IS NULL) OR (void_at IS NOT NULL AND void_reason IS NOT NULL))
);
-- one LIVE invoice per student per session+term (generating again adds missing items to it, never a second invoice).
-- A voided invoice is kept for history and frees the slot, so a corrected invoice can be generated.
CREATE UNIQUE INDEX IF NOT EXISTS ux_invoices_student_term ON invoices (student_id, session_id, term_id) WHERE void_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_invoices_class ON invoices (class_arm_id, session_id, term_id);

CREATE TABLE IF NOT EXISTS invoice_items (
  id           TEXT PRIMARY KEY,
  invoice_id   TEXT NOT NULL REFERENCES invoices (id) ON DELETE RESTRICT,
  fee_id       TEXT NULL REFERENCES fee_structures (id) ON DELETE RESTRICT,
  category     TEXT NOT NULL DEFAULT '',
  description  TEXT NOT NULL,
  amount_kobo  BIGINT NOT NULL CHECK (amount_kobo >= 0)
);
-- a fee item can appear on an invoice only once (makes invoice generation safe to repeat)
CREATE UNIQUE INDEX IF NOT EXISTS ux_invoice_items_fee ON invoice_items (invoice_id, fee_id) WHERE fee_id IS NOT NULL;

-- Discounts / scholarships / waivers / special reductions, with an approval trail.
CREATE TABLE IF NOT EXISTS adjustments (
  id            TEXT PRIMARY KEY,
  invoice_id    TEXT NOT NULL REFERENCES invoices (id) ON DELETE RESTRICT,
  kind          TEXT NOT NULL CHECK (kind IN ('DISCOUNT', 'SCHOLARSHIP', 'WAIVER', 'REDUCTION')),
  amount_kobo   BIGINT NOT NULL CHECK (amount_kobo > 0),
  reason        TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  requested_by  TEXT NOT NULL,
  requested_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_by    TEXT NULL,
  decided_at    TIMESTAMPTZ NULL,
  decision_note TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_adjustments_invoice ON adjustments (invoice_id);

-- Money actually received. Immutable. One row = one receipt.
CREATE TABLE IF NOT EXISTS payments (
  id               TEXT PRIMARY KEY,
  receipt_no       TEXT NOT NULL UNIQUE,
  invoice_id       TEXT NOT NULL REFERENCES invoices (id) ON DELETE RESTRICT,
  amount_kobo      BIGINT NOT NULL CHECK (amount_kobo > 0),
  method           TEXT NOT NULL CHECK (method IN ('CASH', 'TRANSFER', 'POS')),
  reference        TEXT NULL,
  paid_on          DATE NOT NULL,
  note             TEXT NOT NULL DEFAULT '',
  recorded_by      TEXT NOT NULL,
  recorded_by_name TEXT NOT NULL DEFAULT '',
  recorded_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  client_op_id     TEXT NULL,
  CONSTRAINT chk_payment_reference CHECK (method = 'CASH' OR (reference IS NOT NULL AND length(btrim(reference)) > 0))
);
-- the same bank/POS reference can never be recorded twice
CREATE UNIQUE INDEX IF NOT EXISTS ux_payments_reference ON payments (lower(btrim(reference))) WHERE reference IS NOT NULL AND length(btrim(reference)) > 0;
-- a retried / replayed submission (offline sync) is recognised and never applied twice
CREATE UNIQUE INDEX IF NOT EXISTS ux_payments_client_op ON payments (client_op_id) WHERE client_op_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments (invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_paid_on ON payments (paid_on);

-- A mistaken payment is never deleted: it is reversed, with a reason and the person responsible.
CREATE TABLE IF NOT EXISTS payment_reversals (
  id           TEXT PRIMARY KEY,
  payment_id   TEXT NOT NULL UNIQUE REFERENCES payments (id) ON DELETE RESTRICT,
  reason       TEXT NOT NULL CHECK (length(btrim(reason)) >= 5),
  reversed_by  TEXT NOT NULL,
  reversed_by_name TEXT NOT NULL DEFAULT '',
  reversed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---- immutability: finance history can only be added to ----
CREATE OR REPLACE FUNCTION fin_block_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% is append-only: % is not allowed (use a reversal / void instead)', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fin_block_delete() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% records can never be deleted', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_payments_immutable ON payments;
CREATE TRIGGER trg_payments_immutable BEFORE UPDATE OR DELETE ON payments FOR EACH ROW EXECUTE FUNCTION fin_block_change();
DROP TRIGGER IF EXISTS trg_reversals_immutable ON payment_reversals;
CREATE TRIGGER trg_reversals_immutable BEFORE UPDATE OR DELETE ON payment_reversals FOR EACH ROW EXECUTE FUNCTION fin_block_change();
DROP TRIGGER IF EXISTS trg_fee_history_immutable ON fee_structure_history;
CREATE TRIGGER trg_fee_history_immutable BEFORE UPDATE OR DELETE ON fee_structure_history FOR EACH ROW EXECUTE FUNCTION fin_block_change();
DROP TRIGGER IF EXISTS trg_invoice_items_immutable ON invoice_items;
CREATE TRIGGER trg_invoice_items_immutable BEFORE UPDATE OR DELETE ON invoice_items FOR EACH ROW EXECUTE FUNCTION fin_block_change();
-- invoices and adjustments change state (void / approval) but are never deleted
DROP TRIGGER IF EXISTS trg_invoices_nodelete ON invoices;
CREATE TRIGGER trg_invoices_nodelete BEFORE DELETE ON invoices FOR EACH ROW EXECUTE FUNCTION fin_block_delete();
DROP TRIGGER IF EXISTS trg_adjustments_nodelete ON adjustments;
CREATE TRIGGER trg_adjustments_nodelete BEFORE DELETE ON adjustments FOR EACH ROW EXECUTE FUNCTION fin_block_delete();

-- ---- balances are DERIVED, never typed in ----
CREATE OR REPLACE VIEW invoice_balances AS
SELECT
  i.id AS invoice_id,
  COALESCE((SELECT SUM(amount_kobo) FROM invoice_items it WHERE it.invoice_id = i.id), 0)::BIGINT AS items_kobo,
  COALESCE((SELECT SUM(amount_kobo) FROM adjustments a WHERE a.invoice_id = i.id AND a.status = 'APPROVED'), 0)::BIGINT AS adjustments_kobo,
  COALESCE((SELECT SUM(p.amount_kobo) FROM payments p WHERE p.invoice_id = i.id
            AND NOT EXISTS (SELECT 1 FROM payment_reversals r WHERE r.payment_id = p.id)), 0)::BIGINT AS paid_kobo
FROM invoices i;
