import {openingLines} from '../frontend/public/openings.js';

const book=new Map(openingLines.map(line=>line.split('|')));
const depth=Math.max(...[...book.keys()].map(line=>line.split(' ').length));
function record(table,title,won){
  const entry=table.get(title)??{title,games:0,wins:0};
  entry.games++;
  if(won)entry.wins++;
  table.set(title,entry);
}
function details(group,game,side){
  if(!Array.isArray(game.moves))return;
  const won=game.result.winner===side;
  const first=side==='w'?0:1;
  let opening,gambit,line='',turns=0;
  for(let i=0;i<game.moves.length;i++){
    const move=game.moves[i];
    if(typeof move!=='string')continue;
    if(i<depth){
      line+=(i?' ':'')+move.replace(/[+#]$/,'');
      const title=book.get(line);
      if(title){
        opening=title;
        // Count the offer, not the opponent accepting or declining it.
        if(i%2===first&&/гамбит|gambit/i.test(title)&&!/^([Пп]ринятый|[Оо]тказанный) /.test(title))gambit=title;
      }
    }
    if(i%2!==first)continue;
    turns++;
    if(/[+#]$/.test(move))group.checks++;
    if(move.startsWith('O-O'))group.castles++;
    if(move.includes('='))group.promotions++;
    const target=move.match(/x([a-h])([1-8])/);
    if(!target)continue;
    const square=(8-Number(target[2]))*8+target[1].charCodeAt(0)-97;
    // Position keys start with the 64 squares BEFORE this half-move.
    const before=game.keys?.[i];
    let victim=typeof before==='string'?before[square]?.toLowerCase():null;
    if(victim==='.'&&/^[a-h]x/.test(move)){victim='p';group.enPassant++}
    if(victim&&'pnbrq'.includes(victim))group.captures[victim]++;
    else group.unknown++;
    group.taken++;
  }
  group.history++;
  group.turns+=turns;
  group.longest=Math.max(group.longest,turns);
  if(opening)record(group.openings,opening,won);
  if(gambit)record(group.gambits,gambit,won);
}
function top(table,n){
  return [...table.values()].sort((a,b)=>b.games-a.games||a.title.localeCompare(b.title,'ru')).slice(0,n);
}

function empty(){
  return {history:0,turns:0,longest:0,checks:0,castles:0,promotions:0,enPassant:0,taken:0,unknown:0,
    captures:{p:0,n:0,b:0,r:0,q:0},openings:new Map(),gambits:new Map(),games:0,wins:0,draws:0,losses:0,mates:0,brilliant:0,blunders:0,
    annotated:0,qualitySum:0,qualityCount:0};
}

// Aggregate only the signed-in player's side. Older rooms may lack analysis.
export function summarize(rows,name,current){
  const stats={all:empty(),w:empty(),b:empty(),peak:Math.max(current,400)};
  for(const row of rows){
    const g=JSON.parse(row.data);
    if(!g.w||!g.b||g.variant||!g.result)continue;
    const side=g.w===name?'w':g.b===name?'b':null;
    if(!side)continue;
    const {winner,kind,quality,eloChange}=g.result;
    if(kind!=='draw'&&!['w','b'].includes(winner))continue;
    const group=stats[side],rating=g.ratings?.[side],q=quality?.[side];
    if(Number.isInteger(rating))stats.peak=Math.max(stats.peak,rating,rating-(eloChange?.[side]??0));
    details(group,g,side);
    group.games++;
    if(kind==='draw')group.draws++;
    else if(winner===side){
      group.wins++;
      if(kind==='mate')group.mates++;
    }else group.losses++;
    if(Number.isFinite(q)){group.qualityCount++;group.qualitySum+=q}
    for(let i=side==='w'?0:1;i<(g.grades?.length??0);i+=2){
      const grade=g.grades[i];
      if(!grade)continue;
      group.annotated++;
      if(grade==='brilliant')group.brilliant++;
      if(grade==='blunder')group.blunders++;
    }
  }
  for(const field of Object.keys(stats.all)){
    if(typeof stats.all[field]==='number')stats.all[field]=stats.w[field]+stats.b[field];
  }
  stats.all.longest=Math.max(stats.w.longest,stats.b.longest);
  for(const piece of 'pnbrq')stats.all.captures[piece]=stats.w.captures[piece]+stats.b.captures[piece];
  for(const key of ['openings','gambits']){
    for(const side of ['w','b'])for(const entry of stats[side][key].values()){
      const total=stats.all[key].get(entry.title)??{title:entry.title,games:0,wins:0};
      total.games+=entry.games;
      total.wins+=entry.wins;
      stats.all[key].set(entry.title,total);
    }
  }
  for(const group of [stats.all,stats.w,stats.b]){
    group.quality=group.qualityCount?Math.round(group.qualitySum/group.qualityCount):null;
    group.openings=top(group.openings,3);
    group.gambit=top(group.gambits,1)[0]??null;
    delete group.gambits;
    delete group.qualitySum;
  }
  return stats;
}
