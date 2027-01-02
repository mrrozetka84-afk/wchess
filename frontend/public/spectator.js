import { attachGrade } from './move-grades.js';
import { createBoardInspector, describeSquare } from './board-inspector.js';
import { variantPosition } from './variants.js';
import { animateMove } from './motion.js';

// Rebuild only new plies. The authoritative live position stays usable even
// if an older game has a move notation we cannot replay.
export function watchTimeline(E) {
  let frames=[],moves=[],game=null,cursor=0;
  function reset(){frames=[];moves=[];game=null;cursor=0}
  function update(v){
    const same=game?.code===v.code;
    const follow=!same||cursor===game.ply;
    if(v.offset&&(!same||moves.length!==v.offset))return false;
    if(!v.offset){
      moves=[];
      frames=[{pos:v.variant?variantPosition(v.variant):E.initial(),last:null}];
    }
    for(const san of v.moves){
      const p=frames[moves.length]?.pos;
      moves.push(san);
      if(!p)continue;
      const legal=E.legal(p);
      const m=legal.find(x=>E.notation(p,x,legal)===san);
      if(m)frames[moves.length]={pos:E.make(p,m),last:m,grade:v.grades?.[moves.length-1-v.offset]};
    }
    frames[v.ply]={pos:v.pos,last:v.last,grade:frames[v.ply]?.grade};
    game=v;
    if(follow||!frames[cursor])cursor=v.ply;
    return true;
  }
  function seek(n){if(frames[n])cursor=n}
  return {reset,update,seek,get game(){return game},get cursor(){return cursor},
    get moves(){return moves},get frames(){return frames}};
}

