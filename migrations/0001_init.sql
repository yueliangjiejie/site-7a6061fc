-- 扫描工具: the site's own tables. Applied with
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote
-- shipsite_contact_messages follows the Studio inbox contract exactly
-- (id, path, payload JSON with name/email/message, created_at).

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  google_sub TEXT UNIQUE,
  email TEXT,
  tier TEXT NOT NULL DEFAULT 'free',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS pay_orders (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  plan TEXT,
  amount_usd REAL,
  status TEXT,
  provider_ref TEXT UNIQUE,
  period_end TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pay_orders_user ON pay_orders(user_id);

CREATE TABLE IF NOT EXISTS pay_plans (
  id TEXT PRIMARY KEY,
  tier TEXT NOT NULL,
  billing_period TEXT NOT NULL,
  price_usd REAL NOT NULL,
  cloud_pages_per_month INTEGER NOT NULL,
  max_batch_pages INTEGER NOT NULL
);
INSERT OR IGNORE INTO pay_plans (id, tier, billing_period, price_usd, cloud_pages_per_month, max_batch_pages) VALUES
  ('free', 'free', 'none', 0, 0, 1),
  ('pro', 'pro', 'month', 3.99, 300, 100),
  ('pro-annual', 'pro', 'year', 39.99, 300, 100);

CREATE TABLE IF NOT EXISTS usage_counters (
  visitor_id TEXT,
  user_id TEXT,
  period TEXT NOT NULL,
  cloud_pages_used INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (visitor_id, user_id, period)
);

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  visitor_key TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL
);
