// Optional persistence for a single server on an ephemeral host.
// SQLite runs the game locally. Mirror only changed rows, including revoked sessions.
// A new deployment rebuilds its cache from Turso before accepting requests.
import { openDatabase, transaction } from './database.js';

const tables=['users','sessions','guests','rooms','active','friends','coin_rewards','skin_purchases','skin_selection','finisher_selection','ratings','player_profiles','admin_accounts','admin_events','admin_player_events'];
// Matchmaking leases expire after a few seconds and must not survive restarts.
const schema=[
  'CREATE TABLE IF NOT EXISTS wchess_revision (id INTEGER PRIMARY KEY CHECK(id=1), version INTEGER NOT NULL)',
  'INSERT OR IGNORE INTO wchess_revision VALUES(1,0)',
  'CREATE TABLE IF NOT EXISTS wchess_records (kind TEXT NOT NULL, k TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(kind,k))'
];
const revision='SELECT version FROM wchess_revision WHERE id=1';
const upsert='INSERT INTO wchess_records(kind,k,data) VALUES(?,?,?) ON CONFLICT(kind,k) DO UPDATE SET data=excluded.data';

export async function connectRemote(env) {
  const url=env.TURSO_DATABASE_URL?.trim(), authToken=env.TURSO_AUTH_TOKEN?.trim();
  if(!url && !authToken)return null;
  if(!authToken || !url || !['libsql:','https:'].includes(new URL(url).protocol))
    throw Error('Set both TURSO_DATABASE_URL and TURSO_AUTH_TOKEN');
  const {createClient}=await import('@libsql/client/web');
  return createClient({url:url.replace(/^libsql:/,'https:'),authToken,
    fetch:(request,init)=>fetch(request,{...init,signal:AbortSignal.timeout(10000)})});
}

function columns(db,table) {
  const fields=db.prepare('PRAGMA table_info('+table+')').all();
  return {names:fields.map(c=>c.name),key:fields.filter(c=>c.pk).map(c=>c.name)};
}

function track(db) {
  db.exec('CREATE TEMP TABLE pending(kind TEXT,k TEXT,data TEXT,PRIMARY KEY(kind,k))');
  for(const table of tables){
    const {names,key}=columns(db,table);
    for(const op of ['INSERT','UPDATE','DELETE']){
      const prefix=op==='DELETE'?'OLD.':'NEW.';
      const encode=cols=>'json_array('+cols.map(c=>prefix+c).join(',')+')';
      const data=op==='DELETE'?'NULL':encode(names);
      db.exec(`CREATE TEMP TRIGGER log_${table}_${op} AFTER ${op} ON main.${table}
        BEGIN
          INSERT INTO pending(kind,k,data) VALUES('${table}',${encode(key)},${data})
          ON CONFLICT(kind,k) DO UPDATE SET data=excluded.data;
        END`);
    }
  }
}

async function commit(client, version, changes) {
  // A stale deployment must fail the entire batch instead of overwriting newer profiles.
  await client.batch([
    {sql:'UPDATE wchess_revision SET version=CASE WHEN version=? THEN version+1 ELSE NULL END WHERE id=1',args:[version]},
    ...changes.map(({kind,k,data})=>data===null
      ? {sql:'DELETE FROM wchess_records WHERE kind=? AND k=?',args:[kind,k]}
      : {sql:upsert,args:[kind,k,data]})
  ],'write');
}

// Explicit one-time import into an empty remote database. Never merge accounts by username.
export async function importDatabase(client,db) {
  await client.batch(schema,'write');
  const changes=[];
  transaction(db,()=>{
    for(const table of tables){
      const {names,key}=columns(db,table);
      for(const row of db.prepare(`SELECT json_array(${key}) AS k,json_array(${names}) AS data FROM ${table}`).all())
        changes.push({kind:table,...row});
    }
  });
  if(!changes.length)throw Error('Source database is empty');
  await commit(client,0,changes);
}

async function restore(client,db) {
  const version=Number((await client.execute(revision)).rows[0].version);
  if(version===0)return version;
  if(!Number.isSafeInteger(version) || version<1)throw Error('Invalid Wchess storage revision');
  for(const table of tables) {
    const {names}=columns(db,table);
    const insert=db.prepare(`INSERT INTO ${table}(${names}) VALUES(${names.map(()=>'?')})`);
    let after='';
    for(;;){
      const {rows}=await client.execute({
        sql:'SELECT k,data FROM wchess_records WHERE kind=? AND k>? ORDER BY k LIMIT 100',
        args:[table,after]
      });
      for(const row of rows) {
        insert.run(...JSON.parse(row.data));
        after=row.k;
      }
      if(rows.length<100)break;
    }
  }
  if(Number((await client.execute(revision)).rows[0].version)!==version)
    throw Error('Storage changed during restore, retry startup');
  return version;
}

// Serialize API calls while a remote commit is in flight. Never publish cookies or
// serve unconfirmed changes after a failed write, even if the response was lost.
export async function remoteService(Database,client,makeHandler) {
  await client.batch(schema,'write');
  let db, version, handler, queue=Promise.resolve(), pending=0;
  async function load(){
    const next=openDatabase(Database,':memory:');
    try {
      version=await restore(client,next);
      track(next);
      handler=makeHandler(next);
      db=next;
    } catch(e){ next.close();throw e; }
  }
  await load();
  async function call(data,ctx) {
    const cookies=[];
    let result,failure;
    try {
      if(!db)await load();
      try {result=await handler(data,{...ctx,cookie:(...args)=>cookies.push(args)});}
      catch(e){failure=e;}
      const changes=db.prepare('SELECT * FROM pending').all();
      if(changes.length){
        await commit(client,version,changes);
        version++;
        db.exec('DELETE FROM pending');
      }
    } catch {
      db?.close();db=null;
      console.error('Remote persistence unavailable. Check the Turso connection and database revision.');
      throw Object.assign(Error('Storage unavailable, retry shortly'),{status:503});
    }
    for(const args of cookies)ctx.cookie(...args);
    if(failure)throw failure;
    return result;
  }
  return {
    handle(data,ctx){
      if(pending>=128)throw Object.assign(Error('Storage busy, retry shortly'),{status:503});
      pending++;
      const result=queue.then(()=>call(data,ctx)).finally(()=>{pending--});
      queue=result.catch(()=>{});
      return result;
    },
    healthy:()=>!!db,
    async close(){await queue;db?.close();client.close();}
  };
}
