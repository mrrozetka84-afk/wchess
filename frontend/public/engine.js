import { customTargets } from './variants.js';
export function ChessEngine() {
  const values = {p:100,n:320,b:335,r:500,q:900,k:0};
  const opposite = c => c === 'w' ? 'b' : 'w';
  const color = p => p && (p === p.toUpperCase() ? 'w' : 'b');
  const inside = (r,c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const square = i => 'abcdefgh'[i%8] + (8-Math.floor(i/8));
  const knight = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  const diagonal = [[-1,-1],[-1,1],[1,-1],[1,1]];
  const straight = [[-1,0],[1,0],[0,-1],[0,1]];
  const all = diagonal.concat(straight);
  function initial() {
    return {board:[...'rnbqkbnrpppppppp',...Array(32).fill(null),...'PPPPPPPPRNBQKBNR'],turn:'w',rights:'KQkq',ep:-1,half:0,full:1};
  }
  function attacked(b, i, by, mods) {
    if (i < 0) return true;
    const r=i>>3,c=i%8;
    const pawnRow=r+(by==='w'?1:-1);
    for(const dc of [-1,1]) if(inside(pawnRow,c+dc) && b[pawnRow*8+c+dc]===(by==='w'?'P':'p')) return true;
    for(const [dr,dc] of knight) if(inside(r+dr,c+dc) && b[(r+dr)*8+c+dc]===(by==='w'?'N':'n')) return true;
    for(const [dr,dc] of all){
      let rr=r+dr,cc=c+dc,step=1;
      while(inside(rr,cc)){
        const p=b[rr*8+cc];
        if(p){
          if(color(p)===by){
            const t=p.toLowerCase();
            if(t==='q'||(t==='b'&&dr&&dc)||(t==='r'&&(!dr||!dc))||(t==='k'&&step===1))return true;
          }
          break;
        }
        rr+=dr;cc+=dc;step++;
      }
    }
    if(mods)for(let from=0;from<64;from++){
      const piece=b[from];if(piece&&color(piece)===by&&mods[piece.toLowerCase()]&&customTargets(b,from,by,mods[piece.toLowerCase()],to=>to===i))return true;
    }
    return false;
  }
  function check(s, side=s.turn){return attacked(s.board,s.board.indexOf(side==='w'?'K':'k'),opposite(side),s.mods);}
  function pseudo(s, kingTarget=-1) {
    const b=s.board,side=s.turn, enemy=opposite(side), moves=[];
    const add=(from,to,extra={})=>{if(!b[to]||color(b[to])===enemy&&(b[to].toLowerCase()!=='k'||to===kingTarget))moves.push({from,to,...extra});};
    for(let i=0;i<64;i++){
      const p=b[i];if(!p||color(p)!==side)continue;
      const t=p.toLowerCase(),r=i>>3,c=i%8;
      if(t==='p'){
        const d=side==='w'?-1:1, rr=r+d, promotion=rr===0||rr===7;
        const pawnAdd=(to,extra={})=>{if(promotion)for(const promo of ['q','r','b','n'])add(i,to,{...extra,promo});else add(i,to,extra);};
        if(inside(rr,c)&&!b[rr*8+c]){
          pawnAdd(rr*8+c);
          if(r===(side==='w'?6:1)&&!b[(r+2*d)*8+c])add(i,(r+2*d)*8+c,{double:true});
        }
        for(const dc of [-1,1])if(inside(rr,c+dc)){
          const to=rr*8+c+dc;
          if(b[to]&&color(b[to])===enemy)pawnAdd(to);
          else if(to===s.ep&&!b[to]&&b[r*8+c+dc]===(side==='w'?'p':'P'))pawnAdd(to,{ep:true});
        }
      } else if(t==='n'||t==='k'){
        for(const [dr,dc] of t==='n'?knight:all)if(inside(r+dr,c+dc))add(i,(r+dr)*8+c+dc);
        if(t==='k'){
          const home=side==='w'?60:4, rook=side==='w'?'R':'r';
          if(i===home&&!check(s)){
            const safe=j=>!attacked(b,j,enemy,s.mods);
            if(s.rights.includes(side==='w'?'K':'k')&&b[home+3]===rook&&!b[home+1]&&!b[home+2]&&safe(home+1)&&safe(home+2))add(i,home+2,{castle:'k'});
            if(s.rights.includes(side==='w'?'Q':'q')&&b[home-4]===rook&&!b[home-1]&&!b[home-2]&&!b[home-3]&&safe(home-1)&&safe(home-2))add(i,home-2,{castle:'q'});
          }
        }
      } else if(s.mods&&Object.hasOwn(s.mods,t)){
        const targets=new Set();customTargets(b,i,side,s.mods[t],to=>{targets.add(to);return false});
        for(const to of targets)add(i,to);
      } else {
        for(const [dr,dc] of t==='b'?diagonal:t==='r'?straight:all){
          let rr=r+dr,cc=c+dc;
          while(inside(rr,cc)){const to=rr*8+cc;add(i,to);if(b[to])break;rr+=dr;cc+=dc;}
        }
      }
    }
    return moves;
  }
  function make(s,m){
    const b=s.board.slice(),p=b[m.from],captured=b[m.to],side=s.turn;
    b[m.from]=null;b[m.to]=m.promo?(side==='w'?m.promo.toUpperCase():m.promo):p;
    if(m.ep)b[m.to+(side==='w'?8:-8)]=null;
    if(m.castle){const rf=m.castle==='k'?m.from+3:m.from-4,rt=m.castle==='k'?m.from+1:m.from-1;b[rt]=b[rf];b[rf]=null;}
    let rights=s.rights;
    if(p==='K')rights=rights.replace(/[KQ]/g,'');
    if(p==='k')rights=rights.replace(/[kq]/g,'');
    for(const [sq,right,rook] of [[63,'K','R'],[56,'Q','R'],[7,'k','r'],[0,'q','r']]){
      if(m.from===sq&&p===rook||m.to===sq&&captured===rook)rights=rights.replace(right,'');
    }
    return {board:b,turn:opposite(side),rights,ep:m.double?(m.from+m.to)/2:-1,half:p.toLowerCase()==='p'||captured||m.ep?0:s.half+1,full:s.full+(side==='b'?1:0),...(s.mods?{mods:s.mods}:{})};
  }
  function legal(s){return pseudo(s).filter(m=>!check(make(s,m),s.turn));}
  // Only for the animation after checkmate. A king capture is never a legal move.
  function kingCaptures(s, winner){
    if(winner!==opposite(s.turn))return [];
    const target=s.board.indexOf(s.turn==='w'?'K':'k');
    if(target<0)return [];
    const attacker={...s,turn:winner,ep:-1,rights:''};
    return pseudo(attacker,target).filter(m=>m.to===target&&(!m.promo||m.promo==='q'));
  }
  function key(s){const ep=s.ep!==-1&&legal(s).some(m=>m.ep)?s.ep:-1;return s.board.map(p=>p||'.').join('')+' '+s.turn+' '+s.rights+' '+ep;}
  function insufficient(s){
    const others=s.board.map((p,i)=>({p,i})).filter(x=>x.p&&x.p.toLowerCase()!=='k');
    if(!others.length)return true;
    if(others.some(x=>!['b','n'].includes(x.p.toLowerCase())))return false;
    if(others.length===1)return true;
    return others.every(x=>x.p.toLowerCase()==='b'&&((x.i>>3)+x.i%8)%2===((others[0].i>>3)+others[0].i%8)%2);
  }
  function repetitions(s,history){
    if(!history)return 0;
    const current=key(s);
    return history.filter(k=>k===current).length;
  }
  function claimable(s,history){
    if(s.half>=100)return 'Правило 50 ходов';
    if(repetitions(s,history)>=3)return 'Троекратное повторение';
    return '';
  }
  function outcome(s,history){
    const moves=legal(s);
    if(!moves.length)return check(s)?{kind:'mate',winner:opposite(s.turn)}:{kind:'draw',reason:'Пат'};
    if(insufficient(s))return {kind:'draw',reason:'Недостаточно материала для мата'};
    if(s.half>=150)return {kind:'draw',reason:'Правило 75 ходов'};
    if(repetitions(s,history)>=5)return {kind:'draw',reason:'Пятикратное повторение'};
    return null;
  }
  function notation(s,m,moves=legal(s)){
    if(m.castle)return (m.castle==='k'?'O-O':'O-O-O')+suffix(s,m);
    const p=s.board[m.from].toLowerCase(),capture=!!s.board[m.to]||m.ep;
    let str=p==='p'?'':p.toUpperCase();
    if(p==='p'&&capture)str+='abcdefgh'[m.from%8];
    if(p!=='p'){
      const alt=moves.filter(x=>x.to===m.to&&x.from!==m.from&&s.board[x.from]===s.board[m.from]);
      if(alt.length){if(!alt.some(x=>x.from%8===m.from%8))str+='abcdefgh'[m.from%8];else if(!alt.some(x=>(x.from>>3)===(m.from>>3)))str+=(8-(m.from>>3));else str+=square(m.from);}
    }
    return str+(capture?'x':'')+square(m.to)+(m.promo?'='+m.promo.toUpperCase():'')+suffix(s,m);
  }
  function suffix(s,m){const n=make(s,m);return check(n)?(legal(n).length?'+':'#'):'';}
  function evaluate(s){
    let score=0,material=0;
    for(const p of s.board)if(p&&p.toLowerCase()!=='k')material+=values[p.toLowerCase()];
    const end=material<2200;
    for(let i=0;i<64;i++){
      const p=s.board[i];if(!p)continue;
      const t=p.toLowerCase(),white=color(p)==='w',r=i>>3,c=i%8;
      const advance=white?6-r:r-1,center=7-Math.abs(r-3.5)-Math.abs(c-3.5);
      let extra=0;
      if(t==='p')extra=advance*10+center*4;
      if(t==='n')extra=center*13-((r===0||r===7||c===0||c===7)?15:0);
      if(t==='b')extra=center*7+((r===(white?7:0))?-10:0);
      if(t==='r')extra=advance*2+center*2;
      if(t==='q')extra=center*3;
      if(t==='k')extra=end?center*8:((c===6||c===2)&&r===(white?7:0)?28:0)-center*5;
      score+=(white?1:-1)*(values[t]+extra);
    }
    return s.turn==='w'?score:-score;
  }
  function order(s,m){const p=s.board[m.to],a=s.board[m.from];return (p?10*values[p.toLowerCase()]-values[a.toLowerCase()]:0)+(m.promo?values[m.promo]+800:0)+(m.ep?900:0)+(m.castle?30:0);}
  function choose(s,rating,budget=650){
    const moves=legal(s);if(!moves.length)return null;
    const cfg={400:{depth:1,noise:260,random:.58},800:{depth:2,noise:90,random:0},1200:{depth:2,noise:35,random:.04},1600:{depth:3,noise:0,random:0},2000:{depth:4,noise:0,random:0},3200:{depth:6,noise:0,random:0},2400:{depth:7,noise:0,random:0}}[rating]||{depth:2,noise:25,random:0};
    // A random move or an interrupted search must still respect mate in one.
    function guard(candidate){
      if(rating<800)return candidate;
      function mates(pos,m){
        const after=make(pos,m);
        return check(after)&&!legal(after).length;
      }
      function safe(m){
        const next=make(s,m);
        return !legal(next).some(reply=>mates(next,reply));
      }
      return moves.find(m=>mates(s,m))||(safe(candidate)?candidate:moves.find(safe))||candidate;
    }
    if(Math.random()<cfg.random)return guard(moves[Math.floor(Math.random()*moves.length)]);
    const start=Date.now(),timeout={};let nodes=0;const killers=[];
    function search(pos,depth,alpha,beta,ply){
      if((++nodes&63)===0&&Date.now()-start>budget)throw timeout;
      if(insufficient(pos))return 0;
      const ms=legal(pos);
      if(!ms.length)return check(pos)?-100000+ply:0;
      if(pos.half>=150)return 0;
      if(depth===0)return evaluate(pos);
      const killer=killers[ply];
      const priority=m=>order(pos,m)+(killer&&killer.from===m.from&&killer.to===m.to?80:0);
      ms.sort((a,b)=>priority(b)-priority(a));
      let best=-Infinity;
      for(const m of ms){const v=-search(make(pos,m),depth-1,-beta,-alpha,ply+1);best=Math.max(best,v);alpha=Math.max(alpha,v);if(alpha>=beta){if((rating===2400||rating===3200)&&!pos.board[m.to])killers[ply]=m;break;}}
      return best;
    }
    moves.sort((a,b)=>order(s,b)-order(s,a));
    let best=moves[0], scored=moves.map(m=>({m,v:0,noise:(Math.random()*2-1)*cfg.noise}));
    for(let depth=1;depth<=cfg.depth;depth++){
      try{
        let alpha=-Infinity;
        const result=[];
        for(const item of scored){
          const value=-search(make(s,item.m),depth-1,-Infinity,cfg.noise===0?-alpha:Infinity,1);
          result.push({...item,v:value});alpha=Math.max(alpha,value);
          if(Date.now()-start>budget)throw timeout;
        }
        result.sort((a,b)=>b.v-a.v);
        scored=result;
        best=result.reduce((a,b)=>a.v+a.noise>=b.v+b.noise?a:b).m;
      }catch(err){if(err!==timeout)throw err;return depth<=2?guard(best):best;}
    }
    return best;
  }
  return {initial,legal,kingCaptures,make,check,choose,key,outcome,claimable,notation,square,color,opposite,evaluate,values,insufficient};
}
