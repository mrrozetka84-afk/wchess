CREATE TABLE admin_accounts (
  slot INTEGER PRIMARY KEY,
  owner TEXT UNIQUE REFERENCES users(name) ON DELETE SET NULL
);
CREATE TABLE admin_events (
  request TEXT PRIMARY KEY NOT NULL,
  slot INTEGER NOT NULL REFERENCES admin_accounts(slot),
  operation TEXT NOT NULL,
  amount INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX admin_history ON admin_events(slot, created_at DESC);
PRAGMA user_version=7;
