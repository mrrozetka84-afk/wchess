import { isBookMove } from './openings.js';
import { rankMoves, classifyMove, gradeLabel } from './move-grades.js';
// Scores are from the mover's point of view. Never substitute a bot's random
// game move for its recommendation, even on the lowest difficulty.
export function createCoach(E) {
  const mate = 100000;
  const captured = (p,m) => m.ep ? 'p' : p.board[m.to]?.toLowerCase();
  const same = (a,b) => a.from===b.from && a.to===b.to && a.promo===b.promo;

  function analyse(pos,moves=E.legal(pos)) {
    const ranked=rankMoves(E,pos,moves);
    return {pos,ranked,best:ranked[0]||{score:0}};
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
      if(actual.reply&&actual.continuation){
        const p=E.make(after,actual.reply),take=actual.continuation;
        if(captured(p,take))add('idea',take,say('Затем взятие ','Then capture ')+E.square(take.to));
      }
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

  function feedback(pos,move,lesson,elo,lang,history,beginner=false,opponent=false) {
    const actual=lesson.ranked.find(item=>same(item.m,move));
    if(!actual) return null;
    const {best}=lesson, loss=best.score-actual.score;
    const say=(ru,en)=>lang==='ru'?ru:en;
    const piece=t=>say(
      {p:'пешку',n:'коня',b:'слона',r:'ладью',q:'ферзя',k:'короля'}[t],
      {p:'the pawn',n:'the knight',b:'the bishop',r:'the rook',q:'the queen',k:'the king'}[t]);
    const route=m=>E.square(m.from)+' → '+E.square(m.to);
    const label=m=>(beginner||elo<800)&&!m.castle&&!m.promo?E.notation(pos,m)+' ('+route(m)+')':E.notation(pos,m);
    function explainIdea(m,after,type){
      const to=E.square(m.to),own={...after,turn:pos.turn,ep:-1};
      const attacker=say(opponent?'я нападаю':'ты нападаешь',opponent?'I attack':'you attack');
      const reachable=E.legal(own).filter(x=>x.from===m.to);
      const targets=reachable.filter(x=>after.board[x.to]).sort((a,b)=>E.values[captured(own,b)]-E.values[captured(own,a)]);
      if(targets.length>1&&E.values[captured(own,targets[1])]>=300){
        const [a,b]=targets;
        return say(`С ${to} фигура нападает сразу на ${piece(captured(own,a))} на ${E.square(a.to)} и ${piece(captured(own,b))} на ${E.square(b.to)}. Это вилка: сопернику нужно защитить обе фигуры.`,
          `From ${to} the piece attacks both ${piece(captured(own,a))} on ${E.square(a.to)} and ${piece(captured(own,b))} on ${E.square(b.to)}. This fork forces the opponent to deal with two threats.`);
      }
      if(type==='p'){
        const step=pos.turn==='w'?-8:8;
        const squares=[-1,1].filter(dx=>m.to%8+dx>=0&&m.to%8+dx<8).map(dx=>m.to+step+dx);
        const center=squares.filter(i=>[27,28,35,36].includes(i));
        const freed=[m.from-step-1,m.from-step+1].filter(i=>Math.abs(i%8-m.from%8)===1&&pos.board[i]?.toLowerCase()==='b'&&E.color(pos.board[i])===pos.turn);
        if(center.length&&freed.length)return say(`Пешка на ${to} контролирует ${E.square(center[0])}. Она освободила диагональ для слона на ${E.square(freed[0])} — теперь его можно вывести в игру.`,
          `The pawn on ${to} controls ${E.square(center[0])} and opens a diagonal for the bishop on ${E.square(freed[0])}. Now that bishop can develop.`);
        const defended=squares.find(i=>after.board[i]&&E.color(after.board[i])===pos.turn);
        if(defended!==undefined)return say(`С ${to} пешка защищает ${piece(after.board[defended].toLowerCase())} на ${E.square(defended)}. Если соперник возьмёт эту фигуру, пешка сможет ответить взятием по диагонали.`,
          `The pawn on ${to} guards ${piece(after.board[defended].toLowerCase())} on ${E.square(defended)}. It can recapture diagonally if that piece is taken.`);
        if(!targets.length)return say(`Пешка на ${to} держит ${squares.map(E.square).join(' и ')}. На этих полях сопернику придётся считаться с её взятием.`,
          `The pawn on ${to} guards ${squares.map(E.square).join(' and ')}. An enemy piece on either square can be captured.`);
      }
      if(targets.length){
        const target=targets[0],victim=piece(captured(own,target)),square=E.square(target.to);
        const protectedPiece=E.legal(after).some(r=>r.from===target.to&&r.to===m.to);
        if(protectedPiece)return say(`С ${to} ${attacker} на ${victim} на ${square}. Но эта фигура тоже атакует ${to} — проверь, кто сможет взять в ответ.`,
          `From ${to} ${attacker} ${victim} on ${square}. It also attacks ${to}, so check who can recapture.`);
        const defended=E.legal(E.make(own,target)).some(r=>r.to===target.to);
        return say(`С ${to} ${attacker} на ${victim} на ${square}. `+(defended?'Есть ответное взятие, поэтому сначала посчитай размен.':'Сейчас эту фигуру можно забрать без ответного взятия.'),
          `From ${to} ${attacker} ${victim} on ${square}. `+(defended?'Count the exchange first: a recapture is possible.':'Right now there is no recapture.'));
      }
      const center=reachable.filter(x=>[27,28,35,36].includes(x.to)).map(x=>E.square(x.to));
      if(center.length&&(type==='n'||type==='b'))return say(`С ${to} ${opponent?'я контролирую':'ты контролируешь'} ${center.join(' и ')}. Так ${opponent?'тебе':'сопернику'} сложнее занять центр пешками.`,
        `From ${to} ${opponent?'I':'you'} control ${center.join(' and ')}. That makes it harder for ${opponent?'you':'the opponent'} to occupy the center with pawns.`);
      if(type==='k')return say(`Король переходит на ${to}. Проверь, какие поля вокруг него контролирует соперник: при следующем шахе потребуется путь отхода.`,
        `The king moves to ${to}. Check the squares around it: the king needs an escape route if checked again.`);
      const old=E.legal(pos).filter(x=>x.from===m.from).length;
      return say(`На ${to} у фигуры ${reachable.length} доступных ходов вместо ${old}. `+(reachable.length>old?'Теперь её проще подключить к атаке.':'Сравни, какие поля она контролировала до хода и какие защищает сейчас.'),
        `On ${to} the piece has ${reachable.length} legal moves instead of ${old}. `+(reachable.length>old?'It can join the attack more easily.':'Compare the squares it covered before and after the move.'));
    }
    const describe=item=>{
      const {m,score}=item, after=E.make(pos,m), to=E.square(m.to);
      const target=captured(pos,m), type=pos.board[m.from].toLowerCase();
      const reply=item.reply;
      if(item.score===mate-2&&item.continuation)return (item.brilliant?say('Жертва с шахом. ','A checking sacrifice. '):'')+
        say('После любого ответа — мат. Например, ','Every reply allows mate. For example, ')+
        E.notation(after,item.reply)+' '+E.notation(E.make(after,item.reply),item.continuation)+'.';
      if(score>=mate-20&&score<mate-2&&item.reply)return say('Этот ход ведёт к форсированному мату.','This move leads to a forced mate.');
      if(score===mate){
        const king=E.square(after.board.indexOf(after.turn==='w'?'K':'k'));
        return say(`Мат! Король на ${king} под шахом. Он не может уйти, а шахующую фигуру нельзя взять или перекрыть её атаку.`,
          `Checkmate! The king on ${king} is in check. It cannot escape, capture the attacker or block the check.`);
      }
      if(item.draw)return say('Позиция сразу приводит к ничьей.','The position immediately ends in a draw.');
      if(m.castle)return say(`Король уходит из центра на ${to}, а ладья встаёт на ${E.square(m.from+(m.castle==='k'?1:-1))}. Теперь ладью проще подключить к игре.`,
        `The king leaves the center for ${to}, and the rook moves to ${E.square(m.from+(m.castle==='k'?1:-1))}. The rook is now easier to activate.`);
      if(m.promo)return say('На '+to+' пешка превращается в '+piece(m.promo)+'.','The pawn promotes on '+to+' ('+m.promo.toUpperCase()+').');
      if(target){
        const take=say((opponent?'Я забираю ':'Ты забираешь ')+piece(target)+(m.ep?' на проходе':' на '+to)+'.',(opponent?'I take ':'You take ')+piece(target)+(m.ep?' en passant':' on '+to)+'.');
        if(beginner&&reply?.to!==m.to&&!E.legal(after).some(r=>r.to===m.to))return take+say(' На этом поле нет ответного взятия.',' There is no recapture on that square.');
        if(reply?.to===m.to&&captured(after,reply))return take+say(' Возможное ответное взятие: ',' A possible recapture is ')+E.notation(after,reply)+'.';
        return take;
      }
      if(E.check(after)){
        const follow=item.continuation;
        if(reply&&follow){
          const p=E.make(after,reply),victim=captured(p,follow);
          if(victim)return say('Шах вынуждает ответить, затем ты забираешь '+piece(victim)+' ходом '+E.notation(p,follow)+'.',
            'Check forces a reply, then you can take '+piece(victim)+' with '+E.notation(p,follow)+'.');
        }
        return reply?say('Шах: соперник может защититься ходом ','Check: the opponent can respond with ')+E.notation(after,reply)+'.':say('Сопернику нужно снять шах.','The opponent must answer the check.');
      }
      if(E.check(pos))return say(`Шах снят: ${type==='k'?'король уходит на безопасное поле '+to:'фигура на '+to+' перекрывает линию атаки'}.`,
        `The check is stopped: ${type==='k'?'the king moves to safety on '+to:'the piece on '+to+' blocks the attack'}.`);
      if(beginner)return explainIdea(m,after,type);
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
      const beforeMoves=E.legal(pos).filter(x=>x.from===m.from).length;
      const afterMoves=E.legal(own).filter(x=>x.from===m.to).length;
      if(afterMoves>beforeMoves)return say('На '+to+' у фигуры больше свободы: доступных ходов стало '+afterMoves+' вместо '+beforeMoves+'.','On '+to+' the piece has more room: '+afterMoves+' legal moves instead of '+beforeMoves+'.');
      return '';
    };
    const badge=classifyMove(actual.score,best.score,lesson.ranked.length,{
      brilliant:actual.brilliant,tricky:actual.tricky,second:lesson.ranked[1]?.score,
      book:isBookMove(history,E.notation(pos,move))
    });
    const grade=gradeLabel(badge,lang);
    const line=item=>{
      let p=pos;const moves=[];
      for(const m of [item.m,...(item.pv||[])].slice(0,6)){
        moves.push(E.notation(p,m));p=E.make(p,m);
      }
      return moves.join('  ');
    };
    let text=describe(actual),alternative='',variation='';
    if(badge==='book'&&!beginner)text=say('Известный дебютный ход. ','A known opening move. ')+text;
    if(badge==='great')text=say('Другие ходы заметно хуже. ','Other moves are significantly worse. ')+text;
    if(badge==='tricky')text=say('Сопернику важно найти точный ответ. ','The opponent needs to find an accurate reply. ')+text;
    if(badge==='miss'&&best.score===mate)text=say('Здесь можно было поставить мат сразу. ','You had mate in one here. ')+text;
    const after=E.make(pos,move),r=actual.reply;
    if(actual.score<=-mate+1&&r){
      text=say(opponent?'Ты можешь сразу поставить мат — ':'Соперник может сразу поставить мат — ',opponent?'You can mate immediately with ':'The opponent can mate immediately with ')+E.notation(after,r)+'.';
      if(beginner)text+=say(` После этого шаха у короля на ${E.square(after.board.indexOf(pos.turn==='w'?'K':'k'))} нет ни одного безопасного поля.`,
        ` After that check the king on ${E.square(after.board.indexOf(pos.turn==='w'?'K':'k'))} has no safe square.`);
    }
    else if(r&&actual.continuation&&actual.follow&&loss>=45&&E.check(E.make(after,r))&&captured(E.make(E.make(after,r),actual.continuation),actual.follow)){
      const check=E.make(after,r),p=E.make(check,actual.continuation);
      const san=E.notation(after,r),escape=E.notation(check,actual.continuation),take=E.notation(p,actual.follow);
      text=say('После '+san+' нужно снять шах. Например, на '+escape+' я забираю '+piece(captured(p,actual.follow))+' ходом '+take+'.',
        'After '+san+' you must answer the check. For example, after '+escape+' I take '+piece(captured(p,actual.follow))+' with '+take+'.');
    }
    else if(r&&loss>=45&&captured(after,r)){
      text=say(opponent?'Ты можешь забрать ':'Соперник может забрать ',opponent?'You can take ':'The opponent can take ')+piece(captured(after,r))+say(' на ',' on ')+E.square(r.to)+say(' ходом ',' with ')+E.notation(after,r)+'.';
      if(actual.continuation&&(beginner||elo>=1200)){
        const replyPos=E.make(after,r),response=actual.continuation;
        if(captured(replyPos,response))text+=say(' В ответ можно взять ',' You can take ')+piece(captured(replyPos,response))+say(' ходом ',' with ')+E.notation(replyPos,response)+'.';
        else if(!beginner)text+=say(' У тебя есть ответ ',' You can reply with ')+E.notation(replyPos,response)+'.';
      }
    }else if(r&&loss>=45&&!E.check(after)&&E.check(E.make(after,r)))text=say('Этот ход позволяет сопернику дать шах: ','This move allows a check: ')+E.notation(after,r)+'.';
    else if(!beginner&&r&&elo>=1200&&actual.score>-mate+1&&actual.score<mate-2)text+=(text?' ':'')+say('Я бы ответил ','My reply would be ')+E.notation(after,r)+'.';
    if(!beginner&&elo>=800&&Math.abs(actual.score)!==mate&&(captured(pos,move)||move.promo||move.castle)&&E.check(after))
      text+=say(' Это ещё и шах.',' This also gives check.');
    if(loss>=25){
      alternative=say('Лучше сыграть ','Better: ')+label(best.m)+'. '+describe(best);
      if(best.score>-mate+1&&actual.score<=-mate+1) alternative+=say(opponent?' Так у тебя нет мата в один ход.':' Так у меня нет мата в один ход.',opponent?' This stops your mate in one.':' This stops my mate in one.');
      if(!beginner&&elo>=1600&&loss<mate/2)alternative+=say(' Выигрыш в оценке ≈ ',' Estimated improvement ≈ ')+(loss/100).toFixed(2)+'.';
    }
    if(!beginner&&elo>=2000&&best.reply)variation=say('Мой вариант · ','My line · ')+line(loss>=25?best:actual);
    if(!beginner&&elo>=3200&&loss>=25&&actual.reply)variation+=say('  /  После твоего хода · ','  /  After your move · ')+line(actual);
    return {badge,grade:E.notation(pos,move)+' · '+grade,tone:['mate','forced','brilliant','great','best','excellent','book','good','tricky'].includes(badge)?'good':badge==='inaccuracy'?'warn':'bad',
      text,alternative,variation,loss,arrows:diagram(pos,actual,best,loss,say)};
  }
  return {analyse,feedback,checkArrows};
}
