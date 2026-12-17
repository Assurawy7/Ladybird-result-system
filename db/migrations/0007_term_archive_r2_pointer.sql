-- 0007_term_archive_r2_pointer
-- Keep immutable archive payloads in the school's private Cloudflare R2 bucket.
-- Neon stores only the small index, counts, checksum and private object key.
ALTER TABLE term_archives ADD COLUMN IF NOT EXISTS storage_key TEXT;
