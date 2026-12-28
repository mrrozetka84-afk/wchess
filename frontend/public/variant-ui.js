import { stampPair, animateMove } from './motion.js';
import { MOD_PIECES, MOD_IDS, standardMoves, defaultVariant, normalizeVariant, variantPosition, pieceName } from './variants.js';
import { preview, line, toggleMove } from './move-editor.js';
import { tr, language } from './locale.js';

const $=id=>document.getElementById(id);
const t=(en,ru)=>language==='ru'?ru:en;
const baseNames={p:'Pawn',n:'Knight',b:'Bishop',r:'Rook',q:'Queen',k:'King'};
const ruNames={p:'Пешка',n:'Конь',b:'Слон',r:'Ладья',q:'Ферзь',k:'Король'};
const name=id=>id==='erase'?t('Erase','Ластик'):pieceName(id,language)||t(baseNames[id],ruNames[id]);
const clone=x=>JSON.parse(JSON.stringify(x));
const square=i=>'abcdefgh'[i%8]+(8-(i>>3));
const color=i=>((i>>3)+i%8)%2?'dark':'light';
const dirs=['↖','↑','↗','←','','→','↙','↓','↘'];
const arrow=(f,x)=>dirs[4-3*Math.sign(f)+Math.sign(x)];
function btn(text,fn){
 const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b;
}
function describe([f,x,slide]){
 if(slide)return arrow(f,x)+' '+t('until blocked','до препятствия');
 const steps=[];
 if(f)steps.push(Math.abs(f)+' '+(f>0?t('forward','вперёд'):t('back','назад')));
 if(x)steps.push(Math.abs(x)+' '+(x>0?t('right','вправо'):t('left','влево')));
 return steps.join(', ');
}
const defaults={
 a:t('Bishop and knight','Слон и конь'),
 c:t('Rook and knight','Ладья и конь'),
 d:t('Rook plus one square diagonally','Ладья и шаг по диагонали'),
 g:t('Bishop plus one square straight','Слон и шаг по прямой'),
 h:t('Jumps three squares by two','Прыжок на три клетки и две вбок'),
 j:t('Knight plus one square diagonally','Конь и шаг по диагонали'),
 l:t('King plus two-square jumps straight','Король и прыжок на две клетки по прямой'),
 s:t('One square straight','Шаг по прямой'),
 u:t('Knight plus three-by-one jumps','Конь и прыжок на три клетки и одну вбок'),
 v:t('Forward, diagonally forward or back one or two','Шаг вперёд или по диагонали вперёд, назад на одну или две клетки')
};
function summary(id,rules){
 if(!rules.length)return t('No moves yet','Ходов пока нет');
 const same=other=>other && rules.length===other.length && rules.every(v=>other.some(w=>w.join()===v.join()));
 if(same(MOD_PIECES[id]?.moves))return defaults[id];
 const preset=Object.keys(standardMoves).find(key=>same(standardMoves[key]));
 if(preset)return t('Moves like a ','Ходит как ')+name(preset).toLowerCase();
 return t('Custom moves','Свои ходы');
}

