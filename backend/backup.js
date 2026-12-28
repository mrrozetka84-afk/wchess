import { Database } from 'bun:sqlite';
import { dirname, join } from 'node:path';
import { prepareStorage, snapshot } from './storage.js';

if (process.env.TURSO_DATABASE_URL || process.env.TURSO_AUTH_TOKEN)
  throw Error('Use Turso backups for remote storage');
const source = prepareStorage(Database);
const target = join(dirname(source), 'backups', 'wchess-' + Date.now() + '.sqlite');
snapshot(Database, source, target);
console.log(target);
