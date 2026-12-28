import { Database } from 'bun:sqlite';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { openDatabase } from './database.js';
import { importDatabase, connectRemote } from './remote.js';

const source=process.argv[2] && resolve(process.argv[2]);
if(!source || !existsSync(source) || !statSync(source).size)throw Error('Pass the path to a Wchess SQLite backup');
const client=await connectRemote(process.env);
if(!client)throw Error('Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN');
const db=openDatabase(Database,source);
try {
  await importDatabase(client,db);
  console.log('Imported Wchess profiles:',db.prepare('SELECT COUNT(*) AS n FROM users').get().n);
} finally {db.close();client.close();}
