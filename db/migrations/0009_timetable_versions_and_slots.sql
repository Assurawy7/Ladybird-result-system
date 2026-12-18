-- Slice 6 timetable storage. Additive only; applied later with the consolidated migration set.
CREATE TABLE IF NOT EXISTS tt_versions (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('DRAFT','PUBLISHED','ARCHIVED')),
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ,
  title TEXT NOT NULL DEFAULT 'School timetable'
);

CREATE TABLE IF NOT EXISTS tt_slots (
  id TEXT PRIMARY KEY,
  version_id TEXT NOT NULL REFERENCES tt_versions(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  period_no SMALLINT NOT NULL CHECK (period_no BETWEEN 1 AND 20),
  starts_at TIME NOT NULL,
  ends_at TIME NOT NULL,
  class_arm_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  teacher_id TEXT NOT NULL,
  room TEXT,
  CHECK (ends_at > starts_at),
  UNIQUE (version_id, class_arm_id, day_of_week, period_no)
);

CREATE UNIQUE INDEX IF NOT EXISTS tt_no_teacher_overlap
  ON tt_slots (version_id, teacher_id, day_of_week, period_no);
CREATE UNIQUE INDEX IF NOT EXISTS tt_no_room_overlap
  ON tt_slots (version_id, lower(room), day_of_week, period_no)
  WHERE room IS NOT NULL AND length(trim(room)) > 0;
CREATE INDEX IF NOT EXISTS tt_slots_class_day
  ON tt_slots (version_id, class_arm_id, day_of_week, period_no);
CREATE INDEX IF NOT EXISTS tt_versions_status_created
  ON tt_versions (status, created_at DESC);

CREATE OR REPLACE FUNCTION ladybird_guard_published_timetable() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE v_status TEXT; v_id TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN v_id := OLD.version_id; ELSE v_id := NEW.version_id; END IF;
  SELECT status INTO v_status FROM tt_versions WHERE id = v_id FOR UPDATE;
  IF v_status = 'PUBLISHED' THEN
    RAISE EXCEPTION 'Published timetable versions are immutable' USING ERRCODE = '55000';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tt_slots_immutable_published ON tt_slots;
CREATE TRIGGER tt_slots_immutable_published
  BEFORE INSERT OR UPDATE OR DELETE ON tt_slots
  FOR EACH ROW EXECUTE FUNCTION ladybird_guard_published_timetable();

CREATE OR REPLACE FUNCTION ladybird_guard_published_timetable_version() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'PUBLISHED' THEN
    RAISE EXCEPTION 'Published timetable versions are immutable' USING ERRCODE = '55000';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tt_versions_immutable_published ON tt_versions;
CREATE TRIGGER tt_versions_immutable_published
  BEFORE UPDATE OR DELETE ON tt_versions
  FOR EACH ROW EXECUTE FUNCTION ladybird_guard_published_timetable_version();

CREATE OR REPLACE FUNCTION ladybird_check_timetable_slot_overlap() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM tt_slots s
    WHERE s.version_id = NEW.version_id
      AND s.day_of_week = NEW.day_of_week
      AND s.id <> NEW.id
      AND s.starts_at < NEW.ends_at
      AND s.ends_at > NEW.starts_at
      AND (
        s.class_arm_id = NEW.class_arm_id OR
        s.teacher_id = NEW.teacher_id OR
        (NEW.room IS NOT NULL AND length(trim(NEW.room)) > 0 AND lower(trim(s.room)) = lower(trim(NEW.room)))
      )
  ) THEN
    RAISE EXCEPTION 'Timetable slot overlaps an existing class, teacher or room booking'
      USING ERRCODE = '23505', CONSTRAINT = 'tt_slot_time_overlap';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tt_slots_no_time_overlap ON tt_slots;
CREATE TRIGGER tt_slots_no_time_overlap
  BEFORE INSERT OR UPDATE ON tt_slots
  FOR EACH ROW EXECUTE FUNCTION ladybird_check_timetable_slot_overlap();
