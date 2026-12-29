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

export function classifyMove(score,best,count,brilliant=false){
  if(score===100000)return 'mate';
  if(count===1)return 'forced';
  if(brilliant)return 'brilliant';
  const loss=best-score;
  if(loss===0)return 'best';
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
  let worst=Infinity;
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
    worst=Math.min(worst,score);
    // Only the played move needs an exact score once this line cannot beat best.
    if(!annotation&&worst<=best)break;
  }
  return worst;
}

export function assessMove(E,pos,legal,played){
  const annotation={};
  let best=-Infinity,actual;
  for(const move of legal){
    const current=move.from===played.from&&move.to===played.to&&move.promo===played.promo;
    const value=evaluateMove(E,pos,move,current?annotation:null,best);
    best=Math.max(best,value);
    if(current)actual=value;
  }
  return {loss:best-actual,grade:classifyMove(actual,best,legal.length,annotation.brilliant)};
}

const badges={
  brilliant:['Бриллиант','Brilliant','#007e80','M3 9 7 4h10l4 5-9 11Z M3 9h18 M8 9l4-5 4 5-4 11Z'],
  best:['Лучший ход','Best move','#397e42','M12 3l2.7 5.7 6.3.8-4.6 4.4 1.1 6.2-5.5-3-5.5 3 1.1-6.2L3 9.5l6.3-.8Z'],
  good:['Хороший ход','Good move','#508154','M5 12l5 5 9-10'],
  inaccuracy:['Неточность','Inaccuracy','#a87009','M6 5v8m0 5v.1 M11 8c0-5 8-5 8 0 0 3-4 3-4 6m0 4v.1'],
  mistake:['Ошибка','Mistake','#c25216','M7 8c0-6 10-6 10 0 0 4-5 3-5 7m0 4v.1'],
  blunder:['Зевок','Blunder','#be3047','M3 8c0-5 7-5 7 0 0 3-3.5 3-3.5 6m0 4v.1 M14 8c0-5 7-5 7 0 0 3-3.5 3-3.5 6m0 4v.1'],
  forced:['Единственный ход','Only move','#526280','M5 5v8h14m-5-5 5 5-5 5'],
  mate:['Мат','Checkmate','#6443ab','M4 17 2 7l6 5 4-8 4 8 6-5-2 10Zm1 3h14']
};

export function attachGrade(el,grade,lang){
  if(!Object.hasOwn(badges,grade))return;
  const [ru,en,color,d]=badges[grade],label=lang==='ru'?ru:en;
  const badge=document.createElement('span');
  badge.className='move-grade grade-'+grade;
  badge.style.backgroundColor=color;
  badge.setAttribute('aria-hidden','true');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','grade-icon');
  svg.setAttribute('viewBox','0 0 24 24');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',d);
  path.setAttribute('stroke-width',grade==='brilliant'?'1.7':grade==='good'?'3.5':'2.5');
  if(grade==='best')path.setAttribute('fill','currentColor');
  svg.append(path);badge.append(svg);el.append(badge);
  el.title=label;
  el.setAttribute('aria-label',(el.getAttribute('aria-label')||el.textContent)+' · '+label);
}
