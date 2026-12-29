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
  const rawLoss=best-score;
  const loss=score>=600&&best<99000?rawLoss/4:rawLoss;
  if(score<=-99000&&best>-99000)return 'blunder';
  // A missed win should be distinct from giving away an equal position.
  if((best>=99000&&score>=-150&&score<99000)||(best>=180&&score>=-80&&score<150&&loss>=150))return 'miss';
  if(book&&loss<45&&score>=-90)return 'book';
  if(loss===0)return best-second>=150&&score>=-150?'great':'best';
  if(tricky&&score>=-80&&(loss<45||score>=600&&best<99000&&loss<110))return 'tricky';
  if(loss<19)return 'excellent';
  if(loss<45)return 'good';
  if(loss<110)return 'inaccuracy';
  if(loss<250)return 'mistake';
  return 'blunder';
}

// Shared, bounded tactical search for the coach, move labels and player ratings.
// Every completed iteration scores all legal root moves at the same depth.
const rankings=new WeakMap(), MATE=100000;
export function rankMoves(E,pos,legal=E.legal(pos)){
  let cache=rankings.get(E);
  if(!cache){cache=new Map();rankings.set(E,cache)}
  const key=E.key(pos)+' '+pos.half+' '+(pos.mods?JSON.stringify(pos.mods):'');
  if(cache.has(key))return cache.get(key);
  if(!legal.length)return [];
  const sparse=pos.board.filter(Boolean).length<=12;
  const budget=sparse?7000:5000, stop={};
  let nodes=0;
  const capture=(p,m)=>m.ep?'p':p.board[m.to]?.toLowerCase();
  const worth=p=>E.values[p]||0;
  const priority=(p,m)=>10*worth(capture(p,m))- (capture(p,m)?worth(p.board[m.from]?.toLowerCase()):0)+(m.promo?800:0)+(m.castle?30:0);
  function search(p,depth,q,alpha,beta,ply){
    if(++nodes>budget)throw stop;
    const moves=E.legal(p),check=E.check(p);
    if(!moves.length)return {score:check?-MATE+ply-1:0,pv:[]};
    if(E.insufficient(p)||p.half>=150)return {score:0,pv:[]};
    let best=-Infinity,pv=[],choices=moves,lowest=Infinity;
    if(depth<=0){
      const standing=E.evaluate(p);
      if(q<=0)return {score:standing,pv:[]};
      if(!check){
        best=standing;
        if(best>=beta)return {score:best,pv};
        alpha=Math.max(alpha,best);
        choices=moves.filter(m=>capture(p,m)||m.promo);
      }
      // When checked, stand-pat is illegal: search every escape. Otherwise
      // resolve captures/promotions (not just recaptures on one square).
    }
    choices.sort((a,b)=>priority(p,b)-priority(p,a));
    for(const m of choices){
      const child=search(E.make(p,m),Math.max(0,depth-1),depth>0?q:q-1,-beta,-alpha,ply+1);
      const value=-child.score;
      lowest=Math.min(lowest,value);
      if(value>best){best=value;pv=[m,...child.pv]}
      alpha=Math.max(alpha,value);
      if(alpha>=beta)break;
    }
    return {score:best,pv,spread:best-lowest};
  }
  // An inexpensive complete first iteration is always available, even if a
  // crowded board exhausts the deeper node budget.
  let ranked=legal.map(m=>{
    const next=E.make(pos,m),replies=E.legal(next);
    const draw=(!replies.length&&!E.check(next))||E.insufficient(next)||next.half>=150;
    return {m,score:draw?0:!replies.length?MATE:-E.evaluate(next),draw};
  }).sort((a,b)=>b.score-a.score);
  for(const [depth,q] of [[1,2],[2,2],[3,2],...(sparse?[[4,2]]:[])]){
    try{
      const iteration=ranked.map(item=>{
        const found=search(E.make(pos,item.m),depth-1,q,-Infinity,Infinity,1);
        const [reply,continuation,follow]=found.pv;
        return {...item,score:-found.score,reply,continuation,follow,pv:found.pv,depth,
          tricky:E.check(E.make(pos,item.m))&&found.spread>=200};
      }).sort((a,b)=>b.score-a.score);
      ranked=iteration;
    }catch(error){if(error!==stop)throw error;break}
    if(ranked[0].score>=MATE-2&&depth>=3)break;
  }
  // Targeted proof of forcing checking lines through mate in three. A proof
  // is accepted only when EVERY legal defence has a mating continuation.
  let proofNodes=0;
  function prove(p,attacker,left){
    if(++proofNodes>900)return null;
    const moves=E.legal(p),checked=E.check(p);
    if(!moves.length)return checked&&p.turn!==attacker?[]:null;
    if(!left||p.half>=150||E.insufficient(p))return null;
    if(p.turn===attacker){
      let shortest=null;
      for(const m of moves){
        const next=E.make(p,m);
        if(!E.check(next))continue;
        const line=prove(next,attacker,left-1);
        if(line!==null&&(!shortest||line.length+1<shortest.length))shortest=[m,...line];
        if(shortest?.length===1)break;
      }
      return shortest;
    }
    let longest=[];
    for(const m of moves){
      const line=prove(E.make(p,m),attacker,left-1);
      if(line===null)return null;
      if(line.length+1>longest.length)longest=[m,...line];
    }
    return longest;
  }
  for(const item of ranked){
    const next=E.make(pos,item.m);
    if(item.score>=MATE-2||!E.check(next))continue;
    const pv=prove(next,pos.turn,4);
    if(pv!==null&&MATE-pv.length>item.score){
      const [reply,continuation,follow]=pv;
      Object.assign(item,{score:MATE-pv.length,pv,reply,continuation,follow});
    }
  }
  ranked.sort((a,b)=>b.score-a.score);
  // Retain the proven checking sacrifice distinction (not a heuristic).
  for(const item of ranked){
    if(item.score!==MATE-2)continue;
    const next=E.make(pos,item.m),line=checkingMateLine(E,pos,item.m,next,E.legal(next));
    if(line)Object.assign(item,line,{pv:[line.reply,line.continuation]});
  }
  if(cache.size>=40)cache.delete(cache.keys().next().value);
  cache.set(key,ranked);
  return ranked;
}

export function assessMove(E,pos,legal,played,history){
  const ranked=rankMoves(E,pos,legal),best=ranked[0];
  const actual=ranked.find(({m})=>m.from===played.from&&m.to===played.to&&m.promo===played.promo);
  if(!best||!actual)return {loss:0,grade:'good'};
  return {loss:best.score-actual.score,grade:classifyMove(actual.score,best.score,legal.length,{
    brilliant:actual.brilliant,tricky:actual.tricky,second:ranked[1]?.score,book:isBookMove(history,E.notation(pos,played,legal))
  })};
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
