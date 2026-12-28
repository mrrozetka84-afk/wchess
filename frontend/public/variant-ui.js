import { stampPair } from './motion.js';
import { MOD_PIECES, MOD_IDS, MAX_RULES, defaultVariant, normalizeVariant, variantPosition } from './variants.js';
import { tr, language } from './locale.js';
const $=id=>document.getElementById(id);
const t=(en,ru)=>language==='ru'?ru:en;
const baseNames={p:'Pawn',n:'Knight',b:'Bishop',r:'Rook',q:'Queen',k:'King'};
const ruNames={p:'Пешка',n:'Конь',b:'Слон',r:'Ладья',q:'Ферзь',k:'Король'};
const name=id=>MOD_PIECES[id]?.[language]||t(baseNames[id],ruNames[id]);
const clone=x=>JSON.parse(JSON.stringify(x));
function btn(text,fn){
 const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b;
}
function describe(v){
 const [f,x,ray]=v;
 return (ray?t('Ray','Луч'):t('Jump','Прыжок'))+' '+(f>=0?'+':'')+f+' ↑, '+(x>=0?'+':'')+x+' →';
}
export function createVariantUI(chessPiece,submit,accept){
 let config=defaultVariant(),brush='p',type=MOD_IDS[0],editing=false,offer=null;
 const editor=$('variant-editor'),warning=$('variant-offer'),select=$('variant-type');
 for(const id of MOD_IDS){
  const option=document.createElement('option');option.value=id;option.textContent=id.toUpperCase()+' · '+name(id);select.append(option);
 }
 function drawBoard(el,variant,interactive){
   const {board}=variantPosition(variant);
   const squares=board.map((p,i)=>{
     const r=i>>3,c=i%8;
     const b=interactive?btn('',()=>{if(i>=40){config.layout[i-40]=brush==='erase'?null:brush;drawSetup();stampPair(el,i)}}):document.createElement('div');
     b.className='square '+((r+c)%2?'dark':'light')+(interactive&&i>=40?' variant-editable':'');
     if(interactive)b.disabled=i<40;
     b.setAttribute('aria-label','abcdefgh'[c]+(8-r)+(p?' '+name(p.toLowerCase()):''));
     if(p)b.append(chessPiece(p.toLowerCase(),p===p.toUpperCase()?'w':'b'));
     return b;
   });
   el.replaceChildren(...squares);
 }
 function drawPalette(){
  $('variant-palette').replaceChildren(...['erase',...'pnbrqk',...MOD_IDS].map(id=>{
    const b=btn('',()=>{brush=id;if(MOD_PIECES[id]){type=id;select.value=id;drawMoves()}drawPalette()});
    b.setAttribute('aria-pressed',String(brush===id));
    b.title=id==='erase'?t('Erase','Ластик'):name(id);
    if(id!=='erase')b.append(chessPiece(id,'w'));
    const label=document.createElement('span');label.textContent=id==='erase'?t('Erase','Ластик'):name(id);b.append(label);return b;
  }));
 }
 function drawSetup(){drawBoard($('variant-board'),config,true);$('variant-error').textContent=''}
 function drawMoves(){
  const rules=config.rules[type],cells=[];
  for(let f=7;f>=-7;f--)for(let x=-7;x<=7;x++){
   const index=rules.findIndex(v=>v[0]===f&&v[1]===x),mode=index<0?null:rules[index][2],origin=!f&&!x,adj=Math.max(Math.abs(f),Math.abs(x))===1;
   const b=btn(origin?'◆':mode===0?'●':mode===1?'↗':'',()=>{
     if(origin)return;
     if(index<0){if(rules.length>=MAX_RULES){$('variant-error').textContent=t('Maximum 32 moves per piece.','Не более 32 ходов на фигуру.');return}rules.push([f,x,0])}
     else if(mode===0&&adj)rules[index][2]=1;
     else rules.splice(index,1);
     $('variant-error').textContent='';drawMoves();highlightVector(f,x);
   });
   b.disabled=origin;b.className=origin?'origin':mode===0?'jump':mode===1?'ray':'';
   b.setAttribute('aria-label',describe([f,x,mode===1?1:0])+(mode===null?t(' (unset)',' (не задан)'):''));
   cells.push(b);
  }
  $('variant-moves').replaceChildren(...cells);
 }
 function renderRules(el,variant){
   if(!variant){el.replaceChildren();return;}
   const ids=MOD_IDS.filter(id=>variant.layout.includes(id));
   const rows=ids.map(id=>{
     const row=document.createElement('div');row.className='variant-rule-row';row.append(chessPiece(id,'w'));
     const text=document.createElement('div'),label=document.createElement('strong'),moves=document.createElement('span');
     label.textContent=id.toUpperCase()+' · '+name(id);moves.textContent=variant.rules[id].map(describe).join(' · ');
     text.append(label,moves);row.append(text);return row;
   });
   if(!rows.length){const p=document.createElement('p');p.textContent=t('Only standard pieces in this setup.','В этой позиции только стандартные фигуры.');rows.push(p)}
   el.replaceChildren(...rows);
 }
 function open(variant=null,existing=false){
  offer=null;warning.hidden=true;
  config=variant?clone(variant):defaultVariant();editing=existing;brush='p';type=MOD_IDS[0];select.value=type;
  editor.hidden=false;$('variant-save').textContent=editing?t('Save rules','Сохранить правила'):t('Create custom room','Создать модовую комнату');
  drawSetup();drawPalette();drawMoves();
 }
 function close(){editor.hidden=true;$('variant-error').textContent='';}
 function showOffer(next){
  offer=next;close();warning.hidden=!next;if(!next)return;
  $('variant-offer-host').textContent=t('Room ','Комната ')+next.code+' · '+next.host;
  drawBoard($('variant-offer-board'),next.variant,false);renderRules($('variant-offer-rules'),next.variant);
 }
 function dismiss(){offer=null;warning.hidden=true;}
 function highlightVector(f,x){
  const cell=$('variant-moves').children[(7-f)*15+7+x];
  cell?.classList.add('vector-edited');
 }
 function numericVector(remove){
  const ff=$('variant-forward').value,xx=$('variant-right').value;
  const f=Number(ff),x=Number(xx),mode=Number($('variant-move-mode').value),rules=config.rules[type];
  if(ff===''||xx===''||!Number.isInteger(f)||!Number.isInteger(x)||Math.abs(f)>7||Math.abs(x)>7||(!f&&!x)||(!remove&&mode===1&&Math.max(Math.abs(f),Math.abs(x))!==1)){
   $('variant-error').textContent=t('Choose a nonzero offset from −7 to 7. Rays use adjacent directions.','Укажи ненулевое смещение от −7 до 7. Луч задаётся соседним направлением.');return;
  }
  const i=rules.findIndex(v=>v[0]===f&&v[1]===x);
  if(remove){if(i>=0)rules.splice(i,1)}
  else if(i>=0)rules[i]=[f,x,mode];
  else if(rules.length<MAX_RULES)rules.push([f,x,mode]);
  else{$('variant-error').textContent=t('Maximum 32 moves per piece.','Не более 32 ходов на фигуру.');return}
  $('variant-error').textContent='';drawMoves();highlightVector(f,x);
 }
 $('variant-add-vector').onclick=()=>numericVector(false);
 $('variant-remove-vector').onclick=()=>numericVector(true);
 select.onchange=()=>{type=select.value;drawMoves()};
 $('variant-reset').onclick=()=>{config.layout=defaultVariant().layout;drawSetup()};
 $('variant-clear').onclick=()=>{config.layout=Array(24).fill(null);drawSetup()};
 $('variant-default-moves').onclick=()=>{config.rules[type]=defaultVariant().rules[type];drawMoves()};
 $('variant-clear-moves').onclick=()=>{config.rules[type]=[];drawMoves()};
 $('variant-close').onclick=close;
 $('variant-save').onclick=()=>{try{const data=normalizeVariant(config);$('variant-error').textContent='';submit(data,editing)}catch(e){$('variant-error').textContent=tr(e.message)}};
 $('variant-accept').onclick=()=>{if(offer)accept(offer)};
 $('variant-decline').onclick=dismiss;
 return {open,close,showOffer,dismiss,renderRules,hasOffer:()=>!!offer};
}
