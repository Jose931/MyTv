-- Tablas del servicio de cuentas (specs/004-mytv-profiles/data-model.md, apartado 1).
-- Se aplica en cada publicación: todo debe poder repetirse sin estropear nada.
-- Las fechas son milisegundos Unix y los identificadores, UUID.

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL,
  pass_salt TEXT NOT NULL,
  pass_iter INTEGER NOT NULL,
  fails INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER,
  iptv_enc TEXT,
  library_id TEXT,
  rev INTEGER NOT NULL DEFAULT 1,
  iptv_rev INTEGER NOT NULL DEFAULT 1,
  profiles_rev INTEGER NOT NULL DEFAULT 1,
  reset_hash TEXT,
  reset_expires INTEGER,
  reset_sent_at INTEGER
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS sessions_account ON sessions (account_id);

CREATE TABLE IF NOT EXISTS libraries (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  iptv_key TEXT NOT NULL,
  UNIQUE (account_id, iptv_key)
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  avatar TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE (account_id, name_key)
);

CREATE TABLE IF NOT EXISTS entries (
  profile_id TEXT NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  library_id TEXT NOT NULL REFERENCES libraries (id) ON DELETE CASCADE,
  list TEXT NOT NULL CHECK (list IN ('fav', 'progress')),
  item_key TEXT NOT NULL,
  data TEXT,
  changed_at INTEGER NOT NULL,
  rev INTEGER NOT NULL,
  PRIMARY KEY (profile_id, library_id, list, item_key)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS entries_library_rev ON entries (library_id, rev);