export function createSpectator(E,$,piece,opening,lang,effects=null){
  const ru=lang==='ru', say=(a,b)=>ru?a:b;
  const line=watchTimeline(E),board=$('watch-board'),list=$('watch-history');
  let flipped=false,drawn=-1,lastCode='',buttons=[];
  const view=i=>flipped?63-i:i;
  createBoardInspector(board,{describe:j=>{
    const i=view(j),n=line.cursor,frame=line.frames[n];
    return describeSquare(E,frame?.pos,i,lang,frame?.last?.to===i?{san:line.moves[n-1],grade:frame.grade}:null);
  }});
  function reset(){
    effects?.resetPlanner?.();
    if(line.game)effects?.clear();
    line.reset();drawn=-1;lastCode='';buttons=[];
    board.replaceChildren();list.replaceChildren();$('watch-view').hidden=true;
  }
  function draw(force=false,showCapture=true){
    const v=line.game;
    if(!v)return;
    const n=line.cursor,latest=n===v.ply,{pos,last}=line.frames[n];
    const check=E.check(pos),side=pos.turn==='w'?say('Белые','White'):say('Чёрные','Black');
    const end=v.result;
    const winner=end?.winner?v[end.winner]:'';
    const verdict=end?.kind==='draw'?say('Ничья','Draw'):
      (end?.kind==='mate'?say('Мат','Checkmate'):say('Сдача','Resignation'))+' · '+say('Победа ','Winner · ')+winner;
    $('watch-badge').textContent=end?verdict:latest?say('В эфире','Live'):say('Повтор','Replay')+' · −'+(v.ply-n);
    $('watch-badge').dataset.live=String(!end&&latest);
    $('watch-status').textContent=latest&&end?say('Партия завершена','Game over'):
      say('Ход ','Move ')+(1+Math.floor(n/2))+' · '+side+(check?say(' · Шах',' · Check'):'');
    $('watch-live').textContent=end?say('В конец','Last move'):latest?say('В эфире','Live'):say('К игре','Go live')+' +'+(v.ply-n);
    $('watch-live').disabled=latest;
    $('watch-prev').disabled=!line.frames[n-1];
    $('watch-next').disabled=!line.frames[n+1];
    $('watch-opening').textContent=pos.mods?say('Свои правила','Custom rules'):opening(line.moves.slice(0,n));
    const renderPiece=(type,side)=>piece(type,side,v.skins?.[side]??'classic');
    const capture=latest&&showCapture?end?.kingCapture:null;
    const shown=capture?E.make({...pos,turn:end.winner},capture):pos;
    if(force||n!==drawn||lastCode!==v.code){
      board.replaceChildren(...Array.from({length:64},(_,j)=>{
        const i=view(j),p=shown.board[i],cell=document.createElement('div');
        cell.className='square '+((i%8+(i>>3))%2?'dark':'light');
        if(last&&(i===last.from||i===last.to))cell.classList.add('last');
        if(p){
          cell.append(renderPiece(p.toLowerCase(),E.color(p)));
          if(!capture&&check&&p.toLowerCase()==='k'&&E.color(p)===pos.turn)cell.classList.add('checked');
        }
        if(p&&last?.to===i)attachGrade(cell,line.frames[n].grade,lang);
        return cell;
      }));
      if(!force&&lastCode===v.code&&drawn>=0&&Math.abs(n-drawn)===1)
        animateMove(board,line.frames[Math.min(n,drawn)].pos,line.frames[Math.max(n,drawn)].last,renderPiece,view,n<drawn);
      drawn=n;lastCode=v.code;
    }
    board.setAttribute('aria-label',$('watch-status').textContent+(n?' · '+line.moves[n-1]:''));
    for(let i=buttons.length;i<line.moves.length;i++){
      if(i%2===0){
        const number=document.createElement('span');
        number.textContent=(1+i/2)+'.';list.append(number);
      }
      const button=document.createElement('button');
      button.textContent=line.moves[i];button.disabled=!line.frames[i+1];
      attachGrade(button,line.frames[i+1]?.grade,lang);
      button.onclick=()=>jump(i+1);list.append(button);buttons.push(button);
    }
    buttons.forEach((b,i)=>b.toggleAttribute('aria-current',i+1===n));
    if(!n)list.scrollTop=0;
    else if(buttons[n-1]){
      const b=buttons[n-1],y=b.offsetTop-list.scrollTop;
      if(y<0||y+b.offsetHeight>list.clientHeight)list.scrollTop=b.offsetTop-list.clientHeight/2;
    }
  }
  function jump(n){effects?.clear();line.seek(n);draw(true)}
  $('watch-prev').onclick=()=>jump(line.cursor-1);
  $('watch-next').onclick=()=>jump(line.cursor+1);
  $('watch-live').onclick=()=>jump(line.game.ply);
  $('watch-flip').onclick=()=>{effects?.resetPlanner?.();effects?.clear();flipped=!flipped;drawn=-1;draw()};
  function receive(v,peer){
    if(v.unchanged)return;
    const live=line.game?.code===v.code&&(!line.game.result||line.game.result.kingCapture===null)&&line.cursor===line.game.ply;
    if(line.game?.code!==v.code){reset();flipped=v.b===peer}
    if(line.game?.skins?.w!==v.skins?.w||line.game?.skins?.b!==v.skins?.b)drawn=-1;
    if(!line.update(v)){reset();return}
    $('watch-view').hidden=false;
    $('watch-names').textContent='♔ '+v.w+'   —   ♚ '+v.b;
    const capture=v.result?.kingCapture;
    if(live&&line.cursor===v.ply&&capture){
      draw(true,false);
      const finish=()=>{if(line.game===v&&line.cursor===v.ply)draw(true)};
      if(v.result.finisher&&effects?.play(board,v.result.finisher,view(capture.to),finish))return;
      finish();
      animateMove(board,v.pos,capture,(type,side)=>piece(type,side,v.skins?.[side]??'classic'),view);
      return;
    }
    draw();
    if(live&&line.cursor===v.ply&&v.result?.kind==='mate'&&v.result.kingCapture===undefined&&v.result.finisher){
      const victim=v.pos.board.indexOf(v.result.winner==='w'?'k':'K');
      if(victim>=0)effects?.play(board,v.result.finisher,view(victim));
    }
  }
  return {reset,receive,get finished(){return !!line.game?.result&&line.game.result.kingCapture!==null},
    get request(){return {match:line.game?.code,since:line.game?.ply}}};
}
