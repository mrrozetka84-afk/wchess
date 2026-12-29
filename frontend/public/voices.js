// Each bot opts in with a voice id. Keys match the dialogue events in say().
// Event names and game outcomes are from the bot's perspective.
const packs={
  aki:{
    hello:'chirp',quiet:'chirp',center:'meow',knight:'chirp',bishop:'meow',
    check:'sad',queen:'sad',take:'sad',exchange:'meow',castle:'chirp',
    promo:'sad',ep:'meow',endgame:'meow',draw:'meow',lose:'sad',win:'chirp'
  }
};

// The studio track has one five-second slot per event, in this order.
const cynLines={
  "hello": "Привет. Сыграем?",
  "center": "Четыре клетки. И всем нужны именно эти четыре.",
  "knight": "Расчёт траектории… Сбой. Он повернул в воздухе.",
  "bishop": "Этот слон смотрит прямо в мой визор.",
  "check": "Король запрашивает эвакуацию. Опять.",
  "queen": "Ошибка загрузки. Файл «ферзь» не найден.",
  "take": "Кажется, я слышала, как там что-то хрустнуло.",
  "exchange": "Две фигуры на одну клетку. Сборка не удалась.",
  "castle": "Двери закрыты. А вентиляцию проверили?",
  "ep": "Пешка уже прошла. А тень осталась. Хи-хи.",
  "promo": "Пешка сменила оболочку. Знакомое чувство.",
  "endgame": "Теперь слышно каждый шаг.",
  "quiet": "Пауза для зловещей улыбки.",
  "pawn": "Маленькие шаги. Большие амбиции.",
  "rook": "Закрываю шлюз на этой линии.",
  "king": "Король покинул укрытие. Помаши в камеру.",
  "queenMove": "Слишком много прав доступа у одной фигуры.",
  "lose": "Мой король больше не отвечает. Неловкая пауза.",
  "draw": "Вечный цикл. Можно я нажму «стоп»?",
  "win": "Ой. А твой король больше не двигается."
};
function spokenRussian(text){
  return text.replace(/\b([a-h])([1-8])\b/gi,(_,file,rank)=>
    ['а','бэ','цэ','дэ','е','эф','жэ','аш'][file.toLowerCase().charCodeAt(0)-97]+' '+rank);
}
export function createVoices(button,bus,language,request=fetch,host=globalThis){
  const synth=host.speechSynthesis,track=button.dataset?.cynTrack;
  let utterance=null,studio=null;
  function speak(event,text){
    if(!synth||!host.SpeechSynthesisUtterance||!text)return;
    const ru=synth.getVoices().filter(v=>/^ru($|[-_])/i.test(v.lang));
    const score=v=>(/svetlana|светлана|irina|ирина|milena|милена|tatiana|татьяна|alena|алёна|female/i.test(v.name)?10:0)
      +(/natural|neural|premium|enhanced/i.test(v.name)?5:0)-(/dmitry|pavel|павел|дмитрий|yuri/i.test(v.name)?20:0);
    const voice=ru.sort((a,b)=>score(b)-score(a))[0];
    if(!voice&&synth.getVoices().length){button.title='Нет русского голоса на устройстве';return}
    const line=new host.SpeechSynthesisUtterance(spokenRussian(text));
    if(voice)line.voice=voice;
    line.lang='ru-RU';line.volume=.75;line.pitch=1.06;
    line.rate=event==='check'?1.04:['quiet','endgame','lose'].includes(event) ? .91 : .98;
    line.onend=line.onerror=()=>{if(utterance===line)utterance=null};
    utterance=line;
    try{synth.speak(line)}catch{utterance=null}
  }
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
    if(utterance){utterance=null;synth.cancel()}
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
  async function play(event,text){
    if(!selected||!enabled)return;
    const cyn=selected==='cyn';
    const clip=cyn?cynLines[event]:packs[selected][event];
    if(!clip)return;
    const audio=bus();
    if(!audio)return;
    const {ctx,master}=audio;
    const ending=['win','lose','draw'].includes(event);
    if(!ending&&ctx.currentTime-last<(event==='quiet'?7:2.8))return;
    if(ending)stop();
    else if(cyn&&(utterance||source))return;
    last=ctx.currentTime;
    const id=++version;
    if(cyn){
      if(track&&!studio)load(ctx,track).then(buffer=>{if(buffer)studio=buffer});
      if(!studio||studio.duration<99.9||text&&text!==clip){
        speak(event,text||clip);
        return;
      }
    }
    const buffer=cyn?studio:await load(ctx,'/voices/'+selected+'/'+clip+'.wav');
    if(id!==version||!buffer||ctx.state!=='running'||ctx.currentTime-last>2||!bus())return;
    if(source)source.stop();
    const node=ctx.createBufferSource(),gain=ctx.createGain();
    node.buffer=buffer;gain.gain.value=.78;
    node.connect(gain);gain.connect(master);
    node.onended=()=>{node.disconnect();gain.disconnect();if(source===node)source=null};
    source=node;
    const when=ctx.currentTime+(ending ? .42 : event==='hello' ? 0 : .15);
    if(cyn)node.start(when,Object.keys(cynLines).indexOf(event)*5,5);
    else node.start(when);
  }
  function select(id){
    stop();
    selected=id==='cyn'?(language==='ru'&&(track||synth&&host.SpeechSynthesisUtterance)?id:null):Object.hasOwn(packs,id)?id:null;
    button.title=selected==='cyn'?'Русская озвучка CYN':'';
    if(selected==='cyn')synth?.getVoices();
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
