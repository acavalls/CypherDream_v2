CREATE TABLE IF NOT EXISTS datasets (
  id                 TEXT PRIMARY KEY,
  owner              TEXT NOT NULL,
  price_wei          NUMERIC(78, 0) NOT NULL,
  active             BOOLEAN NOT NULL,
  metadata           JSONB NOT NULL DEFAULT '{}'::jsonb,
  state_block        BIGINT NOT NULL,
  state_log_index    INTEGER NOT NULL,
  metadata_block     BIGINT NOT NULL DEFAULT 0,
  metadata_log_index INTEGER NOT NULL DEFAULT -1,
  last_tx_hash       TEXT NOT NULL,
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS catalog_events (
  idempotency_key   TEXT PRIMARY KEY,
  dataset_id        TEXT NOT NULL,
  event_type        TEXT NOT NULL,
  owner             TEXT NOT NULL,
  block_number      BIGINT NOT NULL,
  transaction_index INTEGER NOT NULL,
  log_index         INTEGER NOT NULL,
  tx_hash           TEXT NOT NULL,
  payload           JSONB NOT NULL,
  applied_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS datasets_active_idx ON datasets (active);
CREATE INDEX IF NOT EXISTS datasets_owner_idx ON datasets (owner);
CREATE INDEX IF NOT EXISTS catalog_events_dataset_idx ON catalog_events (dataset_id);
