ALTER TABLE sessions ADD COLUMN device TEXT;
ALTER TABLE sessions ADD COLUMN device_id TEXT;
UPDATE sessions SET device_id = lower(hex(randomblob(10))) WHERE device_id IS NULL;
CREATE UNIQUE INDEX sessions_by_device ON sessions(device_id);
CREATE INDEX sessions_by_account ON sessions(account, expires);
PRAGMA user_version=3;
