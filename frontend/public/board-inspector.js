import { gradeLabel } from './move-grades.js';
import { pieceName } from './variants.js';

const standard={
  k:['король','king'],q:['ферзь','queen'],r:['ладья','rook'],
  b:['слон','bishop'],n:['конь','knight'],p:['пешка','pawn']
};

export function describeSquare(E,pos,i,lang,move=null){
  if(!pos||i<0||i>63)return null;
  const ru=lang==='ru',p=pos.board[i];
  const type=p?.toLowerCase(),side=p?E.color(p):null;
  const name=p?(standard[type]?.[ru?0:1]||pieceName(type,lang)||type):'';
  const heading=E.square(i)+' · '+(p?
    (ru?(side==='w'?'Белые: ':'Чёрные: '):(side==='w'?'White ':'Black '))+name:
    (ru?'Пустая клетка':'Empty square'));
  return {heading,detail:move?[move.san,gradeLabel(move.grade,lang)].filter(Boolean).join(' · '):'',
    comment:move?.comment||''};
}

export function squareFromPoint(rect,x,y){
  if(!rect.width||!rect.height)return -1;
  const c=Math.floor((x-rect.left)*8/rect.width),r=Math.floor((y-rect.top)*8/rect.height);
  return c>=0&&c<8&&r>=0&&r<8?r*8+c:-1;
}

export function createBoardInspector(board,{host=board,describe,intercept=()=>false}){
  const card=document.createElement('div'),heading=document.createElement('strong'),
    detail=document.createElement('span'),comment=document.createElement('p');
  card.className='board-inspector';
  card.hidden=true;
  card.setAttribute('role','status');
  card.setAttribute('aria-live','polite');
  card.append(heading,detail,comment);
  document.body.append(card);
  const close=()=>{card.hidden=true};
  document.addEventListener('pointerdown',close);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  window.addEventListener('resize',close);
  window.addEventListener('scroll',close,true);
  new MutationObserver(close).observe(board,{childList:true});
  host.addEventListener('contextmenu',e=>{
    e.preventDefault();
    close();
    if(intercept(e))return;
    const rect=board.getBoundingClientRect();
    let x=e.clientX,y=e.clientY,i=squareFromPoint(rect,x,y);
    // Keyboard context-menu requests use the focused cell.
    if(i<0){
      const cell=e.target.closest?.('.square');
      if(!cell||cell.parentElement!==board||!rect.width)return;
      i=Array.prototype.indexOf.call(board.children,cell);
      const bounds=cell.getBoundingClientRect();
      x=bounds.left+bounds.width/2;y=bounds.top+bounds.height/2;
    }
    const info=describe(i);
    if(!info)return;
    heading.textContent=info.heading;
    detail.textContent=info.detail;detail.hidden=!info.detail;
    comment.textContent=info.comment;comment.hidden=!info.comment;
    card.hidden=false;
    const size=card.getBoundingClientRect();
    card.style.left=Math.max(8,Math.min(x+12,window.innerWidth-size.width-8))+'px';
    card.style.top=Math.max(8,Math.min(y+12,window.innerHeight-size.height-8))+'px';
  });
  return {close};
}
