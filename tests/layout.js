// Run after "bun run build" and "bunx playwright install chromium".
import { chromium } from 'playwright';
import { Database } from 'bun:sqlite';
import { openDatabase } from '../backend/database.js';
import { createApp } from '../backend/server.js';
import assert from 'node:assert/strict';
import {summarize} from '../backend/stats.js';
import {ChessEngine} from '../frontend/public/engine.js';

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
  await page.locator('#bot-start').click();
  await check('board');
  await page.setViewportSize({width:390,height:844});
  await page.locator('#round-clock').waitFor({state:'hidden',timeout:6000});
  const inspect=page.locator('.board-inspector:not([hidden])');
  await page.locator('#board .square').nth(52).click({button:'right'});
  await inspect.waitFor();
  assert.match(await inspect.innerText(),/e2/);
  const suppressed=await page.locator('#board .square').nth(52).evaluate(cell=>{
    const r=cell.getBoundingClientRect();
    return !cell.dispatchEvent(new MouseEvent('contextmenu',{
      bubbles:true,cancelable:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2
    }));
  });
  assert(suppressed,'native context menu must be cancelled');
  await page.keyboard.press('Escape');
  await inspect.waitFor({state:'hidden'});
  await page.locator('#board .square').nth(52).tap();
  await page.locator('#board .square').nth(36).tap();
  await page.locator('#history').getByText('e4',{exact:true}).first().waitFor();
  await page.locator('#history .move-grade').first().waitFor();
  await page.locator('#board .move-grade').waitFor();
  await page.locator('#move-first').click();
  assert.equal(await page.locator('#board .move-grade').count(),0);
  await page.locator('#move-end').click();
  await page.locator('#board .move-grade').waitFor();
  // Defeat menu opens, and review preserves the original game history.
  await page.locator('#resign').click();
  await page.locator('#loss-menu').waitFor();
  const original=await page.locator('#history button').count();
  await page.locator('#loss-review').click();
  await page.locator('#loss-menu').waitFor({state:'hidden'});
  assert.equal(await page.locator('#history button').count(),original);
  assert(await page.locator('#board .square').first().isDisabled());
  await page.locator('#choose-other').click();
  await page.locator('#bot-close').click();
  for(const key of ['friends','shop','multiplayer','singleplayer']){
    await page.setViewportSize({width:320,height:568});
    await nav(key);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),key);
    if(key==='singleplayer')await page.locator('#bot-close').click();
  }
  const stats={...summarize([{data:JSON.stringify({w:'Tester',b:'Peer',result:{winner:'w',kind:'mate'}})}],'Tester',400),earned:10,botWins:0};
  let searching=false,game=null,balance=0,avatar=0;
  await page.route('**/api/**',route=>{
    const {action,profile,avatar:selectedAvatar}=route.request().postDataJSON();
    if(action==='setAvatar')avatar=selectedAvatar;
    if(action==='findMatch')searching=true;
    if(action==='cancelSearch')searching=false;
    if(action==='create')game={code:'TEST',w:'Tester',b:null,moves:[]};
    if(action==='cancel')game=null;
    return route.fulfill({json:{name:'Tester',elo:400,balance,searching,game,stats:profile?stats:undefined,avatar,nextFreeRename:0}});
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
  await page.locator('#profile-stats-tab').click();
  await page.locator('#player-stats').waitFor();
  await page.locator('#profile-main-tab').click();
  const skinToggle=page.locator('#show-skins');
  assert(await skinToggle.isChecked());
  await skinToggle.uncheck();
  assert.equal(await page.evaluate(()=>localStorage.getItem('wchess.showSkins')),'off');
  await page.locator('#avatar-menu summary').click();
   assert.equal(await page.locator('#avatar-grid button').count(),29);
  await page.locator('#avatar-grid button').nth(14).click();
  await page.locator('#profile-message').filter({hasText:'Avatar updated'}).waitFor();
  assert.equal(await page.locator('.profile .avatar').getAttribute('data-avatar-id'),'14');
  assert.equal(await page.locator('.profile .avatar').textContent(),'');
   assert((await page.locator('.profile .avatar').evaluate(el=>getComputedStyle(el).backgroundImage)).includes('avatar-atlas-v2.svg'));
   const atlas=await page.request.get(new URL('/avatar-atlas-v2.svg',page.url()).href);
  assert(atlas.ok(),'Avatar artwork loads');
  await page.locator('#nick-menu summary').click();
  assert.equal(await page.locator('#nick-cost').textContent(),'Free');
  assert(await page.locator('#new-nick').isVisible());
  await page.locator('#nick-menu summary').click();
  await page.locator('#profile-stats-tab').click();
  assert.equal(await page.locator('#stat-rate').textContent(),'100%');
  await page.locator('#stats-side').selectOption('b');
  assert(await page.locator('#stats-empty').isVisible());
  await page.locator('#stats-side').selectOption('w');
  assert.equal(await page.locator('#stat-mates').textContent(),'1');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  // A real-time finished room should show the confirmed reward only once.
  await nav('multiplayer');
  game={code:'WINTEST',skins:{w:'cats',b:'diamond'},w:'Tester',b:'Opponent',moves:[],pos:ChessEngine().initial(),startsAt:Date.now()-4000};
  await page.locator('#resume-room').waitFor();
  await page.locator('#resume-room').click();
  await page.locator('#board').waitFor();
  const firstPiece=side=>page.locator('#board .piece[data-side="'+side+'"]').first().getAttribute('src');
  const classicWhite=await firstPiece('w'),classicBlack=await firstPiece('b');
  await page.locator('#choose-other').click();
  await page.locator('.profile[data-page="profile"]').click();
  await skinToggle.check();
  await nav('multiplayer');
  await page.locator('#resume-room').click();
  await page.locator('#board').waitFor();
  assert.notEqual(await firstPiece('w'),classicWhite);
  assert.notEqual(await firstPiece('b'),classicBlack);
  game={...game,skins:{w:'classic',b:'diamond'}};
  await page.waitForFunction(src=>document.querySelector('#board .piece[data-side="w"]')?.getAttribute('src')===src,classicWhite);
  assert.notEqual(await firstPiece('b'),classicBlack);
  await page.emulateMedia({reducedMotion:'no-preference'});
  balance=10;game={...game,result:{kind:'resign',winner:'w',rewardAmount:10}};
  const victory=page.locator('#victory-fx');
  await victory.waitFor();
  assert.equal(await page.locator('#victory-amount').textContent(),'+10 Wcoin');
  assert.equal(await page.locator('#victory-balance').textContent(),'10 Wcoin');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.equal(await victory.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
  assert.equal(await victory.evaluate(el=>getComputedStyle(el).animationName),'none');
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await victory.evaluate(el=>getComputedStyle(el).animationName),'none');
  await victory.waitFor({state:'hidden',timeout:6000});
  assert.equal(await page.locator('#reward').textContent(),'+10 Wcoin');
  await page.locator('#choose-other').click();
  await page.locator('#resume-room').click();
  await page.locator('#board').waitFor();
  assert(await victory.isHidden(),'Reviewing a finished room must not replay the reward');
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();
  await app.stop();
  db.close();
}