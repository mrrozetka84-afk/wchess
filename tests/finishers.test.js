import {test,expect} from 'bun:test';
import {Database} from 'bun:sqlite';
import {createHash} from 'node:crypto';
import {openDatabase} from '../backend/database.js';
import {repository} from '../backend/repository.js';
import {service} from '../backend/service.js';
import {finishers} from '../frontend/public/finishers.js';
import {paintFinisher} from '../frontend/public/finisher-fx.js';

test('All five finishers render finite coordinates, including board edges',()=>{
  expect(finishers.length).toBe(5);
  const c=new Proxy({globalAlpha:1,createRadialGradient:()=>({addColorStop(){}})},{
    get(target,key){return target[key]??((...args)=>{
      if(args.some(v=>typeof v==='number'&&!Number.isFinite(v)))throw Error('Non-finite '+String(key));
    })}
  });
  for(const item of finishers){
    paintFinisher(c,item.id,item.poster,400,400,null,true);
    for(const x of [50,750])for(const y of [50,750])for(let i=0;i<=40;i++)
      paintFinisher(c,item.id,i/40,x,y);
  }
});

test('Last Soul splits the board sprite and leaves no king after the burst',()=>{
  const king={naturalWidth:80,complete:true};
  let draws=0;
  const c=new Proxy({globalAlpha:1,createRadialGradient:()=>({addColorStop(){}}),
    drawImage(image){expect(image).toBe(king);draws++}
  },{get:(target,key)=>target[key]??(()=>{})});
  for(const [t,count] of [[0,1],[.32,2],[.54,10],[.82,0],[.98,0]]){
    draws=0;
    paintFinisher(c,'soul',t,50,750,king);
    expect(draws).toBe(count);
  }
});

test('Bone Tribunal fires three staggered beams and clears the king after the last hit',()=>{
  let beams=0,draws=0;
  const c=new Proxy({globalAlpha:1,createRadialGradient:()=>({addColorStop(){}}),
    drawImage(){draws++},
    fillRect(x,y,w){if(this.fillStyle==='#fff'&&w>200)beams++}
  },{get:(target,key)=>target[key]??(()=>{})});
  for(let i=0;i<64;i++){
    for(const [t,count,visible] of [[.28,0,1],[.39,1,1],[.51,2,1],[.65,3,0],[.85,0,0]]){
      beams=draws=0;
      paintFinisher(c,'bones',t,i%8*100+50,(i>>3)*100+50,{naturalWidth:80,complete:true});
      expect(beams).toBe(count);
      expect(draws).toBe(visible);
    }
  }
});

test('Finishers share the wallet but not the skin slot, and only the winner sets the effect',async()=>{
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
    await call('bravo','buySkin',{skin:'paper'});
    await expect(call('bravo','equipFinisher',{finisher:'bones'})).rejects.toThrow();
    await expect(call('bravo','buyFinisher',{finisher:'soul',price:1})).rejects.toThrow();
    for(let i=0;i<2;i++){
      const wallet=await call('bravo','buyFinisher',{finisher:'bones'});
      expect(wallet.balance).toBe(15);
      expect(wallet.activeSkin).toBe('paper');
      expect(wallet.activeFinisher).toBe('bones');
    }
    expect((await call('bravo','equipFinisher',{finisher:null})).activeFinisher).toBe(null);
    await call('bravo','equipFinisher',{finisher:'bones'});
    const code=(await call('alpha','create')).game.code;
    await call('bravo','join',{code});
    run("UPDATE rooms SET data=json_set(data,'$.startsAt',0) WHERE code=?",code);
    let ply=0;
    for(const [from,to] of [[53,45],[12,28],[54,38],[3,39]]){
      await call(ply%2?'bravo':'alpha','move',{code,ply:ply++,from,to,finisher:'light'});
    }
    const final=(await call('alpha','state')).game.result;
    expect(final.kind).toBe('mate');
    expect(final.finisher).toBe('bones');
  }finally{db.close()}
});
