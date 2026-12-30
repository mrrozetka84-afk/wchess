import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { prepareStorage } from './storage.js';

export function openDatabase(Database, file = prepareStorage(Database)) {
  if (file !== ':memory:') mkdirSync(dirname(file), {recursive:true, mode:0o700});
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
    if (version === 3) {
      db.exec(readFileSync(new URL('./004.sql', import.meta.url), 'utf8'));
      version = 4;
    }
    if (version === 4) {
      db.exec(readFileSync(new URL('./005.sql', import.meta.url), 'utf8'));
      version = 5;
    }
    if (version === 5) {
      db.exec(readFileSync(new URL('./006.sql', import.meta.url), 'utf8'));
      version = 6;
    }
    if (version === 6) {
      db.exec(readFileSync(new URL('./007.sql', import.meta.url), 'utf8'));
      version = 7;
    }
    if (version === 7) {
      db.exec(readFileSync(new URL('./008.sql', import.meta.url), 'utf8'));
      version = 8;
    }
    if (version === 8) {
      db.exec(readFileSync(new URL('./009.sql', import.meta.url), 'utf8'));
      version = 9;
    }
    if (version !== 9) throw Error('Неподдерживаемая версия БД');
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