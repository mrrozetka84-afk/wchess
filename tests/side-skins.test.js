import {test,expect} from 'bun:test';
import {Database} from 'bun:sqlite';
import {createHash} from 'node:crypto';
import {openDatabase} from '../backend/database.js';
import {repository} from '../backend/repository.js';
import {service} from '../backend/service.js';
import {catPiece,shogunPiece,diamondPiece,visibleSkin,skins} from '../frontend/public/skins.js';

test('Three full sets and local classic override',()=>{
  const icons=new Set();
  for(const [id,price,render] of [['cats',60,catPiece],['shogun',75,shogunPiece],['diamond',90,diamondPiece]]){
    expect(skins.find(s=>s.id===id).price).toBe(price);
    expect(visibleSkin(id,false)).toBe('classic');
    expect(visibleSkin(id,true)).toBe(id);
    for(const side of 'wb')for(const type of 'kqbnrp'){
      const svg=render(type,side);
      expect(svg.startsWith('<svg ')&&svg.endsWith('</svg>')).toBe(true);
      expect(/undefined|NaN/.test(svg)).toBe(false);
      icons.add(svg);
    }
  }
  expect(icons.size).toBe(36);
  expect(visibleSkin('unknown')).toBe('classic');
});

test('Equipped skins are public per side, also on a watch poll without moves',async()=>{
  const db=openDatabase(Database,':memory:');
  try{
    const run=(sql,...args)=>db.prepare(sql).run(...args);
    const hash=x=>createHash('sha256').update(x).digest('hex');
    for(const user of ['alpha','bravo','charlie']){
      run('INSERT INTO users VALUES(?,?,?)',user,'salt','pw');
      run('INSERT INTO sessions VALUES(?,?,?)',hash(user),user,Date.now()+1000000);
      run('INSERT INTO guests(token) VALUES(?)',hash('guest'+user));
      run('INSERT INTO coin_rewards VALUES(?,?,?)','room:'+user,user,200);
    }
    run('INSERT INTO friends(lo,hi,sender,accepted,challenger,expires) VALUES(?,?,?,?,?,?)','alpha','charlie','alpha',1,null,0);
    const handle=service(db,repository(db));
    const call=(user,action,extra={})=>handle({action,...extra},{cookies:{wc:user,wg:'guest'+user}});
    await call('alpha','buySkin',{skin:'cats'});
    await call('bravo','buySkin',{skin:'diamond'});
    const code=(await call('alpha','create')).game.code;
    const pair={w:'cats',b:'diamond'};
    expect((await call('bravo','join',{code})).game.skins).toEqual(pair);
    expect((await call('alpha','state')).game.skins).toEqual(pair);
    const watch=extra=>call('charlie','watch',{peer:'alpha',...extra});
    expect((await watch()).watch.skins).toEqual(pair);
    expect((await watch({match:code,since:0})).watch.unchanged).toBe(true);
    await call('bravo','buySkin',{skin:'shogun'});
    expect((await watch({match:code,since:0})).watch.skins).toEqual({w:'cats',b:'shogun'});
    await call('alpha','equipSkin',{skin:'classic'});
    expect((await call('bravo','state')).game.skins).toEqual({w:'classic',b:'shogun'});
  }finally{db.close()}
});
