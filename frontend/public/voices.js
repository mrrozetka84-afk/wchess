// Each bot opts in with a voice id. Keys match the dialogue events in say().
// Event names and game outcomes are from the bot's perspective.
const packs={
  aki:{
    hello:'chirp',quiet:'chirp',center:'meow',knight:'chirp',bishop:'meow',
    check:'sad',queen:'sad',take:'sad',exchange:'meow',castle:'chirp',
    promo:'sad',ep:'meow',endgame:'meow',draw:'meow',lose:'sad',win:'chirp'
  }
};

export function createVoices(button,bus,language,request=fetch){
  const key='wchess.voices',cache=new Map();
  let selected=null,enabled=true,source=null,version=0,last=-Infinity;
  try{enabled=localStorage.getItem(key)!=='off'}catch{}
  function update(){
    button.hidden=!selected;
    button.setAttribute('aria-pressed',String(enabled));
    button.textContent=language==='ru'?(enabled?'Голос вкл.':'Голос выкл.'):(enabled?'Voice on':'Voice off');
  }
  function stop(){
    version++;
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
    if(!selected||!enabled)return;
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
  function select(id){
    stop();
    selected=Object.hasOwn(packs,id)?id:null;
    update();
    if(selected)play('hello');
  }
  button.onclick=()=>{
    enabled=!enabled;
    try{localStorage.setItem(key,enabled?'on':'off')}catch{}
    stop();update();
    if(enabled)play('hello');
  };
  update();
  return {select,play,stop};
}
