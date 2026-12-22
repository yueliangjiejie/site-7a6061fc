-- One row per issued sign-in attempt. The callback consumes its row
-- atomically (DELETE ... WHERE state = ? AND browser_proof = ? AND expires_at > ?)
-- BEFORE exchanging the authorization code, so a second start in another tab
-- never overwrites the first attempt's proof and a callback can never be
-- replayed. Attempts expire after 600 seconds.
CREATE TABLE IF NOT EXISTS auth_states (
  state TEXT PRIMARY KEY,
  browser_proof TEXT NOT NULL,
  next TEXT NOT NULL DEFAULT '/',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
