CREATE TABLE player_profiles_v8 (
  name TEXT PRIMARY KEY NOT NULL REFERENCES users(name) ON DELETE CASCADE,
  avatar INTEGER NOT NULL DEFAULT 0 CHECK(avatar >= 0 AND avatar <= 32),
  free_renamed_at INTEGER NOT NULL DEFAULT 0,
  rename_spent INTEGER NOT NULL DEFAULT 0 CHECK(rename_spent >= 0)
);
INSERT INTO player_profiles_v8 SELECT name,avatar,free_renamed_at,rename_spent FROM player_profiles;
DROP TABLE player_profiles;
ALTER TABLE player_profiles_v8 RENAME TO player_profiles;
PRAGMA user_version=8;
