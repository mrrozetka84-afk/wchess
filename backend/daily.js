import { createHash } from 'node:crypto';
import { ChessEngine } from '../frontend/public/engine.js';

const E=ChessEngine();
const singles=[[0,14,10],[7,12,13],[0,26,10],[0,38,10],[0,46,10],[0,58,10]];
const doubles=[[7,8,13],[7,8,29],[7,9,12],[7,9,20],[7,9,28],[56,9,33],[7,10,31],[63,10,37],[63,10,45],[0,11,25],[7,11,30],[56,11,43],[63,11,44],[0,12,24],[7,12,29],[56,12,34],[63,12,39],[56,12,42]];
const dayLength=86400000;

export function dailyTasks(now=Date.now()){
  const day=Math.floor(now/dayLength);
  const tasks=[10,15,25,30,40].map((reward,id)=>{
    const mate=id<2?1:2;
    const pool=mate===1?singles:doubles;
    const index=mate===1?day*2+id:day*3+id-2;
    const board=Array(64).fill(null);
    const [king,queen,whiteKing]=pool[index%pool.length];
    board[king]='k';board[queen]='Q';board[whiteKing]='K';
    return {id,reward,mate,position:{board,turn:'w',rights:'',ep:-1,half:0,full:1}};
  });
  return {day,resetsAt:(day+1)*dayLength,tasks};
}

export function dailyRewardKey(salt,day,id){
  return 'daily:'+createHash('sha256').update(JSON.stringify([salt,day,id])).digest('hex');
}

const mate=position=>E.check(position)&&!E.legal(position).length;

export function solveTask(task,line){
  if(!Array.isArray(line)||line.length<1||line.length>task.mate)return null;
  let position=task.position;
  for(const [index,move] of line.entries()){
    const played=E.legal(position).find(m=>m.from===move?.from&&m.to===move?.to);
    if(!played)return null;
    position=E.make(position,played);
    if(task.mate===1||index===1)return mate(position)?{solved:true,position}:null;
    const replies=E.legal(position).map(reply=>E.make(position,reply));
    // A first move is accepted only if every legal reply still allows mate.
    if(!replies.length||!replies.every(reply=>E.legal(reply).some(next=>mate(E.make(reply,next)))))return null;
    position=replies[0];
  }
  return {solved:false,position};
}
