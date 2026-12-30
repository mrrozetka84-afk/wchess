import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { remoteService, importDatabase, connectRemote } from '../backend/remote.js';
import { openDatabase, transaction } from '../backend/database.js';
import { service } from '../backend/service.js';

// Use a second SQLite connection as the durable service and throw away the
// application DB entirely between deployments. Exercise real SQL and constraints.
export async function persistence(Database,repository) {
  const store=new Database(':memory:');
  const execute=stmt=>{
    const {sql,args=[]}=typeof stmt==='string'?{sql:stmt}:stmt;
    const query=store.prepare(sql);
    if(sql.startsWith('SELECT'))return {rows:query.all(...args)};
    query.run(...args);
  };
  const client={execute,batch:stmts=>transaction(store,()=>stmts.map(execute)),close(){}};
  const start=()=>remoteService(Database,client,db=>service(db,repository(db)));
  const password='test-account-password', name='persist',cookies={};
  const ctx={cookies,cookie:(k,v)=>cookies[k]=v};
  await assert.rejects(connectRemote({TURSO_DATABASE_URL:'libsql://invalid.test'}));
  const source=openDatabase(Database,':memory:');
  const adminContext={cookies:{wc:'admin-token'},cookie:()=>{}};
  try {
    source.prepare('INSERT INTO users VALUES(?,?,?)').run('gracify','admin-salt','test-password');
    source.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update('admin-token').digest('hex'),'gracify',Date.now()+600000);
    await service(source,repository(source))({action:'register',name,password},ctx);
    source.exec("INSERT INTO coin_rewards VALUES('initial','persist',100)");
    source.exec("INSERT INTO ratings VALUES('persist',1128)");
    await importDatabase(client,source);
    await assert.rejects(importDatabase(client,source));
  } finally {source.close();}
  let server=await start();
  const run=(action,data={})=>server.handle({action,...data},ctx);
  try {
    assert.equal((await run('inbox')).name,name);
    const stale=await start();
    const bought=await run('buySkin',{skin:'flat'});
    const alt={cookies:{},cookie:()=>assert.fail('Uncommitted cookies')};
    await assert.rejects(stale.handle({action:'register',name:'other',password},alt),{status:503});
    await stale.close();
    const game=(await run('create')).game;
    await server.close();
    server=await start();
    const restored=await run('state');
    assert.equal(restored.name,name);
    assert.equal(restored.elo,1128);
    assert.equal(restored.game.code,game.code);
    assert.equal(restored.balance,bought.balance);
    assert.equal(restored.activeSkin,'flat');
    const before={...cookies};
    await run('logout');
    await server.close();
    server=await start();
    assert.equal((await server.handle({action:'state'},{...ctx,cookies:before})).name,undefined);
    assert.equal((await run('login',{name,password})).name,name);
    await server.close();
    server=await start();
    assert.equal((await run('inbox')).name,name);
    await assert.rejects(run('register',{name,password}),{status:409});
    assert.equal((await run('inbox')).activeSkin,'flat');
    await run('logout');
    const saved=client.batch;
    client.batch=()=>{throw Error('offline')};
    await assert.rejects(run('register',{name:'retry',password}),{status:503});
    assert.equal(cookies.wc,'');
    client.batch=saved;
    assert.equal((await run('register',{name:'retry',password})).name,'retry');
    await server.close();
    server=await start();
    assert.equal((await run('inbox')).name,'retry');
    const adminCall=(action,data={})=>server.handle({action,expectedName:'gracify',...data},adminContext);
    const {players}=await adminCall('adminDashboard',{search:name});
    const grant={target:name,key:players[0].key,operation:'coins',amount:25,request:'a'.repeat(32)};
    await adminCall('adminManage',grant);
    await server.close();
    server=await start();
    await adminCall('adminManage',grant);
    const dashboard=await adminCall('adminDashboard',{search:name});
    assert.equal(dashboard.players[0].balance,bought.balance+25);
    assert.equal(dashboard.history.filter(event=>event.target===name&&event.operation==='coins').length,1);
  } finally {
    await server.close();
    store.close();
  }
}
