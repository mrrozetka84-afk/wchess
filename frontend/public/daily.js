import { endpoint } from './routes.js';

export function setupDaily($,E,piece,language,getAccount,showBalance){
  const text=(en,ru)=>language==='ru'?ru:en;
  const menu=$('daily-menu'),status=$('daily-status'),panel=$('daily-puzzle'),board=$('daily-board');
  let daily,task,position,line,selected,busy=false,generation=0;
  const goal=task=>task.mate===1?text('Mate in one','Мат в один ход'):text('Mate in two','Мат в два хода');

  async function request(action,body={}){
    const response=await fetch(endpoint(action),{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({expectedName:getAccount(),...body}),signal:AbortSignal.timeout(8000)});
    const data=await response.json();
    if(!response.ok)throw Object.assign(Error(data.error),{status:response.status});
    return data;
  }
  function list(){
    $('daily-list').replaceChildren(...daily.tasks.map(task=>{
      const button=document.createElement('button');button.type='button';button.className='action';
      button.textContent=`${task.id+1}. ${goal(task)} · ${task.completed?'✓ ':''}+${task.reward} Wcoin`;
      button.disabled=task.completed||busy;button.onclick=()=>start(task);return button;
    }));
  }
  function draw(focus){
    board.replaceChildren();
    const moves=task.completed||busy?[]:E.legal(position);
    position.board.forEach((symbol,index)=>{
      const square=document.createElement('button');square.type='button';
      square.className='square '+((Math.floor(index/8)+index%8)%2?'dark':'light');
      square.classList.toggle('selected',selected===index);
      square.setAttribute('aria-label',E.square(index)+(symbol?' · '+symbol:''));
      if(symbol)square.append(piece(symbol.toLowerCase(),symbol===symbol.toUpperCase()?'w':'b'));
      square.onclick=()=>{
        if(task.completed||busy)return;
        const move=moves.find(move=>move.from===selected&&move.to===index);
        if(move){submit(move);return}
        selected=moves.some(move=>move.from===index)?index:null;draw(index);
      };
      board.append(square);
    });
    if(focus!==undefined)board.children[focus]?.focus();
    $('daily-retry').disabled=busy||task.completed;
  }
  function start(next){
    task=next;position=task.position;line=[];selected=null;panel.hidden=false;
    $('daily-goal').textContent=goal(task)+' · '+text('White to move','Ход белых');
    status.textContent='';draw();
  }
  async function load(){
    const stamp=++generation;busy=false;task=null;panel.hidden=true;
    $('daily-list').replaceChildren();$('daily-reset').textContent='';
    status.textContent=text('Loading…','Загрузка…');
    try{
      const result=await request('dailyTasks');
      if(stamp!==generation)return;
      daily=result;list();
      $('daily-reset').textContent=text('New tasks at 00:00 UTC.','Новые задания в 00:00 UTC.');
      status.textContent='';
    }catch(error){if(stamp===generation)status.textContent=error.status?error.message:text('Could not load tasks. Reopen the section to retry.','Не удалось загрузить задания. Открой раздел ещё раз.')}
  }
  async function submit(move){
    const stamp=generation;
    busy=true;draw();list();
    try{
      const next=[...line,{from:move.from,to:move.to}];
      const result=await request('dailySolve',{day:daily.day,id:task.id,line:next});
      if(stamp!==generation)return;
      if(result.incorrect){start(task);status.textContent=text('That does not force mate. Try again.','Этот ход не гарантирует мат. Попробуй ещё раз.');return}
      line=next;position=result.position;selected=null;
      if(result.solved){
        task.completed=true;showBalance(result);
        status.textContent=result.reward?`✓ +${result.reward} Wcoin`:text('Already completed today.','Сегодня уже выполнено.');
      }
    }catch(error){
      if(stamp!==generation)return;
      if(error.status===409){load();return}
      status.textContent=error.status?error.message:text('Connection lost. Try the move again.','Связь потеряна. Повтори ход.');
    }finally{if(stamp===generation){busy=false;draw(move.to);list()}}
  }
  $('daily-retry').onclick=()=>start(task);
  menu.addEventListener('toggle',()=>{if(menu.open&&getAccount())load();else generation++});
  return ()=>{generation++;menu.open=false};
}
