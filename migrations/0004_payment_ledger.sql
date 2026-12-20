-- LIVE webhook hardening (orq_rtzghdqijr): compatible additions only, no
-- destructive operations. Applied with
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote

-- subscription.payment_succeeded accounting on the LIVE path, idempotent per
-- (event_id, order_id); the dedup marker (webhook_events) is only written
-- after successful processing, so a failed delivery is retried and the
-- charge is never lost.
CREATE TABLE IF NOT EXISTS payment_ledger (
  event_id TEXT NOT NULL,
  order_id TEXT,
  plan TEXT,
  amount_usd REAL,
  currency TEXT,
  recorded_at TEXT NOT NULL,
  PRIMARY KEY (event_id, order_id)
);

-- Per-order state-machine bookkeeping for pay_orders (canceling keeps the
-- period; out-of-order events must not overwrite a newer state). Older
-- databases predate this column.
ALTER TABLE pay_orders ADD COLUMN status_updated_at TEXT;
