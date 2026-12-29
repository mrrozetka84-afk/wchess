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
