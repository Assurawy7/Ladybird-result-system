-- Slice 6 staff communications. Additive only; apply with the consolidated
-- migration set after every planned slice and release-safety check is complete.
CREATE TABLE IF NOT EXISTS staff_messages (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL,
  subject VARCHAR(160) NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (length(trim(subject)) BETWEEN 1 AND 160),
  CHECK (length(trim(body)) BETWEEN 1 AND 5000)
);

CREATE TABLE IF NOT EXISTS staff_message_recipients (
  message_id TEXT NOT NULL REFERENCES staff_messages(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ,
  PRIMARY KEY (message_id, recipient_id)
);

CREATE INDEX IF NOT EXISTS staff_messages_sender_created
  ON staff_messages (sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS staff_message_recipients_inbox
  ON staff_message_recipients (recipient_id, archived_at, read_at, message_id);

CREATE TABLE IF NOT EXISTS staff_message_deliveries (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES staff_messages(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('IN_APP','SMS','EMAIL','WHATSAPP')),
  status TEXT NOT NULL CHECK (status IN ('QUEUED','SENT','DELIVERED','FAILED')),
  idempotency_key TEXT NOT NULL UNIQUE,
  provider_reference TEXT,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (message_id, recipient_id, channel)
);

CREATE INDEX IF NOT EXISTS staff_message_deliveries_status
  ON staff_message_deliveries (status, updated_at);
