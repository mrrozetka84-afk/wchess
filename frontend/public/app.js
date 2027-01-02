import { finishers } from './finishers.js';
import { createFinishers,paintFinisher } from './finisher-fx.js';
import { avatars, validAvatar, adminAvatar, paintAvatar } from './avatars.js';
import { createAdminDashboard } from './admin-dashboard.js';
import { createPlanner } from './planner.js';
import { setupDaily } from './daily.js';
import { createVictory, isNewOnlineWin } from './victory.js';
import { openingLines } from './openings.js';
import { attachGrade, assessMove } from './move-grades.js';
import { createBoardInspector, describeSquare } from './board-inspector.js';
import { createVoices } from './voices.js';
import { createCoach } from './coach.js';
import { createSpectator } from './spectator.js';
import { animateMove, motionAllowed } from './motion.js';
import { cataloguePiece, knownModIds, variantPieceSVG, customTargets, variantPosition, pieceName as modPieceName } from './variants.js';
import { createVariantUI } from './variant-ui.js';
import { tr, language, localizeStatic, switchLanguage } from './locale.js';
import { ChessEngine } from './engine.js';
import { endpoint, pages } from './routes.js';
import { skins, defaultSkin, flatPiece, paperPiece, arcadePiece, catPiece, shogunPiece, diamondPiece, visibleSkin } from './skins.js';
const engine=ChessEngine();
const $=id=>document.getElementById(id);
localizeStatic();
const languageSelect=$('language-select');
if(languageSelect){languageSelect.value=language;languageSelect.onchange=()=>{if(languageSelect.value===language)return;if((!$('game').hidden&&!online&&!result)||!$('sandbox').hidden){if(!window.confirm(tr('Сменить язык? Текущая локальная партия или позиция будет сброшена.'))){languageSelect.value=language;return}}switchLanguage(languageSelect.value)};} 
const names={multiplayer:tr('Игра онлайн'),sandbox:tr('Редактор'),friends:tr('Друзья'),profile:tr('Профиль')};
const navButtons=document.querySelectorAll('[data-page]');
const panel=document.querySelector('.page');
const title=$('page-title'), single=$('singleplayer'), game=$('game'), boardEl=$('board');
const victory=createVictory($);
const cinema=createFinishers(()=>gameSound.voiceBus());
// Keep the native image/element context menu off chessboards, not the rest of the site.
document.addEventListener('contextmenu',e=>{
  if(e.target.closest?.('.board,.board-frame'))e.preventDefault();
});
function squareFace(palette,rows){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=rows.length;
 const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
 rows.forEach((row,y)=>[...row].forEach((key,x)=>{ctx.fillStyle=palette[key];ctx.fillRect(x,y,1,1)}));
 return canvas.toDataURL();
}
const cynAvatar=squareFace({
  A:'#bfbab3',B:'#cbc8c2',C:'#dfdcd3',D:'#050605',E:'#141617',F:'#ead594',G:'#eccb78',H:'#dfe4e5',I:'#1e1f21'
},[
  'AAAAAAAA','AAAAAAAA','ABBCCCBA','ACCCCCCA','BCCDDDCB','DEFEEFED','CIGIIGIC','CCHHHHCC'
]);
const gracifyAvatar=squareFace({
  A:'#eff4fc',B:'#2b72cb',C:'#d9e0f9',D:'#4779f2',E:'#4491ea',F:'#fcfafb',G:'#f4b99b',
  H:'#97a6e5',I:'#6d7897',J:'#9499e0',K:'#0a7fda',L:'#d78370',M:'#bbc6f4',N:'#5e80d0',
  O:'#0078cd',P:'#969ab5',Q:'#f8d1b1'
},[
  'AAABCAAA','DEEEDEED','CBFAFFBC','FFFAGAFF','FAHCGHCF','IJKGLKJI','MNOPPONM','GQQQQQQG'
]);
const allergiaAvatar=squareFace({
  A:'#6e7c5c',B:'#929e79',C:'#7e8d68',D:'#74835f',E:'#899771',F:'#526044',
  G:'#f0cbb2',H:'#606e50',I:'#46533a',J:'#f1f6ef',K:'#31422b',L:'#576548',
  M:'#deaf93',N:'#fffefe',O:'#779364',P:'#fce1ce',Q:'#cb9e82',R:'#e6a19a'
},[
  'ABBCBBBA','BBBBBBBB','DBBEBEBD','CBBABFBC','CCGHCGCC','IJKGLKJI','MNOPPONM','QRPPPPRQ'
]);
const notblxyAvatar='/notblxy.svg';

