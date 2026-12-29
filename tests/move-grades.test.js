import {test,expect} from 'bun:test';
import {ChessEngine} from '../frontend/public/engine.js';
import {createCoach} from '../frontend/public/coach.js';
import {assessMove,classifyMove} from '../frontend/public/move-grades.js';
import {watchTimeline} from '../frontend/public/spectator.js';
import {recordMove} from '../backend/elo.js';

const E=ChessEngine();
function find(pos,san){
  const legal=E.legal(pos);
  const move=legal.find(m=>E.notation(pos,m,legal)===san);
  if(!move)throw Error('Missing move '+san);
  return {legal,move};
}
function position(pieces){
  const pos=E.initial();
  pos.rights='';pos.board.fill(null);
  for(const [sq,piece] of Object.entries(pieces)){
    pos.board[pos.board.findIndex((_,i)=>E.square(i)===sq)]=piece;
  }
  return pos;
}

test('A checking queen sacrifice needs mate against every reply',()=>{
  const pieces={g1:'K',e1:'R',e6:'Q',g8:'k',f7:'p',g7:'p',h7:'p',a8:'r'};
  const pos=position(pieces),{legal,move}=find(pos,'Qe8+');
  expect(assessMove(E,pos,legal,{...move}).grade).toBe('brilliant');
  const coach=createCoach(E);
  const report=coach.feedback(pos,move,coach.analyse(pos),1600,'ru');
  expect(report.badge).toBe('brilliant');
  expect(report.text).toContain('Rxe8 Rxe8#');
  // Give the king an escape square.
  delete pieces.h7;
  const escape=position(pieces),other=find(escape,'Qe8+');
  expect(assessMove(E,escape,other.legal,other.move).grade==='brilliant').toBe(false);
});

test('Ordinary moves, forced replies and boundaries',()=>{
  expect([0,44,45,109,110,249,250].map(loss=>classifyMove(-loss,0,20)))
    .toEqual(['best','good','inaccuracy','inaccuracy','mistake','mistake','blunder']);
  expect(classifyMove(0,0,1)).toBe('forced');
  expect(classifyMove(100000,100000,1)).toBe('mate');
  const pos=E.initial(),{legal,move}=find(pos,'e4');
  const custom={variant:{},pos,moves:[]};
  recordMove(E,custom,legal,move);
  expect(custom.grades).toBe(undefined);
});

test('A spectator can rewind across incremental grades and a result-only update',()=>{
  const g={pos:E.initial(),moves:[]},line=watchTimeline(E);
  function send(offset){
    expect(line.update({code:'TEST',offset,ply:g.moves.length,pos:g.pos,last:g.last,
      moves:g.moves.slice(offset),grades:g.grades.slice(offset),result:E.outcome(g.pos,[])})).toBe(true);
  }
  for(const san of ['f3','e5','g4','Qh4#']){
    const {legal,move}=find(g.pos,san);
    recordMove(E,g,legal,move);
    g.moves.push(san);g.last=move;g.pos=E.make(g.pos,move);
    send(g.moves.length-1);
    if(san==='g4')line.seek(2);
  }
  expect(line.cursor).toBe(2);
  expect(line.frames[3].grade).toBe('blunder');
  send(4);
  expect(line.frames[4].grade).toBe('mate');
  expect(g.grades.length).toBe(4);
  line.reset();
  send(0);
  expect(line.frames[3].grade).toBe('blunder');
  expect(line.frames[4].grade).toBe('mate');
});
