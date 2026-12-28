import { test } from 'bun:test';
import assert from 'node:assert/strict';
import { animateMove, stampPair, travelFrames } from '../frontend/public/motion.js';

function setup() {
  const effects = [];
  function node() {
    return {
      classList: { add() {}, remove() {} },
      setAttribute() {},
      append(child) { this.extra = child },
      remove() { this.removed = true },
      querySelector() { return this.img },
      animate(frames, options) {
        const effect = {frames, options, target:this};
        effects.push(effect);
        return effect;
      }
    };
  }
  const children = Array.from({length:64}, () => ({...node(), img:node()}));
  return {board:{children}, effects, node, before:{board:Array(64).fill(null)}};
}

test('Moves start and end on the correct squares, including the flipped board', () => {
  for (const [from,to] of [[52,36],[6,21],[0,63],[49,8]]) {
    for (const view of [i=>i, i=>63-i]) {
      const {board, effects, node, before} = setup();
      before.board[from] = 'N';
      animateMove(board,before,{from,to},node,view);
      const {frames,options,target}=effects[0];
      assert.equal(target,board.children[view(to)].img);
      const dx=(view(from)%8-view(to)%8)*100,dy=((view(from)>>3)-(view(to)>>3))*100;
      assert.ok(frames[0].transform.startsWith('translate('+dx+'%, '+dy+'%)'));
      assert.equal(frames.at(-1).transform,'translate(0%, 0%) rotate(0deg) scale(1)');
      assert.ok(options.duration<=285);
    }
  }
  assert.ok(travelFrames(0,1).duration<travelFrames(0,7).duration);
});

test('Castling and rewinding move both pieces in opposite directions', () => {
  for (const reverse of [false,true]) {
    const {board, effects, node, before}=setup();
    animateMove(board,before,{from:60,to:62,castle:'k'},node,undefined,reverse);
    assert.deepEqual(effects.map(e=>e.target), (reverse?[60,63]:[62,61]).map(i=>board.children[i].img));
    assert.ok(effects[1].options.delay>0);
  }
});

test('En passant removes its temporary image on finish or cancellation', () => {
  for (const event of ['onfinish','oncancel']) {
    const {board, effects, node, before}=setup();
    before.board[27]='p';
    animateMove(board,before,{from:28,to:19,ep:true},node);
    const ghost=board.children[27].extra;
    assert.equal(effects[1].target,ghost);
    effects[1][event]();
    assert.ok(ghost.removed);
    assert.equal(board.children[19].extra,undefined);
  }
});

test('Promotion reveals the new piece, mirrored placements follow each other', () => {
  const {board, effects, node, before}=setup();
  before.board[8]='P';
  animateMove(board,before,{from:8,to:0,promo:'q'},node);
  assert.equal(effects[1].target,board.children[0].extra);
  assert.ok(effects[2].options.delay>0);
  effects[1].onfinish();
  assert.ok(board.children[0].extra.removed);
  stampPair(board,40);
  assert.equal(effects[3].target,board.children[40].img);
  assert.equal(effects[5].target,board.children[16].img);
  assert.ok(effects[5].options.delay>effects[3].options.delay);
});