const steveAvatar=squareFace({
 A:'#24190f',B:'#36271a',C:'#473323',D:'#a8735b',E:'#b98269',F:'#94634e',
 G:'#e6e1de',H:'#554284',I:'#603828',J:'#713e31',K:'#442619',L:'#8d593f'
},['ABBBCCBA','AABBBBBA','AFDEEDFA','FDEEDDDD','DGHDFHGD','FDDIIDDF','LLKJJKLL','LFKKKKFL']);
const akiAvatar=squareFace({
 A:'#eb884e',B:'#ff9951',C:'#ffa66f',D:'#ffb5a4',E:'#ffac5c',F:'#ffa361',
 G:'#e9da61',H:'#ffffff',I:'#100e0e',J:'#211419',K:'#c87868',L:'#f7e7cd',M:'#f7f7f7'
},['AABCCCAA','ADEEEEDA','BBFFFFFC','GGGBBGGG','GHICCHIG','GJJCCJJG','GGGKKGGG','CCLMMLCC']);
const wemmbuAvatar=squareFace({
 A:'#3e0349',B:'#c3ab10',C:'#9100cc',D:'#df00f8',E:'#200326'
},['ABCBBCBA','BBBDDBBB','CCCCCCCC','CCCCCCCC','ECCCCCCE','CCECCECC','CCEEEECC','CCCCCCCC']);
const ratings=[
  {elo:1, strength:2400, name:'Aki',symbol:'A',avatar:akiAvatar},
  {elo:2000,strength:400,beginner:true,voice:'steve',name:'steve',symbol:'S',avatar:steveAvatar},
  {elo:400,name:'CYN',symbol:'C',avatar:cynAvatar},
  {elo:800,name:'gracify',symbol:'G',avatar:gracifyAvatar},
  {elo:1200,name:'Allergia',symbol:'A',avatar:allergiaAvatar},
  {elo:1600,name:'notblxy',symbol:'N',avatar:notblxyAvatar},
  {elo:3200,name:'Wemmbu',symbol:'W',avatar:wemmbuAvatar}
];
const silhouette={
  "p": "M39 19C30 19 24 24 24 32Q24 39 32 43L22.5 58Q21 62 25 62H53Q57 62 55.5 58L46 43Q54 39 54 32C54 24 48 19 39 19Z",
  "r": "M16 70Q13 70 15 65L19 58V24Q19 22 21 22H27V27H34V22H44V27H51V22H57Q59 22 59 24V58L63 65Q65 70 62 70Z",
  "n": "M17 70Q13 70 15 65L30 43H19Q15 43 15 39L15 34Q15 31 18 29L35 17L34 11Q34 9 36 10L43 15L44 10Q44 8 47 9C60 11 67 27 61 44L57 47L56 55L63 66Q65 70 61 70Z",
  "b": "M18 71Q12 71 15 65L25 51L22 44Q21 41 23 37L37 10Q40 5 43 10L48 19Q49 21 47 24L40 39Q39 42 43 42Q45 42 46 39L51 28Q52 26 54 30L57 37Q59 41 57 45L54 51L64 66Q66 71 61 71Z",
  "q": "M15 73Q10 73 13 67L28 45L22 39L12 19Q10 14 15 15L27 19L27 10Q27 5 31 8L39 16L47 8Q51 5 51 10L51 19L63 15Q68 14 66 19L56 39L50 45L65 67Q68 73 63 73Z",
  "k": "M15 73Q11 73 13 68L28 47L22 42Q15 42 16 35Q10 31 13 24Q16 15 35 14L32 8Q31 5 34 5H44Q47 5 46 8L43 14Q62 15 65 24Q68 31 62 35Q63 42 56 42L50 47L65 68Q67 73 63 73Z"
};
const pieceImages={};
let activeSkin=defaultSkin,ownedSkins=new Set(skins.filter(s=>s.price===0).map(s=>s.id));
let walletReady=false,skinPending=false,inboxPending=false,walletBalance=0,activeAvatar=0;
const skinButtons=new Map();
const skinTitle=skin=>language==='ru'&&skin.ru?skin.ru:skin.title;
function standardPiece(type,side){
  const white=side==='w',edge=white?'#292933':'#111218',detail=white?'#48474e':'#c0c3ca';
  const face=white?'#fffef9':'#41424a',shade=white?'#dddcd6':'#202127';
  const line=d=>'<path d="'+d+'" stroke="'+detail+'" stroke-width="2.6" fill="none"/>';
  const path=d=>'<path d="'+d+'"/>';
  const dot=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>';
  const foot=path('M23 70Q17 73 15 81Q14 86 19 86H77Q82 86 81 81Q79 73 73 70Z')+line('M21 79H75');
  const collar=path('M28 43Q23 44 26 50H70Q73 44 68 43Z');
  const stem=path('M33 48Q34 61 24 70H72Q62 61 63 48Z');
  let art;
  switch(type){
    case 'p':
      art=path('M39 42A14 14 0 1 1 57 42Q68 48 65 54L59 55Q59 65 69 73Q76 78 74 85H22Q20 78 27 73Q37 65 37 55L31 54Q28 48 39 42Z')+line('M36 54H60M28 76H68');
      break;
    case 'r':
      art=path('M20 15H32V25H42V15H54V25H64V15H76V34L66 43V62L73 70H23L30 62V43L20 34Z')+line('M24 34H72M31 43H65M31 62H65')+foot;
      break;
    case 'b':
      art=stem+dot(48,13,6)+path('M48 18C36 25 23 37 33 46H63C73 37 60 25 48 18Z')+line('M57 25L46 37')+collar+foot;
      break;
    case 'q':
      art=stem+path('M17 25L34 36L31 18L44 33L48 13L53 33L66 18L63 36L79 25L68 47H28Z')+
        dot(17,24,4.5)+dot(31,17,4.5)+dot(48,12,4.5)+dot(66,17,4.5)+dot(79,24,4.5)+collar+foot;
      break;
    case 'k':
      art=path('M44 28V18H37V11H44V5H52V11H59V18H52V28Z')+
        path('M30 50C6 27 30 17 48 30C66 17 90 27 66 50L63 62L72 70H24L33 62Z')+
        line('M48 31V43M30 48Q48 42 66 48M34 59Q48 55 62 59')+foot;
      break;
    case 'n':
      art=path('M24 70C25 55 44 53 45 39L33 47L24 57Q20 59 13 51L19 37L30 24L28 11L41 18L48 10L50 19C70 23 79 42 74 70Z')+
        line('M51 25Q68 33 66 57M29 47L22 49M45 39L48 34')+
        '<circle cx="32" cy="31" r="2.7" fill="'+detail+'" stroke="none"/>'+foot;
      break;
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs><linearGradient id="stone" x2="0" y2="100%"><stop stop-color="'+face+'"/><stop offset="1" stop-color="'+shade+'"/></linearGradient></defs><g stroke="'+edge+'" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round" fill="url(#stone)">'+art+'</g></svg>';
}
function classicPiece(type,side){
    const fill=side==='w'?'#f8f3cb':'#151515';
    const stroke=side==='w'?'#253933':'#000000';
    const art='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 78 78"><path d="'+silhouette[type]+'" fill="'+fill+'" stroke="'+stroke+'" stroke-opacity=".33" stroke-width=".75" stroke-linejoin="round"/></svg>';
    return art;
}
function pieceSource(type,side,skin){
  const key=skin+side+type;
  if(!pieceImages[key]){
    const svg=cataloguePiece(type)?variantPieceSVG(type,side):skin==='classic'?classicPiece(type,side):skin==='standard'?standardPiece(type,side):
      skin==='paper'?paperPiece(type,side):skin==='arcade'?arcadePiece(type,side):
      skin==='cats'?catPiece(type,side):skin==='shogun'?shogunPiece(type,side):
      skin==='diamond'?diamondPiece(type,side):flatPiece(type,side);
    pieceImages[key]='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  }
  return pieceImages[key];
}
const skinToggle=$('show-skins');
try{skinToggle.checked=localStorage.getItem('wchess.showSkins')!=='off'}catch{}
function matchSkin(side){
  const id=online?room?.skins?.[side]:side===playerSide?activeSkin:defaultSkin;
  return visibleSkin(id,skinToggle.checked);
}
function matchPiece(type,side){return chessPiece(type,side,matchSkin(side))}
function refreshMatchSkins(){
  for(const img of game.querySelectorAll('img.piece[data-type]')){
    const {type,side}=img.dataset;
    img.src=pieceSource(type,side,matchSkin(side));
  }
}
skinToggle.onchange=()=>{
  try{localStorage.setItem('wchess.showSkins',skinToggle.checked?'on':'off')}catch{}
  refreshMatchSkins();
};
function chessPiece(type,side,skin=defaultSkin){
  const img=document.createElement('img');
  img.className='piece';img.alt='';img.draggable=false;
  img.dataset.type=type;img.dataset.side=side;
  img.src=pieceSource(type,side,skin);
  return img;
}
function applySkin(skin){
  if(!ownedSkins.has(skin))skin=defaultSkin;
  if(activeSkin===skin)return;
  activeSkin=skin;
  if(!game.hidden&&!online)refreshMatchSkins();
}
const fxToggle=$('show-finishers'),fxList=$('finishers-list'),fxDialog=$('finisher-dialog');
const fxButtons=new Map();
let ownedFinishers=new Set(),activeFinisher=null,previewItem=null;
try{fxToggle.checked=localStorage.getItem('wchess.finishers')==='on'}catch{}
fxToggle.onchange=()=>{
  try{localStorage.setItem('wchess.finishers',fxToggle.checked?'on':'off')}catch{}
  if(!fxToggle.checked)cinema.finish();
};
const fxTitle=item=>language==='ru'?item.ru:item.en;
function shopSection(effects){
  $('skin-list').hidden=effects;fxList.hidden=!effects;
  $('finishers-tab').setAttribute('aria-pressed',String(effects));
  $('skins-tab').setAttribute('aria-pressed',String(!effects));
  $('skin-message').textContent='';
}
$('finishers-tab').onclick=()=>shopSection(true);
$('skins-tab').onclick=()=>shopSection(false);
function previewFinisher(item){
  previewItem=item;
  $('finisher-title').textContent=fxTitle(item);
  if(!fxDialog.open)fxDialog.showModal();
  cinema.play($('finisher-stage'),null,item.id,27,true,item.id==='soul'?chessPiece('k','w',activeSkin):null);
}
$('finisher-replay').onclick=()=>previewFinisher(previewItem);
$('finisher-close').onclick=()=>fxDialog.close();
fxDialog.onclose=()=>{if(!fxDialog.open&&previewItem){cinema.clear();previewItem=null}};
function markFinishers(){
  for(const item of finishers){
    const button=fxButtons.get(item.id),active=activeFinisher===item.id,owned=ownedFinishers.has(item.id);
    button.disabled=skinPending||!walletReady||(!owned&&walletBalance<item.price);
    button.textContent=active?(language==='ru'?'Снять':'Unequip'):owned?tr('Выбрать'):(language==='ru'?'Купить':'Buy');
    button.setAttribute('aria-pressed',String(active));
    button.setAttribute('aria-label',button.textContent+' · '+fxTitle(item));
    button.title=!owned&&walletBalance<item.price?tr('Нужно ещё ')+(item.price-walletBalance)+' Wcoin':'';
  }
}
async function chooseFinisher(item){
  if(!walletReady||skinPending)return;
  const owned=ownedFinishers.has(item.id),off=activeFinisher===item.id;
  const action=owned?'equipFinisher':'buyFinisher', generation=epoch;
  if(!owned&&!confirm((language==='ru'?'Купить «':'Buy “')+fxTitle(item)+(language==='ru'?'» за ':'” for ')+item.price+' Wcoin?'))return;
  skinPending=true;markSkin();$('skin-message').textContent='';
  try{
    const response=await fetch(endpoint(action),{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,finisher:off?null:item.id}),signal:AbortSignal.timeout(8000)});
    const data=await response.json();
    if(generation!==epoch)return;
    if(!response.ok)throw Error(data.error||tr('Покупка не удалась'));
    showBalance(data);
    $('skin-message').textContent=off?(language==='ru'?'Добивание снято':'Finisher removed'):
      (language==='ru'?'Выбрано · ':'Equipped · ')+fxTitle(item);
  }catch(err){if(generation===epoch)$('skin-message').textContent=tr(err.message)||tr('Нет связи с сервером')}
  finally{skinPending=false;markSkin();if(generation===epoch)checkInbox()}
}
for(const item of finishers){
  const card=document.createElement('article');
  card.className='skin-card';
  card.innerHTML='<button type="button" class="fx-preview"><canvas width="480" height="480" aria-hidden="true"></canvas><span></span></button><h3></h3><footer><span></span><button type="button" class="action"></button></footer>';
  const preview=card.querySelector('.fx-preview'),button=card.querySelector('.action');
  card.querySelector('h3').textContent=fxTitle(item);
  card.querySelector('footer span').textContent=item.price+' Wcoin';
  preview.querySelector('span').textContent=language==='ru'?'▶ Смотреть':'▶ Preview';
  preview.setAttribute('aria-label',preview.textContent+' · '+fxTitle(item));
  preview.onclick=()=>previewFinisher(item);button.onclick=()=>chooseFinisher(item);
  button.dataset.finisher=item.id;
  fxButtons.set(item.id,button);fxList.append(card);
  const c=preview.querySelector('canvas').getContext('2d');
  if(c){c.scale(.6,.6);paintFinisher(c,item.id,item.poster,400,400,null,true)}
}
function markSkin(){
  markFinishers();
  for(const skin of skins){
    const button=skinButtons.get(skin.id);
    if(!button)continue;
    const selected=skin.id===activeSkin,owned=ownedSkins.has(skin.id);
    button.setAttribute('aria-pressed',String(selected));
    button.textContent=selected?tr('✓ Выбрано'):owned?tr('Выбрать'):tr('Купить · ')+skin.price+' Wcoin';
    button.disabled=selected||skinPending||(!walletReady&&location.protocol!=='file:')||(!owned&&(walletBalance<skin.price||location.protocol==='file:'));
    button.setAttribute('aria-label',skinTitle(skin)+' · '+button.textContent);
    button.title=!owned&&walletBalance<skin.price?tr('Нужно ещё ')+(skin.price-walletBalance)+' Wcoin':'';
  }
}
async function chooseSkin(skin){
  if(skinPending||skin.id===activeSkin)return;
  const bought=ownedSkins.has(skin.id);
  if(location.protocol==='file:'){
    if(bought){applySkin(skin.id);markSkin();}
    return;
  }
  if(!walletReady)return;
  skinPending=true;markSkin();$('skin-message').textContent='';
  const generation=epoch;
  try{
    const action=bought?'equipSkin':'buySkin';
    const response=await fetch(endpoint(action),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,skin:skin.id}),signal:AbortSignal.timeout(8000)});
    const data=await response.json();
    if(generation!==epoch)return;
    if(!response.ok)throw Error(data.error||tr('Покупка не удалась'));
    showBalance(data);
    $('skin-message').textContent=bought?tr('Набор выбран.'):tr('Набор куплен и выбран!');
  }catch(err){
    if(generation===epoch)$('skin-message').textContent=tr(err.message)||tr('Нет связи с сервером');
  }finally{skinPending=false;markSkin();if(generation===epoch)checkInbox()}
}
for(const skin of skins){
  const card=document.createElement('article');
  card.className='skin-card';
  card.innerHTML='<h3>'+skinTitle(skin)+'</h3><div class="skin-preview"></div><footer><span>'+(skin.price?skin.price+' Wcoin':tr('Бесплатно'))+'</span><button type="button" class="action"></button></footer>';
  const preview=card.querySelector('.skin-preview'),button=card.querySelector('button');
  const showcaseSet=['paper','arcade','cats','shogun','diamond'].includes(skin.id);
  for(const side of showcaseSet?'wb':'bw')for(const type of showcaseSet?'kqbnrp':'kqrbnp')preview.append(chessPiece(type,side,skin.id));
  button.dataset.skin=skin.id;
  button.setAttribute('aria-label',tr('Выбрать или купить ')+skinTitle(skin));
  button.onclick=()=>chooseSkin(skin);
  skinButtons.set(skin.id,button);
  $('skin-list').append(card);
}
markSkin();
const pieceName={k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'};
let sideChoice='w',playerSide='w',selectedBot=null,position=null,legalMoves=[],selected=-1,lastMove=null,history=[],keys=[],result=null,pendingPromotion=null;
let worker=null,timer=null,job=0;
let kingCaptureAnimation=null;
const awaitingKingCapture=()=>!reviewMode&&result?.kingCapture===null;
function cancelBot(){
  job++;
  clearTimeout(timer);timer=null;
  if(worker){worker.terminate();worker=null;}
}
let lesson=null, report=null;
const coaching=()=>!online&&(reviewMode||selectedBot?.beginner);
let reviewMode=false,replaySkipping=false,replayTimer=null,replayToken=0,lossMenuDismissed=false;
const ruPiece={p:tr('пешка'),n:tr('конь'),b:tr('слон'),r:tr('ладья'),q:tr('ферзь'),k:tr('король')};
for(const id of knownModIds)ruPiece[id]=modPieceName(id,language);
const taken={p:tr('пешку'),n:tr('коня'),b:tr('слона'),r:tr('ладью'),q:tr('ферзя')};
const coach=createCoach(engine);
const analyse=coach.analyse;
let hintPosition=null;
let shownReport=null, currentThreats=[];
const playerPly=()=>playerSide==='w'?1:2;
function reviewPly(){
  const n=history.length;
  if(reviewMode&&selectedBot.beginner)return n;
  return position.turn===playerSide?n-1:n;
}
function reviewAt(n){
  const before=timeline[n-1],frame=timeline[n];
  if(!frame?.lastMove||(!onlineReplay&&!selectedBot.beginner&&before?.position.turn!==playerSide))return null;
  if(!frame.analysis){
    const p=before.position;
    frame.analysis=coach.feedback(p,frame.lastMove,analyse(p),selectedBot.elo,$('coach').lang,timeline.slice(1,n).map(f=>f.san),selectedBot.beginner,p.turn!==playerSide);
  }
  return frame.analysis;
}
$('hint-toggle').onclick=()=>{
  if(online||reviewMode||replaySkipping||!coaching()||!lesson)return;
  hintPosition=hintPosition===position?null:position;
  if(hintPosition){selected=-1;setPlanner(false)}
  refreshLesson();renderBoard();
};
$('retry-move').onclick=()=>{
  if(!online&&!reviewMode&&!replaySkipping&&coaching()){hintPosition=null;goToMove(reviewPly()-1)}
};
// Focus the review on decisive moves, not every routine developing move.
function nextReviewMoment(from){
  if(selectedBot.beginner&&reviewMode){
    for(let n=from+1;n<timeline.length;n++){
      const {grade,lastMove,position}=timeline[n];
      const before=timeline[n-1].position;
      if(n===timeline.length-1||lastMove.castle||lastMove.promo||engine.check(position)||
        (grade==='inaccuracy'&&before.turn===playerSide)||
        ['brilliant','great','mate','miss','blunder','mistake','forced'].includes(grade)||
        (before.board[lastMove.to]&&before.board[lastMove.to].toLowerCase()!=='p'))return n;
    }
    return -1;
  }
  const next=[];
  for(let n=playerPly();n<timeline.length;n+=2){
    if(n<=from)continue;
    const frame=timeline[n],before=timeline[n-1],badge=frame.grade;
    if(['brilliant','great','mate','miss','blunder','mistake','inaccuracy','forced'].includes(badge)||
      (badge==='best'&&(before.position.board[frame.lastMove?.to]||engine.check(frame.position))))return n;
    next.push(n);
  }
  return next.at(-1)??-1;
}
function stopReviewPlayback(){
  replayToken++;clearTimeout(replayTimer);replayTimer=null;replaySkipping=false;
}
function playToMoment(target){
  if(online||!timeline[target]||target<=history.length)return;
  stopReviewPlayback();
  if(!motionAllowed()){goToMove(target);return}
  replaySkipping=true;
  const token=replayToken;
  function step(){
    if(token!==replayToken||game.hidden||online)return;
    const n=history.length+1,done=n>=target;
    if(done)replaySkipping=false;
    goToMove(n,{internal:true,intermediate:!done});
    if(!done)replayTimer=setTimeout(step,selectedBot.beginner?145:305);
    else replayTimer=null;
  }
  step();
}
function beginReview(){
  if(awaitingKingCapture()||(result&&kingCaptureAnimation===result))return;
  if(online){
    if(!room?.result||!room.moves.length)return;
    const side=room.w===account?'w':'b',opponent=room[engine.opposite(side)];
    openArchivedGame({owner:account,side,opponent,isBot:!!room.bot,moves:room.moves,grades:room.grades,
      variant:room.variant,result:room.result},$('review-error'),false,true);
    return;
  }
  if(online||!result||!timeline[selectedBot.beginner?1:playerPly()])return;
  reviewMode=true;lossMenuDismissed=true;
  $('loss-menu').hidden=true;
  if(selectedBot.beginner){
    game.classList.add('steve-review');
    $('coach-why').open=true;
  }
  report=lesson=null;
  const target=nextReviewMoment(0);
  goToMove(0,{intermediate:true,internal:true});
  if(target>0)playToMoment(target);
}
$('coach-next').onclick=()=>{if(!online&&coaching()&&!replaySkipping)playToMoment(nextReviewMoment(history.length))};
$('review-game').onclick=beginReview;
$('loss-review').onclick=beginReview;
$('loss-close').onclick=()=>{lossMenuDismissed=true;$('loss-menu').hidden=true};
$('loss-rematch').onclick=()=>startGame(selectedBot,true);
const akiSounds=['meow','meow~','meoow','meow meow','mew'];
const akiLines=[...new Set([...akiSounds,...akiSounds.flatMap(a=>akiSounds.map(b=>a+' '+b))])];
// Each phrase pool keeps its own shuffled order across rematches.
const dialogueDecks=new WeakMap(),lastLines=new WeakMap();
function nextLine(pool,previous){
 let deck=dialogueDecks.get(pool);
 if(!deck?.length){
   deck=pool.slice();
   for(let i=deck.length-1;i>0;i--){
     const j=Math.floor(Math.random()*(i+1));
     [deck[i],deck[j]]=[deck[j],deck[i]];
   }
   dialogueDecks.set(pool,deck);
 }
 if(deck.length>1&&deck.at(-1)===(previous??lastLines.get(pool)))deck.unshift(deck.pop());
 const line=deck.pop();
 lastLines.set(pool,line);
 return line;
}
function akiLine(previous){return nextLine(akiLines,previous)}
function refreshLesson(){
  currentThreats=[];
  $('review-game').hidden=reviewMode||!result||awaitingKingCapture()||kingCaptureAnimation===result||(online?!room?.moves.length:!timeline[selectedBot.beginner?1:playerPly()]);
  if(online||!coaching()){
    lesson=report=hintPosition=shownReport=null;
    $('coach').hidden=true;
    return;
  }
  if(hintPosition!==position)hintPosition=null;
  lesson=!reviewMode&&!result&&position.turn===playerSide?analyse(position,legalMoves):null;
  const n=onlineReplay?history.length:reviewPly(), tip=lesson?.best?.m;
  report=reviewAt(n);
  if(report)timeline[n].grade=report.badge;
  if(position.turn===playerSide&&!result)currentThreats=coach.checkArrows(position,language);
  const ru=$('coach').lang==='ru', show=!!tip&&hintPosition===position&&!pendingPromotion;
  $('coach').hidden=!report&&!tip;
  $('coach-name').textContent=onlineReplay?(language==='ru'?'Разбор партии':'Game review'):selectedBot.name+' · '+(selectedBot.beginner?(language==='ru'?'Тренер для новичков':'Beginner coach'):selectedBot.elo+' Elo');
  if(shownReport!==report){
    $('coach-why').open=!!selectedBot.beginner;
    shownReport=report;
  }
  $('hint-why').open=show&&!!selectedBot.beginner;
  $('review').hidden=!report||show;
  $('hint-toggle').hidden=!tip||!!pendingPromotion;
  $('hint-toggle').textContent=show?(ru?'Скрыть':'Hide'):(ru?'Подсказка':'Hint');
  $('hint-toggle').setAttribute('aria-expanded',String(show));
  $('advice').hidden=!show;
  if(report){
    $('grade').textContent=report.grade;
    $('grade').dataset.tone=report.tone;
    const labels=[];
    for(const arrow of n===history.length?report.arrows:currentThreats){
      if(!arrow.label)continue;
      const item=document.createElement('span');
      item.className='coach-'+arrow.kind;
      item.textContent=arrow.label;
      labels.push(item);
    }
    $('coach-key').replaceChildren(...labels);
    const side=timeline[n-1].position.turn;
    const actor=side===playerSide?(ru?'Твой ход':'Your move'):(ru?'Ход Steve':'Steve’s move');
    $('comment').textContent=(selectedBot.avatar===akiAvatar?'Meow! ':'')+
      (selectedBot.beginner&&reviewMode?actor+' · ':'')+report.text;
    $('coach-line').hidden=!report.variation;
    $('coach-line').textContent=report.variation;
    $('coach-next').hidden=onlineReplay||nextReviewMoment(history.length)<0;
    if(selectedBot.beginner&&reviewMode){
      const end=timeline.at(-1).result;
      if(n===timeline.length-1&&end.kind==='resign')$('comment').textContent+=ru?' На этом партия закончилась сдачей.':' The game ended here by resignation.';
      $('coach-name').textContent=(ru?'Steve · Разбор партии':'Steve · Game review')+' · '+n+' / '+(timeline.length-1);
      const next=timeline[n+1]?.lastMove;
      if(next&&report.loss>=45&&report.arrows.some(a=>a.kind==='reply'&&a.from===next.from&&a.to===next.to)){
        const reply=timeline[n+1].san;
        $('comment').textContent+=(ru?' В партии так и произошло: ':' That is what happened in the game: ')+reply+'.';
      }
    }
    $('retry-move').hidden=reviewMode||!!pendingPromotion;
  }
  if(selectedBot.beginner){
    const text=report?$('comment').textContent:'';
    $('talk').hidden=!text;
    if($('talk').textContent!==text){
      $('talk').textContent=text;
      if(text)voices.speak(text);
      else voices.stop();
    }
  }
  if(show){
    const hint=coach.feedback(position,tip,lesson,selectedBot.elo,$('coach').lang,history,selectedBot.beginner);
    $('speaker').textContent=engine.square(tip.from)+' → '+engine.square(tip.to)+' · '+engine.notation(position,tip,legalMoves);
    $('suggestion').textContent=hint.text;
  }
}
const evalVisible={training:true,duel:false};
let evalCache=null;
function positionReading(){
  const end=result||(!legalMoves.length?engine.outcome(position,keys):null);
  if(end){
    if(end.kind==='draw')return {percent:50,value:'0.0',detail:tr('Ничья')};
    return {percent:end.winner==='w'?100:0,value:end.kind==='mate'?tr('Мат'):'1–0',detail:(end.winner==='w'?tr('Победа белых'):tr('Победа чёрных'))};
  }
  const fingerprint=engine.key(position)+' '+position.half;
  if(evalCache?.fingerprint===fingerprint)return evalCache.reading;
  const score=fingerprint===engine.key(engine.initial())+' 0'?0:
    (lesson?.pos===position?lesson:analyse(position,legalMoves)).best.score*(position.turn==='w'?1:-1);
  const mate=Math.abs(score)>=99000;
  const points=Math.round(score/10)/10;
  const side=score>0?tr('белых'):tr('чёрных');
  const percent=mate?(score>0?99:1):50+47*Math.tanh(points/6);
  const mateIn=Math.max(1,1+Math.floor((100000-Math.abs(score))/2));
  const value=mate?'M'+mateIn:(points>0?'+':'')+points.toFixed(1);
  const detail=mate?(language==='ru'?'Мат в '+mateIn+' у ':'Mate in '+mateIn+' for ')+side:points===0?tr('Равная позиция'):tr('Перевес ')+side+' · '+Math.abs(points).toFixed(1)+tr(' в пешках');
  const reading={percent,value,detail};evalCache={fingerprint,reading};return reading;
}
function showEvaluation(){if(online){$('evaluation').hidden=true;return}
  const enabled=evalVisible[coaching()?'training':'duel'];
  const track=$('evaluation'),label=$('eval-value');
  $('eval-switch').setAttribute('aria-pressed',String(enabled));track.hidden=!enabled;
  if(!enabled)return;
  const {percent,value,detail}=positionReading();
  const dark=percent<50,reverse=playerSide==='b';
  track.classList.toggle('reverse',reverse);
  $('eval-fill').style.height=percent+'%';
  label.classList.toggle('upper',dark!==reverse);
  label.classList.toggle('dark',dark);
  label.textContent=result?.kind==='resign'&&dark?'0–1':value;
  track.title=detail+tr(' · Плюс за белых, минус за чёрных');
  track.setAttribute('aria-valuenow',String(Math.round(percent)));
  track.setAttribute('aria-valuetext',detail);
}
$('eval-switch').onclick=()=>{
  const mode=coaching()?'training':'duel';
  evalVisible[mode]=!evalVisible[mode];showEvaluation();
};
const freeBoard=$('free-board'), tools=new Map(), past=[], future=[];
let squares=Array(64).fill(null), brush='move', origin=-1, flipped=false, dragging=null;
let freeTurn='w',freeRights='KQkq',freeEp=-1,freePending=null;
function freeState(){return {board:squares,turn:freeTurn,rights:freeRights,ep:freeEp,half:0,full:1}}
function freeKings(board){return ['k','K'].every(k=>board.includes(k)&&board.indexOf(k)===board.lastIndexOf(k))}
function edit(next,m=null,state=null){
  const before=freeState();origin=-1;freePending=null;
  const changed=next.some((p,i)=>p!==squares[i]);
  if(changed||state){
    past.push(before);if(past.length>200)past.shift();
    squares=next;future.length=0;freeEp=state?.ep??-1;freeRights=state?.rights??'KQkq';
    freeTurn=state?.turn??freeTurn;
    if(!state&&freeKings(next)){
      const probe=freeState();
      if(engine.check(probe,'w')!==engine.check(probe,'b'))freeTurn=engine.check(probe,'w')?'w':'b';
    }
  }
  drawFree(changed||!!state,before,changed?m:null);
}
function put(i,p,from=-1,promo=null){
  if(from===i){origin=-1;drawFree();return}
  if(from>=0&&p){
    const side=engine.color(p),s={...freeState(),turn:side};
    if(p.toLowerCase()==='p'&&(i>>3)===(side==='w'?0:7)&&!promo){
      freePending={i,p,from};showFreePromo();return;
    }
    const move=freeKings(squares)?engine.legal(s).find(x=>x.from===from&&(x.to===i||x.castle&&rookSquare(x)===i)&&x.promo===(promo||undefined)):null;
    const action=move||{from,to:i,promo};
    const after=engine.make(s,action);
    edit(after.board,action,after);return;
  }
  const next=squares.slice();next[i]=p;edit(next,{from:-1,to:i});
}
function showFreePromo(){
  const box=$('free-promo');box.hidden=!freePending;
  if(!freePending){box.replaceChildren();return}
  const choice=freePending,{i,p,from}=choice;
  const title=document.createElement('strong');title.textContent=tr('Превращение на ')+engine.square(i);
  const row=document.createElement('div');row.className='choices';
  for(const type of ['q','r','b','n']){
    const button=document.createElement('button'),name=document.createElement('small');
    name.textContent=ruPiece[type];button.append(chessPiece(type,engine.color(p)),name);
    button.onclick=()=>{if(freePending===choice)put(i,p,from,type)};row.append(button);
  }
  const cancel=document.createElement('button');cancel.className='cancel';cancel.textContent=tr('Отмена');
  cancel.onclick=()=>{freePending=null;showFreePromo()};
  box.replaceChildren(title,row,cancel);row.children[0].focus?.();
}
$('free-promo').onkeydown=e=>{if(e.key==='Escape'){freePending=null;showFreePromo()}};
function freeReport(){
  const pos=freeState(),kings=freeKings(squares),opposite=engine.opposite(freeTurn);
  const valid=kings&&!engine.check(pos,opposite);
  const end=valid?engine.outcome(pos):null;
  const checked=valid&&engine.check(pos);
  const label=$('free-verdict');
  label.dataset.state=end?.kind||(checked?'check':'');
  label.textContent=!kings?tr('Для проверки нужен один король каждого цвета'):!valid?tr('Под шахом король другой стороны'):
    end?.kind==='mate'?tr('Мат · Победа ')+(end.winner==='w'?tr('белых'):tr('чёрных')):
    end?.kind==='draw'?(end.reason==='Пат'?tr('Пат · Ничья'):tr('Ничья · ')+tr(end.reason)):checked?tr('Шах ')+(freeTurn==='w'?tr('белым'):tr('чёрным')):tr('Свободная расстановка');
  $('free-turn').textContent=freeTurn==='w'?tr('Ход белых ⇄'):tr('Ход чёрных ⇄');
  $('free-turn').title=tr('Сменить очередь хода');
  return {pos,valid,end,checked};
}
$('free-turn').onclick=()=>edit(squares,null,{...freeState(),turn:engine.opposite(freeTurn),ep:-1});
function freeClick(i){
  if(brush==='erase')return put(i,null);
  if(brush!=='move')return put(i,brush);
  if(origin<0){if(squares[i])origin=i;drawFree();return}
  put(i,squares[origin],origin);
}
function tool(key){brush=key;origin=-1;drawFree()}
function dragSource(node,p,from){
  node.draggable=true;
  node.ondragstart=e=>{dragging={p,from};e.dataTransfer.setData('text/plain',p);e.dataTransfer.effectAllowed=from<0?'copy':'move'};
  node.ondragend=()=>{dragging=null};
}
function drawFree(animate=false,before=null,m=null){
  freePending=null;showFreePromo();
  const {pos,valid,end,checked}=freeReport();
  const cells=[];
  for(let view=0;view<64;view++){
    const i=flipped?63-view:view,p=squares[i],sq=engine.square(i),b=document.createElement('button');
    b.type='button';b.className='square '+(((i>>3)+i%8)%2?'dark':'light')+(i===origin?' selected':'');
    b.setAttribute('aria-label',sq+(p?' '+(engine.color(p)==='w'?tr('Белые'):tr('Чёрные'))+' · '+ruPiece[p.toLowerCase()]:''));
    if(p?.toLowerCase()==='k'){
      const side=engine.color(p);
      if(checked&&side===freeTurn)b.classList.add('checked');
      if(end)b.classList.add(end.kind==='draw'?'tied':side===end.winner?'victor':'fallen');
    }
    if(p){b.append(chessPiece(p.toLowerCase(),engine.color(p)));dragSource(b,p,i)}
    for(const [kind,text] of [['rank',view%8===0?sq[1]:''],['file',view>=56?sq[0]:'']]){
      if(text){const mark=document.createElement('span');mark.className='coord '+kind;mark.textContent=text;b.append(mark)}
    }
    b.onclick=e=>{freeClick(i);if(e.detail===0)freeBoard.children[view].focus()};
    b.oncontextmenu=e=>{e.preventDefault();put(i,null)};
    b.ondragover=e=>{if(dragging){e.preventDefault();b.classList.add('drop-here')}};
    b.ondragleave=()=>b.classList.remove('drop-here');
    b.ondrop=e=>{e.preventDefault();if(!dragging)return;const {p,from}=dragging;dragging=null;put(i,p,from)};
    cells.push(b);
  }
  freeBoard.replaceChildren(...cells);
  if(animate)paintEffects(before,m,pos,end,freeBoard,$('free-fx'),i=>flipped?63-i:i,true,valid);
  for(const [key,b] of tools)b.setAttribute('aria-pressed',String(key===brush));
  $('free-undo').disabled=!past.length;$('free-redo').disabled=!future.length;
  $('free-help').textContent=brush==='erase'?tr('Нажми на фигуру, чтобы убрать её.'):brush==='move'?
    (origin<0?tr('Выбери фигуру в палитре или перетащи её на доску. Правая кнопка мыши убирает фигуру.'):tr('Выбери поле назначения. Повторный клик снимает выделение.')):
    tr('Нажимай на клетки, чтобы ставить фигуры. Правая кнопка мыши убирает фигуру.');
}
for(const p of 'KQRBNPkqrbnp'){
  const b=document.createElement('button'),color=engine.color(p);
  b.type='button';b.title=(color==='w'?tr('Белые'):tr('Чёрные'))+' · '+ruPiece[p.toLowerCase()];
  b.setAttribute('aria-label',b.title);b.append(chessPiece(p.toLowerCase(),color));b.onclick=()=>tool(p);
  dragSource(b,p,-1);tools.set(p,b);$(color==='w'?'free-white':'free-black').append(b);
}
for(const key of ['move','erase']){const b=$(key+'-tool');tools.set(key,b);b.onclick=()=>tool(key)}
function restoreFree(from,to){
  if(!from.length)return;to.push(freeState());const state=from.pop();squares=state.board;freeTurn=state.turn;freeRights=state.rights;freeEp=state.ep;origin=-1;drawFree(true);
}
$('free-undo').onclick=()=>restoreFree(past,future);
$('free-redo').onclick=()=>restoreFree(future,past);
$('free-clear').onclick=()=>edit(Array(64).fill(null));
$('free-start').onclick=()=>{brush='move';edit(engine.initial().board,null,engine.initial())};
$('free-flip').onclick=()=>{flipped=!flipped;drawFree(true)};
function showPage(page, push=true){
  if(fxDialog.open){previewItem=null;fxDialog.close()}
  stopReviewPlayback();reviewMode=false;lossMenuDismissed=false;
  cinema.clear();victory.clear();
  kingCaptureAnimation=null;
  voices.select(null);
  if(push && location.protocol!=='file:' && location.pathname!==pages[page])
    window.history.pushState(null,'',pages[page]);
  window.scrollTo(0,0);
  stopClock();resetPlanner();
  clearPlan();moveSending=false;
  showcase(page==='home'||page==='singleplayer',page==='singleplayer');
  stopOnline();
  cancelBot();
  game.hidden=true;
  if(page==='singleplayer'){
    renderBotArchive();
    if(!single.open)single.showModal();
  }else single.close();
  setBotArchive(false);
  $('shop').hidden=page!=='shop';
  panel.hidden=page==='shop'||page==='home'||page==='singleplayer'||page==='sandbox';
  if(page==='shop')checkInbox();
  $('sandbox').hidden=page!=='sandbox';
  if(page==='sandbox'){origin=-1;dragging=null;drawFree(true)}
  if(page==='multiplayer'||page==='profile'){panel.hidden=true;openLobby(page==='profile')}
  if(page==='friends')openFriends();
  title.textContent=names[page]||'';
  navButtons.forEach(button=>{
    if(button.dataset.page===page)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  });
}
navButtons.forEach(button=>button.addEventListener('click',()=>showPage(button.dataset.page)));
let chosenBot=ratings[0];
const botButtons=new Map();
function chooseBot(bot){
  chosenBot=bot;
  for(const [item,button] of botButtons)button.setAttribute('aria-pressed',String(item===bot));
  $('bot-preview-avatar').src=bot.avatar;
  $('bot-preview-name').textContent=bot.name+' · '+botButtons.get(bot).querySelector('.bot-elo').textContent;
  const greetings={
    Aki:'Meow~',
    steve:language==='ru'?'Я помогу тебе разобраться в ходах.':'I’ll help you understand each move.',
    CYN:language==='ru'?lines.hello[0]:'I think I remember how knights move.',
    gracify:language==='ru'?lines.hello[1]:'Let’s make this a good game.',
    Allergia:language==='ru'?'ALIEN GAMBIT!!!!':'Let’s play Minecraft instead.',
    notblxy:notblxyComments.hello[0],
    Wemmbu:'You can have mid. I need height.'
  };
  $('bot-preview-line').textContent=greetings[bot.name];
}
for(const bot of ratings){
  const button=document.createElement('button');
  button.type='button';button.className='bot-card';
  button.innerHTML='<span class="bot-symbol"><img alt=""></span><span class="bot-name"></span><span class="bot-elo"></span>';
  button.querySelector('img').src=bot.avatar;
  button.querySelector('.bot-name').textContent=bot.name;
  button.querySelector('.bot-elo').textContent=bot.beginner?(language==='ru'?'Для новичков':'For beginners'):bot.elo+' ELO';
  button.onclick=()=>chooseBot(bot);
  botButtons.set(bot,button);
  $('bot-grid').append(button);
}
$('bot-start').onclick=()=>startGame(chosenBot);
function setBotArchive(open){
  $('bot-archive').hidden=!open;
  $('bot-archive-toggle').setAttribute('aria-expanded',String(open));
}
$('bot-archive-toggle').onclick=()=>{
  const open=$('bot-archive').hidden;
  setBotArchive(open);
  if(open)$('bot-archive-close').focus();
};
$('bot-archive-close').onclick=()=>{
  setBotArchive(false);
  $('bot-archive-toggle').focus();
};
function closeBotPicker(){
  if(location.protocol!=='file:')window.history.replaceState(null,'',pages.home);
  showPage('home',false);
}
$('bot-close').onclick=closeBotPicker;
single.onkeydown=event=>{
  if(event.key!=='Escape'||$('bot-archive').hidden)return;
  event.preventDefault();
  $('bot-archive-close').click();
};
single.oncancel=event=>{event.preventDefault();closeBotPicker()};
single.onclick=event=>{
  if(event.target!==single)return;
  const box=single.getBoundingClientRect();
  if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)closeBotPicker();
};
document.querySelectorAll('.side-choice').forEach(button=>button.addEventListener('click',()=>{
  sideChoice=button.dataset.side;
  document.querySelectorAll('.side-choice').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
}));
// Columns follow the five difficulty levels, from CYN to steve.
const lines={
 hello:['Я уже запомнила, как ходит конь. Кажется.','Ну что, разыграем красивую партию?','Посмотрим, кому достанется центр.','Люблю партии, где всё решает один темп.','Хорошей партии. Посмотрим, какая получится позиция.'],
 center:['Ой, мы уже в середине доски!','Так, в центре уже людно.','Пешка на @. Началась борьба за центр.','Пешка на @ меняет рисунок центра.','Пешка заняла @. Структура в центре уже намечается.'],
 knight:['Конь прыгнул! Моя любимая фигура.','А вот и кавалерия на @.','Конь вышел на @. Начинаем развитие.','Конь на @. Теперь в игре ещё одна лёгкая фигура.','Конь развит на @. Дебют набирает темп.'],
 bishop:['Слон пошёл гулять по диагонали.','Слон на @. Вот это размах!','Слон вышел на @.','Слон на @. Диагонали оживают.','Слон развит на @. Ещё одна фигура вступила в игру.'],
 myCheck:['Шах! Я сама не ожидала.','Шах! Ну как тебе?','Мой ход с шахом.','Шах. На этот раз темп за мной.','Шах. Ход с форсированным ответом.'],
 check:['Ой! Моему королю шах!','Эй, полегче с моим королём!','Шах моему королю. Вижу.','Шах. Тебе удалось навязать свой темп.','Шах принят. На этот ход придётся ответить сразу.'],
 take:['Эй, верни мою фигуру!','Минус одна у меня. Запомню!','Ты берёшь % на @.','Моя потеря на @. Считаем дальше.','На @ ты забираешь %.'],
 myTake:['Ура, я забрала %!','Забираю % на @.','Я беру % на @.','Забираю %. Теперь пересчитаем материал.','На @ я взял %.'],
 exchange:['Погоди, а кто что забрал?','Око за око, фигура за фигуру.','Ответное взятие на @.','На @ последовало встречное взятие.','Размен на @ завершился ответным взятием.'],
 queen:['Ой, мой ферзь! Я к нему привыкла…','Без ферзя? Ну ладно, ещё поиграем.','Ты забираешь моего ферзя. Это серьёзно.','Ферзь уходит с доски. Дорогая потеря.','Мой ферзь снят с доски. Позиция резко изменилась.'],
 myQueen:['Я поймала ферзя?!','Вот это добыча! Ферзь!','Забираю твоего ферзя.','Теперь у тебя на ферзя меньше.','Я взял ферзя на @.'],
 castle:['Две фигуры за один ход! Так можно!','Король переехал, ладья заступила на смену.','Рокировка. Король ушёл из центра.','Рокировка состоялась. Ладья в игре.','Рокировка меняет расположение короля и ладьи.'],
 ep:['Пешка исчезла с соседней клетки!','Прямо на ходу поймали пешку.','Вот и взятие на проходе.','Взятие на проходе. Редкий момент.','Взятие на проходе изменило пешечную структуру.'],
 promo:['Пешка доросла до фигуры!','На @ у нас пополнение!','Превращение на @. Новая фигура — $.','Пешка дошла до конца. На @ теперь $.','Превращение на @. На доске появляется $.'],
 endgame:['Как же пусто стало на доске!','Похоже, мы добрались до финала.','Фигур осталось мало. Начинается эндшпиль.','Переходим в эндшпиль. Каждый темп на счету.','Ферзей нет, тяжёлых и лёгких фигур осталось мало. Эндшпиль.'],
 quiet:['Я тут немного подумаю…','Интересно, что из этого выйдет.','Доска меняется с каждым ходом.','Последние ходы прошли без разменов.','Последние ходы прошли без взятий.'],
 win:['Я поставила мат?! Ура!','Мат! Реванш?','Мат. Спасибо за игру!','Мат. На этот раз партия за мной.','Мат. Спасибо за партию.'],
 lose:['Ой, я пропустила мат… Сыграем ещё?','Вот это концовка! Твоя победа.','Мат моему королю. Хорошая игра!','Красивый финал. Признаю поражение.','Мат. Поздравляю с победой.'],
 draw:['Ничья! Значит, мы оба молодцы?','Поровну. Кто за реванш?','Ничья. Спасибо за игру.','Ничья. Интересная вышла борьба.','Партия завершилась вничью.'],
 resign:['Уже всё? Давай ещё одну!','Принимаю сдачу. До реванша!','Спасибо за партию.','Принимаю сдачу. Ещё встретимся.','Сдача принята. Спасибо за игру.']
};
let chatter=[],said=new Map(),lastEvent='',silent=false,endingSeen=false;
function displayTalk(){
 const el=$('talk');
 el.hidden=silent||!chatter.length;
 $('mute-talk').textContent=silent?tr('Включить реплики'):tr('Скрыть реплики');
 $('mute-talk').setAttribute('aria-pressed',String(!silent));
 el.replaceChildren(...chatter.map(item=>{
   const line=document.createElement('p'),label=document.createElement('b');
   label.textContent=item.label;
   const words=document.createElement('span');words.textContent=item.text;
   line.append(label,words);return line;
 }));
 el.classList.toggle('long-reply',chatter.some(item=>item.text.length>130));
 el.scrollTop=0;
}
$('mute-talk').onclick=()=>{silent=!silent;displayTalk()};
const gracifyComments={
 center:['давай я тоже в центр, там разберёмся','а тебе обязательно весь центр занимать?','ладно, поле @ пока твоё',"а можно мне хотя бы одну клетку в центре?","ну всё, теперь освобождай место моему коню"],
 knight:['я щас минуту буду смотреть, куда этот конь ходит','только давай без вилок, я тебя знаю','так, конь на @. где там у нас стрелки включаются?',"подожди, он с @ до меня достаёт?","вот для этого я и добавил стрелки"],
 bishop:['а, я понял зачем ты пешку двигал','я этого слона через всю доску банально не вижу','и давно у тебя эта диагональ свободна?',"а я думал ты специально слона дома оставил","слона вижу. теперь главное через ход про него не забыть"],
 check:['я же только что проверял, откуда шах','так, стоп. а короля куда?','щас, я тут один вариант не учёл',"я буквально секунду назад тут в безопасности был","а можно я сначала закончу то что начал?","ладно, планы на следующий ход отменяются"],
 queen:['верни ферзя, я кнопку назад для чего добавлял','вот теперь я понимаю почему 800 эло слабее 400','ладно, давай для теста без ферзя',"кстати, насчёт кнопки отмены хода…","так, ферзя вычёркиваем. что там ещё было?"],
 take:['а я думал там защищено','кстати, на @ у меня фигура была','а можно было её оставить?','так, минус фигура. продолжаем',"я пока твой ход планировал, свой просмотрел","а я как раз хотел оттуда уйти","ну всё, @ теперь твоё, доволен?"],
 exchange:['ну мы по итогу просто поменялись','а смысл был, если ты всё равно забрал обратно?','ладно, так хотя бы поровну',"подожди, я щас посчитаю кому это выгодно","ну зато места на доске побольше стало"],
 castle:['ты короля спрятал, а я туда полпартии шёл','ну да, я как раз с той стороны хотел зайти',"ладно, придётся всю стрелку заново рисовать","а можно вернуть короля туда где он был?"],
 ep:['я сам это добавил и сам забыл как оно работает','а, взятие на проходе. я уже хотел баг исправлять',"вот щас реально выглядело как баг"],
 promo:['а зачем тебе ещё одна фигура, тебе этих мало?','я эту пешку с самого начала видел. вопрос почему я ничего не сделал',"ладно, пешки тоже надо было считать","я думал до последнего ряда ещё клетка"],
 endgame:['вот щас доска нормальная, ничего лишнего','кстати, а где все фигуры?',"щас узнаем умею ли я вообще играть королём"],
 quiet:['а на @ зачем?','щас, я попробую угадать твой следующий ход','ладно, продолжай','а если я просто ничего с этим не сделаю?','так, это я видел. вроде','я бы щас в sandbox проверил одну вещь',"я щас это в planer mode нарисую","а можно посмотреть какой ход ты заранее поставил?","ладно, сделаем вид что я понял","я бы туда даже случайно не нажал","а я ровно этот ход и хотел проверить"],
 lose:['ладно, 800 эло пока оставляем','давай ещё раз, я теперь понял как ты это делаешь',"я так понимаю скринить этот момент не обязательно?","а в прошлой версии я бы выиграл. наверное"],
 draw:['мы ради этого столько ходили?','ладно, давай ещё одну',"кстати, давай считать что мы оба выиграли"],
 pawn:["а эта пешка тебе потом назад не понадобится?","на одну клетку ближе к моим проблемам","я уже вижу как эта пешка через полпартии станет ферзём"],
 rook:["о, ладья прогрузилась","так, всю эту линию теперь можно не рассматривать","а ей обязательно именно на @ стоять?"],
 king:["а куда ты лично пошёл?","король вышел посмотреть что тут происходит","ну давай, я тоже могу королём ходить"],
 queenMove:["мне щас на ферзя смотреть или ты специально отвлекаешь?","только давай без шаха в один ход","а вот теперь я бы сохранил партию"]
};
const cynComments={
 center:['Центр занят. Абсолютный Решатель уже ищет обход.','Пешка на @. Начинаем застройку Меди-9?',"Центр занят. Придётся лезть через вентиляцию.","Четыре клетки. И всем нужны именно эти четыре."],
 knight:['Прыжок на @. Эн бы поставил десятку за посадку.','Конь на @. Он ведь не умеет летать. Верно?',"Расчёт траектории… Сбой. Он повернул в воздухе.","Эн, смотри. Даже без крыльев."],
 bishop:['Слон на @. Вижу лазерный прицел по диагонали.','Открытая диагональ. Ви бы это понравилось.',"Камера на @ видит сразу две диагонали. Неуютно.","Этот слон смотрит прямо в мой визор."],
 check:['Шах. Нервный смешок. Где кнопка отмены?','Сигнал тревоги. Кто-то нашёл моего короля.',"Предупреждение на весь экран. Да, я вижу.","Испуганный вздох. Репетирую на случай настоящей опасности.","Король запрашивает эвакуацию. Опять."],
 queen:['Ферзь потерян. Запрашиваю резервную копию.','Мой ферзь… Тесса, у нас небольшая проблема.',"И куда я теперь прикреплю корону?","Ошибка загрузки. Файл «ферзь» не найден."],
 take:['На @ осталась лужица масла. Хи-хи.','Минус одна фигура. Отправляю дрона за запчастями.',"Запчасти с @ оставь мне, пожалуйста.","Маленький хлопок. И пустое место в списке экипажа.","Кажется, я слышала, как там что-то хрустнуло."],
 exchange:['Обмен на @. Зато теперь у нас поровну металлолома.','Ответное взятие. А я уже хотела забрать детали.',"Две фигуры на одну клетку. Сборка не удалась.","Ты забираешь корпус, я забираю ядро. Договорились?"],
 castle:['Король в бункере. На Меди-9 тоже так пробовали.','Рокировка. А дверь за королём закрыли?',"О, секретная комната. У Эллиотов тоже была такая.","Двери закрыты. А вентиляцию проверили?"],
 ep:['Взятие на проходе. Даже Узи не нашла бы такую лазейку.',"Пешка уже прошла. А тень осталась. Хи-хи.","Узи, запиши это. Нам пригодится такой трюк."],
 promo:['Обновление пешки установлено. Без моего разрешения.',"Пешка сменила оболочку. Знакомое чувство.","Новый корпус. Интересно, память сохранилась?"],
 endgame:['Как тихо стало на Меди-9. Почти все фигуры исчезли.',"Отключаю лишние камеры. Осталось совсем немного целей.","Теперь слышно каждый шаг."],
 quiet:['Ход на @. Записываю в журнал наблюдений.','Наклон головы. А зачем тебе поле @?','На @? Хи-хи. Теперь я вижу твой план.','Сканирую @… Следов Решателя пока нет.',"Не двигайся. Я делаю снимок позиции.","На @ мигает жёлтый крестик. Игнорируй.","Пауза для зловещей улыбки.","Эн сказал, что надо похвалить твой ход. Хвалю.","Любопытно. В симуляции ты выбрал другую клетку."],
 lose:['Мат. Перезагрузка… Можно ещё одну партию?',"Мой король больше не отвечает. Неловкая пауза.","Запись партии сохранена. Эн, не открывай её."],
 draw:['Ничья. Решатель вернул два одинаковых ответа.',"Вечный цикл. Можно я нажму «стоп»?","Одинаковый результат у обеих сторон. Подозрительно."],
 pawn:["Дрон-рабочий прибыл на @.","Маленькие шаги. Большие амбиции.","Я тоже начинала с простых команд."],
 rook:["Башня на @. Хорошее место для антенны.","Прямой коридор. Ви любит такие.","Закрываю шлюз на этой линии."],
 king:["О, сам администратор вышел на @.","Король покинул укрытие. Помаши в камеру.","Осторожный шаг. Я почти поверила, что ты меня боишься."],
 queenMove:["Слишком много прав доступа у одной фигуры.","Ферзь на @. Включаю все камеры.","Узи бы уже потянулась за рельсотроном."]
};
const allergiaKing='he blunders, THE KIING!';
const allergiaComments={
 center:['ALIEN GAMBIT!!!!','так это мой дебют верни','пешка в центре. +500 ауры'],
 knight:['а конь с седлом или он сам','прыгает как в роблаксе','это паркур карта чтоли'],
 bishop:['он через всю карту стреляет ало','а по прямой религия не позволяет?','у слона дальность прорисовки 32 чанка'],
 check:[allergiaKing,'а можно я щас на спавн','КОРОЛЯ НЕ ТРОЖЬ он афк'],
 queen:['блахастый не оценит','там у меня весь инвентарь был','а кип инвентори включён?'],
 take:['купи деняк','ты хоть дроп подбери','я это в сундук положить не успел','минус один житель W'],
 exchange:['обмен без доплаты только сегодня','трейд принят','я думал ты отменишь на последней секунде'],
 castle:['домек'],
 ep:['ты в воздух ударил а пешка где','админ тут хитбоксы сломаны'],
 promo:['Слава Богу W🙏❤️','пешка прошла обби','всё донатер на сервере'],
 endgame:['падём в майнкрафт луче','а куда все ливнули','нас тут на бедварс уже не хватит'],
 lose:[allergiaKing],
 draw:['падём в роблакс луче','победила дружба. а деняк кому'],
 pawn:['мм прикольна','пешком до края карты','у неё спринт на кд?','а эта мелкая куда'],
 rook:['а это чья постройка','ладья поехала без рельс','купи ей поворотники'],
 king:['король вышел за хлебом','так он сам играет оказывается','главный админ зашёл'],
 queenMove:['ну всё щас будет рейд','она в креативе?','а у ферзя есть хоть какойто кулдаун'],
 quiet:['BRILLIANT!!','падём в майнкрафт луче','падём в роблакс луче','блахастый не оценит','мм прикольна','Слава Богу W🙏❤️','купи деняк','Ты сделал инверсивно-векторную эксплуатацию ортогональной диспропорции евклидовых дистанций между оптическим фокусом аватара и периферийными границами коллизионного параллелепипеда оппонента при позиционном градиенте рельефа','это ты щас сам придумал?','я отошёл на секунду уже лор поменялся']
};
const wemmbuComments={
 center:["Okay, who gave you permission to build at spawn?","Eggchan, they're setting up at @.","You can have mid. I need height."],
 knight:["Wait, that thing can jump my wall?","That's a wind charge. I know a wind charge when I see one.","How did you get a horse in here?"],
 bishop:["Eggchan, get off that diagonal.","That bishop has had a clear shot this entire time?","I need a shield. Like, right now."],
 check:["WHERE IS MY PEARL?","Eggchan, I need a totem. NOW.","Okay, so the bunker was a terrible idea.","Wait. How did you find me?"],
 queen:["I just lost my entire kit in one hit.","Eggchan, tell me we have a spare queen.","I had a pearl lined up and everything."],
 take:["You can keep the loot. I'm coming back for the mace.","Wait, did you just one-tap that?","I thought I had a totem in my offhand."],
 exchange:["We both lost our gear. Who even won that fight?","You took the bait. I think.","Okay, we're both running back from spawn."],
 castle:["So that's where your base is.","Eggchan, write down those coords.","You built a bunker. I built an orbital cannon."],
 ep:["You hit me AFTER I pearled?","I'm watching that back in slow motion."],
 promo:["That pawn just went from leather to full netherite.","Eggchan, how long was I gone?","You geared up on MY back rank?"],
 endgame:["A hundred thousand players and this is who's left?","Okay, who's still online?","This is starting to feel like the last day of Unstable."],
 lose:["I survived the Unstable SMP just to die on an eight by eight platform.","Eggchan, please tell me you weren't recording.","Okay, you got me. Run it back."],
 draw:["We spent all that time gearing up for a draw?","Call it a truce. I'm keeping the mace."],
 pawn:["You're bridging straight at me?","One more block and you're on my property.","There's no way I'm letting that pawn get geared."],
 rook:["You put a cannon on @?","That file is a death trap now.","Eggchan, we need to move the base."],
 king:["You're walking out there with no armor?","Wait, you're fighting me yourself?","Your king's at @. That's all I needed."],
 queenMove:["How is she already at @?","I'm getting chased across the entire server.","You brought your best gear for THIS?"],
 quiet:["Hold on. Why that square?","Eggchan, are you seeing this?","I have a plan. I need about thirty more blocks.","You're acting like there's a trap at @.","I'm gonna need a lot more wind charges.","Whatever you do, don't look up."]
};
const englishComments={
 hello:['Good luck!','Let’s see what you’ve got.'],center:['The center is getting crowded.','A pawn on @. The fight for the center begins.'],
 knight:['Nice knight jump!','Your knight develops to @.'],bishop:['Those diagonals are opening up.','Bishop on @. Interesting.'],
 myCheck:['Check!','Your king is in check.'],check:['Oh! Check!','I have to respond to that check.'],
 take:['Hey, that was my %!','You captured my % on @.'],myTake:['I take your %.','Got your % on @!'],
 exchange:['An even trade.','We traded pieces on @.'],queen:['There goes my queen!','That queen was expensive.'],
 myQueen:['I caught your queen!','Your queen is off the board.'],castle:['The king has found a safer home.','Castling changes the position.'],
 ep:['En passant!','A clever pawn capture.'],promo:['A new $ on @!','That pawn made it all the way.'],
 endgame:['The endgame begins.','Every move matters now.'],quiet:['Interesting position.','Let me think about that.'],
 win:['Checkmate! Rematch?','Good game!'],lose:['You got me. Well played!','Checkmate. Congratulations!'],
 draw:['A draw. Good game!','Neither of us could break through.'],resign:['Thanks for the game.','See you in the rematch!'],
 pawn:['Another pawn move.','Your pawn is on @.'],rook:['The rook is in play.','A rook on @ can be dangerous.'],
 king:['Your king is on the move.','Watch that king!'],queenMove:['The queen is active on @.','Here comes the queen.']
};
const notblxyComments={
  hello:['пошли 1 на 1 на спирмейсах'],
  win:['МЯ ОТПУСТИЛИ\nЯ ПРОШЕЛ','ар-ар-ар-ар!! Ахахах я тебя выиграл всё'],
  check:['Воу это страшная херня чувак','Чорррт'],
  lose:[':('],
  quiet:['ЪАВХАХА','вимбу','Новальный','хехе','флаам','эгчан','парат','ларпарата','мэнпэх']
};
function englishBotLine(event){
 const personality=selectedBot.avatar;
 const special=personality===allergiaAvatar?{hello:['Let’s play Minecraft instead.','Well, here we go.'],castle:['Home!'],quiet:['Let’s play Roblox instead.','Praise be to W[:']}:personality===cynAvatar?{hello:['I think I remember how knights move.'],check:['Oops, my king!'],win:['Wait, I won?!']}:personality===akiAvatar?{hello:['Ready?'],quiet:['Hmm…','I see.']}:personality===gracifyAvatar?{hello:['Let’s make this a good game.'],quiet:['There might be a tactic here.']}:null;
 return nextLine(special?.[event]||englishComments[event]||englishComments.quiet,chatter.at(-1)?.text);
}
function say(event,m,victim){
 if(selectedBot.beginner)return;
 const ply=history.length;
  const comments=selectedBot.avatar===cynAvatar?cynComments:
    selectedBot.avatar===gracifyAvatar?gracifyComments:
    selectedBot.avatar===allergiaAvatar?allergiaComments:
    selectedBot.avatar===wemmbuAvatar?wemmbuComments:
    selectedBot.avatar===notblxyAvatar?notblxyComments:null;
 if(!comments&&selectedBot.avatar!==akiAvatar&&!result&&
    (said.has(event)&&ply-said.get(event)<(event==='quiet'?24:7)||event===lastEvent))return;
  let text=comments
    ? nextLine(comments[event]||(comments===notblxyComments?comments.quiet:undefined),chatter.at(-1)?.text)
   : selectedBot.avatar===akiAvatar
   ? akiLine(chatter.at(-1)?.text)
     : lines[event][selectedBot.elo/400-1];
  if(language==='en'&&selectedBot.avatar!==wemmbuAvatar&&selectedBot.avatar!==akiAvatar&&comments!==notblxyComments)text=englishBotLine(event);
 if(m)text=text.replace('@',engine.square(m.to)).replace('%',taken[victim]||tr('фигуру')).replace('$',ruPiece[m.promo]||'');
  const label=ply?Math.ceil(ply/2)+(ply%2?'. ':': ')+history[ply-1]:'';
 chatter=[{label,text}];
 said.set(event,ply);
 lastEvent=event;displayTalk();

}
function resetTalk(){said.clear();chatter=[];lastEvent='';endingSeen=false;displayTalk()}
function react(before,m,previous){
  if(selectedBot.beginner)return;
  if(before.turn!==playerSide){
    if(selectedBot.avatar===notblxyAvatar&&result)say(result.kind==='draw'?'draw':'win',m);
    return;
  }
 if(result)return say(result.kind==='draw'?'draw':'lose',m);
 const piece=before.board[m.from].toLowerCase();
 const victim=m.ep?'p':before.board[m.to]?.toLowerCase();
 const ply=history.length;
 let event;
 if(selectedBot.avatar===allergiaAvatar&&m.castle)event='castle';
 else if(selectedBot.avatar===allergiaAvatar&&engine.check(position))event='check';
 else if(m.promo)event='promo';
 else if(m.ep)event='ep';
 else if(victim==='q')event='queen';
 else if(engine.check(position))event='check';
 else if(m.castle)event='castle';
 else if(victim&&previous?.to===m.to&&history[ply-2]?.includes('x'))event='exchange';
 else if(victim)event='take';
 else if(!endingSeen&&!position.board.some(p=>p?.toLowerCase()==='q')&&position.board.filter(p=>p&&/[rbn]/i.test(p)).length<=4){event='endgame';endingSeen=true}
 else if(ply<=14&&piece==='p'&&[27,28,35,36].includes(m.to))event='center';
 else if(ply<=14&&[0,7].includes(m.from>>3)&&['n','b'].includes(piece))event=piece==='n'?'knight':'bishop';
 else if(selectedBot.avatar===cynAvatar||selectedBot.avatar===gracifyAvatar||selectedBot.avatar===allergiaAvatar||selectedBot.avatar===wemmbuAvatar)
   event=({p:'pawn',r:'rook',k:'king',q:'queenMove'})[piece]||'quiet';
 else if(ply%10===0&&!history.slice(-6).some(x=>x.includes('x')))event='quiet';
  if(!event&&(selectedBot.avatar===akiAvatar||selectedBot.avatar===notblxyAvatar))event='quiet';
 if(event)say(event,m,victim);
}

