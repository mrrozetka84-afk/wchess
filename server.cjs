const http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const E=require('./engine.cjs')(),html=fs.readFileSync(__dirname+'/index.html');
const db=new DatabaseSync(process.env.DB||__dirname+'/wchess.sqlite');
db.exec('CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt TEXT,pw TEXT);CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,name TEXT,expires INTEGER);CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,data TEXT);CREATE TABLE IF NOT EXISTS active(name TEXT PRIMARY KEY,code TEXT)');
db.exec('CREATE TABLE IF NOT EXISTS guests(id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT UNIQUE)');
const one=(sql,...args)=>db.prepare(sql).get(...args),run=(sql,...args)=>db.prepare(sql).run(...args);
const port=Number(process.env.PORT||3000),origin=process.env.ORIGIN||process.env.RENDER_EXTERNAL_URL||'http://localhost:'+port;
const random=n=>crypto.randomBytes(n).toString('hex'),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const limits=new Map();let busy=0;
function fail(message,status=400){throw Object.assign(new Error(message),{status})}
const current=name=>one('SELECT code FROM active WHERE name=?',name)?.code;
const room=code=>JSON.parse(one('SELECT data FROM rooms WHERE code=?',code)?.data||'null');
db.exec(`CREATE TABLE IF NOT EXISTS friends(
 lo TEXT, hi TEXT, sender TEXT, accepted INTEGER DEFAULT 0,
 challenger TEXT, expires INTEGER, PRIMARY KEY(lo,hi));
 CREATE INDEX IF NOT EXISTS friends_hi ON friends(hi)`);
