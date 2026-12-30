import {test,expect} from 'bun:test';
import {Database} from 'bun:sqlite';
import {createHash} from 'node:crypto';
import {openDatabase} from '../backend/database.js';
import {repository} from '../backend/repository.js';
import {service} from '../backend/service.js';

function setup(names){
  const db=openDatabase(Database,':memory:');
  const hash=s=>createHash('sha256').update(s).digest('hex');
  function add(name,key=name){
    db.prepare('INSERT INTO users VALUES(?,?,?)').run(name,'salt','pw');
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(key),name,Date.now()+100000);
  }
  names.forEach(n=>add(n));
  let handle;
  function restart(){handle=service(db,repository(db))}
  restart();
  const call=(key,action,body={})=>handle({action,profile:true,...body},{cookies:{wc:key}});
  const grant=(key,body={})=>call(key,'adminSelf',{operation:'coins',amount:1000,expectedName:key,request:'a'.repeat(32),...body});
  return {db,add,restart,call,grant};
}

test('Admin grants require an existing account and do not follow a reused nickname',async()=>{
  const {db,call,grant,add,restart}=setup(['gracify','other']);
  try{
    await expect(grant('guest')).rejects.toThrow();
    await expect(grant('other',{expectedName:'gracify',admin:true})).rejects.toThrow();
    add('mittens');
    await call('gracify','changeNick',{nick:'renamed',expectedName:'gracify'});
    add('gracify','replacement');
    restart();
    await expect(grant('mittens')).rejects.toThrow();
    await expect(grant('replacement',{expectedName:'gracify'})).rejects.toThrow();
    await expect(grant('gracify')).rejects.toThrow();
    const res=await grant('gracify',{expectedName:'renamed'});
    expect(res.balance).toBe(1000);
    expect((await call('replacement','state')).admin).toBeUndefined();
    expect((await call('replacement','state')).balance).toBe(0);
    const reset=await grant('gracify',{expectedName:'renamed',operation:'rename',request:'b'.repeat(32)});
    expect(reset.renameCost).toBe(0);
  }finally{db.close()}
});

test('Both admins have separate balances and logs. Grants retry safely and unlock only missing items',async()=>{
  const {db,call,grant}=setup(['gracify','mittens']);
  try{
    for(const amount of [-1,0,1.5,'100',100001])await expect(grant('mittens',{amount})).rejects.toThrow();
    await grant('mittens');
    const again=await grant('mittens');
    expect(again.balance).toBe(1000);
    expect(again.admin.history.length).toBe(1);
    expect(again.stats.earned).toBe(0);
    expect((await call('gracify','state')).admin.history.length).toBe(0);
    for(const avatar of [16,25,31,32]){
      expect((await call('gracify','setAvatar',{avatar,expectedName:'gracify'})).avatar).toBe(avatar);
    }
    await expect(grant('gracify')).rejects.toThrow();
    expect((await grant('gracify',{request:'d'.repeat(32)})).balance).toBe(1000);
    await call('mittens','buySkin',{skin:'paper'});
    const skins=await grant('mittens',{operation:'skins',request:'b'.repeat(32)});
    expect(skins.ownedSkins).toContain('diamond');
    expect(skins.activeSkin).toBe('paper');
    const fx=await grant('mittens',{operation:'finishers',request:'c'.repeat(32)});
    expect(fx.ownedFinishers).toContain('bones');
    expect(fx.balance).toBe(965);
    expect(fx.stats.earned).toBe(0);
  }finally{db.close()}
});

test('Admin dashboard and player actions require permission, preserve balances and record one audit event per request',async()=>{
  const {db,call}=setup(['gracify','mittens','other']);
  try{
    await expect(call('other','adminDashboard',{expectedName:'other'})).rejects.toThrow();
    const dashboard=await call('gracify','adminDashboard',{expectedName:'gracify',search:'oth'});
    expect(dashboard.overview.players).toBe(3);
    expect(dashboard.matching).toBe(1);
    const player=dashboard.players[0];
    expect(player.name).toBe('other');
    expect(player.salt).toBeUndefined();
    expect(player.pw).toBeUndefined();
    expect(player.balance).toBe(0);
    const manage=(operation,request,amount,extra={})=>call('gracify','adminManage',{
      expectedName:'gracify',target:'other',key:player.key,operation,request:request.repeat(32),amount,...extra
    });
    await expect(call('other','adminManage',{expectedName:'other',target:'other',key:player.key,operation:'coins',request:'a'.repeat(32),amount:100})).rejects.toThrow();
    await expect(manage('coins','a',100,{key:'0'.repeat(64)})).rejects.toThrow();
    await manage('coins','a',100);
    await manage('coins','a',100);
    await expect(manage('coins','a',200)).rejects.toThrow();
    await manage('rating','b',1234);
    await call('other','setAvatar',{expectedName:'other',avatar:23});
    await manage('avatar','c');
    await manage('skins','d');
    await manage('finishers','e');
    await manage('rename','f');
    const state=await call('other','state');
    expect(state.balance).toBe(100);
    expect(state.elo).toBe(1234);
    expect(state.avatar).toBe(0);
    expect(state.ownedSkins).toContain('diamond');
    expect(state.ownedFinishers).toContain('bones');
    expect(state.stats.earned).toBe(0);
    const updated=await call('mittens','adminDashboard',{expectedName:'mittens'});
    expect(updated.overview.balance).toBe(100);
    expect(updated.history.filter(event=>event.target==='other')).toHaveLength(6);
    expect(updated.history.every(event=>event.actor==='gracify')).toBe(true);
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  }finally{db.close()}
});
