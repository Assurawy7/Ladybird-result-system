-- Read-only Ladybird school data-growth audit.
-- Safe to run against production: SELECT statements only; no row or schema changes.
-- Run through the approved database console after taking note of the target school.

SELECT
  id,
  revision,
  pg_column_size(state) AS state_bytes,
  pg_size_pretty(pg_column_size(state)::bigint) AS state_size,
  updated_at
FROM school_state
WHERE id = 1;

-- Approximate byte contribution of each top-level JSONB section.
SELECT
  key AS section,
  pg_column_size(value) AS bytes,
  jsonb_typeof(value) AS value_type,
  CASE
    WHEN jsonb_typeof(value) = 'array' THEN jsonb_array_length(value)
    WHEN jsonb_typeof(value) = 'object' THEN (SELECT count(*) FROM jsonb_object_keys(value))
    ELSE NULL
  END AS item_count
FROM school_state,
     LATERAL jsonb_each(COALESCE(state, '{}'::jsonb)) AS parts(key, value)
WHERE school_state.id = 1
ORDER BY pg_column_size(value) DESC;

-- Relational growth: counts and physical table sizes (read-only).
SELECT
  relname AS table_name,
  n_live_tup AS estimated_rows,
  pg_size_pretty(pg_total_relation_size(relid)) AS total_size
FROM pg_stat_user_tables
WHERE schemaname = 'public'
  AND relname IN (
    'audit_events','attendance_registers','attendance_marks','attendance_corrections',
    'portal_notifications','announcements','invoices','invoice_items','adjustments',
    'payments','payment_reversals','fee_structure_history','school_state_changes',
    'sync_ops_applied','term_archives'
  )
ORDER BY pg_total_relation_size(relid) DESC;
