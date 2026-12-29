import {ChessEngine} from '../frontend/public/engine.js';
import {test,expect} from 'bun:test';
import {summarize} from '../backend/stats.js';

const row=g=>({data:JSON.stringify(g)});
const win={w:'me',b:'other',result:{kind:'mate',winner:'w',quality:{w:90,b:35},eloChange:{w:21,b:-17}},
  ratings:{w:421,b:383},grades:['book','brilliant','brilliant','blunder','mate']};
const loss={w:'other',b:'me',result:{kind:'resign',winner:'w',quality:{b:0},eloChange:{b:-18}},
  ratings:{b:403},grades:['brilliant','blunder']};
const draw={w:'other',b:'me',result:{kind:'draw'}};

test('Profile counts each side, ignores missing grades and averages available games',()=>{
  const stats=summarize([win,loss,draw].map(row),'me',403);
  expect(stats.all.games).toBe(3);
  expect(stats.w.wins).toBe(1);
  expect(stats.w.mates).toBe(1);
  expect(stats.b.losses).toBe(1);
  expect(stats.b.draws).toBe(1);
  expect(stats.all.quality).toBe(45);
  expect(stats.b.quality).toBe(0);
  expect(stats.all.annotated).toBe(4);
  expect(stats.all.blunders).toBe(1);
  expect(stats.all.brilliant).toBe(1);
  expect(stats.peak).toBe(421);
});
test('Do not count waiting, cancelled, live, custom or unrelated rooms',()=>{
  const stats=summarize([{...draw,b:null,w:'me'},{...win,result:null},{...win,variant:{}},
    {...win,w:'other2'},{...win,b:null,result:null}].map(row),'me',400);
  expect(stats.all.games).toBe(0);
  expect(stats.all.quality).toBe(null);
  expect(stats.all.annotated).toBe(0);
  expect(stats.peak).toBe(400);
});
test('Earlier ratings and old rooms remain visible without synthetic quality scores',()=>{
  const stats=summarize([loss,draw].map(row),'me',403);
  expect(stats.peak).toBe(421);
  expect(stats.w.quality).toBe(null);
  expect(summarize([row(draw)],'me',490).peak).toBe(490);
});

function played(side,san){
  const E=ChessEngine(),pos=E.initial(),keys=[E.key(pos)],moves=[];
  let board=pos;
  for(const token of san.split(' ')){
    const legal=E.legal(board);
    const move=legal.find(m=>E.notation(board,m,legal)===token);
    if(!move)throw Error('Illegal test move '+token);
    moves.push(token);
    board=E.make(board,move);
    keys.push(E.key(board));
  }
  return row({...draw,w:side==='w'?'me':'other',b:side==='b'?'me':'other',moves,keys});
}
test('Only count gambits offered by the player and merge accepted and declined lines',()=>{
  const games=[played('w','d4 d5 c4 dxc4'),played('w','d4 d5 c4 e6'),played('b','d4 d5 c4 dxc4'),played('b','d4 e5')];
  const {w,b,all}=summarize(games,'me',400);
  expect(all.gambit.title).toBe('Ферзевый гамбит');
  expect(all.gambit.games).toBe(2);
  expect(b.gambit.title).toBe('Гамбит Энглунда');
  expect(w.taken).toBe(0);
  expect(b.captures.p).toBe(1);
  expect(all.openings[0].games).toBe(2);
  expect(all.turns).toBe(7);
  expect(all.longest).toBe(2);
});
test('Use the pre-move position for en passant, rook captures and promotion',()=>{
  const {all,w,b}=summarize([played('w','e4 a6 e5 d5 exd6'),played('b','a4 h5 a5 h4 a6 h3 axb7 hxg2 bxa8=Q gxh1=Q'),
    played('w','e4 e5 Nf3 Nc6 Bc4 Nf6 O-O'),played('b','f3 e5 g4 Qh4#')],'me',400);
  expect(w.castles).toBe(1);
  expect(w.enPassant).toBe(1);
  expect(b.checks).toBe(1);
  expect(all.promotions).toBe(1);
  expect(all.captures.r).toBe(1);
  expect(all.captures.p).toBe(2);
  expect(all.taken).toBe(3);
  expect(all.unknown).toBe(0);
});
test('Missing position keys do not fabricate pawn captures',()=>{
  const {all}=summarize([row({...win,moves:['e4','d5','exd5']}),row(draw)],'me',400);
  expect(all.unknown).toBe(1);
  expect(all.history).toBe(1);
  expect(all.captures.p).toBe(0);
});
