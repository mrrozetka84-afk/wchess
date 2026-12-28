import { test, expect } from 'bun:test';
import { Database } from 'bun:sqlite';
import { repository } from '../backend/repository.js';
import { openDatabase } from '../backend/database.js';
import { createApp } from '../backend/server.js';
import { persistence } from './persistence.js';
import { scenarios } from './scenarios.js';

test('Remote profiles survive replacement and reject stale writes',()=>persistence(Database,repository),60000);
test('SQLite storage, gameplay and persistence',()=>scenarios(Database,repository),60000);
test('Bun serves Astro and API on one origin',async()=>{
 const db=openDatabase(Database,':memory:');
 try {
   const app=createApp(db);
   const origin=process.env.PUBLIC_ORIGIN || 'http://localhost:'+(process.env.PORT||3000);
   const get=path=>app.handle(new Request(origin+path));
   const post=(path,body,cookie='',source=origin)=>app.handle(new Request(origin+path,{
     method:'POST',headers:{origin:source,'content-type':'application/json',cookie},body:JSON.stringify(body)
   }));
   expect((await (await get('/')).text())).toContain('screen-board');
   expect((await (await get('/bots')).text())).toContain('bot-grid');
   expect((await get('/icon.svg')).status).toBe(200);
   expect((await get('/app.js')).status).toBe(200);
   expect((await get('/api/health')).status).toBe(200);
   expect((await get('/backend/server.js')).status).toBe(404);
   expect((await get('/api/unknown')).status).toBe(404);
   expect((await post('/api/games/state',{},'','https://invalid.test')).status).toBe(403);
   const res=await post('/api/auth/register',{name:'test_user',password:'test-password'});
   expect(res.status).toBe(200);
   const cookies=res.headers.getSetCookie();
   expect(cookies.length).toBe(2);
   expect(cookies.every(v=>v.includes('HttpOnly'))).toBe(true);
   const cookie=cookies.map(v=>v.split(';')[0]).join('; ');
   expect((await (await post('/api/games/state',{},cookie)).json()).name).toBe('test_user');
   expect((await post('/api/auth/logout',{},cookie)).status).toBe(200);
   expect((await (await post('/api',{action:'state'},cookie)).json()).name).toBeUndefined();
 } finally {db.close()}
},15000);