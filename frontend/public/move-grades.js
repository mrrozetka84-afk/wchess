import { isBookMove } from './openings.js';
// Wchess annotations. Only call a sacrifice brilliant if the offered
// piece can actually be taken and every legal reply allows mate in one.
export function checkingMateLine(E,pos,m,next,replies){
  if(!replies.length||!E.check(next))return null;
  let sample;
  for(const reply of replies){
    const p=E.make(next,reply);
    if(p.half>=150||E.insufficient(p))return null;
    const continuation=E.legal(p).find(finish=>{
      const end=E.make(p,finish);
      return E.check(end)&&!E.legal(end).length;
    });
    if(!continuation)return null;
    if(!sample||reply.to===m.to)sample={reply,continuation};
  }
  const piece=pos.board[m.from].toLowerCase();
  const taken=pos.board[m.to]?.toLowerCase();
  const brilliant=sample.reply.to===m.to&&'nbrq'.includes(piece)&&E.values[piece]>(E.values[taken]||0);
  return {...sample,brilliant};
}

export function classifyMove(score,best,count,{brilliant=false,second=Infinity,book=false,tricky=false}={}){
  if(score===100000)return 'mate';
  if(count===1)return 'forced';
  if(brilliant)return 'brilliant';
  const loss=best-score;
  if(score<=-99000&&best>-99000)return 'blunder';
  // A missed win should be distinct from giving away an equal position.
  if((best>=99000&&score>=-150&&score<99000)||(best>=180&&score>=-80&&score<80&&loss>=150))return 'miss';
  if(book&&loss<45&&score>=-90)return 'book';
  if(loss===0)return best-second>=150&&score>=-150?'great':'best';
  if(tricky&&loss<45&&score>=-80)return 'tricky';
  if(loss<19)return 'excellent';
  if(loss<45)return 'good';
  if(loss<110)return 'inaccuracy';
  if(loss<250)return 'mistake';
  return 'blunder';
}

// Fast two-ply estimate from the mover's perspective. Extend exchanges
// through one legal recapture. Do not equate every capture with a free piece.
function evaluateMove(E,pos,m,annotation,best){
  const next=E.make(pos,m), replies=E.legal(next);
  if(!replies.length)return E.check(next)?100000:0;
  if(E.insufficient(next)||next.half>=150)return 0;
  const line=checkingMateLine(E,pos,m,next,replies);
  if(line){
    if(annotation)annotation.brilliant=line.brilliant;
    return 99997;
  }
  let worst=Infinity,highest=-Infinity;
  for(const reply of replies){
    const after=E.make(next,reply);
    const capture=reply.ep||next.board[reply.to];
    let score=E.evaluate(after);
    if(capture||E.check(after)){
      const responses=E.legal(after);
      if(!responses.length){
        if(E.check(after))return -100000;
        score=0;
      }else if(E.insufficient(after)||after.half>=150)score=0;
      else if(capture){
        for(const back of responses){
          if(back.to!==reply.to)continue;
          const end=E.make(after,back);
          score=Math.max(score,E.insufficient(end)?0:-E.evaluate(end));
        }
      }
    }else if(after.half>=150)score=0;
    worst=Math.min(worst,score);highest=Math.max(highest,score);
    // Only the played move needs an exact score once this line cannot beat best.
    if(!annotation&&worst<=best)break;
  }
  if(annotation)annotation.tricky=replies.length>=2&&E.check(next)&&highest-worst>=200;
  return worst;
}

export function assessMove(E,pos,legal,played,history){
  const annotation={};
  let best=-Infinity,second=-Infinity,actual;
  for(const move of legal){
    const current=move.from===played.from&&move.to===played.to&&move.promo===played.promo;
    const value=evaluateMove(E,pos,move,current?annotation:null,best);
    if(value>best){second=best;best=value}
    else second=Math.max(second,value);
    if(current)actual=value;
  }
  return {loss:best-actual,grade:classifyMove(actual,best,legal.length,{...annotation,second,book:isBookMove(history,E.notation(pos,played,legal))})};
}

const badges={
  brilliant:['Бриллиант','Brilliant','#007e80','!!'],
  great:['Сильный ход','Great','#3465a9','!'],
  tricky:['Хитрый ход','Tricky','#7157a3','!?'],
  best:['Лучший ход','Best','#397e42','★'],
  excellent:['Отличный ход','Excellent','#417b58',null,'M8 11V5l3-3 2 1v6h6l2 2-2 9H8z M3 11h5v9H3z'],
  good:['Хороший ход','Good','#527554','✓'],
  book:['Дебютный ход','Book','#795f45',null,'M12 5Q8 2 3 4v15q5-2 9 1 4-3 9-1V4q-5-2-9 1zm0 0v15'],
  inaccuracy:['Неточность','Inaccuracy','#a87009','?!'],
  mistake:['Ошибка','Mistake','#c25216','?'],
  miss:['Упущенная возможность','Miss','#986044','×'],
  blunder:['Зевок','Blunder','#be3047','??'],
  forced:['Единственный ход','Only move','#526280','1'],
  mate:['Мат','Checkmate','#6443ab',null,'M4 17 2 7l6 5 4-8 4 8 6-5-2 10Zm1 3h14']
};

export function gradeLabel(grade,lang){
  return Object.hasOwn(badges,grade)?badges[grade][lang==='ru'?0:1]:'';
}

export function attachGrade(el,grade,lang){
  if(!Object.hasOwn(badges,grade))return;
  const [,,color,symbol,d]=badges[grade],label=gradeLabel(grade,lang);
  const badge=document.createElement('span');
  badge.className='move-grade grade-'+grade;
  badge.style.backgroundColor=color;
  badge.setAttribute('aria-hidden','true');
  if(symbol){
    // CSS generated glyphs keep the SAN itself intact for copy/replay.
    badge.dataset.symbol=symbol;
  }else{
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','grade-icon');
    svg.setAttribute('viewBox','0 0 24 24');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',d);
    path.setAttribute('stroke-width','2.3');
    svg.append(path);badge.append(svg);
  }
  el.append(badge);
  el.title=label;
  el.setAttribute('aria-label',(el.getAttribute('aria-label')||el.textContent)+' · '+label);
}
