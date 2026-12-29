CREATE TABLE player_profiles (
  name TEXT PRIMARY KEY NOT NULL REFERENCES users(name) ON DELETE CASCADE,
  avatar INTEGER NOT NULL DEFAULT 0 CHECK(avatar >= 0 AND avatar <= 30),
  free_renamed_at INTEGER NOT NULL DEFAULT 0,
  rename_spent INTEGER NOT NULL DEFAULT 0 CHECK(rename_spent >= 0)
);
PRAGMA user_version=5;
