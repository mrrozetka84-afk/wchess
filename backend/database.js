import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

// Preserve the older store if a legacy DB environment variable is still set.
const legacy = process.env.DB;
const render = Boolean(process.env.RENDER_EXTERNAL_URL || process.env.RENDER_SERVICE_TYPE === 'web');
export const path = resolve(process.env.DB_PATH || (legacy ? resolve(dirname(legacy),'wchess-v2.sqlite') :
  render && existsSync('/var/data') ? '/var/data/wchess-v2.sqlite' : 'data/wchess.sqlite'));
if (render && !process.env.DB_PATH && !legacy && !existsSync('/var/data'))
  console.warn('Render: SQLite is on the ephemeral filesystem. Attach a persistent disk to retain data.');

export function openDatabase(Database, file = path) {
  if (file !== ':memory:') mkdirSync(dirname(file), {recursive:true});
  const db = new Database(file, {create:true});
  db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
  db.exec('BEGIN IMMEDIATE');
  try {
    let version = db.prepare('PRAGMA user_version').get().user_version;
    if (version === 0) {
      db.exec(readFileSync(new URL('./001.sql', import.meta.url), 'utf8'));
      version = 1;
    }
    if (version === 1) {
      db.exec(readFileSync(new URL('./002.sql', import.meta.url), 'utf8'));
      version = 2;
    }
    if (version === 2) {
      db.exec(readFileSync(new URL('./003.sql', import.meta.url), 'utf8'));
      version = 3;
    }
    if (version !== 3) throw Error('Неподдерживаемая версия БД');
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    db.close();
    throw e;
  }
  return db;
}

export function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const value = fn();
    db.exec('COMMIT');
    return value;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}