let botRound=null;
const botArchiveKey='wchess.botArchive.v1';
function readBotArchive(){
  try{
    const data=JSON.parse(localStorage.getItem(botArchiveKey));
    if(Array.isArray(data?.recent))return data;
  }catch{}
  return {recent:[],pinned:null};
}
let botArchive=readBotArchive();
let statsReplays=[],replayFromStats=false,onlineReplay=false,replayFromLobby=false;
const archiveText=(en,ru)=>language==='ru'?ru:en;
function updateBotArchive(next){
  botArchive=next;
  try{localStorage.setItem(botArchiveKey,JSON.stringify(next));return true}catch{return false}
}
function archiveBotGame(){
  if(online||reviewMode||!botRound||botRound.archived||!result)return;
  botRound.archived=true;
  const entry={id:botRound.id,bot:selectedBot.name,side:playerSide,playedAt:Date.now(),result,
    moves:timeline.slice(1).map(({lastMove:{from,to,promo},grade})=>({from,to,promo,grade}))};
  const saved=updateBotArchive({...botArchive,recent:[entry,...botArchive.recent].slice(0,3)});
  if(!saved)$('bot-archive-status').textContent=archiveText('Browser storage unavailable. Games will be lost when you close this page.','Хранилище браузера недоступно. Партии пропадут после закрытия страницы.');
}
function openArchivedGame(entry,status,fromStats,fromLobby=false){
  const bot=entry.owner?{name:entry.opponent,symbol:entry.opponent[0].toUpperCase(),elo:400}:
    ratings.find(bot=>bot.name===(entry.bot==='thebotaccount'?'notblxy':entry.bot));
  if(!bot||!['w','b'].includes(entry.side)||!Array.isArray(entry.moves)||!entry.result)return;
  let pos=entry.variant?variantPosition(entry.variant):engine.initial();
  const frames=[{position:pos,key:engine.key(pos)}];
  for(const [index,move] of entry.moves.entries()){
    const legal=engine.legal(pos),played=typeof move==='string'
      ?legal.find(m=>engine.notation(pos,m,legal)===move)
      :legal.find(m=>m.from===move.from&&m.to===move.to&&m.promo===move.promo);
    if(!played){status.textContent=archiveText('This game could not be opened.','Не удалось открыть эту партию.');return}
    const san=engine.notation(pos,played,legal);
    pos=engine.make(pos,played);
    frames.push({position:pos,lastMove:played,san,key:engine.key(pos),grade:entry.grades?.[index]??move.grade});
  }
  playerSide=entry.side;
  if(fromLobby){stopOnline();heading.textContent=archiveText('Game review','Разбор партии')}
  startGame(bot,true);stopClock();cancelBot();botRound=null;
  onlineReplay=!!entry.owner;
  $('restart').hidden=onlineReplay;
  if(onlineReplay)heading.textContent=archiveText('Game review','Разбор партии');
  replayFromStats=fromStats;
  replayFromLobby=fromLobby;
  $('lobby').hidden=true;
  $('choose-other').textContent=fromLobby?tr('← Лобби'):fromStats?archiveText('← Statistics','← Статистика'):tr('← Боты');
  if(entry.owner)$('bot-rating').textContent=entry.isBot?archiveText('Bot','Бот'):archiveText('Player','Игрок');
  reviewMode=true;lossMenuDismissed=true;
  timeline=frames.map(frame=>({...frame,chatter:[],said:new Map()}));
  timeline.at(-1).result=entry.result;
  ({position,lastMove,result}=timeline[0]);
  keys=[timeline[0].key];legalMoves=engine.legal(position);
  report=lesson=null;
  goToMove(entry.moves.length);
}
function renderBotArchive(fromStats=false){
  const pinned=botArchive.pinned;
  const visiblePin=pinned&&(!pinned.owner||(fromStats&&pinned.owner===account))?[pinned]:[];
  const status=$(fromStats?'stats-replay-status':'bot-archive-status');
  const groups=fromStats?[
    ['stats-pinned',visiblePin],['stats-player-recent',statsReplays.filter(entry=>!entry.isBot)],
    ['stats-bot-recent',[...botArchive.recent,...statsReplays.filter(entry=>entry.isBot)].sort((a,b)=>(b.playedAt??0)-(a.playedAt??0)).slice(0,3)]
  ]:[['bot-pinned',visiblePin],['bot-recent',botArchive.recent]];
  for(const [id,entries] of groups){
    const list=$(id);list.replaceChildren();
    if(!entries.length){list.textContent=archiveText('No games yet.','Пока нет партий.');continue}
    for(const entry of entries){
      const row=document.createElement('div');row.className='bot-archive-row';
      const info=document.createElement('span');
      const outcome=entry.result.winner===entry.side?archiveText('Win','Победа'):entry.result.winner?archiveText('Loss','Поражение'):archiveText('Draw','Ничья');
      const date=entry.playedAt?new Date(entry.playedAt).toLocaleString(language,{dateStyle:'short',timeStyle:'short'}):'';
      info.textContent=[entry.opponent??entry.bot,outcome,date].filter(Boolean).join(' · ');
      const open=document.createElement('button');open.className='action';open.textContent=archiveText('Review','Разбор');open.onclick=()=>openArchivedGame(entry,status,fromStats);
      const pin=document.createElement('button');pin.className='action';
      const pinned=botArchive.pinned?.id===entry.id;
      pin.textContent=pinned?archiveText('Unpin','Открепить'):archiveText('Pin','Закрепить');
      pin.onclick=()=>{
        if(!pinned&&botArchive.pinned&&!confirm(archiveText('Replace the pinned game?','Заменить закреплённую партию?')))return;
        const saved=updateBotArchive({...botArchive,pinned:pinned?null:entry});
        status.textContent=saved?'':archiveText('Could not save to browser storage.','Не удалось сохранить в браузере.');
        renderBotArchive(fromStats);
      };
      row.append(info,open,pin);list.append(row);
    }
  }
}
const fileWallet=location.protocol==='file:';
function showBalance(data){
 const label=data.name||data.guest;
 if(label){
   const rating=data.name&&Number.isInteger(data.elo)?data.elo+' Elo':'';
   $('nav-elo').textContent=$('my-elo').textContent=rating;
   $('nav-elo').hidden=!rating;
 }
 if(label){
   activeAvatar=validAvatar(data.avatar)?data.avatar:0;
   paintAvatar(document.querySelector('.avatar'),activeAvatar,label);
   document.querySelector('.username').textContent=label;
 }
 if(!Number.isSafeInteger(data.balance))return;
 walletBalance=data.balance;
 if(Array.isArray(data.ownedFinishers)){
   ownedFinishers=new Set(data.ownedFinishers);
   activeFinisher=ownedFinishers.has(data.activeFinisher)?data.activeFinisher:null;
 }
 if(Array.isArray(data.ownedSkins)){
   ownedSkins=new Set(data.ownedSkins.filter(id=>skins.some(s=>s.id===id)));
   walletReady=true;
   applySkin(data.activeSkin);
 }
 markSkin();
 document.querySelectorAll('[data-balance]').forEach(el=>el.textContent=data.balance);
 $('wallet-info').textContent=fileWallet?tr('Баланс хранится в этом браузере.'):
   data.name?tr('Кошелёк игрока ')+data.name:tr('Гостевой баланс привязан к этому браузеру.');
}
if(fileWallet){
 try{showBalance({balance:Number(localStorage.getItem('wchess.coins'))})}catch{}
}
async function rewardWin(showVictory=true){
 const round=botRound;
 if(!round||round.pending||round.paid||online||!result||result.winner!==playerSide)return;
 round.pending=true;
 const win=result;
 try{
   let data;
   if(fileWallet){
     const balance=Number(localStorage.getItem('wchess.coins'))+10;
     localStorage.setItem('wchess.coins',String(balance));
     data={balance,reward:10};
   }else{
     const line=timeline.slice(1,history.length+1).map(({lastMove:m})=>
       engine.square(m.from)+engine.square(m.to)+(m.promo||'-')).join('');
     const body=JSON.stringify({action:'botWin',id:round.id,side:playerSide,line});
     const send=()=>fetch(endpoint('botWin'),{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true,signal:AbortSignal.timeout(8000)});
     const res=await send().catch(send);
     if(!res.ok)throw Error();
     data=await res.json();
     if(!Number.isSafeInteger(data.reward)||data.reward<=0)throw Error();
   }
   round.paid=true;
   win.reward='+'+data.reward+' Wcoin';
   showBalance(data);
    if(showVictory&&botRound===round&&result===win&&!online&&!game.hidden&&!document.hidden)
      cinema.after(()=>victory.show(data.reward,data.balance));
    return data;
 }catch{win.reward=tr('Не удалось начислить Wcoin')}
 finally{
   round.pending=false;
   if(result===win)$('reward').textContent=win.reward;
 }
}
function startGame(bot,keepColor=false){
  game.classList.toggle('steve-coach',!!bot.beginner);
  game.classList.remove('steve-review');
  replayFromStats=false;
  onlineReplay=replayFromLobby=false;
  $('restart').hidden=false;
  $('review-error').textContent='';
  if(!online)$('choose-other').textContent=tr('← Боты');
  stopReviewPlayback();reviewMode=false;lossMenuDismissed=false;
  cinema.clear();victory.clear();
  window.scrollTo(0,0);
  if(!online)playerName.textContent=document.querySelector('.username').textContent;
  botRound=online?null:{id:Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')};
  stopClock();resetPlanner();
  clearPlan();moveSending=false;
  cancelBot();$('board-fx').replaceChildren();selectedBot=bot;report=null;lesson=null;
  if(!keepColor)playerSide=sideChoice==='random'?(Math.random()<.5?'w':'b'):sideChoice;
  position=engine.initial();legalMoves=engine.legal(position);selected=-1;lastMove=null;history=[];keys=[engine.key(position)];result=null;pendingPromotion=null;
  panel.hidden=true;single.close();showcase(false);game.hidden=false;
  const botAvatar=$('bot-avatar');
  paintAvatar(botAvatar,online?(bot.avatarId??0):0,bot.symbol);
  if(!online)botAvatar.textContent=bot.symbol;
  botAvatar.classList.toggle('has-portrait',!!bot.avatar);
  if(bot.avatar){
    const portrait=document.createElement('img');
    portrait.src=bot.avatar;portrait.alt='';
    botAvatar.replaceChildren(portrait);
  }
  $('bot-label').textContent=bot.name;
  $('talk-avatar').replaceChildren(botAvatar.firstChild?.cloneNode(true) ?? '');
  $('talk').lang=bot.avatar===notblxyAvatar?'ru':bot.avatar===wemmbuAvatar?'en':language;
  $('coach').lang=bot.avatar===wemmbuAvatar?'en':language;
  $('talk-name').textContent=bot.name;resetTalk();
  if(bot.avatar===notblxyAvatar)say('hello');
  $('mute-talk').hidden=!!bot.beginner;
  voices.select(online?null:bot.voice);
  $('bot-rating').textContent=bot.beginner?(language==='ru'?'Для новичков':'For beginners'):bot.elo+' ELO';
  if(activeAvatar)paintAvatar($('player-avatar'),activeAvatar,playerName.textContent);
  else {
    paintAvatar($('player-avatar'),0,playerName.textContent);
    $('player-avatar').replaceChildren(matchPiece('k',playerSide));
  }
  $('player-color').textContent=playerSide==='w'?tr('Белые'):tr('Чёрные');
  timeline=[];
  if(!online)saveFrame();
  render();if(!online)startClock(3000);
}
function rookSquare(m){return m.from+(m.castle==='k'?3:-4)}
function viewIndex(i){return playerSide==='w'?i:63-i}
const gameSound=(()=>{
  const button=$('sound-toggle'),pickerSound=$('bot-sound'),key='wchess.sound';
  let enabled=true,ctx,master,noise;
  try{enabled=localStorage.getItem(key)!=='off'}catch{}
  function update(){
    button.setAttribute('aria-pressed',String(enabled));
    button.title=enabled?tr('Выключить звук'):tr('Включить звук');
    pickerSound.setAttribute('aria-pressed',String(enabled));
    pickerSound.title=button.title;
  }
  function unlock(){
    if(!enabled||ctx?.state==='running')return;
    try{
      if(!ctx){
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)return;
        ctx=new Audio();
        master=ctx.createGain();
        master.gain.value=.45;
        master.connect(ctx.destination);
        noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.06),ctx.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      }
      if(ctx.state!=='running')ctx.resume().catch(()=>{});
    }catch{}
  }
  // Unlock from a user gesture, including before an asynchronous online match.
  for(const event of ['pointerdown','keydown','click'])document.addEventListener(event,unlock,true);
  pickerSound.onclick=button.onclick=()=>{
    enabled=!enabled;
    update();
    try{localStorage.setItem(key,enabled?'on':'off')}catch{}
    if(!enabled)voices.stop();
    if(enabled)unlock();
    if(master)master.gain.setTargetAtTime(enabled ? .45 : 0,ctx.currentTime,.008);
    if(enabled)play('preview');
  };
  update();
  function play(kind,retry=true){
    if(!enabled||!master||document.hidden)return;
    if(ctx.state!=='running'){
      if(retry&&(kind==='tick'||kind==='preview')){
        setTimeout(()=>{if(kind==='preview'||clockActive)play(kind,false)},65);
      }
      return;
    }
    const now=ctx.currentTime;
    function pulse(source,delay,length,volume){
      const t=now+delay,g=ctx.createGain();
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(volume,t+.003);
      g.gain.exponentialRampToValueAtTime(.0001,t+length);
      source.connect(g);g.connect(master);
      source.start(t);source.stop(t+length+.01);
    }
    function note(hz,delay=0,length=.25,volume=.23,end=hz){
      const osc=ctx.createOscillator();
      osc.frequency.setValueAtTime(hz,now+delay);
      if(end!==hz)osc.frequency.exponentialRampToValueAtTime(end,now+delay+length*.4);
      pulse(osc,delay,length,volume);
    }
    function knock(hz,delay=0){
      const tap=ctx.createBufferSource();tap.buffer=noise;
      pulse(tap,delay,.026,.13);
      note(hz,delay,.135,.48,hz*.65);
      note(hz*2.7,delay,.071,.18,hz*2.25);
    }
    function melody(notes,spacing=.095){
      notes.forEach((hz,i)=>note(hz,i*spacing,.38,.22));
    }
    switch(kind){
      case 'tick':note(660,0,.18,.27);note(1320,0,.08,.07);break;
      case 'start':melody([880,1320],.07);break;
      case 'preview':note(880);break;
      case 'move':knock(335);break;
      case 'capture':knock(450);knock(215,.049);break;
      case 'castle':knock(295);knock(375,.11);break;
      case 'promotion':melody([523,659,784,1047],.07);break;
      case 'check':note(740,.115,.22);note(988,.19,.27);break;
      case 'win':melody([523,659,784,1047],.125);break;
      case 'loss':melody([494,392,330],.145);break;
      case 'draw':melody([440,523,440],.13);break;
    }
  }
  play.voiceBus=()=>{
    if(!enabled||document.hidden)return null;
    unlock();
    return ctx&&master?{ctx,master}:null;
  };
  return play;
})();
const voices=createVoices($('voice-toggle'),gameSound.voiceBus,language);
document.addEventListener('visibilitychange',()=>{if(document.hidden){voices.stop();cinema.finish();victory.clear()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!fxDialog.open)cinema.finish()});
function playEffects(before,m,fresh=false){
  if(awaitingKingCapture()){
    if(m)gameSound('check');
    paintEffects(before,m,position,null,boardEl,$('board-fx'),viewIndex,false,true);
    return;
  }
  if(fresh&&result?.kind==='mate'&&fxToggle.checked){
    const id=online?result.finisher:result.winner===playerSide?activeFinisher:null;
    const victim=position.board.indexOf(result.winner==='w'?'k':'K');
    if(id&&victim>=0&&cinema.play(boardEl.closest('.board-frame'),boardEl,id,viewIndex(victim))){
      $('loss-menu').hidden=true;
      const end=result;
      cinema.after(()=>{if(result===end&&!game.hidden)renderStatus()});
      return;
    }
  }
  if(result)gameSound(result.kind==='draw'?'draw':result.winner===playerSide?'win':'loss');
  else if(m&&before){
    gameSound(m.promo?'promotion':m.castle?'castle':m.ep||before.board[m.to]?'capture':'move');
    if(engine.check(position))gameSound('check');
  }
  paintEffects(before,m,position,result,boardEl,$('board-fx'),viewIndex,false,true);
}
function playKingCapture(){
  const end=result, move=end.kingCapture;
  const id=online?end.finisher:activeFinisher;
  const reward=online?null:rewardWin(false);
  const celebrate=async()=>{
    const data=await reward;
    if(result!==end||game.hidden||reviewMode||document.hidden||end.winner!==playerSide)return;
    if(online)victory.show(end.rewardAmount,walletBalance);
    else if(data)victory.show(data.reward,data.balance);
  };
  const reveal=()=>{
    if(kingCaptureAnimation===end)kingCaptureAnimation=null;
    if(result!==end||game.hidden||reviewMode)return false;
    render();
    return true;
  };
  $('board-fx').replaceChildren();
  if(fxToggle.checked&&id&&cinema.play(boardEl.closest('.board-frame'),boardEl,id,viewIndex(move.to))){
    cinema.after(()=>{if(reveal())celebrate()});
    return;
  }
  if(!reveal())return;
  const duration=animateMove(boardEl,position,move,matchPiece,viewIndex);
  if(duration)setTimeout(celebrate,duration);
  else celebrate();
  gameSound('capture');
}
function paintEffects(before,m,position,result,boardEl,layer,viewIndex,free,valid){
  layer.replaceChildren();
  function effect(i,tint){
    const node=document.createElement('span'),v=viewIndex(i);
    node.className='fx-cell';
    node.style.left=(v%8)*12.5+'%';node.style.top=(v>>3)*12.5+'%';
    if(tint)node.style.setProperty('--tint',tint);
    layer.append(node);return node;
  }
  if(m)animateMove(boardEl,before,m,free?chessPiece:matchPiece,viewIndex);
  if(!valid)return;
  const check=engine.check(position);
  if(!result&&check){
    const i=position.board.indexOf(position.turn==='w'?'K':'k');
    const alert=document.createElement('span');alert.className='fx-badge';alert.textContent='!';
    effect(i,'#bd403b').append(alert);
  }
  if(!result)return;
  for(const color of ['w','b']){
    const i=position.board.indexOf(color==='w'?'K':'k'),won=color===result.winner,draw=result.kind==='draw';
    const base=effect(i,draw?'#516c88':won?'#f4d284':'#bd403b');
    const badge=document.createElement('span');badge.className='fx-badge'+(won?' champion':'');
    badge.textContent=draw?'½':won?'':result.kind==='mate'?'#':'×';base.append(badge);
  }
}
const planner=createPlanner({planLayer:$('plan-layer'),board:boardEl,toggle:$('planner-toggle'),
  help:$('planner-help'),clear:$('planner-clear'),onDraw:drawCoachArrows,canToggle:()=>{
    if(clockActive||pendingPromotion||moveSending)return false;
    selected=-1;renderBoard();return true;
  }});
