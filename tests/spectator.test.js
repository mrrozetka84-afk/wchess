import {test,expect} from 'bun:test';
import {ChessEngine} from '../frontend/public/engine.js';
import {watchTimeline} from '../frontend/public/spectator.js';
import {defaultVariant,variantPosition} from '../frontend/public/variants.js';
const E=ChessEngine();
test('Rewind stays put while live moves arrive and supports same-ply endings',()=>{
  const line=watchTimeline(E),code='A123456789';
  let pos=E.initial(),ply=0,last;
  function send(moves,result=null){
    const offset=ply;
    for(const san of moves){
      const legal=E.legal(pos);
      last=legal.find(m=>E.notation(pos,m,legal)===san);
      pos=E.make(pos,last);ply++;
    }
    expect(line.update({code,pos,ply,last,moves,offset,result})).toBe(true);
  }
  send(['e4','e5','Nf3']);
  expect(line.cursor).toBe(3);
  line.seek(1);
  send(['Nc6','Bc4','Bc5','O-O','Nf6']);
  expect(line.cursor).toBe(1);
  expect(line.frames[1].pos.board[36]).toBe('P');
  expect(line.frames[7].pos.board[61]).toBe('R');
  line.seek(8);send(['d3']);
  expect(line.cursor).toBe(9);
  send([],{kind:'resign',winner:'w'});
  expect(line.game.result.kind).toBe('resign');
  line.reset();
  expect(line.game).toBe(null);
  expect(line.frames.length).toBe(0);
});
test('Spectator starts custom games from their layout and rejects missing deltas',()=>{
  const variant=defaultVariant(),pos=variantPosition(variant);
  const line=watchTimeline(E);
  expect(line.update({code:'x',offset:2,ply:3,moves:['e4'],pos})).toBe(false);
  line.update({code:'x',offset:0,ply:0,moves:[],pos,variant});
  expect(line.frames[0].pos.rights).toBe('');
});
