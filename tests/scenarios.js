import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../backend/database.js';
import { service } from '../backend/service.js';
import { ChessEngine } from '../frontend/public/engine.js';

export async function scenarios(Database, repository) {
  const temp=mkdtempSync(join(tmpdir(),'wchess-test-'));
  const path=join(temp,'test.sqlite');
  let db, handle;
  function open(){
    db=openDatabase(Database,path);
    handle=service(db,repository(db));
  }
  function player(){
    const cookies={};
    const run=(action,data={})=>handle({action,...data},{cookies,cookie:(k,v)=>cookies[k]=v});
    return {cookies,run};
  }
  open();
  try {
    const a=player(), b=player(), c=player(), password='temporary-test-pass';
    assert.equal((await a.run('inbox')).guest,'Guest#1');
    assert.equal((await b.run('inbox')).guest,'Guest#2');
    await assert.rejects(a.run('create'),{status:401});
    await a.run('register',{name:'Alice',password});
    await b.run('register',{name:'Борис',password});
    await c.run('register',{name:'carol',password});
    await assert.rejects(c.run('register',{name:'Alice',password}),{status:409});
    assert.equal(db.prepare('SELECT count(*) AS n FROM sessions WHERE token=?').get(a.cookies.wc).n,0);
    await a.run('invite',{peer:'carol'});
    assert.equal((await c.run('inbox')).count,1);
    await c.run('befriend',{peer:'alice'});
    const {game:{code}}=await a.run('create');
    await b.run('join',{code});
    await assert.rejects(c.run('join',{code}),{status:400});
    assert.equal((await c.run('watch',{peer:'alice'})).watch.code,code);
    const move={code,ply:0,from:52,to:36};
    await assert.rejects(a.run('move',move),{status:409});
    db.exec("UPDATE rooms SET data=json_set(data,'$.startsAt',0)");
    await assert.rejects(b.run('move',move),{status:400});
    await assert.rejects(a.run('move',{...move,to:20}),{status:400});
    assert.deepEqual((await a.run('move',move)).game.moves,['e4']);
    await assert.rejects(a.run('move',move),{status:409});
    db.close();open();
    const restored=await a.run('state');
    assert.equal(restored.name,'alice');
    assert.equal(restored.game.code,code);
    assert.deepEqual(restored.game.moves,['e4']);
    assert.equal(restored.game.pos.turn,'b');
    await b.run('resign',{code,ply:1});
    await assert.rejects(b.run('resign',{code,ply:1}),{status:409});
    assert.equal((await a.run('inbox')).balance,10);
    const win={id:'a'.repeat(32),side:'b',line:'f2f3-e7e5-g2g4-d8h4-'};
    assert.equal((await a.run('botWin',win)).balance,20);
    assert.equal((await a.run('botWin',win)).balance,20);
    assert.equal((await b.run('botWin',win)).reward,0);
    await assert.rejects(b.run('botWin',{...win,id:'b'.repeat(32),side:'w'}),{status:400});
    assert.equal((await a.run('inbox')).activeSkin,'classic');
    assert.deepEqual((await a.run('inbox')).ownedSkins,['classic']);
    await assert.rejects(a.run('buySkin',{skin:'standard',price:0}),{status:409});
    await assert.rejects(a.run('buySkin',{skin:'flat',price:0}),{status:409});
    await assert.rejects(a.run('equipSkin',{skin:'flat'}),{status:403});
    await assert.rejects(a.run('equipSkin',{skin:'standard'}),{status:403});
    await assert.rejects(a.run('buySkin',{skin:'fake'}),{status:404});
    db.prepare('INSERT INTO coin_rewards VALUES(?,?,?)').run('shop-test','alice',40);
    const purchase=await a.run('buySkin',{skin:'standard',price:0});
    assert.equal(purchase.balance,10);
    assert.equal(purchase.activeSkin,'standard');
    assert.equal((await a.run('buySkin',{skin:'standard'})).balance,10);
    assert.equal((await a.run('equipSkin',{skin:'classic'})).balance,10);
    assert.equal((await a.run('equipSkin',{skin:'standard'})).activeSkin,'standard');
    await assert.rejects(b.run('equipSkin',{skin:'standard'}),{status:403});
    db.close();open();
    assert.equal((await a.run('inbox')).balance,10);
    assert.equal((await a.run('inbox')).activeSkin,'standard');
    db.prepare('INSERT INTO coin_rewards VALUES(?,?,?)').run('shop-flat-test','alice',30);
    assert.equal((await a.run('buySkin',{skin:'flat'})).balance,10);
    assert.equal((await a.run('buySkin',{skin:'flat'})).activeSkin,'flat');
    assert.equal((await a.run('inbox')).balance,10);
    assert.equal((await a.run('equipSkin',{skin:'standard'})).activeSkin,'standard');
    const old=a.cookies.wc;
    await a.run('logout');
    assert.equal((await handle({action:'state'},{cookies:{...a.cookies,wc:old}})).name,undefined);
    await assert.rejects(a.run('login',{name:'alice',password:password+'!'}),{status:401});
    await a.run('login',{name:'alice',password});
    assert.notEqual(a.cookies.wc,old);
    assert.equal((await a.run('inbox')).activeSkin,'standard');
    // Matchmaking is FIFO, atomic, cancelable, and expires disconnected searches.
    assert.equal((await a.run('findMatch')).searching,true);
    assert.equal((await a.run('findMatch')).searching,true);
    assert.equal(db.prepare('SELECT count(*) AS n FROM matchmaking').get().n,1);
    assert.equal((await a.run('cancelSearch')).searching,false);
    assert.equal((await a.run('matchStatus')).searching,false);
    assert.equal((await a.run('findMatch')).searching,true);
    db.exec('UPDATE matchmaking SET expires=0');
    assert.equal((await b.run('findMatch')).searching,true);
    assert.equal((await a.run('state')).searching,false);
    assert.equal((await b.run('cancelSearch')).searching,false);
    assert.equal((await a.run('findMatch')).searching,true);
    // Reopen the DB while queued: the entry is persisted.
    db.close();open();
    assert.equal((await a.run('matchStatus')).searching,true);
    const paired=await b.run('findMatch');
    assert.equal(paired.searching,false);
    assert.equal(paired.game.matchmade,true);
    assert.deepEqual([paired.game.w,paired.game.b].sort(),['alice','борис']);
    const same=await a.run('matchStatus');
    assert.equal(same.game.code,paired.game.code);
    assert.equal(same.searching,false);
    assert.equal((await a.run('findMatch')).game.code,paired.game.code);
    assert.equal((await c.run('findMatch')).searching,true);
    assert.equal((await c.run('cancelSearch')).searching,false);
    assert.equal(db.prepare('SELECT count(*) AS n FROM matchmaking').get().n,0);
    await a.run('resign',{code:paired.game.code,ply:0});
    assert.equal((await c.run('findMatch')).searching,true);
    await c.run('logout');
    assert.equal(db.prepare('SELECT count(*) AS n FROM matchmaking').get().n,0);
    await c.run('login',{name:'carol',password});
    await a.run('challenge',{peer:'carol'});
    assert.ok((await c.run('duel',{peer:'alice'})).game.duel);
    db.exec('UPDATE sessions SET expires=0');
    assert.equal((await a.run('state')).name,undefined);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
    const E=ChessEngine();
    function perft(pos,n){return n?E.legal(pos).reduce((sum,m)=>sum+perft(E.make(pos,m),n-1),0):1}
    assert.equal(perft(E.initial(),3),8902);
    console.log('PASS: accounts, cookies, rooms, rollback, restore, friends, duel, rewards, matchmaking, integrity, perft');
  } finally {
    db.close();
    rmSync(temp,{recursive:true,force:true});
  }
}