const setPlanner=planner.set,resetPlanner=planner.reset;
const watchPlanner=createPlanner({planLayer:$('watch-plan-layer'),board:$('watch-board'),toggle:$('watch-planner-toggle')});
document.addEventListener('keydown',e=>{
  const current=!$('watch-view').hidden?watchPlanner:!game.hidden?planner:null;
  if(!current||document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'&&current.active){e.preventDefault();current.reset()}
  if(e.key==='Tab'&&!e.repeat&&!e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&
    !e.target.closest('input,textarea,select,[contenteditable]')&&!document.activeElement?.matches(':focus-visible')){
    e.preventDefault();current.toggle();
  }
});
let clockTimer=null,clockActive=false;
function stopClock(){
  clearTimeout(clockTimer);clockActive=false;
  $('round-clock').hidden=true;
  $('planner-toggle').disabled=false;
}
function startClock(ms){
  stopClock();
  if(ms<=0||result)return;
  const end=performance.now()+ms,clock=$('round-clock');
  clockActive=true;clock.hidden=false;clock.replaceChildren();
  $('planner-toggle').disabled=true;
  function tick(){
    const left=end-performance.now();
    if(left<=0){
      stopClock();renderStatus();gameSound('start');
      if(!online&&position.turn!==playerSide)scheduleBot();
      return;
    }
    const digit=Math.min(3,Math.ceil(left/1000));
    if(clock.textContent!==String(digit)||!clock.firstElementChild){
      const number=document.createElement('span');
      number.textContent=String(digit);
      clock.replaceChildren(number);
      gameSound('tick');
    }
    $('game-status').textContent=tr('До начала партии');
    $('game-detail').textContent=playerSide==='w'?tr('Ты играешь белыми'):tr('Ты играешь чёрными');
    $('resign').disabled=true;
    clockTimer=setTimeout(tick,Math.max(1,left-(digit-1)*1000));
  }
  tick();
}
let premove=null,moveSending=false;
function planning(){
  return !reviewMode&&!replaySkipping&&!clockActive&&!result&&position.turn!==playerSide&&(online||history.length===timeline.length-1);
}
// The opponent can move a blocker or capture a piece on the target square.
function futureMoves(from){
  const piece=position.board[from];
  if(engine.color(piece)!==playerSide)return [];
  const moves=[],type=piece.toLowerCase(),r=from>>3,c=from%8;
  const dir=playerSide==='w'?-1:1;
  if(position.mods&&Object.hasOwn(position.mods,type)){
    const targets=new Set();customTargets(Array(64).fill(null),from,playerSide,position.mods[type],to=>{targets.add(to);return false});
    return [...targets].map(to=>({from,to}));
  }
  for(let to=0;to<64;to++){
    if(from===to)continue;
    const dr=(to>>3)-r,dc=to%8-c,x=Math.abs(dc),y=Math.abs(dr);
    const m={from,to};
    if(type==='p'){
      if(!(dr===dir&&x<=1||!x&&dr===2*dir&&r===(dir<0?6:1)))continue;
      if((to>>3)===0||(to>>3)===7)m.promo='q';
    }else if(type==='n'){
      if(x*y!==2)continue;
    }else if(type==='k'){
      if(x===2&&!y&&from===(dir<0?60:4)){
        m.castle=dc>0?'k':'q';
        if(!position.rights.includes(dir<0?m.castle.toUpperCase():m.castle))continue;
      }else if(Math.max(x,y)>1)continue;
    }else{
      if(!(type!=='b'&&(!x||!y)||type!=='r'&&x===y))continue;
      const step=Math.sign(dr)*8+Math.sign(dc);
      let blocked=false;
      for(let j=from+step;j!==to;j+=step){
        if(engine.color(position.board[j])===playerSide){blocked=true;break}
      }
      if(blocked)continue;
    }
    moves.push(m);
  }
  return moves;
}
function clearPlan(){
  premove=null;selected=-1;$('premove-cancel').hidden=true;
}
function cancelPlan(){
  clearPlan();renderBoard();
}
$('premove-cancel').onclick=cancelPlan;
createBoardInspector(boardEl,{
  host:boardEl.closest('.board-frame'),
  describe:view=>{
    const i=viewIndex(view),n=history.length;
    return describeSquare(engine,position,i,language,lastMove?.to===i?{
      san:history.at(-1),grade:gradeAt(n),
      comment:!online&&coaching()?timeline[n]?.analysis?.text:''
    }:null);
  },
  intercept:()=>{
    if(!position||game.hidden||planner.active||clockActive||pendingPromotion)return true;
    if(planning()&&(premove||selected>=0)){cancelPlan();return true}
    return false;
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!e.defaultPrevented&&!game.hidden&&planning())cancelPlan();
});
function planSquare(i){
  const move=selected<0?null:futureMoves(selected).find(m=>m.to===i||(m.castle&&rookSquare(m)===i));
  if(move){
    premove={...move,ply:history.length,piece:position.board[selected]};
    selected=-1;
    const b=$('premove-cancel');b.hidden=false;
    b.textContent=tr('Предход ')+engine.square(move.from)+' → '+engine.square(move.to)+(move.promo?'=Q':'')+tr('  × Отменить');
  }else{
    const next=i!==selected&&engine.color(position.board[i])===playerSide?i:-1;
    clearPlan();selected=next;
  }
  renderBoard();
}
function resolvePlan(){
  const p=premove;
  clearPlan();
  if(!p||result||position.turn!==playerSide||history.length!==p.ply+1||position.board[p.from]!==p.piece)return;
  return legalMoves.find(m=>m.from===p.from&&m.to===p.to&&m.promo===p.promo);
}
// A review is valid only on its own ply. After the bot moves, show live threats.
function visibleCoachArrows(){
  if(online||!coaching()||replaySkipping||pendingPromotion||premove||planner.active)return [];
  if(hintPosition===position&&lesson?.best&&selected<0)return [{kind:'hint',...lesson.best.m}];
  if(selected>=0||planner.hasMarks||hintPosition===position)return [];
  if(position.turn===playerSide&&!(reviewMode&&selectedBot.beginner))return currentThreats;
  const frame=timeline[history.length];
  return report&&frame?.analysis===report?report.arrows:[];
}
function drawCoachArrows(){
  const layer=$('coach-layer');
  layer.replaceChildren();
  const svg=(tag,attrs)=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    return node;
  };
  for(const arrow of visibleCoachArrows()){
    const from=viewIndex(arrow.from),to=viewIndex(arrow.to);
    const x=from%8*100+50,y=(from>>3)*100+50;
    const dx=(to%8-from%8)*100,dy=((to>>3)-(from>>3))*100;
    const idea=arrow.kind==='idea',risk=arrow.kind==='reply'||arrow.kind==='mistake';
    // In local coordinates the arrowhead points right. For a knight the
    // short leg ends at its destination, with a rounded elbow on the long leg.
    const knight=Math.abs(dx*dy)===20000;
    const ax=knight&&Math.abs(dx)===200?0:dx,ay=knight&&Math.abs(dy)===200?0:dy;
    const length=Math.hypot(ax,ay);
    const bend=(ax*dy-ay*dx)/length;
    const end=length-19,base=end-(idea?21:30),half=idea?14:21;
    const group=svg('g',{class:'coach-'+arrow.kind,
      transform:'translate('+x+' '+y+') rotate('+Math.atan2(ay,ax)*180/Math.PI+')'});
    const start=knight?'M0 '+(Math.sign(bend)*23)+' V'+(bend-Math.sign(bend)*15)+' Q0 '+bend+' 15 '+bend:'M23 0';
    const line={d:start+' H'+(base+2),stroke:'currentColor','stroke-width':idea?8:13,
      'stroke-linecap':'round',fill:'none'};
    if(idea||risk)line['stroke-dasharray']=idea?'3 14':'13 18';
    group.append(svg('path',line),svg('path',{transform:'translate(0 '+bend+')',d:'M'+base+' -'+half+' L'+end+' 0 L'+base+' '+half+' Z',fill:'currentColor'}));
    layer.append(group);
  }
}
function renderBoard(){
  const capture=!reviewMode&&result?.kingCapture&&kingCaptureAnimation!==result?result.kingCapture:null;
  const shown=capture?engine.make({...position,turn:result.winner},capture):position;
  const canCapture=awaitingKingCapture()&&result.winner===playerSide&&!moveSending;
  const captures=canCapture?engine.kingCaptures(position,playerSide):[];
  const choices=canCapture?captures:selected>=0&&planning()?futureMoves(selected):legalMoves;
  const children=[],checked=!capture&&engine.check(position)?position.board.indexOf(position.turn==='w'?'K':'k'):-1;
  for(let view=0;view<64;view++){
    const i=playerSide==='w'?view:63-view,r=i>>3,c=i%8,p=shown.board[i],button=document.createElement('button');
    button.type='button';button.className='square '+((r+c)%2?'dark':'light');
    if(lastMove&&(i===lastMove.from||i===lastMove.to||lastMove.castle&&(i===rookSquare(lastMove)||i===(lastMove.from+lastMove.to)/2)||lastMove.ep&&i===(lastMove.from&56)+lastMove.to%8))button.classList.add('last');
    button.disabled=reviewMode||replaySkipping||!!pendingPromotion||!!result&&
      !(canCapture&&captures.some(m=>m.from===i||(m.from===selected&&m.to===i)));
    if(canCapture&&captures.some(m=>m.from===i))button.classList.add('king-capture-attacker');
    if(premove&&(i===premove.from||i===premove.to))button.classList.add('queued',i===premove.to?'queued-target':'queued-from');
    if(selected>=0)for(const m of choices){
      if(m.from!==selected)continue;
      if(m.castle&&i===rookSquare(m))button.classList.add('partner');
      if(m.to===i&&(m.ep||m.castle)){
        button.classList.add(m.ep?'passant':'castling');
        button.dataset.special=m.ep?'e.p.':m.castle==='k'?'O-O':'O-O-O';
        button.title=m.ep?tr('Взятие на проходе'):m.castle==='k'?tr('Короткая рокировка'):tr('Длинная рокировка');
      }
    }
    if(i===selected)button.classList.add('selected');
    if(i===checked)button.classList.add('checked');
    if(result&&p?.toLowerCase()==='k'){
      if(result.kind==='draw')button.classList.add('tied');
      else if(engine.color(p)===result.winner)button.classList.add('victor');
      else if(result.kind==='mate')button.classList.add('fallen');
    }
    if(selected>=0&&choices.some(m=>m.from===selected&&m.to===i))button.classList.add(p?'capture':'legal');
    button.dataset.square=String(i);
    button.setAttribute('aria-label',engine.square(i)+(p?' '+(engine.color(p)==='w'?'White ':'Black ')+(modPieceName(p.toLowerCase(),language)||pieceName[p.toLowerCase()]):' empty'));
    if(p)button.append(matchPiece(p.toLowerCase(),engine.color(p)));
    if(view%8===0){const coord=document.createElement('span');coord.className='coord rank';coord.textContent=String(8-r);button.append(coord);}
    if(view>=56){const coord=document.createElement('span');coord.className='coord file';coord.textContent='abcdefgh'[c];button.append(coord);}
    if(i===lastMove?.to&&p&&selected<0&&!pendingPromotion)
      attachGrade(button,gradeAt(history.length),language);
    button.addEventListener('click',event=>clickSquare(i,event.detail===0));children.push(button);
  }
  boardEl.replaceChildren(...children);
  drawCoachArrows();
}
function renderStatus(){
  $('bot-bar').classList.toggle('active',!result&&position.turn!==playerSide);
  $('player-bar').classList.toggle('active',!result&&position.turn===playerSide);
  const check=engine.check(position), mine=position.turn===playerSide;
  const reason=!result&&mine&&!pendingPromotion?engine.claimable(position,keys):'';
  $('claim').hidden=reviewMode||replaySkipping||!reason;
  $('claim').textContent=tr('Заявить ничью · ')+tr(reason);
  $('outcome').hidden=!result||awaitingKingCapture()||kingCaptureAnimation===result;
  $('loss-menu').hidden=online||reviewMode||selectedBot.beginner||lossMenuDismissed||!result||result.kind==='draw'||result.winner===playerSide;
  $('loss-review').disabled=!timeline[playerPly()];
  if(reviewMode&&selectedBot.beginner){
    const end=timeline.at(-1).result;
    $('outcome').hidden=false;
    $('score').textContent=end.kind==='draw'?'½–½':end.winner==='w'?'1–0':'0–1';
    $('verdict').textContent=end.kind==='draw'?tr('Ничья'):end.kind==='mate'?tr('Мат'):tr('Сдача');
    $('reward').textContent=end.reward||'';
  }
  $('reward').textContent=result?.reward||'';
  let headline,detail;
  if(result){
    const drawn=result.kind==='draw';
    headline=drawn?tr('Ничья'):result.winner===playerSide?tr('Ты победил!'):tr('Победа ')+selectedBot.name;
    detail=drawn?tr(result.reason):result.kind==='mate'?tr('Мат'):tr('Сдача');
    $('score').textContent=drawn?'½–½':result.winner==='w'?'1–0':'0–1';
    $('verdict').textContent=detail+' · '+headline;
    if(detail===tr('Пат'))detail+=tr(' — нет допустимых ходов, король не под шахом.');
    if(detail===tr('Мат'))detail+=tr(' — король под шахом, защиты нет.');
  }else if(pendingPromotion){headline=tr('Превращение пешки');detail=tr('Выбери фигуру на доске.')}
  else{headline=mine?tr('Твой ход'):selectedBot.name+tr(' думает…');detail=check?(mine?tr('Тебе шах!'):tr('Шах сопернику.')):mine?tr('Выбери фигуру и поле назначения.'):''}
  $('game-status').textContent=headline;$('game-detail').textContent=detail;
  if(online&&!result&&position.turn!==playerSide){$('game-status').textContent=tr('Ход соперника');$('game-detail').textContent=check?tr('Шах сопернику'):''}
  if(planning()&&!check)$('game-detail').textContent=tr('Можно сделать предход');
  if(awaitingKingCapture()){
    $('game-status').textContent=tr('Мат');
    $('game-detail').textContent=result.winner===playerSide
      ? (language==='ru'?'Выбери атакующую фигуру и возьми короля.':'Select an attacking piece and capture the king.')
      : (language==='ru'?'Соперник должен взять короля.':'Waiting for your opponent to capture the king.');
  }
  $('resign').disabled=reviewMode||replaySkipping||!!result||clockActive;
  if(clockActive){$('game-status').textContent=tr('До начала партии');$('game-detail').textContent=playerSide==='w'?tr('Ты играешь белыми'):tr('Ты играешь чёрными')}
}
$('claim').onclick=()=>{if(online){requestRoom('claim');return}
  if(reviewMode||replaySkipping||result||pendingPromotion||position.turn!==playerSide)return;
  const reason=engine.claimable(position,keys);if(!reason)return;
  result={kind:'draw',reason};selected=-1;report=null;saveFrame();render();playEffects();
};
let timeline=[];
function gradeAt(n){
  return online?room?.grades?.[n-1]:timeline[n]?.grade;
}
function saveFrame(){
  timeline[history.length]={position,lastMove,result,grade:timeline[history.length]?.grade,san:history.at(-1),key:keys.at(-1),
    chatter:chatter.slice(),said:new Map(said),lastEvent,endingSeen};
}
function goToMove(n,{internal=false,intermediate=false}={}){
  if(online||game.hidden||!timeline[n])return;
  if(!internal)stopReviewPlayback();
  if(n===history.length){if(!intermediate)render();return}
  cinema.clear();victory.clear();
  kingCaptureAnimation=null;
  voices.stop();
  cancelBot();
  clearPlan();
  resetPlanner();
  const oldPly=history.length, f=timeline[n];
  ({position,lastMove,result,lastEvent,endingSeen}=f);
  chatter=f.chatter.slice();said=new Map(f.said);
  history=timeline.slice(1,n+1).map(x=>x.san);
  keys=timeline.slice(0,n+1).map(x=>x.key);
  selected=-1;pendingPromotion=null;lesson=null;
  legalMoves=engine.legal(position);
  $('board-fx').replaceChildren();
  if(intermediate){
    report=lesson=null;currentThreats=[];$('coach').hidden=true;
    renderBoard();renderStatus();renderHistory();renderPromotion();
  }else{if(!selectedBot.beginner)displayTalk();render()}
  if(Math.abs(oldPly-n)===1){
    const from=timeline[Math.min(oldPly,n)],to=timeline[Math.max(oldPly,n)];
    animateMove(boardEl,from.position,to.lastMove,matchPiece,viewIndex,n<oldPly);
  }
  if(!reviewMode&&!replaySkipping&&n===timeline.length-1&&!result&&position.turn!==playerSide)scheduleBot();
}
const moveKeys={ArrowLeft:()=>history.length-1,ArrowRight:()=>history.length+1,Home:()=>0,End:()=>timeline.length-1};
for(const [id,key] of Object.entries({'move-first':'Home','move-prev':'ArrowLeft','move-next':'ArrowRight','move-end':'End'}))
  $(id).onclick=()=>goToMove(moveKeys[key]());
