CREATE TABLE IF NOT EXISTS profile_images (
  owner INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('avatar', 'cover')),
  version TEXT NOT NULL UNIQUE,
  bytes BLOB NOT NULL,
  PRIMARY KEY (owner, kind)
);
PRAGMA user_version=2;