export function createVariantUI(chessPiece,submit,accept){
 let config,brush,editing=false,offer=null,draft=null,mode,anchor,previousMode;
 let layouts=[],history=[];
 const editor=$('variant-editor'),warning=$('variant-offer'),title=$('variant-editor-title');
 const moves=$('variant-moves'),board=$('variant-board'),error=$('variant-error');
 const feedback=message=>{$('rule-feedback').textContent=message};
 const resetNotice=()=>{error.textContent='';feedback('')};
 const picker=$('rule-picker');
 picker.onclick=()=>{
   const choices=$(draft?'move-presets':'variant-palette');
   choices.scrollIntoView({block:'center'});
   choices.firstElementChild.focus({preventScroll:true});
 };
 const returnToBoard=()=>{
   if(matchMedia('(max-width:760px)').matches)focusTop();
 };
 const focusTop=()=>{
   title.focus?.({preventScroll:true});
   if(matchMedia('(max-width:760px)').matches)editor.scrollIntoView?.({block:'start'});
   else window.scrollTo(0,0);
 };
 function redrawBoard(el,variant,interactive){
   const {board:pieces}=variantPosition(variant);
   const squares=pieces.map((p,i)=>{
     const b=interactive?btn('',()=>place(i)):document.createElement('div');
     b.className='square '+color(i)+(interactive&&i>=40?' variant-editable':'');
     if(interactive)b.disabled=i<40;
     b.setAttribute('aria-label',square(i)+(p?' '+name(p.toLowerCase()):''));
     if(p)b.append(chessPiece(p.toLowerCase(),p===p.toUpperCase()?'w':'b'));
     return b;
   });
   el.replaceChildren(...squares);
 }
 function record(stack,value){
   stack.push(value);if(stack.length>60)stack.shift();
 }
 function replaceLayout(layout){
   record(layouts,config.layout);
   config.layout=layout;drawSetup();
 }
 function place(i){
   if(i<40)return;
   const next=config.layout.slice(),target=i-40;
   if(brush==='k'&&next.includes('k'))next[next.indexOf('k')]=null;
   next[target]=brush==='erase'?null:brush;
   if(next.join('|')===config.layout.join('|'))return;
   replaceLayout(next);stampPair(board,i);
   feedback(brush==='erase'?t('Removed on both sides','Удалено у обеих сторон'):
     name(brush)+' · '+square(i)+' / '+square((7-(i>>3))*8+i%8));
 }
 function tile(id,fn){
   const button=btn('',fn);
   button.title=name(id);button.setAttribute('aria-label',name(id));
   if(id!=='erase')button.append(chessPiece(id,'w'));
   const label=document.createElement('span');label.textContent=name(id);
   button.append(label);return button;
 }
 function select(id){
   brush=id;resetNotice();
   for(const group of ['variant-palette','standard-palette']){
     for(const button of $(group).children)button.setAttribute('aria-pressed',String(button.dataset.piece===brush));
   }
   const custom=!!MOD_PIECES[brush];
   $('edit-piece').hidden=!custom;
   const info=document.createElement('div'),heading=document.createElement('strong');
   heading.textContent=name(brush);info.append(heading);
   if(custom){
     const label=document.createElement('small');label.textContent=summary(brush,config.rules[brush]);info.append(label);
   }
   $('variant-selected').replaceChildren(...(brush==='erase'?[]:[chessPiece(brush,'w')]),info);
   $('placement-hint').textContent=brush==='erase'
    ?t('Tap a piece in the bottom three rows to remove it.','Нажми на фигуру в нижних трёх рядах, чтобы её убрать.')
    :t('Tap a square in the bottom three rows to place this piece.','Нажми на клетку в нижних трёх рядах, чтобы поставить эту фигуру.');
 }
 function palette(container,ids){
   $(container).replaceChildren(...ids.map(id=>{
     const b=tile(id,()=>{select(id);returnToBoard()});b.dataset.piece=id;return b;
   }));
 }
 function drawSetup(){
   resetNotice();redrawBoard(board,config,true);
   $('layout-undo').disabled=!layouts.length;
   if(config.layout.some(id=>id&&!baseNames[id]&&!MOD_PIECES[id]))
     error.textContent=t('Replace retired pieces before saving. Your existing room stays unchanged until then.','Замени старые фигуры перед сохранением. До этого комната сохранит прежние правила.');
 }
 function setup(){
   draft=null;$('movement-editor').hidden=true;$('variant-setup').hidden=false;
   $('variant-save').hidden=false;$('moves-done').hidden=true;
   title.textContent=t('Starting position','Расстановка фигур');
   picker.textContent=t('Choose piece','Выбрать фигуру');
   select(brush);drawSetup();focusTop();
 }
 function open(variant=null,existing=false){
   dismiss();config=defaultVariant();
   if(variant){
     config.layout=variant.layout.slice();
     for(const id of MOD_IDS)if(variant.rules[id])config.rules[id]=clone(variant.rules[id]);
   }
   editing=existing;layouts=[];brush=config.layout.find(id=>MOD_PIECES[id])||'d';
   editor.hidden=false;
   $('variant-save').textContent=editing?t('Save rules','Сохранить правила'):t('Create room','Создать комнату');
   palette('variant-palette',MOD_IDS);palette('standard-palette',[...'pnbrqk','erase']);
   setup();
 }
 function close(){editor.hidden=true;draft=null;resetNotice()}
 function startMoves(){
   if(!MOD_PIECES[brush])return;
   draft=clone(config.rules[brush]);history=[];anchor=35;mode='jump';previousMode='jump';
   $('movement-editor').hidden=false;$('variant-setup').hidden=true;
   $('variant-save').hidden=true;$('moves-done').hidden=false;
   title.textContent=t('Edit moves · ','Ходы · ')+name(brush);
   picker.textContent=t('Move presets','Готовые ходы');
   $('move-details').open=false;
   $('move-presets').replaceChildren(...['n','b','r','q','k'].map(id=>tile(id,()=>{
     apply(clone(standardMoves[id]),t('Copied moves from ','Скопированы ходы фигуры «')+name(id)+(language==='ru'?'»':''));
     changeMode(['b','r','q'].includes(id)?'line':'jump');returnToBoard();
   })));
   resetNotice();drawMoves();focusTop();
 }
 function apply(next,message){
   record(history,draft);draft=next;
   error.textContent='';feedback(message);drawMoves();
 }
 function changeMode(next){
   if(mode!=='anchor')previousMode=mode;
   mode=next;error.textContent='';drawMoves();
 }
 function onSquare(i){
   resetNotice();
   if(mode==='anchor'){
     anchor=i;changeMode(previousMode);return;
   }
   if(i===anchor)return;
   if(mode==='test'){
     if(!preview(draft,anchor).has(i)){
       feedback(t('Choose a marked square.','Выбери отмеченную клетку.'));return;
     }
     const from=anchor;anchor=i;drawMoves();
     const pieces=Array(64).fill(null);pieces[from]=brush.toUpperCase();
     animateMove(moves,{board:pieces},{from,to:i},chessPiece);
     feedback(square(from)+' → '+square(i));return;
   }
   const change=toggleMove(draft,anchor,i,mode==='line');
   if(change.error){
     feedback(change.error==='limit'?t('Limit reached. Remove a move first.','Достигнут лимит. Сначала убери один ход.'):
       t('Choose a straight or diagonal direction.','Выбери клетку по прямой или диагонали.'));return;
   }
   const result=change.action==='removed'?t('Removed','Ход удалён'):change.action==='replaced'?t('Move type changed','Тип хода изменён'):t('Added','Ход добавлен');
   apply(change.rules,result+' · '+square(anchor)+' → '+square(i));
   moves.children[i].classList.add('vector-edited');
 }
 function drawMoves(){
   const guide={
    jump:t('Tap where the piece can land. It can jump over other pieces. Tap the dot again to remove the move.','Нажми на клетку для прыжка через фигуры. Нажми на точку, чтобы убрать ход.'),
    line:t('Tap a direction to slide up to the first piece, like a rook or bishop. Tap a ring to remove that direction.','Выбери прямую или диагональ до первой преграды. Нажми на кольцо, чтобы убрать направление.'),
    test:t('Try moving to a marked square. This won’t change your rules or setup.','Походи по отмеченным клеткам. Правила и расстановка останутся прежними.'),
    anchor:t('Tap anywhere to move the example piece. Start near an edge to set longer jumps.','Поставь пробную фигуру на любую клетку. С края доски можно задать дальние прыжки.')
   };
   $('move-guide').textContent=guide[mode];
   for(const id of ['line','jump','test'])$('mode-'+id).setAttribute('aria-pressed',String(mode===id));
   $('move-anchor').setAttribute('aria-pressed',String(mode==='anchor'));
   $('moves-undo').disabled=!history.length;
   $('variant-clear-moves').disabled=!draft.length;
   const targets=preview(draft,anchor);
   moves.replaceChildren(...Array.from({length:64},(_,i)=>{
     const b=btn('',()=>onSquare(i)),dest=targets.get(i);
     const origin=i===anchor;
     b.className='square '+color(i);
     if(origin){
       b.classList.add('origin');b.append(chessPiece(brush,'w'));
     }else if(dest){
       if(dest.jump)b.classList.add('jump');
       if(dest.slide)b.classList.add('slide');
     }
     if(mode==='line'&&!origin&&!line(anchor,i))b.classList.add('off-line');
     b.setAttribute('aria-label',square(i)+(origin?' '+name(brush):'')+
       (dest?.jump?t(' jump',' прыжок'):'')+(dest?.slide?t(' slide',' по линии'):''));
     b.disabled=mode!=='anchor'&&origin;
     return b;
   }));
   $('move-summary').textContent=summary(brush,draft)+' · '+t('Destinations here: ','Доступно клеток отсюда: ')+targets.size;
   $('move-list').replaceChildren(...draft.map((v,i)=>{
     const b=btn(describe(v)+' ×',()=>apply(draft.filter((_,j)=>i!==j),t('Move removed','Ход удалён')));
     b.setAttribute('aria-label',t('Remove ','Убрать ')+describe(v));
     return b;
   }));
 }
 function renderRules(el,variant){
   if(!variant){el.replaceChildren();return;}
   const ids=[...new Set(variant.layout.filter(id=>id&&variant.rules[id]))];
   const rows=ids.map(id=>{
     const row=document.createElement('details');row.className='variant-rule-row';
     const label=document.createElement('summary');label.append(chessPiece(id,'w'),name(id)+' · '+summary(id,variant.rules[id]));
     const moves=document.createElement('p');moves.textContent=variant.rules[id].map(describe).join(' · ');
     row.append(label,moves);return row;
   });
   if(!rows.length){const p=document.createElement('p');p.textContent=t('Only standard pieces in this setup.','В этой позиции только стандартные фигуры.');rows.push(p)}
   el.replaceChildren(...rows);
 }
 function showOffer(next){
   offer=next;close();warning.hidden=!next;if(!next)return;
   $('variant-offer-host').textContent=t('Room ','Комната ')+next.code+' · '+next.host;
   redrawBoard($('variant-offer-board'),next.variant,false);renderRules($('variant-offer-rules'),next.variant);
   window.scrollTo(0,0);
 }
 function dismiss(){offer=null;warning.hidden=true}
 $('edit-piece').onclick=startMoves;
 for(const id of ['jump','line','test'])$('mode-'+id).onclick=()=>{resetNotice();changeMode(id)};
 $('move-anchor').onclick=()=>{resetNotice();changeMode(mode==='anchor'?previousMode:'anchor')};
 $('center-anchor').onclick=()=>{resetNotice();anchor=35;changeMode(mode==='anchor'?previousMode:mode)};
 $('layout-undo').onclick=()=>{if(layouts.length){config.layout=layouts.pop();drawSetup()}};
 $('variant-reset').onclick=()=>replaceLayout(defaultVariant().layout);
 $('variant-clear').onclick=()=>replaceLayout(Array(24).fill(null));
 $('variant-default-moves').onclick=()=>apply(defaultVariant().rules[brush],t('Default moves restored','Исходные ходы восстановлены'));
 $('variant-clear-moves').onclick=()=>{apply([],t('Select new moves on the board.','Теперь задай ходы на доске.'));changeMode('jump')};
 $('moves-undo').onclick=()=>{if(history.length){draft=history.pop();resetNotice();drawMoves()}};
 $('moves-done').onclick=()=>{
   if(!draft.length){resetNotice();error.textContent=t('Add a move or choose a preset.','Добавь хотя бы один ход или выбери готовый набор.');return}
   config.rules[brush]=draft;setup();
   feedback(config.layout.includes(brush)
     ?t('Moves saved for both sides.','Ходы сохранены для обеих сторон.')
     :t('Moves saved. Place the piece on the board.','Ходы сохранены. Поставь фигуру на доску.'));
 };
 $('variant-close').onclick=()=>{if(draft)setup();else close()};
 $('variant-save').onclick=()=>{
   if(draft)return;
   resetNotice();
   if(config.layout.some(id=>id&&!baseNames[id]&&!MOD_PIECES[id])){
     error.textContent=t('Replace retired pieces before saving.','Убери или замени снятые с выбора фигуры.');return;
   }
   try{const data=normalizeVariant(config);resetNotice();submit(data,editing)}
   catch(e){error.textContent=tr(e.message)}
 };
 $('variant-accept').onclick=()=>{if(offer)accept(offer)};
 $('variant-decline').onclick=dismiss;
 return {open,close,showOffer,dismiss,renderRules,hasOffer:()=>!!offer};
}

