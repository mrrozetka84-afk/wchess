import { paintAvatar } from './avatars.js';
import { endpoint } from './routes.js';

export function createAdminDashboard($,language,getAccount,onChange){
  const ru=language==='ru',text=(en,rus)=>ru?rus:en;
  const dialog=$('admin-dashboard'),status=$('admin-dashboard-status');
  const previous=$('admin-previous'),next=$('admin-next'),retry=$('admin-retry');
  const editor=$('admin-player-editor');
  let owner='',generation=0,busy=false,search='',page=0,data=null,selected=null,pending=null;
  const number=value=>Number(value).toLocaleString(language);
  const actions={coins:text('Grant Wcoin','Начисление Wcoin'),rating:text('Set Elo','Установка Elo'),
    skins:text('Grant skins','Выдача скинов'),finishers:text('Grant finishers','Выдача добиваний'),
    avatar:text('Reset avatar','Сброс аватарки'),rename:text('Restore free rename','Бесплатная смена ника')};

  function cell(row,value){
    const td=document.createElement('td');td.textContent=value;row.append(td);return td;
  }
  function empty(tbody,columns,message){
    const row=document.createElement('tr');const td=cell(row,message);td.colSpan=columns;tbody.append(row);
  }
  function controls(){
    previous.disabled=busy||!data||page===0;
    next.disabled=busy||!data||page+1>=data.pages;
    $('admin-refresh').disabled=busy;
    retry.hidden=!pending||pending.expectedName!==owner;
    retry.disabled=busy;
    editor.querySelectorAll('button,input').forEach(el=>el.disabled=busy||!!pending);
    $('admin-search-form').querySelector('button').disabled=busy;
  }
  function tab(name){
    dialog.querySelectorAll('[data-admin-tab]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.adminTab===name)));
    dialog.querySelectorAll('[data-admin-section]').forEach(section=>section.hidden=section.dataset.adminSection!==name);
  }
  function select(player){
    selected=player;
    editor.hidden=!player;
    $('admin-players').querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.key===player?.key)));
    if(player){
      paintAvatar($('admin-target-avatar'),player.avatar,player.name);
      $('admin-target-name').textContent=player.name;
      $('admin-target-stats').textContent=number(player.elo)+' Elo · '+number(player.balance)+' Wcoin · '+number(player.games)+' '+text('games','партий');
      $('admin-player-elo').value=player.elo;
    }
    controls();
  }
  function render(result){
    data=result;page=result.page;
    for(const [key,value] of Object.entries(result.overview))$('admin-total-'+key).textContent=number(value);
    const players=$('admin-players');players.replaceChildren();
    for(const player of result.players){
      const row=document.createElement('tr'),profile=cell(row,''),button=document.createElement('button');
      button.type='button';button.className='admin-player-select';button.dataset.key=player.key;
      const avatar=document.createElement('span');avatar.className='avatar';paintAvatar(avatar,player.avatar,player.name);
      const label=document.createElement('span');label.textContent=player.name;
      button.append(avatar,label);
      if(player.admin){const badge=document.createElement('small');badge.className='admin-badge';badge.textContent='Admin';button.append(badge)}
      button.onclick=()=>select(player);profile.append(button);
      cell(row,number(player.elo));cell(row,number(player.balance));cell(row,number(player.games));
      cell(row,player.playing?text('In game','В партии'):player.signedIn?text('Signed in','Есть вход'):text('No sign-in','Нет входа'));
      players.append(row);
    }
    if(!result.players.length)empty(players,5,text('No players found','Игроки не найдены'));
    $('admin-page-label').textContent=number(page+1)+' / '+number(result.pages)+' · '+number(result.matching)+' '+text('players','игроков');
    const games=$('admin-games');games.replaceChildren();
    for(const game of result.rooms){
      const row=document.createElement('tr');
      for(const value of [game.code,game.white,game.black,number(game.moves),game.bot?text('Bot','Бот'):game.custom?text('Custom','Модовая'):text('Classic','Классика')])cell(row,value);
      games.append(row);
    }
    if(!result.rooms.length)empty(games,5,text('No live games','Нет активных партий'));
    const history=$('admin-activity');history.replaceChildren();
    for(const item of result.history){
      const row=document.createElement('tr');
      const date=new Date(item.created_at).toLocaleString(language,{dateStyle:'short',timeStyle:'short'});
      const detail=actions[item.operation]+(['coins','rating','skins','finishers'].includes(item.operation)?' · '+number(item.amount):'');
      for(const value of [date,item.actor,item.target,detail])cell(row,value);
      history.append(row);
    }
    if(!result.history.length)empty(history,4,text('No actions recorded','Операций пока нет'));
    select(result.players.find(player=>player.key===selected?.key)||null);
  }
  async function send(action,body){
    const response=await fetch(endpoint(action),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
    const result=await response.json();
    if(!response.ok)throw Object.assign(Error(result.error||text('Request failed','Ошибка запроса')),{status:response.status});
    return result;
  }
  function current(stamp){return stamp===generation&&dialog.open&&owner===getAccount()}
  async function load(success=''){
    if(busy||!owner)return;
    busy=true;controls();const stamp=generation;
    status.textContent=text('Loading…','Загрузка…');
    try{
      const result=await send('adminDashboard',{expectedName:owner,search,page});
      if(!current(stamp))return;
      render(result);status.textContent=success||(pending?text('An action is awaiting confirmation. Retry it below.','Операция не подтверждена. Повтори её ниже.'):'');
    }catch(error){
      if(!current(stamp))return;
      status.textContent=error.status?error.message:text('Unable to load dashboard','Не удалось загрузить панель');
      if(error.status===401||error.status===403)close();
    }finally{if(current(stamp)){busy=false;controls()}}
  }
  async function apply(){
    if(busy||!pending||pending.expectedName!==owner)return;
    const operation=pending,stamp=generation;
    busy=true;controls();status.textContent=text('Saving…','Сохраняю…');
    let success=false;
    try{
      await send('adminManage',operation);
      if(!current(stamp))return;
      pending=null;success=true;onChange();
    }catch(error){
      if(!current(stamp))return;
      if(error.status&&error.status<500){
        pending=null;status.textContent=error.message;
        if(error.status===401||error.status===403)close();
      }else status.textContent=text('Action unconfirmed. Retry the same request.','Операция не подтверждена. Повтори тот же запрос.');
    }finally{if(current(stamp)){busy=false;controls()}}
    if(success&&current(stamp))load(text('Action saved','Операция выполнена'));
  }
  function manage(operation,amount){
    if(busy||pending||!selected||owner!==getAccount())return;
    const detail=amount===undefined?'':' · '+number(amount);
    if(!window.confirm(actions[operation]+detail+' → '+selected.name+'?'))return;
    const request=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
    pending={expectedName:owner,target:selected.name,key:selected.key,operation,amount,request};
    apply();
  }
  function close(){
    generation++;owner='';busy=false;data=null;selected=null;
    if(dialog.open)dialog.close();
    for(const id of ['admin-players','admin-games','admin-activity'])$(id).replaceChildren();
    for(const key of ['players','signedIn','searching','live','finished','balance'])$('admin-total-'+key).textContent='—';
    editor.hidden=true;status.textContent='';controls();
  }
  function open(){
    const name=getAccount();if(!name||dialog.open)return;
    if(pending?.expectedName!==name)pending=null;
    owner=name;search='';page=0;$('admin-search').value='';tab('players');dialog.showModal();load();
  }
  $('admin-open-dashboard').onclick=open;
  $('admin-close').onclick=close;
  dialog.addEventListener('cancel',event=>{event.preventDefault();close()});
  $('admin-refresh').onclick=()=>load();
  dialog.querySelectorAll('[data-admin-tab]').forEach(button=>button.onclick=()=>tab(button.dataset.adminTab));
  $('admin-search-form').onsubmit=event=>{event.preventDefault();if(!busy){search=$('admin-search').value;page=0;select(null);load()}};
  previous.onclick=()=>{if(!busy&&page>0){page--;select(null);load()}};
  next.onclick=()=>{if(!busy&&data&&page+1<data.pages){page++;select(null);load()}};
  $('admin-player-coins').onsubmit=event=>{event.preventDefault();manage('coins',$('admin-player-amount').valueAsNumber)};
  $('admin-player-rating').onsubmit=event=>{event.preventDefault();manage('rating',$('admin-player-elo').valueAsNumber)};
  dialog.querySelectorAll('[data-manage-player]').forEach(button=>button.onclick=()=>manage(button.dataset.managePlayer));
  retry.onclick=apply;
  return {close};
}
