-- Konta i logowanie. Kody, tokeny i kody odzyskiwania są tu tylko jako skróty (ACC-06, SAFE-08).
CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, created INTEGER NOT NULL);
CREATE TABLE allowed (email TEXT PRIMARY KEY);
CREATE TABLE flows (id TEXT PRIMARY KEY, jwk TEXT NOT NULL, dev TEXT NOT NULL, shared INTEGER NOT NULL, stage TEXT NOT NULL, email TEXT, user TEXT, code TEXT, code_until INTEGER, tries INTEGER NOT NULL DEFAULT 0, challenge TEXT, secret TEXT, handoff TEXT, handoff_until INTEGER, agent TEXT NOT NULL, country TEXT NOT NULL, until INTEGER NOT NULL);
CREATE TABLE passkeys (id TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, key BLOB NOT NULL, counter INTEGER NOT NULL, transports TEXT NOT NULL, name TEXT NOT NULL, created INTEGER NOT NULL, used INTEGER NOT NULL);
CREATE TABLE totp (user TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, secret TEXT NOT NULL, step INTEGER NOT NULL);
CREATE TABLE recovery (user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, hash TEXT NOT NULL, PRIMARY KEY (user, hash));
CREATE TABLE sessions (id TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, dev TEXT NOT NULL, jwk TEXT NOT NULL, shared INTEGER NOT NULL, name TEXT NOT NULL, country TEXT NOT NULL, created INTEGER NOT NULL, used INTEGER NOT NULL, confirmed INTEGER NOT NULL, challenge TEXT);
CREATE UNIQUE INDEX sessions_dev ON sessions (user, dev);
CREATE TABLE resets (user TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, started INTEGER NOT NULL, told INTEGER NOT NULL);
CREATE TABLE changes_email (user TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, email TEXT NOT NULL, code TEXT NOT NULL, until INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0);
CREATE TABLE undo_email (token TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, email TEXT NOT NULL, until INTEGER NOT NULL);
CREATE TABLE limits (key TEXT PRIMARY KEY, start INTEGER NOT NULL, n INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE events (at INTEGER NOT NULL, user TEXT, kind TEXT NOT NULL, dev TEXT, country TEXT);
CREATE INDEX events_user ON events (user, at);
-- Praca w tle: błędy do zgłoszenia właścicielowi i zlecenia odtworzenia konta z kopii (wpisuje je właściciel w panelu bazy).
CREATE TABLE problems (at INTEGER NOT NULL, name TEXT NOT NULL, problem TEXT NOT NULL);
CREATE TABLE restores (user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, result TEXT);
