import { Elysia } from 'elysia';
import { Database } from 'bun:sqlite';
import { existsSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './database.js';
import { connectRemote, remoteService } from './remote.js';
import { storagePlan, prepareStorage } from './storage.js';
import { repository } from './repository.js';
import { service } from './service.js';
import { routes, pages } from '../frontend/public/routes.js';
import { gothamLines } from '../frontend/public/gotham.js';
import { deployment } from './deployment.js';

const dist = fileURLToPath(new URL('../frontend/dist/', import.meta.url));
const config = deployment(process.env);
const { port, hostname, publicOrigin } = config;

const makeHandler=db=>service(db,repository(db),Number(process.env.SESSION_DAYS || 30));
export function createApp(db, directory=dist, remote=null) {
  const handle = remote?.handle ?? makeHandler(db);
  const fishKey=process.env.FISH_API_KEY?.trim();
  const speechBudget=new Map();
  let speechDay=-1,speechCharacters=0;
  const assets = new Map();
  function index(dir) {
   for(const entry of readdirSync(dir,{withFileTypes:true})) {
    const file = join(dir,entry.name);
    if(entry.isDirectory()) { index(file); continue; }
    if(!entry.isFile()) continue;
    const path = '/' + relative(directory,file).split(sep).join('/');
    if(path.startsWith('/api/')) continue;
    assets.set(path,file);
    if(path.endsWith('/index.html')) assets.set(path.slice(0,-10),file);
   }
  }
  index(directory);
  for(const path of Object.values(pages)) {
    if(path==='/')continue;
    assets.set(path,assets.get('/index.html'));
    assets.set(path+'/',assets.get('/index.html'));
  }
  const headers = {
    'X-Content-Type-Options':'nosniff',
    'X-Frame-Options':'DENY',
    'Referrer-Policy':'same-origin',
    'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'"
  };
  const app = new Elysia({serve:{maxRequestBodySize:16384}})
    .onRequest(({set})=>{Object.assign(set.headers,headers);set.headers['cache-control']='no-store'})
    .onError(({code,set,error})=>{
      if(code==='NOT_FOUND'){set.status=404;return {error:'Не найдено'}}
      if(code==='PARSE'||code==='VALIDATION'){set.status=400;return {error:'Ошибка формата'}}
      console.error(error);
      set.status=500;return {error:'Ошибка сервера'};
    })
    .get('/api',()=>({version:1,routes:[...routes.keys()]}))
    .get('/api/health',({set})=>{
      const ok=remote ? remote.healthy() : db.prepare('SELECT 1 AS ok').get().ok===1;
      if(!ok)set.status=503;
      return {ok,storage:remote?'turso':'sqlite'};
    });

  async function endpoint({request,body,set,server}) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    if(!config.acceptOrigin(request)
       || request.headers.get('content-type')?.split(';')[0].trim()!=='application/json') {
      set.status=403;return {error:'Запрос отклонён'};
    }
    const action = url.pathname==='/api' ? body?.action : routes.get(url.pathname);
    if(!action) {set.status=404;return {error:'Неизвестный метод'}}
    if(!body || typeof body!=='object' || Array.isArray(body) || (body.action && body.action!==action)){
      set.status=400;return {error:'Ошибка формата'};
    }
    const cookies = Object.fromEntries([...((request.headers.get('cookie')||'').matchAll(/(?:^|;\s*)(wc|wg)=([a-f0-9]{64})(?=;|$)/g))].map(m=>[m[1],m[2]]));
    const pending = [];
    const cookie = (k,v,t) => pending.push(k+'='+v+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+t+(origin.startsWith('https:')?'; Secure':''));
    const peer = server?.requestIP(request)?.address || 'local';
    const ip = config.render ? (request.headers.get('x-forwarded-for') || peer).split(',').at(-1).trim() : publicOrigin && ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(peer)
      ? request.headers.get('x-real-ip') || peer : peer;
    try {
      if(action==='steveVoice'||action==='gothamVoice'){
        if(!fishKey){set.status=503;return {error:'Озвучка Fish Audio не настроена'}}
        const {text,language}=body;
        const gotham=action==='gothamVoice';
        if(gotham&&(language!=='en'||!Object.values(gothamLines).some(lines=>lines.includes(text)))){
          set.status=400;return {error:'Неверная реплика Gotham'};
        }
        if(typeof text!=='string'||!text.trim()||text.length>640||/[<>\[\]]/.test(text)||!['ru','en'].includes(language)){
          set.status=400;return {error:'Неверный текст озвучки'};
        }
        const {name}=cookies.wc?await handle({action:'inbox'},{cookies,ip,cookie}):{};
        if(!name){set.status=401;return {error:'Войди в аккаунт'}}
        const day=Math.floor(Date.now()/86400000);
        if(day!==speechDay){speechDay=day;speechCharacters=0;speechBudget.clear()}
        const used=speechBudget.get(name)??0;
        if(used+text.length>24000||speechCharacters+text.length>100000){set.status=429;return {error:'Лимит озвучки на сегодня исчерпан'}}
        speechBudget.set(name,used+text.length);speechCharacters+=text.length;
        const audio=await fetch('https://api.fish.audio/v1/tts',{
          method:'POST',headers:{Authorization:'Bearer '+fishKey,'Content-Type':'application/json',model:'s3-pro-free'},
          body:JSON.stringify({text,language,reference_id:gotham?'db2a50e04c7842bbb211e4ef6bff2471':'cc85e8d0611e4b3eb4efcc8b372c310d',format:'mp3'}),
          signal:AbortSignal.timeout(9000)
        }).catch(()=>null);
        if(!audio?.ok){set.status=503;return {error:'Озвучка Fish Audio временно недоступна'}}
        set.headers['content-type']='audio/mpeg';
        return audio.arrayBuffer();
      }
      return await handle({...body,action},{cookies,ip,cookie});
    } catch (error) {
      if(!error.status) console.error(error);
      set.status=error.status||500;
      return {error:error.status?error.message:'Ошибка сервера'};
    } finally {
      if(pending.length) set.headers['set-cookie']=pending.length===1 ? pending[0] : pending;
    }
  }

  return app.post('/api',endpoint).post('/api/*',endpoint)
    .get('/',({set})=>{
      set.headers['cache-control']='no-cache';
      return Bun.file(assets.get('/index.html'));
    })
    .get('/*',({request,set})=>{
      const path=new URL(request.url).pathname;
      const file=assets.get(path);
      if(!file || path.startsWith('/api/')) {set.status=404;return {error:'Не найдено'}}
      set.headers['cache-control']='no-cache';
      return Bun.file(file);
    });
}

if(import.meta.main) {
  if(!existsSync(join(dist,'index.html'))) throw Error('Сначала выполни bun run build');
  const client=await connectRemote(process.env);
  const remote=client ? await remoteService(Database,client,makeHandler) : null;
  const file=remote ? null : prepareStorage(Database,storagePlan(process.env));
  const db=remote ? null : openDatabase(Database,file);
  console.log('Wchess storage:',remote?'Turso':file);
  const app=createApp(db,dist,remote).listen({hostname,port});
  console.log('Wchess · '+(publicOrigin || config.renderOrigin || 'http://localhost:'+port));
  let closing=false;
  async function close(){
    if(closing)return;
    closing=true;
    await app.stop();
    if(remote)await remote.close();else db.close();
  }
  process.on('SIGINT',close);
  process.on('SIGTERM',close);
}
