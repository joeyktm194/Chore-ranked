import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'chore-ranked.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pin_hash TEXT NOT NULL,
  notify_enabled INTEGER NOT NULL DEFAULT 1,
  notify_days TEXT NOT NULL DEFAULT '[1,2,3]',
  notify_times TEXT NOT NULL DEFAULT '["10:00","13:00","16:00"]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'sparkles',
  points INTEGER NOT NULL,
  timed INTEGER NOT NULL DEFAULT 0,
  par_seconds INTEGER,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id INTEGER NOT NULL REFERENCES tasks(id),
  local_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  source TEXT NOT NULL DEFAULT 'melding',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS completions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id INTEGER NOT NULL REFERENCES tasks(id),
  assignment_id INTEGER REFERENCES assignments(id),
  started_at TEXT,
  finished_at TEXT NOT NULL,
  duration_seconds INTEGER,
  base_points INTEGER NOT NULL,
  speed_bonus INTEGER NOT NULL DEFAULT 0,
  assignment_bonus INTEGER NOT NULL DEFAULT 0,
  total_points INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS runs (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  task_id INTEGER NOT NULL REFERENCES tasks(id),
  assignment_id INTEGER REFERENCES assignments(id),
  started_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  keys TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS fired (key TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_completions_user ON completions(user_id, finished_at);
`);

const DEFAULT_TASKS = [
  ['Vieze kleren in de wasmand', 'shirt', 5, 1, 120],
  ['Bed verschonen', 'bed-double', 30, 1, 600],
  ['Kamer stofzuigen', 'wind', 20, 1, 600],
  ['Rondje lopen', 'footprints', 25, 0, null],
  ['Vaatwasser uitruimen', 'utensils', 15, 1, 300],
  ['Bureau opruimen', 'monitor', 15, 1, 300],
  ['Vuilnis buiten zetten', 'trash-2', 10, 1, 180],
  ['Was ophangen', 'washing-machine', 15, 1, 420],
  ['Wastafel en spiegel schoonmaken', 'droplets', 20, 1, 420],
  ['Planten water geven', 'sprout', 5, 0, null],
  ['10 minuten opruimen', 'timer', 15, 0, null],
];

const taskCount = db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n;
if (taskCount === 0) {
  const insert = db.prepare('INSERT INTO tasks (name, icon, points, timed, par_seconds) VALUES (?, ?, ?, ?, ?)');
  for (const t of DEFAULT_TASKS) insert.run(...t);
}

export function getSetting(key) {
  return db.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value ?? null;
}
export function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}
