// Run after "bun run build" and "bunx playwright install chromium".
import { chromium } from 'playwright';
import { Database } from 'bun:sqlite';
import { openDatabase } from '../backend/database.js';
import { createApp } from '../backend/server.js';
import assert from 'node:assert/strict';

const db = openDatabase(Database,':memory:');
const app = createApp(db).listen({hostname:'127.0.0.1',port:0});
const sizes = [[320,568],[360,640],[375,667],[390,844],[412,915],[430,932],
  [568,320],[667,375],[844,390],[915,412],[768,1024],[1024,768],[1366,768],[1920,1080]];
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({hasTouch:true, reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // These tests isolate rendering from the deployment origin and production data.
  await page.route('**/api/**',route=>route.fulfill({json:{guest:'Guest#1',balance:0}}));
  await page.goto('http://127.0.0.1:'+app.server.port+'/');
  const nav = key => page.locator('.navigation [data-page="'+key+'"]').click();
  async function check(id) {
    for(const [width,height] of sizes) {
      await page.setViewportSize({width,height});
      const stats = await page.locator('#'+id).evaluate(board=>{
        const {x,y,width,height,bottom,right} = board.getBoundingClientRect();
        return {x,y,width,height,bottom,right,n:board.children.length,total:document.documentElement.scrollWidth};
      });
      const msg = id+' '+width+'×'+height+' '+JSON.stringify(stats);
      assert.equal(stats.n,64,msg);
      assert(Math.abs(stats.width-stats.height)<1,msg);
      assert(stats.bottom<=height+1 && stats.y>=-1,msg);
      assert(stats.right<=width+1 && stats.x>=-1 && stats.total<=width+1,msg);
      assert(stats.width>=Math.min(width,height)*0.55,msg);
      if(width<=430 && width<height) assert(stats.width>=width*0.92,msg);
    }
    console.log(id, sizes.length, 'sizes OK');
  }
  await check('screen-board');
  await nav('sandbox');
  await check('free-board');
  await nav('singleplayer');
  await page.locator('.bot-card').first().click();
  await check('board');
  await page.setViewportSize({width:390,height:844});
  await page.locator('#round-clock').waitFor({state:'hidden',timeout:6000});
  await page.locator('#board .square').nth(52).tap();
  await page.locator('#board .square').nth(36).tap();
  await page.locator('#history').getByText('e4',{exact:true}).first().waitFor();
  await page.locator('#history .move-grade').first().waitFor();
  await page.locator('#board .move-grade').waitFor();
  await page.locator('#move-first').click();
  assert.equal(await page.locator('#board .move-grade').count(),0);
  await page.locator('#move-end').click();
  await page.locator('#board .move-grade').waitFor();
  await page.locator('#choose-other').click();
  for(const key of ['friends','shop','multiplayer','singleplayer']){
    await page.setViewportSize({width:320,height:568});
    await nav(key);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),key);
  }
  let searching=false,game=null;
  await page.route('**/api/**',route=>{
    const {action}=route.request().postDataJSON();
    if(action==='findMatch')searching=true;
    if(action==='cancelSearch')searching=false;
    if(action==='create')game={code:'TEST',w:'Tester',b:null,moves:[]};
    if(action==='cancel')game=null;
    return route.fulfill({json:{name:'Tester',elo:400,balance:0,searching,game}});
  });
  await nav('multiplayer');
  await page.locator('#find-match').waitFor();
  assert(await page.locator('#join-code').isHidden());
  await page.locator('#find-match').click();
  await page.locator('#cancel-search').waitFor();
  assert(await page.locator('#play-friends').isHidden());
  await page.locator('#cancel-search').click();
  await page.locator('#new-room summary').click();
  await page.locator('#join-code').waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.locator('#create-room').click();
  await page.locator('#waiting').waitFor();
  assert(await page.locator('#find-match').isHidden());
  await page.locator('#cancel-room').click();
  await page.locator('#find-match').waitFor();
  await page.locator('.profile[data-page="profile"]').click();
  await page.locator('#logout-room').waitFor();
  assert(await page.locator('#room-options').isHidden());
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();
  await app.stop();
  db.close();
}