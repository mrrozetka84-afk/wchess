import {test,expect} from 'bun:test';
import {initialElo,eloChange,recordMove,quality} from '../backend/elo.js';
import {ChessEngine} from '../frontend/public/engine.js';

test('Performance changes gains and losses independently',()=>{
  expect(initialElo).toBe(400);
  const good={sum:10,count:10,blunders:0},bad={sum:1,count:10,blunders:5};
  expect(eloChange(400,400,'w',{w:good,b:good},'mate')).toEqual({w:24,b:-6});
  expect(eloChange(400,400,'w',{w:bad,b:bad},'mate')).toEqual({w:8,b:-22});
  expect(eloChange(400,400,'b',{w:good,b:bad},'mate')).toEqual({w:-6,b:8});
  expect(eloChange(400,400,'b',{},'resign',0)).toEqual({w:-1,b:1});
  expect(eloChange(400,400)).toEqual({w:0,b:0});
  expect(eloChange(1200,800)).toEqual({w:-13,b:13});
  expect(eloChange(0,2000,'b').w).toBe(0);
  expect(eloChange(400,2000,'w',{w:good,b:bad},'mate')).toEqual({w:25,b:-25});
});

test('Forced moves, custom games and walking into mate',()=>{
  const E=ChessEngine(),game={pos:E.initial()};
  const legal=E.legal(game.pos);
  recordMove(E,game,[legal[0]],legal[0]);
  recordMove(E,{...game,variant:{}},legal,legal[0]);
  expect(game.performance).toBe(undefined);
  for(const san of ['f3','e5','g4','Qh4#']){
    const moves=E.legal(game.pos),move=moves.find(m=>E.notation(game.pos,m,moves)===san);
    recordMove(E,game,moves,move);
    game.pos=E.make(game.pos,move);
  }
  expect(game.performance.w.blunders).toBe(1);
  expect(quality(game.performance.b)>quality(game.performance.w)).toBe(true);
});
