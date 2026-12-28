CREATE TABLE skin_purchases (
  owner TEXT NOT NULL,
  skin TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount > 0),
  purchased_at INTEGER NOT NULL,
  PRIMARY KEY(owner,skin)
);
CREATE TABLE skin_selection (
  owner TEXT PRIMARY KEY NOT NULL,
  skin TEXT NOT NULL
);
PRAGMA user_version=2;
