-- Neon transfer reduction. Additive only; apply later with the approved consolidated migration batch,
-- after a verified backup and explicit production approval.
-- A gzip copy (~17x smaller) of the school record, tagged with the exact revision + updated_at it was
-- made from. Function instances that do not hold the record in memory read this copy instead of the
-- ~1 MB JSONB document. The application only trusts it when revision AND updated_at match school_state,
-- so a stale copy (written by a script or an older code path) is never served; it falls back to the
-- original document. school_state itself is never modified by this migration.
CREATE TABLE IF NOT EXISTS school_state_gz (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  revision BIGINT NOT NULL CHECK (revision >= 0),
  updated_at TIMESTAMPTZ NOT NULL,
  gz BYTEA NOT NULL
);
