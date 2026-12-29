import {test,expect} from 'bun:test';
import {createVictory,isNewOnlineWin} from '../frontend/public/victory.js';

test('Only a newly finished, rewarded online win triggers the effect',()=>{
  const win={kind:'mate',winner:'w',rewardAmount:10};
  expect(isNewOnlineWin(false,null,win,'w')).toBe(true);
  expect(isNewOnlineWin(false,null,{...win,kind:'resign'},'w')).toBe(true);
  expect(isNewOnlineWin(true,null,win,'w')).toBe(false);
  expect(isNewOnlineWin(false,win,win,'w')).toBe(false);
  expect(isNewOnlineWin(false,null,win,'b')).toBe(false);
  expect(isNewOnlineWin(false,null,{kind:'draw'},'w')).toBe(false);
  expect(isNewOnlineWin(false,null,{kind:'mate',winner:'w'},'w')).toBe(false);
  expect(isNewOnlineWin(false,null,{...win,rewardAmount:0},'w')).toBe(false);
});

test('Presentation displays only confirmed amounts, hides after the effect and cancels on navigation',()=>{
  const elements={},jobs=new Map();
  let next=0;
  const $=id=>elements[id]??={hidden:true,textContent:''};
  const effect=createVictory($,(fn,ms)=>{
    expect(ms).toBe(2800);
    jobs.set(++next,fn);
    return next;
  },id=>jobs.delete(id));
  expect(effect.show(0,100)).toBe(false);
  expect(effect.show(-10,100)).toBe(false);
  expect(effect.show('10',100)).toBe(false);
  expect($('victory-fx').hidden).toBe(true);
  expect(jobs.size).toBe(0);
  expect(effect.show(10,110)).toBe(true);
  expect($('victory-amount').textContent).toBe('+10 Wcoin');
  expect($('victory-balance').textContent).toBe('110 Wcoin');
  expect($('victory-fx').hidden).toBe(false);
  expect($('victory-wallet').hidden).toBe(false);
  jobs.get(next)();
  expect($('victory-fx').hidden).toBe(true);
  expect(jobs.size).toBe(0);
  effect.show(7,undefined);
  expect($('victory-wallet').hidden).toBe(true);
  expect($('victory-balance').textContent).toBe('');
  effect.clear();
  expect($('victory-fx').hidden).toBe(true);
  expect(jobs.size).toBe(0);
});
