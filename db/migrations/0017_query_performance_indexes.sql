-- 0017_query_performance_indexes
-- Additive indexes for the bounded attendance queries introduced in this release.
-- This file is intentionally NOT applied automatically by application deployment.
-- Apply only with the consolidated migration batch, verified backup and explicit approval.

CREATE INDEX IF NOT EXISTS idx_attendance_register_class_term_date
  ON attendance_registers (class_arm_id, session_id, term_id, att_date);

CREATE INDEX IF NOT EXISTS idx_attendance_marks_student_register_status
  ON attendance_marks (student_id, register_id, status);
