import { endpoint } from './routes.js';

// Each bot opts in with a voice id. Keys match the dialogue events in say().
// Event names and game outcomes are from the bot's perspective.
const packs={
  aki:{
    hello:'chirp',quiet:'chirp',center:'meow',knight:'chirp',bishop:'meow',
    check:'sad',queen:'sad',take:'sad',exchange:'meow',castle:'chirp',
    promo:'sad',ep:'meow',endgame:'meow',draw:'meow',lose:'sad',win:'chirp'
  }
};

// Read chess coordinates as separate sounds rather than words or numbers.
function spokenText(text,language){
  const files=language==='ru'?['а','бэ','цэ','дэ','е','эф','жэ','аш']:['A','B','C','D','E','F','G','H'];
  const pieces=language==='ru'?{K:'король',Q:'ферзь',R:'ладья',B:'слон',N:'конь'}:{K:'king',Q:'queen',R:'rook',B:'bishop',N:'knight'};
  return text.replace(/\b([KQRBN]?)(x?)([a-h])([1-8])([+#]?)/g,(_,piece,take,file,rank,check)=>{
    const action=take?(language==='ru'?'берёт':'takes'):'';
    const ending=check==='#'?(language==='ru'?'мат':'checkmate'):check==='+'?(language==='ru'?'шах':'check'):'';
    return [pieces[piece],action,files[file.charCodeAt(0)-97],rank,ending].filter(Boolean).join(' ');
  });
}

export function createVoices(button,bus,language,request=fetch){
  const key='wchess.voices',cache=new Map();
  const speech=globalThis.speechSynthesis;
  let utterance=null,comment='',speechRequest=null,fishRetryAt=0;
  function maleVoice(){
    const names=language==='ru'?/pavel|dmitry|dmitri|yuri|yuriy|николай|павел|дмитрий|юрий/i:/david|mark|george|daniel|alex|aaron|fred|james|ryan|guy|arthur|tom|matthew/i;
    const options=speech?.getVoices().filter(v=>v.lang.toLowerCase().startsWith(language)&&
      (names.test(v.name)||/\bmale\b|мужской/i.test(v.name)))||[];
    return options.find(v=>/natural|enhanced|premium/i.test(v.name))||options[0];
  }
  let selected=null,enabled=true,source=null,version=0,last=-Infinity;
  try{enabled=localStorage.getItem(key)!=='off'}catch{}
  function update(){
    button.hidden=!selected;
    button.setAttribute('aria-pressed',String(enabled));
    button.textContent=language==='ru'?(enabled?'Голос вкл.':'Голос выкл.'):(enabled?'Voice on':'Voice off');
  }
  function stop(){
    version++;
    speechRequest?.abort();speechRequest=null;
    if(utterance){utterance=null;speech.cancel()}
    if(source){source.stop();source=null}
    last=-Infinity;
  }
  function load(ctx,file){
    if(!cache.has(file)){
      const pending=request(file).then(res=>{
        if(!res.ok)throw Error('Missing voice clip');
        return res.arrayBuffer();
      }).then(bytes=>ctx.decodeAudioData(bytes)).catch(()=>{cache.delete(file);return null});
      cache.set(file,pending);
    }
    return cache.get(file);
  }
  async function play(event){
    if(!packs[selected]||!enabled)return;
    const clip=packs[selected][event];
    if(!clip)return;
    const audio=bus();
    if(!audio)return;
    const {ctx,master}=audio;
    const ending=['win','lose','draw'].includes(event);
    if(!ending&&ctx.currentTime-last<(event==='quiet'?7:2.8))return;
    if(ending)stop();
    last=ctx.currentTime;
    const id=++version;
    const buffer=await load(ctx,'/voices/'+selected+'/'+clip+'.wav');
    if(id!==version||!buffer||ctx.state!=='running'||ctx.currentTime-last>2||!bus())return;
    if(source)source.stop();
    const node=ctx.createBufferSource(),gain=ctx.createGain();
    node.buffer=buffer;gain.gain.value=.78;
    node.connect(gain);gain.connect(master);
    node.onended=()=>{node.disconnect();gain.disconnect();if(source===node)source=null};
    source=node;
    node.start(ctx.currentTime+(ending ? .42 : event==='hello' ? 0 : .15));
  }
  async function speak(text){
    if(selected==='gotham'){
      stop();comment=text;
      if(!enabled||!text||!bus()||!speech||!globalThis.SpeechSynthesisUtterance)return;
      const emphatic=/[A-Z]{4}/.test(text);
      const line=new SpeechSynthesisUtterance(text.replace(/RO+K/g,'ROOK').replace(/QUE+N/g,'QUEEN').replace(/NO+/g,'NO'));
      line.lang='en-US';
      line.rate=emphatic ? .86 : 1.1;
      line.pitch=emphatic?1.35:1;
      line.onend=line.onerror=()=>{if(utterance===line)utterance=null};
      utterance=line;speech.speak(line);
      return;
    }
    if(selected!=='steve')return;
    stop();comment=text;
    const audio=enabled&&text&&bus();
    if(!audio)return;
    const id=version,lineText=spokenText(text,language);
    if(Date.now()>=fishRetryAt){
      const controller=new AbortController();speechRequest=controller;
      try{
        const response=await request(endpoint('steveVoice'),{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({text:lineText,language}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10500)])
        });
        if(!response.ok){
          if(id===version)fishRetryAt=Date.now()+30000;
          throw Error('Fish Audio unavailable');
        }
        const buffer=await audio.ctx.decodeAudioData(await response.arrayBuffer());
        if(id!==version||!bus())return;
        const node=audio.ctx.createBufferSource();node.buffer=buffer;
        node.connect(audio.master);
        node.onended=()=>{node.disconnect();if(source===node)source=null};
        source=node;node.start();return;
      }catch{}finally{if(speechRequest===controller)speechRequest=null}
    }
    if(id!==version||!globalThis.SpeechSynthesisUtterance)return;
    const voice=maleVoice();
    if(!voice)return;
    const line=new SpeechSynthesisUtterance(lineText);
    line.voice=voice;line.lang=voice.lang;line.rate=.98;
    line.onend=line.onerror=()=>{if(utterance===line)utterance=null};
    utterance=line;speech.speak(line);
  }
  function select(id){
    stop();
    comment='';
    selected=id==='steve'||id==='gotham'||Object.hasOwn(packs,id)?id:null;
    update();
    if(selected&&selected!=='steve')play('hello');
  }
  button.onclick=()=>{
    enabled=!enabled;
    try{localStorage.setItem(key,enabled?'on':'off')}catch{}
    stop();update();
    if(enabled&&(selected==='steve'||selected==='gotham'))speak(comment);
    else if(enabled)play('hello');
  };
  speech?.addEventListener?.('voiceschanged',update);
  update();
  return {select,play,stop,speak};
}
