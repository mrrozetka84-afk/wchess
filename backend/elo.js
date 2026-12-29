import { assessMove } from '../frontend/public/move-grades.js';
export const initialElo=400;
const limit=25;

// Called once per accepted server move, never using a client-provided score.
export function recordMove(E,game,legal,played){
  if(game.variant)return;
  const pos=game.pos;
  const {loss,grade}=assessMove(E,pos,legal,played,game.moves);
  game.grades??=[];
  game.grades[game.moves?.length??0]=grade;
  if(legal.length<2)return;
  const stats=game.performance??={};
  const side=stats[pos.turn]??={sum:0,count:0,blunders:0};
  // Ignore tiny positional differences. Large mistakes count more heavily.
  side.sum+=Math.exp(-Math.max(0,loss-20)/125);
  side.count++;
  if(loss>=250)side.blunders++;
}

export function quality(stats){
  if(!stats?.count)return null;
  return Math.round(100*Math.max(0,(stats.sum-0.65*stats.blunders)/stats.count));
}

export function eloChange(white,black,winner,performance={},kind,plies=Infinity){
  const expected=1/(1+10**((black-white)/400));
  if(!winner){
    const raw=32*(0.5-expected);
    const w=Math.min(black,Math.max(-white,Math.sign(raw)*Math.round(Math.abs(raw))))||0;
    return {w,b:w===0?0:-w};
  }
  function change(side,rating,chance){
    const won=winner===side;
    const q=(quality(performance[side])??50)/100;
    // A player's quality affects only their own adjustment. Upsets earn more.
    const impact=won?2+16*q+8*(1-chance)+(kind==='mate'?2:0):2+16*(1-q)+8*chance;
    // Avoid large rewards for conceding before a game has really started.
    const cap=kind==='resign'&&plies<4?Math.max(1,plies*2):limit;
    const points=Math.min(cap,Math.round(impact));
    return won?points:-Math.min(rating,points)||0;
  }
  return {w:change('w',white,expected),b:change('b',black,1-expected)};
}
