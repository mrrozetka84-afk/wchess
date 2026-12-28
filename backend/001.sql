CREATE TABLE users (
  name TEXT PRIMARY KEY NOT NULL,
  salt TEXT NOT NULL,
  pw TEXT NOT NULL
);
CREATE TABLE sessions (
  token TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL REFERENCES users(name) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX session_expiry ON sessions(expires);
CREATE TABLE guests (id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT NOT NULL UNIQUE);
CREATE TABLE rooms (code TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)));
CREATE TABLE active (
  name TEXT PRIMARY KEY NOT NULL REFERENCES users(name),
  code TEXT NOT NULL REFERENCES rooms(code)
);
CREATE TABLE friends (
  lo TEXT NOT NULL REFERENCES users(name),
  hi TEXT NOT NULL REFERENCES users(name),
  sender TEXT NOT NULL REFERENCES users(name),
  accepted INTEGER NOT NULL DEFAULT 0 CHECK(accepted IN (0,1)),
  challenger TEXT REFERENCES users(name),
  expires INTEGER,
  PRIMARY KEY(lo,hi), CHECK(lo < hi)
);
CREATE INDEX friends_hi ON friends(hi);
CREATE TABLE coin_rewards (
  match TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount > 0)
);
CREATE INDEX rewards_owner ON coin_rewards(owner);
PRAGMA user_version=1;