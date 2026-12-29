import {test,expect} from 'bun:test';
import {ChessEngine} from '../frontend/public/engine.js';
import {createCoach} from '../frontend/public/coach.js';

const E=ChessEngine(),coach=createCoach(E);
function find(p,san){
  const legal=E.legal(p);
  return legal.find(m=>E.notation(p,m,legal)===san);
}
function play(line){
  let p=E.initial();
  for(const san of line.split(' '))p=E.make(p,find(p,san));
  return p;
}
test('Both colors get legal lines and matching grades across bot levels',()=>{
  for(const p of [E.initial(),play('e4')]){
    const lesson=coach.analyse(p),worst=lesson.ranked.at(-1);
    expect(lesson.ranked.length).toBe(E.legal(p).length);
    const basic=coach.feedback(p,{...worst.m},lesson,400,'ru');
    const expert=coach.feedback(p,worst.m,lesson,2000,'ru');
    expect(basic.grade).toBe(expert.grade);
    expect(basic.variation).toBe('');
    expect(expert.variation).toContain('Мой вариант');
    expect(expert.text.length+expert.alternative.length).toBeGreaterThan(basic.text.length+basic.alternative.length);
    expect(coach.feedback(p,lesson.best.m,lesson,3200,'en').grade).toContain('My pick');
    const copy={...p,board:[...p.board]};
    expect(coach.analyse(copy).pos).toBe(copy);
  }
});
test('Warn about immediate mate, name the defense, and recognize mate',()=>{
  const pos=play('f3 e5'),move=find(pos,'g4');
  const report=coach.feedback(pos,move,coach.analyse(pos),1200,'ru');
  expect(report.text).toContain('Qh4#');
  expect(report.alternative).toContain('нет мата');
  const next=E.make(pos,move),lesson=coach.analyse(next);
  expect(lesson.best.score).toBe(100000);
  expect(coach.feedback(next,lesson.best.m,lesson,400,'en').grade).toContain('Checkmate');
});
test('Coach explains en passant, development, castling and promotion',()=>{
  function describe(pos,san){
    return coach.feedback(pos,find(pos,san),coach.analyse(pos),800,'ru').text;
  }
  expect(describe(play('e4 a6 e5 d5'),'exd6')).toContain('на проходе');
  expect(describe(E.initial(),'Nf3')).toContain('e5');
  expect(describe(play('e4 e5 Nf3 Nc6 Bc4 Bc5'),'O-O')).toContain('ладья');
  const pos={...E.initial(),board:Array(64).fill(null),rights:''};
  pos.board[63]='K';pos.board[7]='k';pos.board[8]='P';
  expect(describe(pos,'a8=Q+')).toContain('ферзя');
});

test('Review arrows show the actual tactical idea and legal alternative',()=>{
  function arrows(p,san){
    const report=coach.feedback(p,find(p,san),coach.analyse(p),1200,'ru');
    return report.arrows.map(a=>[a.kind,E.square(a.from),E.square(a.to)]);
  }
  expect(arrows(play('e4 e5'),'Nf3')).toEqual([
    ['played','g1','f3'],['idea','f3','e5']
  ]);
  const p=play('f3 e5'),result=arrows(p,'g4');
  const best=coach.analyse(p).best.m;
  expect(result).toEqual([
    ['better',E.square(best.from),E.square(best.to)],['reply','d8','h4']
  ]);
  expect(arrows(play('f3 e5 g4'),'Qh4#')).toEqual([
    ['played','d8','h4'],['idea','h4','e1']
  ]);
  expect(arrows(play('e4 e5 Nf3 Nc6 Bc4 Bc5'),'O-O')).toEqual([
    ['played','e1','g1'],['idea','h1','f1']
  ]);
});
test('Pawn control arrows stay on the board, including edge files',()=>{
  for(const san of ['a4','h4','e4']){
    const p=E.initial(),m=find(p,san);
    const item={m,score:0};
    const report=coach.feedback(p,m,{ranked:[item],best:item},400,'en');
    expect(report.arrows.length).toBe(san==='e4'?3:2);
    for(const a of report.arrows.slice(1))expect(Math.abs(a.from%8-a.to%8)).toBe(1);
  }
});