function social(name,d){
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
 }else if(a!=='friends'){
   if(!link?.accepted)fail('Только для друзей',403);
   if(a==='watch'){
     const game=room(current(peer)||'');
     if(!game?.b||game.result||game.w===name||game.b===name||d.match&&d.match!==game.code)
       return {watch:null};
     const {w,b,pos,last,code,moves}=game;
     return {watch:{w,b,pos,last,code,ply:moves.length}};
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
     save({code:random(5).toUpperCase(),w,b,pos,keys:[E.key(pos)],moves:[],result:null,duel:true});
   }
 }
 const rows=db.prepare('SELECT * FROM friends WHERE lo=? OR hi=?').all(name,name);
 const friends=rows.map(r=>{
   const user=r.lo===name?r.hi:r.lo;
   if(!r.accepted)return {user,pending:r.sender===name?'out':'in'};
   const g=room(current(user)||'');
   return {user,live:!!g?.b&&!g.result&&g.w!==name&&g.b!==name,
     busy:!!g&&!g.result,challenge:r.expires>now?r.challenger:null};
 });
 return {friends};
}
function save(g){
 if(g.b&&!g.moves.length&&!g.result&&!g.startsAt)g.startsAt=Date.now()+3000;
 db.exec('BEGIN IMMEDIATE');
 try{
 run('INSERT OR REPLACE INTO rooms VALUES(?,?)',g.code,JSON.stringify(g));
 for(const n of [g.w,g.b])if(n)run('INSERT OR REPLACE INTO active VALUES(?,?)',n,g.code);
 if(!g.moves.length&&!g.result)for(const n of [g.w,g.b])if(n)
   run('UPDATE friends SET challenger=NULL,expires=NULL WHERE lo=? OR hi=?',n,n);
 db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e}
}
function playing(n){let g=room(current(n)||'');return g&&!g.result}
const derive=(pw,salt)=>new Promise((resolve,reject)=>crypto.scrypt(pw,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024},(e,k)=>e?reject(e):resolve(k)));
module.exports=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');res.setHeader('X-Content-Type-Options','nosniff');
 const send=obj=>res.end(JSON.stringify(obj));
 try{
 if(req.method==='GET'&&['/','/index.html'].includes(req.url)){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html)}
 res.setHeader('Content-Type','application/json; charset=utf-8');
 if(req.method!=='POST'||req.url!=='/api'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')fail('Запрос отклонён',403);
 let raw='';for await(const data of req){raw+=data.toString('latin1');if(raw.length>4096)fail('Слишком большой запрос')}
 let d;try{d=JSON.parse(Buffer.from(raw,'latin1').toString())}catch{fail('Неверные данные')}
 if(!d||typeof d!=='object')fail('Неверные данные');
 const a=d.action,token=hash((req.headers.cookie||'').match(/(?:^|; *)wc=([a-f0-9]{64})/)?.[1]||'');
 let name=one('SELECT name FROM sessions WHERE token=? AND expires>?',token,Date.now())?.name;
 const guestToken=(req.headers.cookie||'').match(/(?:^|; *)wg=([a-f0-9]{64})/)?.[1];
 let guest=guestToken?one('SELECT id FROM guests WHERE token=?',hash(guestToken))?.id:null;
 const cookie=(v,t)=>res.setHeader('Set-Cookie',[...[res.getHeader('Set-Cookie')||[]].flat(),'wc='+v+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+t+(origin.startsWith('https:')?'; Secure':'')]);
 if(!guest){
   const v=random(32);guest=run('INSERT INTO guests(token) VALUES(?)',hash(v)).lastInsertRowid;
   res.setHeader('Set-Cookie','wg='+v+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000'+(origin.startsWith('https:')?'; Secure':''));
 }
 if(a==='logout'){run('DELETE FROM sessions WHERE token=?',token);cookie('',0);return send({guest:'Guest#'+guest})}
 if(a==='register'||a==='login'){
 const ip=String(req.headers['x-real-ip']||req.socket.remoteAddress),now=Date.now();
 for(const [k,v] of limits)if(v.until<now)limits.delete(k);
 const l=limits.get(ip)||{until:now+60000,count:0};limits.set(ip,l);
 if(++l.count>15||busy>=3)fail('Попробуй через минуту',429);
 name=String(d.name||'').trim().toLowerCase();
 if(!/^[a-zа-яё0-9_]{3,24}$/u.test(name)||typeof d.password!=='string'||d.password.length<10||d.password.length>128)fail('Ник 3–24 символа (буквы, цифры, _), пароль 10–128 символов');
 const u=one('SELECT * FROM users WHERE name=?',name),salt=u?.salt||random(16);
 let key;busy++;try{key=await derive(d.password,salt)}finally{busy--}
 if(a==='register'){
 if(!run('INSERT OR IGNORE INTO users VALUES(?,?,?)',name,salt,key.toString('hex')).changes)fail('Ник занят');
 }else if(!u||!crypto.timingSafeEqual(key,Buffer.from(u.pw,'hex')))fail('Неверный ник или пароль',401);
 const v=random(32);run('DELETE FROM sessions WHERE token=? OR expires<=?',token,Date.now());run('INSERT INTO sessions VALUES(?,?,?)',hash(v),name,Date.now()+604800000);cookie(v,604800);
 }
 if(a==='inbox'){
   const count=name?one(`SELECT count(*) AS n FROM friends WHERE (lo=? OR hi=?) AND
     ((accepted=0 AND sender<>?) OR (challenger<>? AND expires>?))`,name,name,name,name,Date.now()).n:0;
   return send({name,guest:'Guest#'+guest,count});
 }
 if(!name){if(a==='state'||a==='friends')return send({guest:'Guest#'+guest});fail('Войди в аккаунт',401)}
 const extra=['friends','invite','befriend','unlink','challenge','decline','duel','watch'].includes(a)?social(name,d):{};
 let g=room(current(name)||'');
 if(a==='create'){
 if(playing(name))fail('Уже есть активная партия');
 const code=random(5).toUpperCase(),pos=E.initial();
 g={code,w:name,b:null,pos,keys:[E.key(pos)],moves:[],result:null};save(g);
 }else if(a==='join'){
 const other=room(String(d.code||'').trim().toUpperCase());
 if(!other||other.b||other.result||other.w===name||playing(name))fail('Комната недоступна или ты уже в игре');
 g=other;g.b=name;save(g);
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
 g.moves.push(E.notation(g.pos,m,moves));g.last=m;g.pos=E.make(g.pos,m);g.keys.push(E.key(g.pos));g.result=E.outcome(g.pos,g.keys);
 }}
 save(g);
 }}
 if(g&&g.result&&!g.b)g=null;
 if(g){g.claim=E.claimable(g.pos,g.keys);delete g.keys;}
 send({name,guest:'Guest#'+guest,game:g,serverNow:Date.now(),...extra});
 }catch(e){res.statusCode=e.status||500;if(!e.status)console.error(e);send({error:e.status?e.message:'Ошибка сервера'})}
}).listen(port,'0.0.0.0',()=>console.log('Wchess '+origin));
