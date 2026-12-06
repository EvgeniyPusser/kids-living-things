// SQLite database of the local server. In Stage 3 the same data lives in Supabase.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const schema = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY, role TEXT NOT NULL CHECK (role IN ('admin','teacher','student')),
  status TEXT NOT NULL CHECK (status IN ('pending','approved','deleted')),
  email TEXT UNIQUE, name TEXT, school TEXT, city TEXT, password TEXT NOT NULL, must_change INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id), expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY, teacher TEXT NOT NULL REFERENCES accounts(id), name TEXT NOT NULL, school TEXT NOT NULL,
  age TEXT NOT NULL CHECK (age IN ('teen','young')), login_name TEXT NOT NULL UNIQUE, join_code TEXT NOT NULL UNIQUE,
  join_open INTEGER NOT NULL DEFAULT 1, closed INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY REFERENCES accounts(id), class TEXT NOT NULL REFERENCES classes(id),
  nickname TEXT, nickname_key TEXT, consent INTEGER NOT NULL DEFAULT 0, UNIQUE (class, nickname_key));
CREATE TABLE IF NOT EXISTS works (
  id TEXT PRIMARY KEY, author TEXT NOT NULL REFERENCES accounts(id), class TEXT NOT NULL REFERENCES classes(id),
  status TEXT NOT NULL CHECK (status IN ('draft','published','deleted')), hidden INTEGER NOT NULL DEFAULT 0,
  help INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL, seq INTEGER NOT NULL DEFAULT 0, data TEXT, facts TEXT, picture BLOB, picture_type TEXT, picture_sha TEXT,
  created TEXT NOT NULL, updated TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS versions (
  work TEXT NOT NULL REFERENCES works(id), version INTEGER NOT NULL, saved_at TEXT NOT NULL, data TEXT,
  fingerprint TEXT NOT NULL, certificate TEXT NOT NULL UNIQUE, PRIMARY KEY (work, version));
CREATE TABLE IF NOT EXISTS lineage (child TEXT NOT NULL REFERENCES works(id), parent TEXT NOT NULL REFERENCES works(id), PRIMARY KEY (child, parent));
CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY, work TEXT NOT NULL REFERENCES works(id), author TEXT NOT NULL REFERENCES accounts(id),
  text TEXT NOT NULL, created TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY, reporter TEXT NOT NULL REFERENCES accounts(id), work TEXT REFERENCES works(id), review TEXT REFERENCES reviews(id),
  reason TEXT NOT NULL, note TEXT NOT NULL, created TEXT NOT NULL, resolved INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id), kind TEXT NOT NULL, work TEXT REFERENCES works(id),
  review TEXT REFERENCES reviews(id), created TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS counters (name TEXT PRIMARY KEY, value INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS works_author ON works(author);
CREATE INDEX IF NOT EXISTS works_status ON works(status, updated);
CREATE INDEX IF NOT EXISTS lineage_parent ON lineage(parent);
CREATE INDEX IF NOT EXISTS reviews_work ON reviews(work, created);
CREATE INDEX IF NOT EXISTS notifications_account ON notifications(account, created);
`;

export function openDb(location) {
  if (location !== ':memory:') mkdirSync(dirname(resolve(location)), { recursive: true });
  const db = new DatabaseSync(location);
  db.exec('PRAGMA busy_timeout = 5000;' + (location === ':memory:' ? '' : 'PRAGMA journal_mode = WAL;') + schema);
  // Columns added after the first version of the schema (older local databases get them here).
  const columns = db.prepare("SELECT name FROM pragma_table_info('accounts')").all().map(c => c.name);
  if (!columns.includes('must_change')) db.exec('ALTER TABLE accounts ADD COLUMN must_change INTEGER NOT NULL DEFAULT 0');
  const workColumns = db.prepare("SELECT name FROM pragma_table_info('works')").all().map(c => c.name);
  if (!workColumns.includes('facts')) db.exec('ALTER TABLE works ADD COLUMN facts TEXT');
  // Faces (2026-12-06): 'clear' | 'face' (waits for the class teacher) | 'approved' | 'rejected'.
  if (!workColumns.includes('picture_state')) db.exec("ALTER TABLE works ADD COLUMN picture_state TEXT NOT NULL DEFAULT 'clear'");
  if (!workColumns.includes('picture_at')) db.exec('ALTER TABLE works ADD COLUMN picture_at TEXT');
  const cache = new Map();
  const prepare = query => { if (!cache.has(query)) cache.set(query, db.prepare(query)); return cache.get(query); };
  const api = {
    get: (query, ...args) => prepare(query).get(...args),
    all: (query, ...args) => prepare(query).all(...args),
    run: (query, ...args) => prepare(query).run(...args),
    exec: query => db.exec(query),
    transaction(fn) {
      db.exec('BEGIN IMMEDIATE');
      try { const result = fn(); db.exec('COMMIT'); return result; } catch (error) { db.exec('ROLLBACK'); throw error; }
    },
    next(name) {
      api.run('INSERT INTO counters (name, value) VALUES (?, 1) ON CONFLICT(name) DO UPDATE SET value = value + 1', name);
      return api.get('SELECT value FROM counters WHERE name = ?', name).value;
    }
  };
  return api;
}
