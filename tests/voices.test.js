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

test('CYN uses Russian speech, reads squares, cancels and stays silent in English',async()=>{
  const spoken=[];let stops=0;
  const host={SpeechSynthesisUtterance:class{constructor(text){this.text=text}},
    speechSynthesis:{getVoices:()=>[{lang:'en-US',name:'English'},{lang:'ru-RU',name:'Svetlana Natural'}],
      speak:line=>spoken.push(line),cancel:()=>stops++}};
  const ctx={currentTime:0,state:'running'},button={setAttribute(){}};
  const v=createVoices(button,()=>({ctx}),'ru',fetch,host);
  v.select('cyn');
  expect(spoken[0].voice.lang).toBe('ru-RU');
  spoken[0].onend();ctx.currentTime=5;
  await v.play('center','Пешка на e4.');
  expect(spoken[1].text).toBe('Пешка на е 4.');
  await v.play('win');
  expect(stops).toBe(1);
  v.select(null);expect(stops).toBe(2);
  createVoices(button,()=>({ctx}),'en',fetch,host).select('cyn');
  expect(button.hidden).toBe(true);
  expect(spoken.length).toBe(3);
});
