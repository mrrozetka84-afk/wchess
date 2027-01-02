import {createOpponent,waitForHuman,delayFor,pickMove} from './queue-bots.js';
import { finishers,finisherById } from '../frontend/public/finishers.js';
import { renameAccount, renameTerms, normalizeName } from './profile.js';
import { validAvatar, adminAvatar } from '../frontend/public/avatars.js';
import { adminDashboard, playerKey } from './admin.js';
import { dailyTasks, dailyRewardKey, solveTask } from './daily.js';
import { summarize } from './stats.js';
import { initialElo, eloChange, recordMove, quality } from './elo.js';
import crypto from 'node:crypto';
import { ChessEngine } from '../frontend/public/engine.js';
import { normalizeVariant, variantPosition } from '../frontend/public/variants.js';
import { groups } from '../frontend/public/routes.js';
import { transaction } from './database.js';
import { skins, defaultSkin } from '../frontend/public/skins.js';

const E = ChessEngine();
const random = n => crypto.randomBytes(n).toString('hex');
const hash = x => crypto.createHash('sha256').update(x).digest('hex');
const actions = new Set(Object.values(groups).flat());
const reads = new Set(['state','inbox','friends','watch']);
function fail(message,status=400) { throw Object.assign(new Error(message), {status}); }

export function service(db, repo, days=30) {
 if(!Number.isInteger(days) || days<1 || days>365) throw Error('SESSION_DAYS must be 1..365');
 const lifetime = days*86400;
 const statements=new Map();
 function statement(sql) {
   if(!statements.has(sql)) statements.set(sql,db.prepare(sql));
   return statements.get(sql);
 }
 const one = (sql,...args) => statement(sql).get(...args);
 const run = (sql,...args) => statement(sql).run(...args);
 const {room,current} = repo;
 // Bind existing accounts once, AFTER Turso restore. A missing user leaves
 // a permanent empty slot so registration cannot claim a privileged name.
 transaction(db,()=>{
   for(const [i,name] of ['gracify','mittens'].entries()){
     run('INSERT OR IGNORE INTO admin_accounts(slot,owner) VALUES(?,(SELECT name FROM users WHERE name=?))',i+1,name);
   }
 });
 const adminSlot=name=>one('SELECT slot FROM admin_accounts WHERE owner=?',name)?.slot;
 function adminInfo(name){
   const slot=adminSlot(name);
   if(!slot)return {};
   const history=statement('SELECT operation,amount,created_at FROM admin_events WHERE slot=? ORDER BY created_at DESC,rowid DESC LIMIT 5').all(slot);
   return {admin:{history}};
 }
 const limits = new Map();
 const SEARCH_LEASE=15000;
 const botsEnabled=process.env.WCHESS_QUEUE_BOTS!=='0';
 let busy=0;

 function throttle(ip) {
   const now = Date.now();
   for(const [k,v] of limits) if(v.until<=now) limits.delete(k);
   const item = limits.get(ip) || {until:now+60000,count:0};
   limits.set(ip,item);
   if(++item.count>20 || busy>=3) fail('Попробуй через минуту',429);
 }

 const WIN_COINS=10;
 function credit(match,owner){
  run('INSERT OR IGNORE INTO coin_rewards VALUES(?,?,?)',match,owner,WIN_COINS);
 }
 function rating(name){
   return one('SELECT elo FROM ratings WHERE name=?',name)?.elo??initialElo;
 }
 function profileStats(name){
   const rows=statement(`SELECT data FROM rooms WHERE
     (json_extract(data,'$.w')=? OR json_extract(data,'$.b')=?)
     AND json_extract(data,'$.result') IS NOT NULL AND json_extract(data,'$.b') IS NOT NULL
     AND json_extract(data,'$.bot') IS NULL AND json_extract(data,'$.variant') IS NULL`).all(name,name);
   const rewards=one(`SELECT COALESCE(SUM(CASE WHEN "match" LIKE 'admin:%' THEN 0 ELSE amount END),0) AS earned,
     COUNT(CASE WHEN "match" LIKE 'bot:%' THEN 1 END) AS botWins
     FROM coin_rewards WHERE owner=?`,name);
    const recent=statement(`SELECT code,data FROM rooms WHERE
      (json_extract(data,'$.w')=? OR json_extract(data,'$.b')=?)
      AND json_extract(data,'$.b') IS NOT NULL AND json_extract(data,'$.result') IS NOT NULL
      AND (json_extract(data,'$.bot') IS NOT NULL)=?
      ORDER BY COALESCE(json_extract(data,'$.finishedAt'),json_extract(data,'$.startsAt'),0) DESC,rowid DESC LIMIT 3`);
    const replays=[0,1].flatMap(bot=>recent.all(name,name,bot).map(({code,data})=>{
      const g=JSON.parse(data),side=g.w===name?'w':'b';
      return {id:'online:'+code,owner:name,side,opponent:g[E.opposite(side)],isBot:!!g.bot,
        playedAt:g.finishedAt??g.startsAt??null,moves:g.moves,grades:g.grades,variant:g.variant,
        result:{kind:g.result.kind,winner:g.result.winner,reason:g.result.reason}};
    }));
    return {...summarize(rows,name,rating(name)),...rewards,replays};
 }
 const profile=name=>one('SELECT * FROM player_profiles WHERE name=?',name);
 // Publish only equipped skin IDs. Never trust a skin supplied with a move.
 function boardSkins(w,b){
   const pair={w:defaultSkin,b:defaultSkin};
   const rows=statement(`SELECT s.owner,s.skin FROM skin_selection s
     JOIN skin_purchases p ON p.owner=s.owner AND p.skin=s.skin
     WHERE s.owner IN (?,?)`).all(w,b??'');
   for(const {owner,skin} of rows){
     if(skins.some(s=>s.id===skin))pair[owner===w?'w':'b']=skin;
   }
   return pair;
 }
 function wallet(owner){
  const earned=one('SELECT COALESCE(SUM(amount),0) AS total FROM coin_rewards WHERE owner=?',owner).total;
  const spent=one('SELECT COALESCE(SUM(amount),0) AS total FROM skin_purchases WHERE owner=?',owner).total;
  const purchased=statement('SELECT skin FROM skin_purchases WHERE owner=?').all(owner).map(r=>r.skin);
  const ownedSkins=skins.filter(s=>s.price===0 || purchased.includes(s.id)).map(s=>s.id);
  const selection=one('SELECT skin FROM skin_selection WHERE owner=?',owner)?.skin;
  // Share the purchase ledger so skins and finishers debit the same balance.
  const ownedFinishers=finishers.filter(f=>purchased.includes('fx:'+f.id)).map(f=>f.id);
  const equipped=one('SELECT finisher FROM finisher_selection WHERE owner=?',owner)?.finisher;
  const activeFinisher=ownedFinishers.includes(equipped)?equipped:null;
  const meta=profile(owner);
  return {ownedFinishers,activeFinisher,avatar:meta?.avatar??0,...renameTerms(meta),elo:owner.startsWith('Guest#')?null:rating(owner),balance:earned-spent-(meta?.rename_spent??0),ownedSkins,activeSkin:ownedSkins.includes(selection)?selection:defaultSkin};
 }
 function grantAdminItems(owner,operation,now){
   const fx=operation==='finishers';
   let amount=0,credit=0;
   for(const item of fx?finishers:skins){
     if(!item.price)continue;
     const result=run('INSERT OR IGNORE INTO skin_purchases(owner,skin,amount,purchased_at) VALUES(?,?,?,?)',
       owner,(fx?'fx:':'')+item.id,item.price,now);
     if(result.changes){amount++;credit+=item.price}
   }
   return {amount,credit};
 }
 // Local bot games supply a move list, never a coin amount.
 function botReward(owner,d){
  if(typeof d.id!=='string'||!/^[a-f0-9]{32}$/.test(d.id)||!['w','b'].includes(d.side)||
     typeof d.line!=='string'||!/^([a-h][1-8][a-h][1-8][qrbn-]){4,750}$/.test(d.line))fail('Invalid game');
  const match='bot:'+d.id;
  const prior=one('SELECT owner FROM coin_rewards WHERE match=?',match);
  if(prior)return prior.owner===owner?WIN_COINS:0;
  let pos=E.initial(),end;
  const keys=[E.key(pos)];
  for(let i=0;i<d.line.length;i+=5){
    if(end)fail('Game already ended');
    const step=d.line.slice(i,i+5);
    const m=E.legal(pos).find(m=>E.square(m.from)+E.square(m.to)+(m.promo||'-')===step);
    if(!m)fail('Invalid move');
    pos=E.make(pos,m);keys.push(E.key(pos));end=E.outcome(pos,keys);
  }
  if(end?.kind!=='mate'||end.winner!==d.side)fail('No win');
  credit(match,owner);
  return WIN_COINS;
 }
 // A short-lived subscription lets an existing viewer see the final move.
 // A room code alone never grants access to a finished game.
 const viewers=new Map();
 function social(name,d,session){
  const a=d.action,peer=String(d.peer||'').trim().toLowerCase();
  const [lo,hi]=[name,peer].sort();
  const link=one('SELECT * FROM friends WHERE lo=? AND hi=?',lo,hi);
  const now=Date.now();
  if(a==='invite'){
    if(peer===name)fail('Нельзя добавить себя');
    if(!one('SELECT 1 FROM users WHERE name=?',peer))fail('Игрок не найден');
    if(link)fail(link.accepted?'Вы уже друзья':'Заявка уже существует');
    run('INSERT INTO friends(lo,hi,sender) VALUES(?,?,?)',lo,hi,name);
  }else if(a==='befriend'){
    if(!link||link.accepted||link.sender!==peer)fail('Заявка недоступна');
    run('UPDATE friends SET accepted=1 WHERE lo=? AND hi=?',lo,hi);
  }else if(a==='unlink'){
    if(!link||!!link.accepted!==d.accepted)fail('Список изменился');
    run('DELETE FROM friends WHERE lo=? AND hi=?',lo,hi);
    for(const [key,entry] of viewers)
      if(entry.lo===lo&&entry.hi===hi)viewers.delete(key);
  }else if(a!=='friends'){
    if(!link?.accepted)fail('Только для друзей',403);
    if(a==='watch'){
      for(const [key,entry] of viewers){
        if(entry.until>now)break;
        viewers.delete(key);
      }
      const key=session+':'+peer;
      const previous=viewers.get(key);
      const subscribed=previous&&previous.code===d.match&&previous.until>now;
      const game=room(subscribed?previous.code:current(peer));
      if(!game?.b||![game.w,game.b].includes(peer)||game.w===name||game.b===name||
        (d.match&&game.code!==d.match)||(game.result&&!subscribed))return {watch:null};
      const {w,b,pos,last,code,moves,result,variant}=game;
      const equipped=gameSkins(game);
      if(!result){
        viewers.delete(key);
        viewers.set(key,{code,lo,hi,equipped,until:now+120000});
      }
      const offset=d.match===code&&Number.isSafeInteger(d.since)&&d.since>=0&&d.since<=moves.length?d.since:0;
      if(!result&&offset===moves.length&&d.match===code&&d.since===offset&&
        previous?.equipped?.w===equipped.w&&previous.equipped.b===equipped.b)
        return {watch:{code,unchanged:true}};
      return {watch:{w,b,skins:equipped,pos,last,code,ply:moves.length,result,offset,
        moves:moves.slice(offset),grades:game.grades?.slice(offset),variant:offset?undefined:variant}};
    }
    if(a==='challenge'){
      if(playing(peer)||playing(name))fail('Сначала завершите текущую партию или закройте комнату');
      if(link.expires>now)fail('Вызов уже отправлен');
      run('UPDATE friends SET challenger=?,expires=? WHERE lo=? AND hi=?',name,now+300000,lo,hi);
    }else if(a==='decline'){
      run('UPDATE friends SET challenger=NULL,expires=NULL WHERE lo=? AND hi=?',lo,hi);
    }else if(a==='duel'){
      if(link.challenger!==peer||!(link.expires>now))fail('Вызов недоступен');
      if(playing(peer)||playing(name))fail('Один из игроков уже занят');
      const pos=E.initial(),[w,b]=crypto.randomInt(2)?[peer,name]:[name,peer];
      save({code:newCode(),w,b,pos,keys:[E.key(pos)],moves:[],result:null,duel:true});
    }
  }
  const rows=statement('SELECT * FROM friends WHERE lo=? OR hi=?').all(name,name);
  const friends=rows.map(r=>{
    const user=r.lo===name?r.hi:r.lo;
    if(!r.accepted)return {user,avatar:profile(user)?.avatar??0,pending:r.sender===name?'out':'in'};
    const g=room(current(user)||'');
    return {user,avatar:profile(user)?.avatar??0,elo:rating(user),live:!!g?.b&&!g.result&&g.w!==name&&g.b!==name,
      busy:!!g&&!g.result,challenge:r.expires>now?r.challenger:null};
  });
  return {friends};
 }
 function newCode() {
   let code;
   do {code=random(5).toUpperCase()} while(room(code));
   return code;
 }
 function configureVariant(g,input){
   let config,pos;
   try{config=normalizeVariant(input);pos=variantPosition(config)}catch(e){fail(e.message)}
   if(E.check(pos,'w')||E.check(pos,'b')||E.outcome(pos,[E.key(pos)]))fail('Invalid starting position');
   g.variant=config;g.rulesVersion=random(16);g.pos=pos;g.keys=[E.key(pos)];
 }
 function gameSkins(g){
   const pair=boardSkins(g.w,g.b);
   if(g.bot)pair[g.bot.side]=g.bot.skin;
   return pair;
 }
 function applyMove(g,moves,m){
   recordMove(E,g,moves,m);
   g.moves.push(E.notation(g.pos,m,moves));g.last=m;g.pos=E.make(g.pos,m);
    g.keys.push(E.key(g.pos));g.result=E.outcome(g.pos,g.keys);
    if(g.result?.kind==='mate'&&g.result.winner!==g.bot?.side)g.result.kingCapture=null;
 }
 function advanceOpponent(g){
   if(!g?.bot||g.result||g.pos.turn!==g.bot.side||Date.now()<g.bot.due)return;
   const moves=E.legal(g.pos);
   const move=pickMove(E,g,moves);
   if(!move)return;
   applyMove(g,moves,move);
   save(g);
 }
 function save(g){
  if(g.b&&g.result&&!g.finishedAt)g.finishedAt=Date.now();
  if(g.b&&g.result?.kind==='mate'&&g.result.winner){
    const fx=g.bot?.side===g.result.winner?g.bot.finisher:wallet(g[g.result.winner]).activeFinisher;
    if(fx)g.result.finisher=fx;
  }
  if(g.b&&!g.moves.length&&!g.result&&!g.startsAt)g.startsAt=Date.now()+3000;
  if(g.bot){
    if(!g.result&&g.pos.turn===g.bot.side)
      g.bot.due=Math.max(Date.now(),g.startsAt||0)+delayFor(E,g);
    else delete g.bot.due;
    if(g.result?.kind==='mate'&&g.result.winner!==g.bot.side){
      g.result.rewardAmount=WIN_COINS;
      credit('bot:online:'+g.code,g[g.result.winner]);
    }
  }
  if(g.b && !g.bot && !g.variant && g.result?.winner) g.result.rewardAmount = WIN_COINS;
  // Inside the same transaction as the result. A finished room rejects further
  // moves, resignations and draw claims, including repeated network requests.
  if(g.b&&!g.bot&&!g.variant){
    // Refresh unfinished games that began under the old default rating.
    g.ratings={w:rating(g.w),b:rating(g.b)};
    if(g.result&&!g.result.eloChange){
      const delta=eloChange(g.ratings.w,g.ratings.b,g.result.winner,g.performance,g.result.kind,g.moves.length);
      g.result.quality={w:quality(g.performance?.w),b:quality(g.performance?.b)};
      for(const side of ['w','b']){
        g.ratings[side]+=delta[side];
        run('INSERT INTO ratings(name,elo) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET elo=excluded.elo',
          g[side],g.ratings[side]);
      }
      g.result.eloChange=delta;
    }
  }
  repo.saveRoom(g);
  // A reserved player can no longer be paired by matchmaking.
  for(const name of [g.w,g.b])if(name)run('DELETE FROM matchmaking WHERE name=?',name);
  if(g.b && !g.bot && !g.variant && g.result?.winner) credit('room:'+g.code,g[g.result.winner]);
  if(!g.moves.length&&!g.result)for(const n of [g.w,g.b])if(n)
    run('UPDATE friends SET challenger=NULL,expires=NULL WHERE lo=? OR hi=?',n,n);
 }
 function playing(n){let g=room(current(n)||'');return g&&!g.result}
 const derive=(pw,salt)=>new Promise((resolve,reject)=>crypto.scrypt(pw,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024},(e,k)=>e?reject(e):resolve(k)));

 return async function handle(d, {cookies={}, ip='local', cookie=()=>{}}={}) {
   const a = d?.action;
   if(!actions.has(a)) fail('Неизвестный метод',404);
   const token = hash(cookies.wc || '');
   let name = cookies.wc ? repo.session(token)?.name : undefined;
   let guest = cookies.wg && one('SELECT id FROM guests WHERE token=?', hash(cookies.wg))?.id;
   if(!guest) {
     const key=random(32);
     guest=run('INSERT INTO guests(token) VALUES(?)',hash(key)).lastInsertRowid;
     cookie('wg',key,31536000);
   }
   const visitor = 'Guest#'+guest;
   if(a==='logout') {
     transaction(db,()=>{if(name)run('DELETE FROM matchmaking WHERE name=?',name);repo.revoke(token)});
     cookie('wc','',0);
     return {guest:visitor,...wallet(visitor)};
   }
   if(a==='login'||a==='register') {
     throttle(ip);
     name = typeof d.name==='string' ? d.name.trim().toLowerCase() : '';
     if(!/^[a-zа-яё0-9_]{3,24}$/u.test(name) || typeof d.password!=='string' || d.password.length<10 || d.password.length>128)
       fail('Ник от 3 до 24 символов, пароль от 10 до 128 символов');
     const user=repo.user(name);
     const salt=user?.salt || random(16);
     let key;
     busy++;
     try {key=await derive(d.password,salt)} finally {busy--}
     const next=random(32);
     transaction(db,()=>{
       if(a==='register') {
         if(!repo.register({name,salt,pw:key.toString('hex')})) fail('Ник занят',409);
       } else if(!user || repo.user(name)?.salt!==salt || !crypto.timingSafeEqual(key, Buffer.from(user.pw,'hex'))) {
         fail('Неверный ник или пароль',401);
       }
       repo.revoke(token);
       repo.issue({token:hash(next),name,expires:Date.now()+lifetime*1000});
     });
     cookie('wc',next,lifetime);
   }
    if(a==='dailyTasks'||a==='dailySolve'){
      if(!name)fail('Войди в аккаунт',401);
      if(d.expectedName!==name)fail('Профиль изменился, открой его заново',409);
      const daily=dailyTasks(),salt=repo.user(name).salt;
      if(a==='dailyTasks')return {...daily,tasks:daily.tasks.map(task=>({...task,
        completed:!!one('SELECT 1 FROM coin_rewards WHERE "match"=?',dailyRewardKey(salt,daily.day,task.id))}))};
      if(d.day!==daily.day)fail('Дневные задания обновились',409);
      const task=daily.tasks.find(task=>task.id===d.id);
      if(!task)fail('Неизвестное задание');
      const solution=solveTask(task,d.line);
      if(!solution)return {incorrect:true};
      if(!solution.solved)return solution;
      return transaction(db,()=>{
        const paid=run('INSERT OR IGNORE INTO coin_rewards VALUES(?,?,?)',dailyRewardKey(salt,daily.day,task.id),name,task.reward);
        return {...solution,name,guest:visitor,reward:paid.changes?task.reward:0,...wallet(name)};
      });
    }
    if(a==='adminDashboard'||a==='adminManage'){
     if(!name)fail('Войди в аккаунт',401);
     return transaction(db,()=>{
       const slot=adminSlot(name);
       if(!slot)fail('Нет прав администратора',403);
       if(d.expectedName!==name)fail('Профиль изменился, открой его заново',409);
       if(a==='adminDashboard'){
         const search=typeof d.search==='string'?d.search.trim().toLowerCase():'';
         const page=d.page??0;
         if(search.length>24||!Number.isSafeInteger(page)||page<0)fail('Неверный поиск');
         return adminDashboard(db,search,page);
       }
       const {request,operation,target,key}=d;
       if(typeof request!=='string'||!/^[a-f0-9]{32}$/.test(request))fail('Неверный номер операции');
       if(typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key)||typeof target!=='string'||normalizeName(target)!==target)fail('Неверный игрок');
       if(!['coins','rating','skins','finishers','avatar','rename'].includes(operation))fail('Неизвестная операция');
       if(operation==='coins'&&(!Number.isSafeInteger(d.amount)||d.amount<1||d.amount>100000))fail('Укажи от 1 до 100 000 Wcoin');
       if(operation==='rating'&&(!Number.isSafeInteger(d.amount)||d.amount<0||d.amount>10000))fail('Укажи рейтинг от 0 до 10000');
       const prior=one('SELECT * FROM admin_player_events WHERE request=?',request);
       if(prior){
         if(prior.slot!==slot||prior.target!==target||prior.target_key!==key||prior.operation!==operation||
           (['coins','rating'].includes(operation)&&prior.amount!==d.amount))fail('Номер операции уже занят',409);
         return {ok:true};
       }
       const user=repo.user(target);
       if(!user||playerKey(target,user.salt)!==key)fail('Аккаунт изменился, обнови список игроков',409);
       const now=Date.now();
       let amount=0,credit=0;
       if(operation==='coins'){
         amount=credit=d.amount;
         if(wallet(target).balance+amount>1000000000)fail('Достигнут лимит баланса');
       }else if(operation==='rating'){
         amount=d.amount;
         run('INSERT INTO ratings(name,elo) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET elo=excluded.elo',target,amount);
       }else if(operation==='avatar'){
         run('UPDATE player_profiles SET avatar=0 WHERE name=?',target);
       }else if(operation==='rename'){
         run('UPDATE player_profiles SET free_renamed_at=0 WHERE name=?',target);
       }else{
         ({amount,credit}=grantAdminItems(target,operation,now));
       }
       if(credit)run('INSERT INTO coin_rewards VALUES(?,?,?)','admin:manage:'+request,target,credit);
       run('INSERT INTO admin_player_events VALUES(?,?,?,?,?,?,?,?)',request,slot,name,target,key,operation,amount,now);
       return {ok:true};
     });
   }
   if(a==='adminSelf'){
     if(!name)fail('Войди в аккаунт',401);
     return transaction(db,()=>{
       const slot=adminSlot(name);
       if(!slot)fail('Нет прав администратора',403);
       if(d.expectedName!==name)fail('Профиль изменился, открой его заново',409);
       const {operation,request}=d;
       if(typeof request!=='string'||!/^([a-f0-9]{32})$/.test(request))fail('Неверный номер операции');
       if(!['coins','skins','finishers','rename'].includes(operation))fail('Неизвестная операция');
       if(operation==='coins'&&(!Number.isSafeInteger(d.amount)||d.amount<1||d.amount>100000))
         fail('Укажи от 1 до 100 000 Wcoin');
       const prior=one('SELECT * FROM admin_events WHERE request=?',request);
       if(prior){
         if(prior.slot!==slot||prior.operation!==operation||(operation==='coins'&&prior.amount!==d.amount))
           fail('Номер операции уже занят',409);
       }else{
         const now=Date.now();
         let amount=0,credit=0;
         if(operation==='coins'){
           amount=credit=d.amount;
           if(wallet(name).balance+amount>1000000000)fail('Достигнут лимит баланса');
         }else if(operation==='rename'){
           run('UPDATE player_profiles SET free_renamed_at=0 WHERE name=?',name);
         }else{
           // Record normal purchase prices and offset only newly granted items.
           ({amount,credit}=grantAdminItems(name,operation,now));
         }
         if(credit)run('INSERT INTO coin_rewards VALUES(?,?,?)','admin:'+request,name,credit);
         run('INSERT INTO admin_events VALUES(?,?,?,?,?)',request,slot,operation,amount,now);
       }
       return {name,guest:visitor,...wallet(name),stats:profileStats(name),...adminInfo(name)};
     });
   }
   if(a==='changeNick'||a==='setAvatar'){
     if(!name)fail('Войди в аккаунт',401);
     return transaction(db,()=>{
       if(d.expectedName!==name)fail('Профиль изменился, открой его заново',409);
       if(a==='changeNick'){
         const next=normalizeName(d.nick),meta=profile(name),now=Date.now();
         if(!next)fail('Ник должен содержать 3–24 буквы, цифры или подчёркивания');
         if(next===name)fail('Выбери другой ник');
         if(repo.user(next))fail('Ник занят',409);
         if(playing(name))fail('Сначала заверши партию или закрой комнату',409);
         const {renameCost}=renameTerms(meta,now);
         if(renameCost&&(d.allowPaid!==true||wallet(name).balance<renameCost))fail('Недостаточно Wcoin или оплата не подтверждена',409);
         renameAccount(db,name,next,meta,renameCost>0,now);
         name=next;
       }else{
         if(!validAvatar(d.avatar))fail('Неизвестная аватарка');
         if(adminAvatar(d.avatar)&&!adminSlot(name))fail('Аватарка только для администратора',403);
         run('INSERT INTO player_profiles(name,avatar) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET avatar=excluded.avatar',name,d.avatar);
       }
       return {name,guest:visitor,...wallet(name),stats:profileStats(name),...adminInfo(name)};
     });
   }
   if(a==='buyFinisher'||a==='equipFinisher'){
     const owner=name||visitor,fx=finisherById(d.finisher);
     const clear=a==='equipFinisher'&&d.finisher===null;
     if(!fx&&!clear)fail('Добивание не найдено',404);
     return transaction(db,()=>{
       if(clear)run('DELETE FROM finisher_selection WHERE owner=?',owner);
       else{
         const w=wallet(owner);
         if(!w.ownedFinishers.includes(fx.id)){
           if(a!=='buyFinisher')fail('Сначала купи добивание',403);
           if(w.balance<fx.price)fail('Недостаточно Wcoin',409);
           run('INSERT INTO skin_purchases(owner,skin,amount,purchased_at) VALUES(?,?,?,?)',owner,'fx:'+fx.id,fx.price,Date.now());
         }
         run('INSERT INTO finisher_selection(owner,finisher) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET finisher=excluded.finisher',owner,fx.id);
       }
       return {name,guest:visitor,...wallet(owner)};
     });
   }
   if(a==='buySkin'||a==='equipSkin') {
     const skin=skins.find(s=>s.id===d.skin);
     if(!skin)fail('Набор не найден',404);
     const owner=name||visitor;
     return transaction(db,()=>{
       const w=wallet(owner);
       if(!w.ownedSkins.includes(skin.id)){
         if(a!=='buySkin')fail('Сначала купи набор',403);
         if(w.balance<skin.price)fail('Недостаточно Wcoin',409);
         run('INSERT INTO skin_purchases(owner,skin,amount,purchased_at) VALUES(?,?,?,?)',owner,skin.id,skin.price,Date.now());
       }
       run('INSERT INTO skin_selection(owner,skin) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET skin=excluded.skin',owner,skin.id);
       return {name,guest:visitor,...wallet(owner)};
     });
   }
   if(a==='botWin') {
     throttle('bot:'+ip);
     const reward=botReward(name||visitor,d);
     return {name,guest:visitor,reward,...wallet(name||visitor)};
   }
   const execute = () => {
     if(a==='inbox'){
       const count=name?one(`SELECT count(*) AS n FROM friends WHERE (lo=? OR hi=?) AND
         ((accepted=0 AND sender<>?) OR (challenger<>? AND expires>?))`,name,name,name,name,Date.now()).n:0;
       return ({name,guest:visitor,count,...wallet(name||visitor)});
     }
     if(!name){if(a==='state'||a==='friends')return ({guest:visitor,...wallet(visitor)});fail('Войди в аккаунт',401)}
     if(d.profile===true&&['state','login','register'].includes(a))
       return {name,guest:visitor,...wallet(name),stats:profileStats(name),...adminInfo(name)};
     const extra=['friends','invite','befriend','unlink','challenge','decline','duel','watch'].includes(a)?social(name,d,token):{};
     let g=room(current(name)||'');
     // A normal online poll advances at most one due move. No per-game timers.
     if(a==='state'&&g?.bot&&!g.result&&g.bot.side===g.pos.turn&&Date.now()>=g.bot.due)
       transaction(db,()=>advanceOpponent(g));
     if(a==='findMatch'||a==='matchStatus'||a==='cancelSearch'){
       const now=Date.now();
       run('DELETE FROM matchmaking WHERE expires<=?',now);
       if(a==='cancelSearch'||playing(name)){
         run('DELETE FROM matchmaking WHERE name=?',name);
       }else{
         if(a==='findMatch'){
           run('INSERT INTO matchmaking(name,joined_at,expires) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET expires=excluded.expires',name,now,now+SEARCH_LEASE);
         }else{
           run('UPDATE matchmaking SET expires=? WHERE name=?',now+SEARCH_LEASE,name);
         }
         const queued=one('SELECT joined_at FROM matchmaking WHERE name=?',name);
         if(queued){
           const candidates=statement('SELECT name FROM matchmaking WHERE name<>? AND expires>? ORDER BY joined_at,name').all(name,now);
           for(const {name:peer} of candidates){
             if(playing(peer)){run('DELETE FROM matchmaking WHERE name=?',peer);continue}
             const pos=E.initial(),[w,b]=crypto.randomInt(2)?[name,peer]:[peer,name];
             g={code:newCode(),w,b,pos,keys:[E.key(pos)],moves:[],result:null,matchmade:true};
             save(g);
             break;
           }
           if(botsEnabled&&d.humansOnly!==true&&a==='matchStatus'&&now-queued.joined_at>=waitForHuman&&(!g||g.result)){
             const side=crypto.randomInt(2)?'w':'b',human=E.opposite(side),pos=E.initial();
             const elo=rating(name),bot=createOpponent(elo,side);
             g={code:newCode(),[human]:name,[side]:bot.name,bot,pos,keys:[E.key(pos)],
               moves:[],result:null,matchmade:true,ratings:{[human]:elo,[side]:bot.elo}};
             save(g);
           }
         }
       }
     }else if(a==='create'){
     if(playing(name))fail('Уже есть активная партия');
     const code=newCode(),pos=E.initial();
     g={code,w:name,b:null,pos,keys:[E.key(pos)],moves:[],result:null};if(d.variant!==undefined)configureVariant(g,d.variant);save(g);
     }else if(a==='setRules'){
     if(!g||g.code!==d.code||g.w!==name||g.b||g.result||g.matchmade||g.duel)fail('Rules are locked',409);
     configureVariant(g,d.variant);save(g);
     }else if(a==='join'){
     const other=room(String(d.code||'').trim().toUpperCase());
     if(!other||other.b||other.result||other.w===name||playing(name))fail('Комната недоступна или ты уже в игре');
     if(other.variant&&d.acceptRules!==other.rulesVersion){
       run('DELETE FROM matchmaking WHERE name=?',name);
       return {name,guest:visitor,game:g,offer:{code:other.code,host:other.w,variant:other.variant,rulesVersion:other.rulesVersion},searching:false,serverNow:Date.now(),...wallet(name)};
     }
     g=other;g.b=name;save(g);
      }else if(a==='captureKing'){
        if(!g||g.code!==d.code||g.moves.length!==d.ply||g.result?.kind!=='mate'||
          g[g.result.winner]!==name||g.result.kingCapture===undefined)fail('Позиция изменилась',409);
        const previous=g.result.kingCapture;
        const capture=E.kingCaptures(g.pos,g.result.winner).find(m=>m.from===d.from&&m.to===d.to);
        if(!capture||(previous&&capture.from!==previous.from))fail('Недопустимый ход');
        if(!previous){
          g.result.kingCapture=capture;
          repo.saveRoom(g,{activate:false});
        }
      }else if(['move','resign','claim','cancel'].includes(a)){
     if(!g||g.code!==d.code||g.result||g.moves.length!==d.ply||![g.w,g.b].includes(name))fail('Позиция изменилась',409);
     if(a==='cancel'){
     if(g.b)fail('Партия уже началась');g.result={kind:'draw',reason:'Отменено'};save(g);g=null;
     }else{
     if(!g.b)fail('Ждём соперника');
     if(a==='move'&&Date.now()<g.startsAt)fail('Дождитесь начала партии',409);
     const side=g.w===name?'w':'b';
     if(a==='resign')g.result={kind:'resign',winner:E.opposite(side)};
     else{
     if(g.pos.turn!==side)fail('Сейчас ход соперника');
     if(a==='claim'){const reason=E.claimable(g.pos,g.keys);if(!reason)fail('Нет основания для ничьей');g.result={kind:'draw',reason}}
     else{
     const moves=E.legal(g.pos),m=moves.find(x=>x.from===d.from&&x.to===d.to&&x.promo===d.promo);
     if(!m)fail('Недопустимый ход');
     applyMove(g,moves,m);
     }}
     save(g);
     }}
     if(g&&g.result&&!g.b)g=null;
     if(g){
       g.skins=gameSkins(g);
       g.claim=E.claimable(g.pos,g.keys);
       g.avatars={w:profile(g.w)?.avatar??0,b:g.b?profile(g.b)?.avatar??0:0};
       if(g.bot){
         g.avatars[g.bot.side]=g.bot.avatar;
         g.bot={side:g.bot.side};
       }
       delete g.keys;delete g.performance;
     }
     const searching=!!one('SELECT 1 FROM matchmaking WHERE name=? AND expires>?',name,Date.now());
     return ({searching,queueBots:botsEnabled,name,guest:'Guest#'+guest,game:g,serverNow:Date.now(),...wallet(name),...extra});

   };
   return reads.has(a) || a==='login' || a==='register' ? execute() : transaction(db,execute);
 };
}
