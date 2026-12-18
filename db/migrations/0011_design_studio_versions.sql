-- 0011_design_studio_versions: append-only design history with an atomic published pointer.
-- Per-school database isolation supplies the school boundary; no existing school rows are modified.
CREATE TABLE IF NOT EXISTS school_design_versions (
  id TEXT PRIMARY KEY,
  version_number BIGINT NOT NULL UNIQUE,
  created_by TEXT NOT NULL,
  label VARCHAR(120) NOT NULL DEFAULT 'School design',
  config JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS school_design_publication (
  singleton_id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (singleton_id = 1),
  version_id TEXT NOT NULL REFERENCES school_design_versions(id),
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE OR REPLACE FUNCTION ladybird_design_version_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Published design history is append-only' USING ERRCODE = '55000';
END;
$$;
DROP TRIGGER IF EXISTS school_design_versions_immutable ON school_design_versions;
CREATE TRIGGER school_design_versions_immutable
  BEFORE UPDATE OR DELETE ON school_design_versions
  FOR EACH ROW EXECUTE FUNCTION ladybird_design_version_immutable();
CREATE INDEX IF NOT EXISTS school_design_versions_created
  ON school_design_versions (created_at DESC);
