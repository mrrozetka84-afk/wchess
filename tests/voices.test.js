import {test,expect} from 'bun:test';
import {createVoices} from '../frontend/public/voices.js';

test('Voice bus respects mute, cooldown, ending priority and cancellation',async()=>{
  let starts=0,stops=0,active=false;
  const ctx={currentTime:0,state:'running',decodeAudioData:async()=>({}),
    createGain:()=>({gain:{},connect(){}}),
    createBufferSource:()=>({connect(){},start(){starts++},stop(){stops++}})};
  const button={setAttribute(){}};
  const voices=createVoices(button,()=>active?{ctx,master:{}}:null,'ru',async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(4)}));
  voices.select('aki');
  expect(button.hidden).toBe(false);
  active=true;
  await voices.play('take');
  await voices.play('quiet');
  expect(starts).toBe(1);
  await voices.play('win');
  expect(stops).toBe(1);
  expect(starts).toBe(2);
  button.onclick();
  await voices.play('lose');
  expect(starts).toBe(2);
  active=false;button.onclick();active=true;
  const delayed=voices.play('center');
  voices.select(null);
  await delayed;
  expect(starts).toBe(2);
  expect(button.hidden).toBe(true);
});

test('CYN has no voice and switching away from Aki hides voice controls',()=>{
  const button={setAttribute(){}};
  const voices=createVoices(button,()=>null,'ru');
  voices.select('aki');
  expect(button.hidden).toBe(false);
  voices.select('cyn');
  expect(button.hidden).toBe(true);
});
