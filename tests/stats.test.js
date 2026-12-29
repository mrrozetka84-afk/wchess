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
