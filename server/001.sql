CREATE TABLE IF NOT EXISTS accounts (
 id INTEGER PRIMARY KEY, handle TEXT NOT NULL UNIQUE COLLATE NOCASE,
 pass TEXT, details TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 digest TEXT PRIMARY KEY, account INTEGER REFERENCES accounts(id), expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS spaces (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, details TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
 id TEXT PRIMARY KEY, channel TEXT NOT NULL, author INTEGER NOT NULL REFERENCES accounts(id),
 sent INTEGER NOT NULL, details TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_by_room ON messages(channel,sent);
CREATE TABLE IF NOT EXISTS files (
 id TEXT PRIMARY KEY, owner INTEGER REFERENCES accounts(id), message TEXT REFERENCES messages(id) ON DELETE CASCADE,
 name TEXT, type TEXT, bytes BLOB, created INTEGER
);
CREATE TABLE IF NOT EXISTS reports (
 id INTEGER PRIMARY KEY, reporter INTEGER REFERENCES accounts(id), subject INTEGER REFERENCES accounts(id), reason TEXT, note TEXT, created INTEGER
);
CREATE TABLE IF NOT EXISTS subscriptions (
 account INTEGER PRIMARY KEY REFERENCES accounts(id), external TEXT UNIQUE, status TEXT, link TEXT, until INTEGER, ending INTEGER DEFAULT 0
);
PRAGMA user_version=1;
