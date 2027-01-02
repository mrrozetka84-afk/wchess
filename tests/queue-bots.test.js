import {test,expect} from 'bun:test';
import {Database} from 'bun:sqlite';
import {createHash} from 'node:crypto';
import {openDatabase} from '../backend/database.js';
import {repository} from '../backend/repository.js';
import {service} from '../backend/service.js';
import {ChessEngine} from '../frontend/public/engine.js';
import {createOpponent} from '../backend/queue-bots.js';

function setup(){
  const db=openDatabase(Database,':memory:');
  const run=(q,...args)=>db.prepare(q).run(...args);
  const hash=s=>createHash('sha256').update(s).digest('hex');
  for(const name of ['alice','bob']){
    run('INSERT INTO users VALUES(?,?,?)',name,'salt','pw');
    run('INSERT INTO sessions VALUES(?,?,?)',hash(name),name,Date.now()+100000);
  }
  const repo=repository(db),handle=service(db,repo);
  const call=(action,body={},wc='alice')=>handle({action,...body},{cookies:{wc}});
  const waited=()=>run('UPDATE matchmaking SET joined_at=? WHERE name=?',Date.now()-8500,'alice');
  return {db,call,waited,run,repo};
}

test('A human can join before fallback and human-only search never spawns a bot',async()=>{
  const {db,call,waited}=setup();
  try{
    await call('findMatch');
    expect((await call('matchStatus')).searching).toBe(true);
    waited();
    expect((await call('matchStatus',{humansOnly:true})).searching).toBe(true);
    const {game}=await call('findMatch',{},'bob');
    expect(game.bot).toBeUndefined();
    expect([game.w,game.b].sort()).toEqual(['alice','bob']);
  }finally{db.close()}
});

test('Queue opponent survives polls, respects countdown and never owns a user or rating row',async()=>{
  const {db,call,waited,run,repo}=setup();
  try{
    await call('findMatch');waited();
    const {game:g,queueBots}=await call('matchStatus');
    if(!queueBots){expect(g).toBeNull();return}
    const side=g.bot.side,code=g.code;
    expect(g[side]).toContain('[BOT]');
    expect((await call('state')).game.moves.length).toBe(0);
    expect(db.prepare('SELECT count(*) n FROM active').get().n).toBe(1);
    expect(db.prepare('SELECT count(*) n FROM users').get().n).toBe(2);
    run("UPDATE rooms SET data=json_set(data,'$.startsAt',0) WHERE code=?",code);
    if(side==='b')await call('move',{code,ply:0,from:52,to:36});
    const ply=side==='w'?0:1;
    expect(repo.room(code).bot.due>0).toBe(true);
    run("UPDATE rooms SET data=json_set(data,'$.bot.due',0) WHERE code=?",code);
    const after=(await call('state')).game;
    expect(after.moves.length).toBe(1+ply);
    expect(after[side]).toBe(g[side]);
    expect(after.avatars[side]).toBe(g.avatars[side]);
    expect(after.skins[side]).toBe(g.skins[side]);
    expect((await call('state')).game.moves.length).toBe(1+ply);
    await call('resign',{code,ply:1+ply});
    expect(db.prepare('SELECT count(*) n FROM ratings').get().n).toBe(0);
    expect((await call('state',{profile:true})).stats.all.games).toBe(0);
  }finally{db.close()}
});

test('Online bot games pay once for mate and leave Elo alone',async()=>{
  const {db,call,repo}=setup();
  try{
    const E=ChessEngine(),bot=createOpponent(900,'w'),pos=E.initial();
    const g={code:'BOTTEST',bot,w:bot.name,b:'alice',pos,keys:[E.key(pos)],moves:[],startsAt:0};
    for(const [from,to] of [[53,45],[12,28],[54,38]]){
      const legal=E.legal(g.pos),m=legal.find(m=>m.from===from&&m.to===to);
      g.moves.push(E.notation(g.pos,m,legal));g.pos=E.make(g.pos,m);g.keys.push(E.key(g.pos));
    }
    repo.saveRoom(g);
    const result=await call('move',{code:g.code,ply:3,from:3,to:39});
    expect(result.balance).toBe(10);
    expect(result.game.result.eloChange).toBeUndefined();
    expect(result.game.result.kingCapture).toBeNull();
    const capture=await call('captureKing',{code:g.code,ply:4,from:39,to:60});
    expect(capture.game.result.kingCapture).toEqual({from:39,to:60});
    expect((await call('state')).balance).toBe(10);
    expect((await call('state',{profile:true})).stats.botWins).toBe(1);
  }finally{db.close()}
});

test('Only the winner can confirm a king capture, without adding a ply or paying again',async()=>{
  const {db,call,repo}=setup();
  try{
    const E=ChessEngine(),pos=E.initial();
    const g={code:'MATE',w:'bob',b:'alice',pos,keys:[E.key(pos)],moves:[],startsAt:0};
    for(const [from,to] of [[53,45],[12,28],[54,38]]){
      const legal=E.legal(g.pos),m=legal.find(m=>m.from===from&&m.to===to);
      g.moves.push(E.notation(g.pos,m,legal));g.pos=E.make(g.pos,m);g.keys.push(E.key(g.pos));
    }
    repo.saveRoom(g);
    const {game:mate,balance}=await call('move',{code:g.code,ply:3,from:3,to:39});
    const capture={code:g.code,ply:4,from:39,to:60};
    expect(mate.result.kingCapture).toBeNull();
    await expect(call('captureKing',capture,'bob')).rejects.toMatchObject({status:409});
    await expect(call('captureKing',{...capture,from:7})).rejects.toMatchObject({status:400});
    await expect(call('move',capture)).rejects.toMatchObject({status:409});
    const confirmed=await call('captureKing',capture);
    expect(confirmed.game.result.kingCapture).toEqual({from:39,to:60});
    expect(confirmed.game.moves).toEqual(mate.moves);
    expect(confirmed.game.pos).toEqual(mate.pos);
    expect(confirmed.game.result.eloChange).toEqual(mate.result.eloChange);
    expect((await call('captureKing',capture)).balance).toBe(balance);
    expect((await call('state',{},'bob')).game.result.kingCapture).toEqual({from:39,to:60});
  }finally{db.close()}
});
