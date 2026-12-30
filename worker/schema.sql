-- Consent rooms. No names, no messages: only salted hashes and choices.
CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  admin_hash TEXT NOT NULL,
  threshold INTEGER NOT NULL,
  member_count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  minhash TEXT,
  min_overlap REAL
);
CREATE TABLE IF NOT EXISTS members (
  room_id TEXT NOT NULL,
  member_hash TEXT NOT NULL,
  PRIMARY KEY (room_id, member_hash)
);
CREATE TABLE IF NOT EXISTS consents (
  room_id TEXT NOT NULL,
  member_hash TEXT NOT NULL,
  choice TEXT NOT NULL CHECK (choice IN ('in', 'out', 'anon')),
  PRIMARY KEY (room_id, member_hash)
);
CREATE TABLE IF NOT EXISTS witnesses (
  room_id TEXT NOT NULL,
  member_hash TEXT NOT NULL,
  sketch TEXT NOT NULL,
  PRIMARY KEY (room_id, member_hash)
);
CREATE TABLE IF NOT EXISTS ip_hits (
  ip_hash TEXT NOT NULL,
  day INTEGER NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (ip_hash, day)
);
CREATE INDEX IF NOT EXISTS rooms_expiry ON rooms (expires_at);
