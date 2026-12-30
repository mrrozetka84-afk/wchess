import {test,expect} from 'bun:test';
import {Database} from 'bun:sqlite';
import {createHash} from 'node:crypto';
import {openDatabase} from '../backend/database.js';
import {repository} from '../backend/repository.js';
import {service} from '../backend/service.js';
import {renameTerms,renamePeriod,normalizeName} from '../backend/profile.js';
import {avatars,validAvatar} from '../frontend/public/avatars.js';

test('Monthly rename and avatar catalogue boundaries',()=>{
 const now=2*renamePeriod;
 expect(renameTerms(null,now).renameCost).toBe(0);
 expect(renameTerms({free_renamed_at:now},now+renamePeriod-1).renameCost).toBe(1000);
 expect(renameTerms({free_renamed_at:now},now+renamePeriod).renameCost).toBe(0);
 expect(normalizeName('  New_Name  ')).toBe('new_name');
 expect(normalizeName('a!')).toBe(null);
 expect(avatars.length).toBe(33);
 expect(validAvatar(30)).toBe(true);
 expect(validAvatar(32)).toBe(true);
 expect(validAvatar(33)).toBe(false);
 expect(validAvatar('1')).toBe(false);
});

test('Rename preserves the account and deducts paid rename exactly once',async()=>{
 const db=openDatabase(Database,':memory:');
 try{
   const run=(sql,...args)=>db.prepare(sql).run(...args);
   const one=(sql,...args)=>db.prepare(sql).get(...args);
   const hash=x=>createHash('sha256').update(x).digest('hex');
   run('INSERT INTO users VALUES(?,?,?),(?,?,?)','alpha','salt','pw','middle','salt','pw');
   run('INSERT INTO sessions VALUES(?,?,?)',hash('token'),'alpha',Date.now()+1000000);
   run('INSERT INTO guests(token) VALUES(?)',hash('guest'));
   run('INSERT INTO ratings VALUES(?,?)','alpha',520);
   run('INSERT INTO coin_rewards VALUES(?,?,?)','room:OLD','alpha',1500);
   run('INSERT INTO skin_purchases VALUES(?,?,?,?)','alpha','skin',100,1);
   run('INSERT INTO skin_selection VALUES(?,?)','alpha','skin');
   run('INSERT INTO friends(lo,hi,sender,accepted,challenger,expires) VALUES(?,?,?,?,?,?)',
     'alpha','middle','alpha',1,'alpha',Date.now()+100000);
   run('INSERT INTO rooms VALUES(?,?)','OLD',JSON.stringify({code:'OLD',w:'alpha',b:'middle',moves:[],result:{kind:'resign',winner:'w'}}));
   run('INSERT INTO active VALUES(?,?)','alpha','OLD');
   const handle=service(db,repository(db));
   const ctx={cookies:{wc:'token',wg:'guest'}};
   const call=(action,extra={})=>handle({action,...extra},ctx);
   const before=await call('setAvatar',{expectedName:'alpha',avatar:23});
   expect(before.avatar).toBe(23);
    await expect(call('setAvatar',{expectedName:'alpha',avatar:31})).rejects.toThrow();
    await expect(call('setAvatar',{expectedName:'alpha',avatar:16})).rejects.toThrow();
    await expect(call('setAvatar',{expectedName:'alpha',avatar:25})).rejects.toThrow();
    await expect(call('setAvatar',{expectedName:'alpha',avatar:32})).rejects.toThrow();
   const free=await call('changeNick',{expectedName:'alpha',nick:'zeta'});
   expect(free.name).toBe('zeta');
   expect(free.balance).toBe(1400);
   expect(free.elo).toBe(520);
   expect(free.avatar).toBe(23);
   expect(free.renameCost).toBe(1000);
   expect(free.stats.all.wins).toBe(1);
   expect(one('SELECT name FROM sessions').name).toBe('zeta');
   expect(one('SELECT lo,hi,sender,challenger FROM friends')).toEqual({lo:'middle',hi:'zeta',sender:'zeta',challenger:'zeta'});
   expect(one('SELECT owner FROM skin_purchases').owner).toBe('zeta');
   expect(one('SELECT owner FROM skin_selection').owner).toBe('zeta');
   expect(one('SELECT name FROM active').name).toBe('zeta');
   expect(one('SELECT 1 FROM users WHERE name=?','alpha')).toBeNull();
   await expect(call('changeNick',{expectedName:'zeta',nick:'middle',allowPaid:true})).rejects.toThrow();
   await expect(call('changeNick',{expectedName:'zeta',nick:'beta'})).rejects.toThrow();
   const paid=await call('changeNick',{expectedName:'zeta',nick:'beta',allowPaid:true});
   expect(paid.balance).toBe(400);
   expect(paid.nextFreeRename).toBe(free.nextFreeRename);
   expect(paid.stats.earned).toBe(1500);
   await expect(call('changeNick',{expectedName:'zeta',nick:'beta',allowPaid:true})).rejects.toThrow();
   await expect(call('changeNick',{expectedName:'beta',nick:'gamma',allowPaid:true})).rejects.toThrow();
   expect((await call('state',{profile:true})).balance).toBe(400);
   run('UPDATE player_profiles SET free_renamed_at=? WHERE name=?',Date.now()-renamePeriod-1,'beta');
   expect((await call('changeNick',{expectedName:'beta',nick:'gamma'})).balance).toBe(400);
   expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
 }finally{db.close()}
});
