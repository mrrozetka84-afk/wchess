CREATE TABLE admin_player_events (
  request TEXT PRIMARY KEY NOT NULL,
  slot INTEGER NOT NULL REFERENCES admin_accounts(slot),
  actor TEXT NOT NULL,
  target TEXT NOT NULL,
  target_key TEXT NOT NULL,
  operation TEXT NOT NULL,
  amount INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX admin_player_history ON admin_player_events(created_at DESC);
PRAGMA user_version=9;
