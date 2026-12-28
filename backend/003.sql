CREATE TABLE matchmaking (
  name TEXT PRIMARY KEY NOT NULL REFERENCES users(name) ON DELETE CASCADE,
  joined_at INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX matchmaking_order ON matchmaking(joined_at, name);
PRAGMA user_version=3;
