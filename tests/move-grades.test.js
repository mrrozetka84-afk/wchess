import {test,expect} from 'bun:test';
import {ChessEngine} from '../frontend/public/engine.js';
import {createCoach} from '../frontend/public/coach.js';
import {assessMove,classifyMove,gradeLabel} from '../frontend/public/move-grades.js';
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
  expect([0,1,18,19,44,45,109,110,249,250].map(loss=>classifyMove(-loss,0,20)))
    .toEqual(['best','excellent','excellent','good','good','inaccuracy','inaccuracy','mistake','mistake','blunder']);
  expect(classifyMove(50,50,5,{second:-140})).toBe('great');
  expect(classifyMove(30,40,5,{tricky:true})).toBe('tricky');
  expect(classifyMove(-10,25,5,{book:true})).toBe('book');
  expect(classifyMove(0,200,5)).toBe('miss');
  expect(classifyMove(-400,200,5)).toBe('blunder');
  expect(classifyMove(50,100000,5)).toBe('miss');
  expect(classifyMove(-100000,100000,5)).toBe('blunder');
  expect(gradeLabel('miss','en')).toBe('Miss');
  expect(classifyMove(0,0,1)).toBe('forced');
  expect(classifyMove(100000,100000,1)).toBe('mate');
  const pos=E.initial(),{legal,move}=find(pos,'e4');
  const custom={variant:{},pos,moves:[]};
  recordMove(E,custom,legal,move);
  expect(custom.grades).toBe(undefined);
  expect(assessMove(E,pos,legal,move,[]).grade).toBe('book');
  expect(assessMove(E,pos,legal,move,['a3','a6']).grade==='book').toBe(false);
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

test('Known opening moves, great moves, misses and tricky checks in actual positions',()=>{
  let pos=E.initial(),history=[];
  const coach=createCoach(E);
  for(const san of ['e4','e5','Nf3']){
    const {legal,move}=find(pos,san);
    expect(assessMove(E,pos,legal,move,history).grade).toBe('book');
    expect(coach.feedback(pos,move,coach.analyse(pos),800,'en',history).badge).toBe('book');
    history.push(san);pos=E.make(pos,move);
  }
  pos=E.initial();history='d4 d5 Nh3 Na6 a3 Be6 f4 g5 Qd3 c5 Bd2 Qa5'.split(' ');
  for(const san of history)pos=E.make(pos,find(pos,san).move);
  function confirmGrade(pos,san,grade){
    const {legal,move}=find(pos,san);
    expect(assessMove(E,pos,legal,move,history).grade).toBe(grade);
    expect(coach.feedback(pos,move,coach.analyse(pos),1600,'ru',history).badge).toBe(grade);
  }
  confirmGrade(pos,'Bxa5','great');
  confirmGrade(pos,'fxg5','miss');
  const board=['r.....r.','pk..ppb.','R......p','.pP.....','.B.QN.pP','.P......','..P.nNP.','...K.B.R'].join('').split('').map(x=>x==='.'?null:x);
  confirmGrade({...E.initial(),board,rights:'',full:26},'Rxa7+','tricky');
});

test('Qb1+ skewer wins the queen after every king move',()=>{
  const pos=position({e8:'k',c5:'p',b2:'q',d3:'K',f5:'Q',g5:'P',g7:'R'});
  pos.turn='b';
  const {legal,move}=find(pos,'Qb1+'), coach=createCoach(E);
  const review=coach.feedback(pos,move,coach.analyse(pos),1600,'ru',[]);
  expect(assessMove(E,pos,legal,move,[]).grade).toBe('great');
  expect(review.badge).toBe('great');
  expect(review.text).toContain('Qxf5');
  const next=E.make(pos,move);
  for(const escape of E.legal(next))expect(!!find(E.make(next,escape),'Qxf5').move).toBe(true);
});

test('Forced checking mate in three is not missed by a shallow material score',()=>{
  const pos=position({g8:'k',a7:'r',c7:'p',c6:'q',e6:'p',f6:'r',a5:'p',f5:'p',a4:'b',
    a3:'K',g6:'N',g5:'N',h6:'P',f4:'P',h3:'P',a2:'P',b2:'P',a1:'R',e1:'R'});
  const coach=createCoach(E),lesson=coach.analyse(pos);
  expect(E.notation(pos,lesson.best.m)).toBe('h7+');
  expect(lesson.best.score).toBe(99996);
  const {legal,move}=find(pos,'Ne7+');
  expect(assessMove(E,pos,legal,move,[]).grade).toBe('miss');
});
