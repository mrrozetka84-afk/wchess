import { existsSync, mkdirSync, linkSync, unlinkSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve, dirname, join, isAbsolute, relative, sep } from 'node:path';
import { randomUUID } from 'node:crypto';

// Resolve storage at server startup, never during a build or an in-memory test.
export function storagePlan(env, {cwd=process.cwd(), home=homedir(), disk='/var/data'}={}) {
  const render = Boolean(env.RENDER_EXTERNAL_URL || env.RENDER_SERVICE_TYPE === 'web' || env.RENDER === 'true');
  const previous = resolve(cwd, 'data/wchess.sqlite');
  const legacy = env.DB && resolve(cwd, dirname(env.DB), 'wchess-v2.sqlite');
  const configured = env.DB_PATH?.trim();
  const explicit = configured && resolve(cwd, configured);
  const old = explicit || legacy || previous;
  let file;
  if (render) {
    // Don't recreate a missing mount as an ordinary directory on the ephemeral filesystem.
    const volume=resolve(env.WCHESS_VOLUME || disk);
    const inside=path=>{
      if(!path)return false;
      const rel=relative(volume,path);
      return rel && !isAbsolute(rel) && rel!=='..' && !rel.startsWith('..'+sep);
    };
    if (!existsSync(volume)) throw Error('Wchess: Render Free requires TURSO_DATABASE_URL and TURSO_AUTH_TOKEN. For a paid disk mount /var/data or set WCHESS_VOLUME to its mount point.');
    if(configured && isAbsolute(configured) && !inside(explicit))
      throw Error('DB_PATH must be inside the Wchess persistent disk. Check WCHESS_VOLUME.');
    file = inside(old) ? old : join(volume, 'wchess-v2.sqlite');
  } else {
    file = join(home, '.wchess', 'wchess.sqlite');
    if (explicit && (isAbsolute(configured) || explicit !== previous)) file=explicit;
    else if (!explicit && legacy) file=legacy;
  }
  return {file, from:old !== file && existsSync(old) ? old : null};
}

// Copy a consistent snapshot including WAL. Publish only a verified file, never overwrite a database.
export function snapshot(Database, source, target) {
  mkdirSync(dirname(target), {recursive:true, mode:0o700});
  const tmp = target + '.' + randomUUID() + '.tmp';
  const db = new Database(source, {readonly:true, readOnly:true});
  try {
    const version=db.prepare('PRAGMA user_version').get().user_version;
    if (version < 1 || version > 3) throw Error('Unrecognized Wchess database');
    db.prepare('SELECT name, salt, pw FROM users LIMIT 0').all();
    db.prepare('SELECT token, name, expires FROM sessions LIMIT 0').all();
    db.prepare('VACUUM INTO ?').run(tmp);
    chmodSync(tmp, 0o600);
    const copy=new Database(tmp, {readonly:true, readOnly:true});
    try {
      if(copy.prepare('PRAGMA quick_check').get().quick_check !== 'ok' ||
         copy.prepare('PRAGMA foreign_key_check').get()) throw Error('Wchess database check failed');
    } finally { copy.close(); }
    linkSync(tmp, target);
  } finally {
    db.close();
    if (existsSync(tmp)) unlinkSync(tmp);
  }
}

export function prepareStorage(Database, plan=storagePlan(process.env)) {
  const {file,from}=plan;
  if (!existsSync(file) && from) {
    snapshot(Database, from, file);
    console.log('Wchess: migrated SQLite from', from, 'to', file);
  }
  return file;
}
