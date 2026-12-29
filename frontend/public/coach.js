import { isBookMove } from './openings.js';
import { checkingMateLine, classifyMove, gradeLabel } from './move-grades.js';
// Scores are from the mover's point of view. Never substitute a bot's random
// game move for its recommendation, even on the lowest difficulty.
export function createCoach(E) {
  const cache = new Map(), mate = 100000;
  const captured = (p,m) => m.ep ? 'p' : p.board[m.to]?.toLowerCase();
  const same = (a,b) => a.from===b.from && a.to===b.to && a.promo===b.promo;

  // A checking reply forces a response. Search every escape and the
  // opponent's follow-up captures, including the immediate recapture.
  function resolveCheck(checked,responses){
    let score=-Infinity,escape=null,follow=null;
    for(const evasion of responses){
      const p=E.make(checked,evasion),moves=E.legal(p);
      let value=-E.evaluate(p),take=null;
      if(!moves.length)value=E.check(p)?mate-3:0;
      else if(E.insufficient(p)||p.half>=150)value=0;
      else for(const m of moves){
        if(!captured(p,m))continue;
        const end=E.make(p,m),backs=E.legal(end);
        let v=E.evaluate(end);
        if(!backs.length)v=E.check(end)?-mate+4:0;
        else if(E.insufficient(end))v=0;
        else for(const b of backs){
          if(b.to===m.to)v=Math.max(v,-E.evaluate(E.make(end,b)));
        }
        if(v<value){value=v;take=m}
        if(value<=score)break;
      }
      if(value>score){score=value;escape=evasion;follow=take}
    }
    return {score,escape,follow};
  }

  function scoreMove(pos,m) {
    const next=E.make(pos,m), replies=E.legal(next);
    if(!replies.length) return {m,score:E.check(next)?mate:0,draw:!E.check(next)};
    if(E.insufficient(next)||next.half>=150) return {m,score:0,draw:true};
    const forced=checkingMateLine(E,pos,m,next,replies);
    if(forced)return {m,score:mate-3,...forced};
    let score=Infinity,highest=-Infinity,reply=null,continuation=null,follow=null;
    for(const r of replies) {
      const after=E.make(next,r);
      let value=E.evaluate(after), recapture=null,tactic=null;
      // Extend tactical lines through an immediate recapture so that a
      // defended piece isn't automatically counted as lost.
      const takes=captured(next,r);
      const checking=E.check(after);
      if(checking||takes) {
        const responses=E.legal(after);
        if(!responses.length) value=E.check(after)?-mate:0;
        else if(E.insufficient(after)||after.half>=150) value=0;
        else if(checking){
          const line=resolveCheck(after,responses);
          value=line.score;recapture=line.escape;tactic=line.follow;
        }
        else if(takes) for(const back of responses) {
          if(back.to!==r.to) continue;
          const end=E.make(after,back);
          const gain=E.insufficient(end)?0:-E.evaluate(end);
          if(gain>value){value=gain;recapture=back}
        }
      } else if(after.half>=150) value=0;
      highest=Math.max(highest,value);
      if(value<score){score=value;reply=r;continuation=recapture;follow=tactic}
      if(score===-mate) break;
    }
    return {m,score,reply,continuation,follow,tricky:replies.length>=2&&E.check(next)&&highest-score>=200};
  }

  function analyse(pos,moves=E.legal(pos)) {
    const key=E.key(pos)+' '+pos.half;
    if(cache.has(key)) return {pos,...cache.get(key)};
    const ranked=moves.map(m=>scoreMove(pos,m)).sort((a,b)=>b.score-a.score);
    const analysis={ranked,best:ranked[0]};
    if(cache.size>=64)cache.delete(cache.keys().next().value);
    cache.set(key,analysis);
    return {pos,...analysis};
  }

  // Check and fork markers describe the current board only.
  function checkArrows(pos,lang){
    if(!E.check(pos))return [];
    const king=pos.board.indexOf(pos.turn==='w'?'K':'k');
    const foe={...pos,turn:E.opposite(pos.turn),ep:-1};
    const board=pos.board.slice();
    board[king]=pos.turn==='w'?'P':'p';
    const sources=new Set(E.legal({...foe,board}).filter(m=>m.to===king).map(m=>m.from));
    const targets=new Set();
    const arrows=[];
    for(const from of sources)arrows.push({kind:'reply',from,to:king,label:(lang==='ru'?'Шах ':'Check ')+E.square(king)});
    for(const m of E.legal(foe)){
      if(!sources.has(m.from)||!pos.board[m.to]||targets.has(m.to)||E.values[captured(foe,m)]<300)continue;
      targets.add(m.to);
      arrows.push({kind:'reply',from:m.from,to:m.to,label:(lang==='ru'?'Под боем ':'Attacked ')+E.square(m.to)});
    }
    return arrows.slice(0,3);
  }

  // Overlay coordinates are always from White's perspective. The UI rotates
  // them with the board. Only the two compared moves share the same position.
  function diagram(pos,actual,best,loss,say) {
    const after=E.make(pos,actual.m);
    const arrows=[];
    function add(kind,m,label){
      arrows.push({kind,from:m.from,to:m.to,label});
    }
    if(loss>=45){
      add('better',best.m,say('Лучше ','Better ')+E.notation(pos,best.m));
      if(actual.reply){
        const r=actual.reply, san=E.notation(after,r);
        const reason=san.endsWith('#')?say('Мат ','Mate '):san.endsWith('+')?say('Шах ','Check '):
          captured(after,r)?say('Взятие ','Capture '):say('Ответ ','Reply ');
        add('reply',r,reason+san);
      }else add('mistake',actual.m,say('Ничья','Draw'));
      return arrows;
    }

    const m=actual.m, from=m.to;
    add('played',m,'');
    if(actual.draw)return arrows;
    if(m.castle){
      const offset=m.castle==='k'?1:-1;
      add('idea',{from:m.from+(offset===1?3:-4),to:m.from+offset},say('Рокировка','Castling'));
      return arrows;
    }
    const own={...after,turn:pos.turn,ep:-1};
    if(E.check(after)){
      const king=after.board.indexOf(after.turn==='w'?'K':'k');
      // Royal squares cannot be capture destinations in legal(). Substitute
      // an enemy target in a copy to find the checker, including discovered checks.
      const board=after.board.slice();
      board[king]=after.turn==='w'?'P':'p';
      const checker=E.legal({...own,board}).find(x=>x.to===king);
      if(checker)add('idea',checker,say('Шах ','Check ')+E.square(king));
      return arrows;
    }
    const reach=E.legal(own).filter(x=>x.from===from);
    const targets=reach.filter(x=>after.board[x.to])
      .sort((a,b)=>E.values[captured(own,b)]-E.values[captured(own,a)]);
    if(targets.length){
      const squares=[...new Set(targets.map(x=>x.to))].slice(0,2);
      for(const to of squares)add('idea',{from,to},say('Атака ','Attack ')+E.square(to));
    }else if(after.board[from].toLowerCase()==='p'){
      const step=pos.turn==='w'?-8:8;
      for(const dx of [-1,1]){
        const to=from+step+dx;
        if(Math.abs(to%8-from%8)===1&&to>=0&&to<64&&!after.board[to])
          add('idea',{from,to},say('Контроль ','Control ')+E.square(to));
      }
    }else{
      for(const x of reach.filter(x=>[27,28,35,36].includes(x.to)&&x.to!==m.from).slice(0,2))
        add('idea',x,say('Центр ','Center ')+E.square(x.to));
    }
    return arrows;
  }

  function feedback(pos,move,lesson,elo,lang,history) {
    const actual=lesson.ranked.find(item=>same(item.m,move));
    if(!actual) return null;
    const {best}=lesson, loss=best.score-actual.score;
    const say=(ru,en)=>lang==='ru'?ru:en;
    const piece=t=>say(
      {p:'пешку',n:'коня',b:'слона',r:'ладью',q:'ферзя',k:'короля'}[t],
      {p:'the pawn',n:'the knight',b:'the bishop',r:'the rook',q:'the queen',k:'the king'}[t]);
    const route=m=>E.square(m.from)+' → '+E.square(m.to);
    const label=m=>elo<800&&!m.castle&&!m.promo?route(m):E.notation(pos,m);
    const describe=item=>{
      const {m,score}=item, after=E.make(pos,m), to=E.square(m.to);
      const target=captured(pos,m), type=pos.board[m.from].toLowerCase();
      if(item.score===mate-3&&item.continuation)return (item.brilliant?say('Жертва с шахом. ','A checking sacrifice. '):'')+
        say('После любого ответа — мат. Например, ','Every reply allows mate. For example, ')+
        E.notation(after,item.reply)+' '+E.notation(E.make(after,item.reply),item.continuation)+'.';
      if(score===mate)return say('Мат! Нет ни одного способа снять шах.','Checkmate! There is no legal answer to the check.');
      if(item.draw)return say('Позиция сразу приводит к ничьей.','The position immediately ends in a draw.');
      if(m.castle)return say('Король уходит из центра, а ладья выходит в игру.','Your king leaves the center and your rook comes into play.');
      if(m.promo)return say('На '+to+' ты превращаешь пешку в '+piece(m.promo)+'.','Your pawn promotes on '+to+' ('+m.promo.toUpperCase()+').');
      if(target)return say('Ты забираешь '+piece(target)+(m.ep?' на проходе':' на '+to)+'.','You take '+piece(target)+(m.ep?' en passant':' on '+to)+'.');
      if(E.check(after))return say('Шах вынуждает меня защитить короля.','Check forces me to protect my king.');
      if(E.check(pos))return say('Так ты снимаешь шах.','That gets you out of check.');
      // Only name targets that the moved piece can legally take on its next turn.
      const own={...after,turn:pos.turn,ep:-1};
      const targets=E.legal(own).filter(x=>x.from===m.to&&own.board[x.to])
        .sort((a,b)=>E.values[captured(own,b)]-E.values[captured(own,a)]);
      if(targets.length){
        const x=targets[0],victim=piece(captured(own,x));
        return say('С '+to+' ты атакуешь '+victim+' на '+E.square(x.to)+'.','From '+to+' you attack '+victim+' on '+E.square(x.to)+'.');
      }
      if([27,28,35,36].includes(m.to))return say('Ты занимаешь '+to+' в центре доски.','You occupy the central square '+to+'.');
      if(type==='n'||type==='b'){
        const center=E.legal(own).filter(x=>x.from===m.to&&[27,28,35,36].includes(x.to)).map(x=>E.square(x.to));
        if(center.length)return say('С '+to+' ты контролируешь поля в центре — ','From '+to+' you control the center — ')+center.join(', ')+'.';
        if((m.from>>3)===(pos.turn==='w'?7:0))return say('Ты выводишь '+piece(type)+' с последнего ряда на '+to+'.','You develop '+piece(type)+' to '+to+'.');
      }
      if(type==='p'){
        const squares=[-1,1].filter(dx=>(m.to%8+dx)>=0&&(m.to%8+dx)<8).map(dx=>E.square(m.to+dx+(pos.turn==='w'?-8:8)));
        return say('Теперь пешка бьёт по диагонали — ','Your pawn now covers ')+squares.join(', ')+'.';
      }
      const paths=E.legal(own).filter(x=>x.from===m.to).map(x=>E.square(x.to));
      return paths.length?say('С '+to+' у фигуры есть пути на ','From '+to+' your piece can reach ')+paths.slice(0,3).join(', ')+'.':
        say('С '+to+' у фигуры пока нет свободного хода.','On '+to+' this piece has no free move yet.');
    };
    const badge=classifyMove(actual.score,best.score,lesson.ranked.length,{
      brilliant:actual.brilliant,tricky:actual.tricky,second:lesson.ranked[1]?.score,
      book:isBookMove(history,E.notation(pos,move))
    });
    const grade=gradeLabel(badge,lang);
    const line=item=>{
      const moves=[E.notation(pos,item.m)];
      if(item.reply){
        const n=E.make(pos,item.m);
        moves.push(E.notation(n,item.reply));
        if(item.continuation)moves.push(E.notation(E.make(n,item.reply),item.continuation));
      }
      return moves.join('  ');
    };
    let text=describe(actual),alternative='',variation='';
    if(badge==='book')text=say('Известный дебютный ход. ','A known opening move. ')+text;
    if(badge==='great')text=say('Другие ходы заметно хуже. ','Other moves are significantly worse. ')+text;
    if(badge==='tricky')text=say('Сопернику важно найти точный ответ. ','The opponent needs to find an accurate reply. ')+text;
    if(badge==='miss')text=say('Ты упустил возможность получить выигрышную позицию. ','You missed a chance to reach a winning position. ')+text;
    const after=E.make(pos,move),r=actual.reply;
    if(actual.score===-mate)text=say('Я могу сразу поставить мат — ','I can mate immediately with ')+E.notation(after,r)+'.';
    else if(actual.follow&&loss>=45){
      const check=E.make(after,r),p=E.make(check,actual.continuation);
      const san=E.notation(after,r),escape=E.notation(check,actual.continuation),take=E.notation(p,actual.follow);
      text=say('После '+san+' нужно снять шах. Например, на '+escape+' я забираю '+piece(captured(p,actual.follow))+' ходом '+take+'.',
        'After '+san+' you must answer the check. For example, after '+escape+' I take '+piece(captured(p,actual.follow))+' with '+take+'.');
    }
    else if(r&&loss>=45&&captured(after,r)){
      text+=say(' Я могу забрать ',' I can take ')+piece(captured(after,r))+say(' ходом ',' with ')+E.notation(after,r)+'.';
      if(actual.continuation&&elo>=1200)text+=say(' У тебя есть ответ ',' You can reply with ')+E.notation(E.make(after,r),actual.continuation)+'.';
    } else if(r&&elo>=1200&&actual.score!==-mate&&actual.score!==mate-3)text+=say(' Я бы ответил ',' My reply would be ')+E.notation(after,r)+'.';
    if(elo>=800&&Math.abs(actual.score)!==mate&&(captured(pos,move)||move.promo||move.castle)&&E.check(after))
      text+=say(' Это ещё и шах.',' This also gives check.');
    if(loss>=25){
      alternative=say('Я бы сыграл ','I would play ')+label(best.m)+'. '+describe(best);
      if(best.score!==-mate&&actual.score===-mate) alternative+=say(' Так у меня нет мата в один ход.',' This stops my mate in one.');
      if(elo>=1600&&loss<mate/2)alternative+=say(' Выигрыш в оценке ≈ ',' Estimated improvement ≈ ')+(loss/100).toFixed(2)+'.';
    }
    if(elo>=2000&&best.reply)variation=say('Мой вариант · ','My line · ')+line(loss>=25?best:actual);
    if(elo>=3200&&loss>=25&&actual.reply)variation+=say('  /  После твоего хода · ','  /  After your move · ')+line(actual);
    return {badge,grade:E.notation(pos,move)+' · '+grade,tone:loss<45||badge==='book'?'good':loss<110?'warn':'bad',
      text,alternative,variation,loss,arrows:diagram(pos,actual,best,loss,say)};
  }
  return {analyse,feedback,checkArrows};
}
