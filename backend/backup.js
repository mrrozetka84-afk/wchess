import { Database } from 'bun:sqlite';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { path } from './database.js';

const db = new Database(path, {readonly:true});
const target = resolve('backups', 'wchess-' + Date.now() + '.sqlite');
mkdirSync('backups', {recursive:true});
db.prepare('VACUUM INTO ?').run(target);
db.close();
const copy = new Database(target, {readonly:true});
if (copy.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw Error('Ошибка проверки копии');
copy.close();
console.log(target);