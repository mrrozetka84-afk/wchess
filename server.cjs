const http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const E=require('./engine.cjs')(),html=fs.readFileSync(__dirname+'/index.html');
const db=new DatabaseSync(process.env.DB||__dirname+'/wchess.sqlite');
db.exec('CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt TEXT,pw TEXT);CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,name TEXT,expires INTEGER);CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,data TEXT);CREATE TABLE IF NOT EXISTS active(name TEXT PRIMARY KEY,code TEXT)');
const one=(sql,...args)=>db.prepare(sql).get(...args),run=(sql,...args)=>db.prepare(sql).run(...args);
const port=Number(process.env.PORT||3000),origin=process.env.ORIGIN||'http://localhost:'+port;
const random=n=>crypto.randomBytes(n).toString('hex'),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const limits=new Map();let busy=0;
function fail(message,status=400){throw Object.assign(new Error(message),{status})}
const current=name=>one('SELECT code FROM active WHERE name=?',name)?.code;
const room=code=>JSON.parse(one('SELECT data FROM rooms WHERE code=?',code)?.data||'null');
function save(g){
 db.exec('BEGIN IMMEDIATE');
 try{
 run('INSERT OR REPLACE INTO rooms VALUES(?,?)',g.code,JSON.stringify(g));
 for(const n of [g.w,g.b])if(n)run('INSERT OR REPLACE INTO active VALUES(?,?)',n,g.code);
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
 const cookie=(v,t)=>res.setHeader('Set-Cookie','wc='+v+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+t+(origin.startsWith('https:')?'; Secure':''));
 if(a==='logout'){run('DELETE FROM sessions WHERE token=?',token);cookie('',0);return send({})}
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
 if(!name){if(a==='state')return send({});fail('Войди в аккаунт',401)}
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
 send({name,game:g});
 }catch(e){res.statusCode=e.status||500;if(!e.status)console.error(e);send({error:e.status?e.message:'Ошибка сервера'})}
}).listen(port,'127.0.0.1',()=>console.log('Wchess '+origin));
