-- 0019_timetable_safe_version_rollover
-- Preserve every published timetable version. A new draft may replace the
-- current published version only by transitioning its status to ARCHIVED.
-- Archived and published slot rows remain immutable.
CREATE OR REPLACE FUNCTION ladybird_guard_published_timetable() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE v_status TEXT; v_id TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    SELECT status INTO v_status FROM tt_versions WHERE id = OLD.version_id FOR UPDATE;
    IF v_status IN ('PUBLISHED','ARCHIVED') THEN
      RAISE EXCEPTION 'Published and archived timetable versions are immutable' USING ERRCODE = '55000';
    END IF;
    SELECT status INTO v_status FROM tt_versions WHERE id = NEW.version_id FOR UPDATE;
  ELSIF TG_OP = 'DELETE' THEN
    SELECT status INTO v_status FROM tt_versions WHERE id = OLD.version_id FOR UPDATE;
  ELSE
    SELECT status INTO v_status FROM tt_versions WHERE id = NEW.version_id FOR UPDATE;
  END IF;
  IF v_status IN ('PUBLISHED','ARCHIVED') THEN
    RAISE EXCEPTION 'Published and archived timetable versions are immutable' USING ERRCODE = '55000';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION ladybird_guard_published_timetable_version() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'PUBLISHED' THEN
    IF TG_OP = 'UPDATE'
       AND NEW.status = 'ARCHIVED'
       AND NEW.id = OLD.id
       AND NEW.created_by = OLD.created_by
       AND NEW.created_at = OLD.created_at
       AND NEW.published_at IS NOT DISTINCT FROM OLD.published_at
       AND NEW.title = OLD.title THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Published timetable versions are immutable except for safe archival during version rollover'
      USING ERRCODE = '55000';
  END IF;
  IF OLD.status = 'ARCHIVED' THEN
    RAISE EXCEPTION 'Archived timetable versions are immutable' USING ERRCODE = '55000';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