document.addEventListener('keydown',e=>{
  if(online||game.hidden||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!Object.hasOwn(moveKeys,e.key)||
    e.target.isContentEditable||e.target.matches('input,textarea,select'))return;
  e.preventDefault();goToMove(moveKeys[e.key]());
});
// SAN lines are indexed by position so transpositions work in online games too.
function openingStep(pos,san){
 const dest=san.slice(-2),type=san.startsWith('O-O')?'K':/^[KQRBN]/.test(san)?san[0]:'P';
 const legal=engine.legal(pos);
 const move=legal.find(m=>(san.startsWith('O-O')?!!m.castle:engine.square(m.to)===dest)&&pos.board[m.from].toUpperCase()===type&&
   engine.notation(pos,m,legal).replace(/[+#]$/,'')===san);
 return move?engine.make(pos,move):null;
}
const openingBook=new Map();
let openingDepth=0;
function buildOpeningBook(){
 const prefixes=new Map([['',engine.initial()]]);
 for(const line of openingLines){
   const [moves,name]=line.split('|');
   let pos=prefixes.get(''),prefix='';
   const tokens=moves.split(' ');
   for(const san of tokens){
     prefix+=' '+san;
     pos=prefixes.get(prefix)||openingStep(pos,san);
     if(!pos)break;
     prefixes.set(prefix,pos);
   }
   if(pos)openingBook.set(engine.key(pos),name);
   openingDepth=Math.max(openingDepth,tokens.length);
 }
}
let openingCache={moves:null,name:''};
function openingName(moves,positions){
 if(!moves.length)return '';
 if(!openingBook.size)buildOpeningBook();
 if(positions?.length===moves.length+1){
   for(let i=Math.min(openingDepth,moves.length);i>0;i--){
     const name=openingBook.get(positions[i]);
     if(name)return name;
   }
   return '';
 }
 const start=moves.slice(0,openingDepth).map(m=>m.replace(/[+#]$/,''));
 const signature=start.join(' ');
 if(signature===openingCache.moves)return openingCache.name;
 let pos=engine.initial(),name='';
 for(const san of start){
   pos=openingStep(pos,san);
   if(!pos)break;
   name=openingBook.get(engine.key(pos))||name;
 }
 openingCache={moves:signature,name};
 return name;
}
function renderHistory(){
  $('opening').textContent=position.mods?(language==='ru'?'Модифицированная партия':'Modified game'):tr(openingName(history,keys));
  const n=history.length,end=online?n:timeline.length-1;
  if(!online){
    $('move-index').textContent=n+' / '+end;
    $('move-first').disabled=$('move-prev').disabled=n===0;
    $('move-next').disabled=$('move-end').disabled=n===end;
    if(n<end){
      $('game-status').textContent=tr('Просмотр партии');
      $('game-detail').textContent=replaySkipping?(language==='ru'?'Переход к важному моменту…':'Replaying to a key moment…'):
        reviewMode?(language==='ru'?'Разбор завершённой партии':'Reviewing the completed game'):
        position.turn===playerSide?tr('Другой ход заменит продолжение партии.'):tr('Сейчас ход бота. Перейди ещё на ход назад или вперёд.');
      $('resign').disabled=true;$('claim').hidden=true;
    }
  }
  const el=$('history'),rows=[];
  const added=n>0&&n>Number(el.dataset.ply||0);el.dataset.ply=String(n);
  for(let i=0;i<end;i+=2){
    const row=document.createElement('div');row.className='history-row';
    const number=document.createElement('span');number.className='history-number';number.textContent=(i/2+1)+'.';
    row.append(number);
    for(let j=i+1;j<=Math.min(i+2,end);j++){
      const move=document.createElement(online?'span':'button');
      move.textContent=online?history[j-1]:timeline[j].san;
      if(added&&j===n)move.classList.add('new-move');
      if(!online){
        move.type='button';move.onclick=()=>goToMove(j);
        if(n===j)move.setAttribute('aria-current','true');
        if(j>n)move.className='future';
      }
      attachGrade(move,gradeAt(j),language);
      row.append(move);
    }
    rows.push(row);
  }
  el.replaceChildren(...rows);
  if(n===end)el.scrollTop=el.scrollHeight;
  else if(!n)el.scrollTop=0;
  else{
    const row=rows[Math.floor((n-1)/2)].getBoundingClientRect(),box=el.getBoundingClientRect();
    if(row.top<box.top)el.scrollTop+=row.top-box.top;
    else if(row.bottom>box.bottom)el.scrollTop+=row.bottom-box.bottom;
  }
}
function cancelPromotion(){
  if(!pendingPromotion)return;
  pendingPromotion=null;render();
}
function renderPromotion(){
  const el=$('promotion');el.hidden=!pendingPromotion;
  if(!pendingPromotion){el.replaceChildren();return}
  const label=document.createElement('strong');label.textContent=tr('Превращение на ')+engine.square(pendingPromotion[0].to);
  const choices=document.createElement('div');choices.className='choices';
  for(const m of pendingPromotion){
    const b=document.createElement('button');b.type='button';
    b.append(matchPiece(m.promo,playerSide));
    const caption=document.createElement('small');caption.textContent=ruPiece[m.promo];b.append(caption);
    b.onclick=()=>{if(pendingPromotion?.includes(m))commit(m)};choices.append(b);
  }
  const cancel=document.createElement('button');cancel.type='button';cancel.className='cancel';cancel.textContent=tr('Отмена');cancel.onclick=cancelPromotion;
  el.replaceChildren(label,choices,cancel);choices.children[0].focus?.();
}
$('promotion').onkeydown=e=>{if(e.key==='Escape')cancelPromotion()};
function render(){
  archiveBotGame();refreshLesson();showEvaluation();renderBoard();renderStatus();renderHistory();renderPromotion();
  if(!online&&selectedBot.beginner&&result&&!awaitingKingCapture()&&kingCaptureAnimation!==result&&history.length&&!reviewMode&&botRound&&!botRound.reviewStarted){
    const round=botRound;
    round.reviewStarted=true;
    setTimeout(()=>{
      if(round===botRound&&!game.hidden&&result&&!reviewMode)cinema.after(()=>{
        if(round===botRound&&!game.hidden&&result&&!reviewMode)beginReview();
      });
    },motionAllowed()?950:0);
  }
}
function clickSquare(i,keyboard=false){
  if(reviewMode||replaySkipping||moveSending||clockActive||planner.active)return;
  if(awaitingKingCapture()&&result.winner===playerSide){
    const captures=engine.kingCaptures(position,playerSide);
    const move=captures.find(m=>m.from===selected&&m.to===i);
    if(move){
      selected=-1;
      if(online){
        moveSending=true;renderBoard();requestRoom('captureKing',move);
      }else{
        result.kingCapture=move;
        kingCaptureAnimation=result;
        renderBoard();playKingCapture();
      }
    }else if(captures.some(m=>m.from===i)){
      selected=selected===i?-1:i;renderBoard();
      if(keyboard)boardEl.children[viewIndex(selected<0?i:captures[0].to)].focus();
    }
    return;
  }
  if(planning()){planSquare(i);return}
  if(result||pendingPromotion||position.turn!==playerSide)return;
  if(i===selected){selected=-1;renderBoard();return;}
  if(selected>=0){
    const moves=legalMoves.filter(m=>m.from===selected&&(m.to===i||(m.castle&&rookSquare(m)===i)));
    if(moves.length){
      if(moves.length>1){pendingPromotion=moves;render();return;}
      commit(moves[0]);return;
    }
  }
  selected=engine.color(position.board[i])===playerSide?i:-1;renderBoard();
}
function commit(m){
  if(reviewMode||replaySkipping||clockActive)return;
  if(online){
    if(!moveSending&&!result&&position.turn===playerSide){
      moveSending=true;pendingPromotion=null;selected=-1;renderPromotion();renderBoard();
      requestRoom('move',m);
    }
    return;
  }
  if(result)return;
  const valid=legalMoves.find(x=>x.from===m.from&&x.to===m.to&&x.promo===m.promo);
  if(!valid)return;
  resetPlanner();
  const before=position,previous=lastMove,previousLegal=legalMoves;
  const san=engine.notation(position,valid,legalMoves);
  hintPosition=null;
  timeline.length=history.length+1;
  history.push(san);
  position=engine.make(position,valid);lastMove=valid;selected=-1;pendingPromotion=null;
  keys.push(engine.key(position));legalMoves=engine.legal(position);
  result=engine.outcome(position,keys);
  if(result?.kind==='mate'&&result.winner===playerSide)result.kingCapture=null;
  if(!result&&position.turn!==playerSide){
    const reason=engine.claimable(position,keys);
    if(reason&&engine.evaluate(position)<=0)result={kind:'draw',reason};
  }
  react(before,valid,previous);
  const queued=resolvePlan();
  saveFrame();
  timeline[history.length].grade=coaching()&&before.turn===playerSide
    ?reviewAt(history.length)?.badge:assessMove(engine,before,previousLegal,valid,history.slice(0,-1)).grade;
  render();
  if(queued){commit(queued);return}
  playEffects(before,valid,true);
  if(result?.winner===playerSide&&!awaitingKingCapture())rewardWin();
  if(!result&&position.turn!==playerSide)scheduleBot();
}
function scheduleBot(){if(online||reviewMode||replaySkipping||clockActive)return;
  if(result||game.hidden||position.turn===playerSide)return;
  cancelBot();const token=job, pos=position,elo=selectedBot.strength??selectedBot.elo,budget=elo===2400?2400:elo===3200?1800:elo===2000?1050:elo===1600?700:400;
  const finish=m=>{
    if(token!==job||result||game.hidden)return;
    cancelBot();
    if(m)commit(m);
  };
  const fallback=()=>{if(token!==job)return;finish(engine.choose(pos,elo,Math.min(elo===2400?900:elo===3200?700:450,budget)));};
  timer=setTimeout(()=>{
    if(token!==job)return;
    let url;
    try{
      const source='const engine=('+ChessEngine.toString()+')();self.onmessage=e=>self.postMessage(engine.choose(e.data.pos,e.data.elo,e.data.budget));';
      url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
      worker=new Worker(url);
      worker.onmessage=e=>finish(e.data);
      worker.onerror=e=>{e.preventDefault();if(worker){worker.terminate();worker=null;}fallback();};
      worker.postMessage({pos,elo,budget});
    }catch(error){fallback();}
    finally{if(url)URL.revokeObjectURL(url);}
  },1000);
}
$('choose-other').addEventListener('click',()=>{
  if(replayFromLobby){replayFromLobby=false;showPage('multiplayer');return}
  if(!replayFromStats){showPage(online?'multiplayer':'singleplayer');return}
  replayFromStats=false;
  showPage('profile');
  selectStats(true);
});
$('restart').addEventListener('click',()=>startGame(selectedBot,true));
$('resign').addEventListener('click',()=>{if(online){requestRoom('resign');return}
  if(reviewMode||replaySkipping||result)return;
  clearPlan();cancelBot();result={kind:'resign',winner:engine.opposite(playerSide)};selected=-1;pendingPromotion=null;saveFrame();render();playEffects();
});

let profileOpen=false,online=false,room=null,epoch=0,poll=null,queue=Promise.resolve(),awaiting=false,account='',seen='';
const heading=game.querySelector('h1'),playerName=$('player-bar').querySelector('strong');
function errorMsg(t){$('online-error').textContent=tr(t);$('online-error').hidden=!t}
const spectator=createSpectator(engine,$,(type,side,id)=>chessPiece(type,side,visibleSkin(id,skinToggle.checked)),moves=>tr(openingName(moves)),language,{
  play:(board,id,index,after)=>{
    if(!fxToggle.checked||!cinema.play(board,board,id,index))return false;
    if(after)cinema.after(after);
    return true;
  },
  clear:()=>cinema.clear(),resetPlanner:watchPlanner.reset
});
let watching='',friendStamp='',lastDuel='';
let searching=false,searchRequested=false;
function stopOnline(){
 closeDaily();
 adminDashboard.close();
 profileOpen=false;
 variantUI.close();variantUI.dismiss();$('variant-game-rules').hidden=true;
 if(searching||searchRequested){
   // Serialize cancellation after any pending find request; ignore the old page response.
   queue=queue.then(()=>fetch(endpoint('cancelSearch'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'cancelSearch'}),keepalive:true,signal:AbortSignal.timeout(8000)})).catch(()=>{});
 }
 searching=searchRequested=false;
 watching=friendStamp=lastDuel='';
 spectator.reset();
 epoch++;clearInterval(poll);awaiting=false;seen='';$('lobby').hidden=true;errorMsg('');
 if(online){
  online=false;game.classList.remove('online');heading.textContent=tr('Игра с ботом');$('choose-other').textContent=tr('← Боты');playerName.textContent=tr('Гость');
 }
}
function selectStats(open){
 $('profile-main-tab').setAttribute('aria-pressed',String(!open));
 $('profile-stats-tab').setAttribute('aria-pressed',String(open));
 $('profile-settings').hidden=open;
 $('player-stats').hidden=!open;
 $('skin-preference').hidden=$('fx-preference').hidden=open||!profileOpen;
}
$('profile-main-tab').onclick=()=>selectStats(false);
$('profile-stats-tab').onclick=()=>selectStats(true);
function showHistory(group,put){
 $('stats-history').hidden=!group.history;
 if(!group.history)return;
 const ru=language==='ru';
 for(const key of ['turns','longest','checks','castles','promotions','enPassant','taken','history'])
   put(key,group[key].toLocaleString(language));
 put('average',(group.turns/group.history).toLocaleString(language,{maximumFractionDigits:1}));
 const gambit=group.gambit;
 put('gambit',gambit?tr(gambit.title):(ru?'Пока нет':'None yet'));
 put('gambit-record',gambit?(ru?'Партий — ':'Games — ')+gambit.games+(ru?' · Побед — ':' · Wins — ')+gambit.wins:'');
 const list=$('stats-openings');
 list.replaceChildren();
 for(const entry of group.openings){
   const row=document.createElement('li'),label=document.createElement('span'),count=document.createElement('b');
   label.textContent=tr(entry.title);
   count.textContent=entry.games+' · '+entry.wins;
   row.style.setProperty('--share',100*entry.games/group.history+'%');
   row.append(label,count);list.append(row);
 }
 if(!list.children.length)list.textContent=ru?'Дебюты пока не распознаны':'No openings identified yet';
 $('stats-unknown').hidden=!group.unknown;
 const pieces=$('stats-captures');
 pieces.replaceChildren();
 for(const [type,russian,english] of [['p','Пешки','Pawns'],['n','Кони','Knights'],['b','Слоны','Bishops'],['r','Ладьи','Rooks'],['q','Ферзи','Queens']]){
   const item=document.createElement('div'),label=document.createElement('span'),count=document.createElement('b');
   label.textContent=ru?russian:english;count.textContent=group.captures[type].toLocaleString(language);
   item.append(chessPiece(type,'w'),count,label);pieces.append(item);
 }
}
function showStats(stats){
 $('profile-tabs').hidden=!stats;
 selectStats(!!stats&&$('profile-stats-tab').getAttribute('aria-pressed')==='true');
 if(!stats)return;
 statsReplays=stats.replays??[];
 renderBotArchive(true);
 const put=(key,value)=>$('stat-'+key).textContent=value;
 for(const key of ['peak','earned','botWins'])put(key,stats[key]);
 const filter=$('stats-side');
 filter.value='all';
 filter.onchange=()=>{
   const group=stats[filter.value];
   showHistory(group,put);
   const percent=n=>group.games?100*n/group.games:0;
   for(const key of ['games','wins','draws','losses','mates'])put(key,group[key]);
   for(const key of ['brilliant','blunders'])put(key,group.annotated?group[key]:'—');
   put('rate',group.games?Number(percent(group.wins).toFixed(1)).toLocaleString(language)+'%':'—');
   for(const key of ['wins','draws','losses'])$('bar-'+key).style.width=percent(group[key])+'%';
   $('stats-empty').hidden=group.games>0;
   $('stats-breakdown').hidden=!group.games;
 };
 filter.onchange();
}
let profileTerms=null;
const closeDaily=setupDaily($,engine,chessPiece,language,()=>profileOpen?account:'',showBalance);
const adminDashboard=createAdminDashboard($,language,()=>profileOpen&&profileTerms?.admin&&profileTerms.name===account?account:'',()=>{
 if(!awaiting&&profileOpen)requestRoom('state');
});
function clearAdmin(){
 adminDashboard.close();
 $('admin-panel').hidden=true;
 $('admin-panel').open=false;
 $('admin-status').textContent=$('admin-balance').textContent='';
 $('admin-history').replaceChildren();
}
function renderAdmin(data,action){
 if(!data.admin)return clearAdmin();
 const ru=language==='ru';
 $('admin-panel').hidden=false;
 $('admin-balance').textContent=data.balance.toLocaleString(language)+' Wcoin';
 const disabled={skins:skins.every(s=>ownedSkins.has(s.id)),finishers:finishers.every(f=>ownedFinishers.has(f.id)),rename:!data.renameCost};
 for(const button of $('admin-panel').querySelectorAll('[data-admin]'))button.disabled=disabled[button.dataset.admin];
 const history=data.admin.history;
 $('admin-log').hidden=!history.length;
 const labels={skins:ru?'Скины':'Skins',finishers:ru?'Добивания':'Finishers',rename:ru?'Бесплатная смена ника':'Free rename'};
 $('admin-history').replaceChildren(...history.map(({operation,amount,created_at})=>{
   const row=document.createElement('li'),date=document.createElement('time');
   row.textContent=operation==='coins'?'+'+amount.toLocaleString(language)+' Wcoin':labels[operation]+(operation==='rename'?'':' +'+amount);
   date.textContent=new Date(created_at).toLocaleString(language,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
   row.append(date);return row;
 }));
 $('admin-status').textContent=action==='adminSelf'?(ru?'Готово':'Done'):'';
}
function adminSelf(operation){
 if(awaiting||!profileOpen||!profileTerms?.admin||account!==profileTerms.name)return;
 const request=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
 $('admin-status').textContent=language==='ru'?'Сохраняю…':'Saving…';
 requestRoom('adminSelf',{operation,request,expectedName:account,amount:operation==='coins'?$('admin-amount').valueAsNumber:undefined});
}
$('admin-form').onsubmit=e=>{e.preventDefault();adminSelf('coins')};
for(const button of $('admin-panel').querySelectorAll('[data-admin]'))button.onclick=()=>adminSelf(button.dataset.admin);
function showProfileSettings(data,action){
 renderAdmin(data,action);
 profileTerms=data;
 paintAvatar($('profile-avatar'),data.avatar,data.name);
 const grid=$('avatar-grid');
 grid.replaceChildren();
 for(const [id,avatar] of avatars.entries()){
   if(adminAvatar(id)&&!data.admin)continue;
   const button=document.createElement('button');
   button.type='button';button.className='avatar-option';
   const label=avatar[language==='ru'?2:1];
   button.title=label;button.setAttribute('aria-label',label);
   button.setAttribute('aria-pressed',String(id===(data.avatar??0)));
   paintAvatar(button,id,data.name);
   button.onclick=()=>{
     if(awaiting||id===(profileTerms?.avatar??0))return;
     requestRoom('setAvatar',{avatar:id,expectedName:account});
   };
   grid.append(button);
 }
 const free=Date.now()>=(data.nextFreeRename??0);
 $('nick-cost').textContent=free?(language==='ru'?'Бесплатно':'Free'):'1000 Wcoin';
 $('rename-next').textContent=free?
   (language==='ru'?'Одна бесплатная смена каждые 30 дней.':'One free change every 30 days.'):
   (language==='ru'?'Следующая бесплатная смена ':'Next free change ')+new Date(data.nextFreeRename).toLocaleDateString(language);
 if(!free)$('rename-next').textContent+=' · '+(language==='ru'?'Баланс ':'Balance ')+data.balance+' Wcoin';
 $('rename-submit').disabled=!free&&data.balance<1000;
 $('rename-submit').textContent=free?(language==='ru'?'Сменить бесплатно':'Change for free'):(language==='ru'?'Сменить за 1000 Wcoin':'Change for 1000 Wcoin');
 if(action==='changeNick'){
   $('new-nick').value='';$('nick-menu').open=false;
   $('profile-message').textContent=language==='ru'?'Ник обновлён':'Username updated';
 }
 if(action==='setAvatar'){
   $('avatar-menu').open=false;
   $('profile-message').textContent=language==='ru'?'Аватарка обновлена':'Avatar updated';
 }
}
$('rename-form').onsubmit=e=>{
 e.preventDefault();
 if(awaiting||!profileTerms)return;
 const nick=$('new-nick').value.trim().toLowerCase();
 if(nick===account)return;
 const paid=Date.now()<(profileTerms.nextFreeRename??0);
 if(paid&&!confirm(language==='ru'?'Сменить ник за 1000 Wcoin?':'Change username for 1000 Wcoin?'))return;
 requestRoom('changeNick',{nick,expectedName:account,allowPaid:paid});
};
function openLobby(profile=false){
 clearAdmin();
 profileOpen=profile;
 $('profile-tabs').hidden=true;
 selectStats(false);
 profileTerms=null;
 $('avatar-menu').open=$('nick-menu').open=false;
 $('new-nick').value=$('profile-message').textContent='';
 $('lobby-title').textContent=names[profile?'profile':'multiplayer'];
 $('profile-panel').hidden=!profile;
 $('skin-preference').hidden=!profile;
 $('fx-preference').hidden=!profile;
 $('room-options').hidden=profile;
 $('auth-box').hidden=$('account-box').hidden=true;
 $('new-room').open=false;
 $('copy-status').textContent='';
 $('lobby').hidden=false;
 if(location.protocol==='file:'){errorMsg(tr('Для сетевой игры открой сайт через сервер Wchess.'));return}
 requestRoom('state');
 if(profile)return;
 poll=setInterval(()=>{if(!awaiting&&!document.hidden)requestRoom(searching?'matchStatus':'state',searching?{humansOnly:!$('queue-bots').checked}:{})},1100);
}
function openFriends(){
 if(location.protocol==='file:'){errorMsg(tr('Друзья доступны через сервер Wchess.'));return}
 $('friend-main').hidden=true;$('friend-login').hidden=true;
 $('friend-info').textContent='';$('friend-list').replaceChildren();
 requestRoom('friends');
 poll=setInterval(()=>{
   if(awaiting||document.hidden)return;
   if(online)requestRoom('state');
   else if(watching){
     if(!spectator.finished)requestRoom('watch',{peer:watching,...spectator.request});
   }
   else requestRoom('friends');
 },1300);
}
$('friend-auth').onclick=()=>showPage('profile');
$('watch-close').onclick=()=>showPage('friends');
$('friend-form').onsubmit=e=>{
 e.preventDefault();requestRoom('invite',{peer:$('friend-nick').value.trim()});
};
function badge(n){
 $('inbox-count').hidden=!n;$('inbox-count').textContent=n||'';
}
async function checkInbox(){
 if(location.protocol==='file:'||document.hidden||!panel.hidden||awaiting||online||skinPending||inboxPending)return;
 inboxPending=true;
 const generation=epoch;
 try{
   const res=await fetch(endpoint('inbox'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'inbox'}),signal:AbortSignal.timeout(8000)});
   if(!res.ok)return;
   const data=await res.json();
   if(generation!==epoch||awaiting||skinPending)return;
   showBalance(data);badge(data.count);
   document.querySelector('.username').textContent=data.name||data.guest||'Guest';
 }catch{}finally{inboxPending=false}
}
function displayFriends(data,action){
 if(data.friends)badge(data.friends.filter(r=>r.pending==='in'||(r.challenge&&r.challenge!==account)).length);
 else if(!account)badge(0);
 $('friend-login').hidden=!!account;
 $('friend-main').hidden=!account;
 if(!account){spectator.reset();watching='';friendStamp='';return}
 const g=data.game;
 if(g?.duel&&!g.result&&(action==='duel'||lastDuel&&lastDuel!==g.code)){
   watching='';syncMatch(g);return;
 }
 lastDuel=g?.code||'-';
 if(action==='watch'){
   const v=data.watch;
   if(!v){showPage('friends');$('friend-info').textContent=tr('Партия завершена или просмотр недоступен.');return}
   $('friend-main').hidden=true;
   spectator.receive(v,watching);
   return;
 }
 if(action==='invite')$('friend-nick').value='';
 if(action!=='friends')$('friend-info').textContent=({invite:tr('Заявка отправлена'),challenge:tr('Вызов отправлен на 5 минут'),befriend:tr('Теперь вы друзья')})[action]||'';
 const rows=data.friends||[],stamp=JSON.stringify([account,rows,g?.code,!!g?.result]);
 if(friendStamp===stamp)return;
 friendStamp=stamp;
 const list=$('friend-list');list.replaceChildren();
 function add(el,tag,text,cls=''){
   const node=document.createElement(tag);node.textContent=text;node.className=cls;el.append(node);return node;
 }
 if(g&&!g.result)add(list,'button',g.b?tr('Вернуться в партию'):tr('Открыть комнату'),'action primary').onclick=()=>g.b?syncMatch(g):showPage('multiplayer');
 for(const [kind,label] of [['in',tr('Входящие заявки')],['out',tr('Отправленные заявки')],[undefined,tr('Мои друзья')]]){
   const group=rows.filter(r=>r.pending===kind).sort((a,b)=>Number(!!b.live)-Number(!!a.live));
   if(!group.length&&kind)continue;
   add(list,'h2',label+' · '+group.length);
   if(!group.length)add(list,'p',tr('Введи ник друга выше, чтобы отправить заявку.'));
   for(const r of group){
     const row=add(list,'div','','friend-row'),peer=r.user;
     paintAvatar(add(row,'span','','avatar friend-avatar'),r.avatar,peer);
     add(row,'strong',peer);
     if(Number.isInteger(r.elo))add(row,'small',r.elo+' Elo','friend-elo');
     function button(text,act,primary=false){
       let target=row;
       if(act==='unlink'&&!kind){
         target=add(row,'details','','friend-more');
         const summary=add(target,'summary','•••');
         summary.setAttribute('aria-label',(language==='ru'?'Ещё действия · ':'More actions · ')+peer);
       }
       add(target,'button',text,'action'+(primary?' primary':'')).onclick=()=>{
         if(act==='watch'){
           if(watching)return;
           watching=peer;spectator.reset();
         }
         if(act==='unlink'&&!kind&&!confirm(tr('Удалить ')+peer+tr(' из друзей?')))return;
         requestRoom(act,{peer,accepted:!kind});
       };
     }
     if(kind==='in')button(tr('Принять'),'befriend',true);
     if(!kind){
       if(r.live){
         add(row,'small',language==='ru'?'● В эфире':'● Live','live');
         button(tr('Смотреть партию'),'watch',true);
       }
       else if(r.busy)add(row,'small',tr('В игре или комнате'));
       else if(r.challenge){
         if(r.challenge!==account){add(row,'small',tr('Вызывает на дуэль'),'live');button(tr('Принять'),'duel',true)}
         else add(row,'small',tr('Вызов отправлен'));
         button(r.challenge===account?tr('Отозвать'):tr('Отклонить'),'decline');
       }else if(!g||g.result)button(tr('На дуэль'),'challenge',true);
     }
     button(kind==='in'?tr('Отклонить'):kind?tr('Отменить'):tr('Удалить'),'unlink');
   }
 }
}
function displayRoom(data,action,extraPeer){
 showBalance(data);
 if(data.game)data.game.localStart=performance.now()+Math.min(3000,(data.game.startsAt||0)-(data.serverNow||Date.now()));
 const g=data.game,old=room;room=g;account=data.name||'';
 if(online&&g&&old?.code===g.code&&(old.skins?.w!==g.skins?.w||old.skins?.b!==g.skins?.b))refreshMatchSkins();
 document.querySelector('.username').textContent=account||data.guest||'Guest';
 if(!panel.hidden){
   if(action==='watch'&&watching!==extraPeer)return;
   displayFriends(data,action);return
 }
 if(online&&(!g||!g.b||old?.code!==g.code)){showPage('multiplayer');return}
 $('auth-box').hidden=!!account;$('account-box').hidden=!account;
 if(!account){closeDaily();$('profile-tabs').hidden=true;selectStats(false);clearAdmin();profileTerms=null;searching=searchRequested=false;variantUI.close();variantUI.dismiss();return}
 $('my-name').textContent=account;
 if(profileOpen){showStats(data.stats);showProfileSettings(data,action);return}
 if(data.offer){variantUI.showOffer(data.offer);return}
 if(action==='join')variantUI.dismiss();
 if(action==='create'||action==='setRules'){variantUI.close();variantUI.dismiss()}
 const wasSearching=searching||searchRequested;
 searching=!!data.searching;
 searchRequested=false;
 const active=!!g&&!g.result;
 $('matchmaking').hidden=active;
 $('find-match').hidden=searching;
 $('find-match').disabled=false;
 $('match-search').hidden=!searching;
 $('queue-bot-option').hidden=!data.queueBots||active||searching;
 $('match-search-status').textContent=($('queue-bots').checked&&data.queueBots)
   ?(language==='ru'?'Ищем игрока… Через 7 секунд возможна игра с ботом.':'Looking for a player… A bot can join after 7 seconds.')
   :(language==='ru'?'Ищем игрока…':'Looking for a player…');
 $('cancel-search').disabled=false;
 $('edit-room-rules').hidden=!g||!!g.b||g.result||g.w!==account;
 $('waiting').hidden=!g||!!g.b;$('room-id').textContent=g?.code||'';
 $('play-friends').hidden=active||searching;
 if(active||searching)$('new-room').open=false;
 if(g?.code!==old?.code)$('copy-status').textContent='';
 const pendingCapture=g?.result?.kingCapture===null&&g[g.result.winner]===account;
 $('resume-room').classList.toggle('primary',!g?.result||pendingCapture);
 $('resume-room').hidden=!g?.b||searching;
 $('resume-room').textContent=g?.result&&!pendingCapture?tr('Посмотреть результат'):tr('Продолжить партию');
 if(!g?.b)return;
 if(online||action==='join'||action==='resume'||(old?.code===g.code&&!old.b)||(!g.result&&g.matchmade&&(wasSearching||action==='findMatch'||action==='matchStatus')))syncMatch(g);
}
function syncMatch(g){
 const stamp=g.code+'-'+g.moves.length+'-'+(g.result?.kind||'')+'-'+(g.result?.kingCapture?.from??'');
 if(seen===stamp)return;
 const first=!online,previous=position;
 if(first){
  variantUI.close();variantUI.dismiss();
  $('variant-game-rules').hidden=!g.variant;
  variantUI.renderRules($('variant-game-list'),g.variant);

  online=true;game.classList.add('online');$('lobby').hidden=true;
  playerSide=g.w===account?'w':'b';
  const opponent=g[playerSide==='w'?'b':'w'];
  startGame({name:opponent,symbol:opponent[0].toUpperCase(),elo:g.ratings?.[engine.opposite(playerSide)]??400,avatarId:g.avatars?.[engine.opposite(playerSide)]},true);
  $('bot-rating').textContent=tr('Игрок');playerName.textContent=account;heading.textContent=g.variant?(language==='ru'?'Модовая игра':'Custom game')+' · '+g.code:g.matchmade?tr('Игра онлайн'):tr('Комната ')+g.code;
  if(g.bot)heading.textContent=language==='ru'?'Онлайн · Бот · Без рейтинга':'Online · Bot · Unrated';
  $('choose-other').textContent=tr('← Лобби');
 }
 if(g.ratings){
   $('bot-rating').textContent=g.ratings[engine.opposite(playerSide)]+' Elo';
   $('player-color').textContent=(playerSide==='w'?tr('Белые'):tr('Чёрные'))+' · '+g.ratings[playerSide]+' Elo';
 }
 if(g.result)stopClock();
 resetPlanner();
 const animate=!first&&history.length+1===g.moves.length;
 const capture=!first&&g.result?.kingCapture&&!result?.kingCapture;
 const celebrate=g.result?.kingCapture===undefined&&isNewOnlineWin(first,result,g.result,playerSide);
 if(g.result?.winner===playerSide&&g.result.rewardAmount)g.result.reward='+'+g.result.rewardAmount+' Wcoin';
 if(g.result?.eloChange){
   const delta=g.result.eloChange[playerSide];
   g.result.reward=[(delta>0?'+':'')+delta+' Elo',g.result.reward].filter(Boolean).join(' · ');
 }
 position=g.pos;history=g.moves;lastMove=g.last||null;result=g.result;selected=-1;pendingPromotion=null;
 if(capture)kingCaptureAnimation=result;
 legalMoves=engine.legal(position);keys=[];seen=stamp;
 const queued=resolvePlan();render();
 $('claim').hidden=!g.claim||!!result||playerSide!==position.turn;
 $('claim').textContent=tr('Заявить ничью');
 if(first&&!g.moves.length&&!result)startClock((g.localStart||0)-performance.now());
 if(capture)playKingCapture();
 else if(animate)playEffects(previous,lastMove,!first);
 else if(!result?.kingCapture&&(result||engine.check(position)))playEffects(null,null,!first&&!!result);
 if(celebrate&&!document.hidden)cinema.after(()=>victory.show(g.result.rewardAmount,walletBalance));
 if(queued)commit(queued);
}
function requestRoom(action,extra={}){
 const generation=epoch,body=JSON.stringify({...extra,action,profile:profileOpen||undefined,code:action==='join'?extra.code:room?.code,ply:room?.moves.length});
 if(awaiting&&action==='state')return;
 awaiting=true;
 queue=queue.then(async()=>{
 if(generation!==epoch)return;
 try{
 const response=await fetch(endpoint(action),{method:'POST',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(8000)});
 const data=await response.json();if(generation!==epoch)return;
 if(!response.ok){
   if(action==='adminSelf'){
     $('admin-status').textContent=data.error;
     if(response.status===401||response.status===403)clearAdmin();
   }
   if(action==='watch'){showPage('friends')}
   if(action==='create'||action==='setRules')$('variant-error').textContent=tr(data.error);
   errorMsg(data.error);return
 }
 if(!['friends','watch','state','matchStatus'].includes(action)||$('online-error').textContent.startsWith(tr('Нет связи')))errorMsg('');
 if(['login','register','logout'].includes(action))$('pass').value='';
 displayRoom(data,action,extra.peer);
 }catch(e){
   if(generation===epoch&&action==='adminSelf')$('admin-status').textContent=language==='ru'?'Нет подтверждения. Открой профиль заново и проверь журнал.':'Unconfirmed. Reopen profile and check history.';
   else if(generation===epoch)errorMsg(tr('Нет связи с сервером. Повторяем подключение…'));
 }
 finally{if(generation===epoch){
   awaiting=false;
   if(action==='move'||action==='captureKing')moveSending=false;
   if(action==='captureKing'&&awaitingKingCapture()){
     renderBoard();
     $('game-detail').textContent=language==='ru'?'Не удалось взять короля. Попробуй ещё раз.':'Could not capture the king. Try again.';
   }
   if(action==='findMatch'||action==='cancelSearch'){searchRequested=false;$('find-match').disabled=false;$('cancel-search').disabled=false}
 }}
 });
}
$('auth-box').onsubmit=e=>{e.preventDefault();requestRoom(e.submitter?.value||'login',{name:$('nick').value,password:$('pass').value})};
try{$('queue-bots').checked=localStorage.getItem('wchess.queueBots')!=='off'}catch{}
$('queue-bots').onchange=()=>{
 try{localStorage.setItem('wchess.queueBots',$('queue-bots').checked?'on':'off')}catch{}
};
$('find-match').onclick=()=>{
 if(searching||searchRequested)return;
 searchRequested=true;$('find-match').disabled=true;requestRoom('findMatch');
};
$('cancel-search').onclick=()=>{$('cancel-search').disabled=true;requestRoom('cancelSearch')};
const variantUI=createVariantUI(chessPiece,(variant,editing)=>requestRoom(editing?'setRules':'create',{variant}),offer=>requestRoom('join',{code:offer.code,acceptRules:offer.rulesVersion}));
$('custom-room').onclick=()=>variantUI.open();
$('edit-room-rules').onclick=()=>{if(room&&!room.b)variantUI.open(room.variant,true)};
$('create-room').onclick=()=>requestRoom('create');
$('join-form').onsubmit=e=>{
 e.preventDefault();
 const code=$('join-code').value.trim().toUpperCase();
 if(code)requestRoom('join',{code});
 else {$('join-code').value='';$('join-code').reportValidity()}
};
$('copy-code').onclick=async()=>{
 const el=$('room-id'),code=el.textContent;
 if(!code)return;
 try{
   await navigator.clipboard.writeText(code);
   if(el.textContent===code)$('copy-status').textContent=language==='ru'?'Код скопирован':'Copied';
 }catch{
   const range=document.createRange(),selection=window.getSelection();
   range.selectNodeContents(el);selection.removeAllRanges();selection.addRange(range);
   $('copy-status').textContent=language==='ru'?'Скопируй выделенный код':'Copy the selected code';
 }
};
$('cancel-room').onclick=()=>requestRoom('cancel');
$('logout-room').onclick=()=>requestRoom('logout');
$('resume-room').onclick=()=>{if(room?.b)syncMatch(room)};
const showcase=(()=>{
 const games=[["Fishing Pole","e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Ng4 h3 h5 hxg4 hxg4 Ne1 Qh4 f3 g3 d4 Qh1#"],["Budapest Gambit","d4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+ Nbd2 Qe7 a3 Ngxe5 axb4 Nd3#"],["Légal’s Mate","e4 e5 Nf3 Nc6 Bc4 d6 d3 a6 a4 Bg4 Nc3 h6 h3 Bh5 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#"],["Blackburne Shilling","e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#"],["Englund Gambit","d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3 Bb4 Qd2 Bxc3 Qxc3 Qc1#"],["Ruy Lopez","e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O b5 Bb3 Ng4 h3 h5 hxg4 hxg4 Ne1 Qh4 f3 g3 d4 Qh1#"]];
 const box=$('showcase'),board=$('screen-board'),list=$('screen-list'),play=$('screen-play');
 const media=matchMedia('(prefers-reduced-motion: reduce)'),reduced=media.matches;
 media.addEventListener?.('change',()=>{if(media.matches){paused=true;schedule()}});
 let frames=[],index=-1,ply=0,timer,paused=reduced,buttons=[];
 createBoardInspector(board,{describe:i=>describeSquare(engine,frames[ply]?.pos,i,language)});
 function schedule(){
   clearTimeout(timer);
   play.textContent=paused?tr('Продолжить'):tr('Пауза');
   if(!paused&&!box.hidden&&!document.hidden)timer=setTimeout(()=>{
     if(ply===frames.length-1)next();
     else draw(ply+1,true);
   },ply===frames.length-1?4400:1350);
 }
 function draw(at,animate=false){
   const oldPly=ply;
   ply=at;
   const {pos,m}=frames[ply],end=ply===frames.length-1;
   const status=end?(pos.turn==='w'?tr('Чёрные'):tr('Белые'))+tr(' ставят мат'):tr('Ход ')+Math.max(1,Math.ceil(ply/2))+tr(' из ')+Math.ceil((frames.length-1)/2)+' · '+(pos.turn==='w'?tr('Белые'):tr('Чёрные'))+tr(' ходят');
   $('screen-status').textContent=status;
   board.setAttribute('aria-label',games[index][0]+' · '+status);
   const squares=pos.board.map((p,i)=>{
     const cell=document.createElement('div');
     cell.className='square '+((i%8+Math.floor(i/8))%2?'dark':'light')+([m?.from,m?.to].includes(i)?' last':'');
     if(p){
       const img=chessPiece(p.toLowerCase(),engine.color(p));
       cell.append(img);
       if(p.toLowerCase()==='k'&&engine.color(p)===pos.turn&&engine.check(pos))cell.classList.add('checked');
     }
     return cell;
   });
   board.replaceChildren(...squares);
   if(animate&&Math.abs(oldPly-ply)===1){
     const prev=frames[Math.min(oldPly,ply)],next=frames[Math.max(oldPly,ply)];
     animateMove(board,prev.pos,next.m,chessPiece,undefined,ply<oldPly);
   }
   buttons.forEach((b,i)=>b.toggleAttribute('aria-current',i+1===ply));
   if(ply)list.scrollTop=buttons[ply-1].offsetTop-list.clientHeight/2;else list.scrollTop=0;
   $('screen-back').disabled=!ply;
   $('screen-forward').disabled=end;
   schedule();
 }
 function seek(at){paused=true;draw(at,true)}
 function next(){
   index=index<0?Math.floor(Math.random()*games.length):(index+1+Math.floor(Math.random()*(games.length-1)))%games.length;
   const [name,line]=games[index];
   $('screen-title').textContent=name;
   let pos=engine.initial();
   frames=[{pos}];list.replaceChildren();
   buttons=line.split(' ').map((san,i)=>{
     const legal=engine.legal(pos),m=legal.find(x=>engine.notation(pos,x,legal)===san);
     pos=engine.make(pos,m);frames.push({pos,m});
     if(i%2===0){const num=document.createElement('span');num.textContent=(i/2+1)+'.';list.append(num)}
     const b=document.createElement('button');b.textContent=san;b.onclick=()=>seek(i+1);list.append(b);return b;
   });
   draw(0);
 }
 $('screen-back').onclick=()=>seek(ply-1);
 $('screen-forward').onclick=()=>seek(ply+1);
 $('screen-next').onclick=next;
 play.onclick=()=>{paused=!paused;if(!paused&&ply===frames.length-1)draw(0);else schedule()};
 document.addEventListener('visibilitychange',schedule);
  return (visible,behindPicker=false)=>{
    box.hidden=!visible;
    if(visible&&index<0)next();else schedule();
    if(behindPicker)clearTimeout(timer);
  };
})();
function restorePage(){
 const path=location.pathname?.replace(/\/$/,'') || '/';
 showPage(Object.keys(pages).find(key=>pages[key]===path)||'home',false);
}
window.addEventListener('popstate',restorePage);
chooseBot(chosenBot);
restorePage();
checkInbox();setInterval(checkInbox,12000);
