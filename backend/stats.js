function empty(){
  return {games:0,wins:0,draws:0,losses:0,mates:0,brilliant:0,blunders:0,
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
  for(const field of Object.keys(stats.all))stats.all[field]=stats.w[field]+stats.b[field];
  for(const group of [stats.all,stats.w,stats.b]){
    group.quality=group.qualityCount?Math.round(group.qualitySum/group.qualityCount):null;
    delete group.qualitySum;
  }
  return stats;
}
