import {rankMoves} from '../frontend/public/move-grades.js';
import {avatars} from '../frontend/public/avatars.js';
import {skins,defaultSkin} from '../frontend/public/skins.js';
import {finishers} from '../frontend/public/finishers.js';
import {openingLines} from '../frontend/public/openings.js';

export const waitForHuman=7000;
const pick=items=>items[Math.floor(Math.random()*items.length)];
const integer=(min,max)=>min+Math.floor(Math.random()*(max-min+1));
const paid=skins.filter(item=>item.price>0);

function nickname(){
  const syllable=()=>pick('bdfgklmnprstvz')+pick('aeiouy');
  let base=syllable()+syllable()+(Math.random()<.36?syllable():'')+pick(['','n','x','r','s','k']);
  if(Math.random()<.5)base=base[0].toUpperCase()+base.slice(1);
  const suffix=Math.random()<.55?pick(['','_'])+integer(1,999):pick(['','_chess','_gg','_64','']);
  // A reserved suffix separates temporary players from registered names.
  return base+suffix+' [BOT]';
}

export function createOpponent(rating,side){
  const spread=Math.random()<.15?integer(300,660):integer(-155,155);
  const elo=Math.min(2000,Math.max(200,rating+spread));
  const progress=Math.min(1,Math.max(0,(elo-500)/700));
  return {side,elo,name:nickname(),pace:.68+Math.random()*.85,
    style:pick(['attack','develop','solid']),
    avatar:elo>=500&&Math.random()<.56+.43*progress?integer(1,avatars.length-1):0,
    skin:elo>=550&&Math.random()<.23+.62*progress?pick(paid).id:defaultSkin,
    finisher:elo>=650&&Math.random()<.18+.58*progress?pick(finishers).id:null};
}

export function delayFor(E,g){
  const legal=E.legal(g.pos);
  const easy=legal.length===1||g.moves.length<5;
  const base=easy?integer(650,1850):integer(1200,3650);
  const pause=!easy&&Math.random()<.13?integer(1500,3600):0;
  return Math.round(base*g.bot.pace+pause);
}

const continuations=new Map();
for(const entry of openingLines){
  const moves=entry.split('|')[0].split(' ');
  for(let i=0;i<moves.length;i++){
    const prefix=moves.slice(0,i).join(' ');
    if(!continuations.has(prefix))continuations.set(prefix,new Set());
    continuations.get(prefix).add(moves[i]);
  }
}

export function pickMove(E,g,legal){
  const {style,elo}=g.bot,pos=g.pos;
  const prefer=m=>{
    const type=pos.board[m.from].toLowerCase();
    if(style==='attack')return (pos.board[m.to]||m.ep?24:0)+(E.check(E.make(pos,m))?22:0);
    if(style==='solid')return m.castle?65:type==='p'?12:type==='q'?-12:0;
    return 'nb'.includes(type)&&[0,7].includes(m.from>>3)?36:m.castle?28:0;
  };
  if(g.moves.length<12&&Math.random()<Math.min(.94,.47+elo/3000)){
    const book=continuations.get(g.moves.map(m=>m.replace(/[+#]$/,'')).join(' '));
    if(book){
      const options=legal.filter(m=>book.has(E.notation(pos,m,legal).replace(/[+#]$/,'')));
      if(options.length){
        const weights=options.map(m=>Math.max(1,16+prefer(m)));
        let roll=Math.random()*weights.reduce((a,b)=>a+b,0);
        return options.find((m,i)=>(roll-=weights[i])<=0)??options[0];
      }
    }
  }
  // Reuse the same cached ranking as recordMove, without changing its order.
  const ranked=rankMoves(E,pos,legal);
  const skill=Math.min(1,Math.max(0,(elo-200)/1800));
  const slip=Math.random()<.30*(1-skill)**2;
  const noise=slip?520:12+195*(1-skill)**3;
  let choice=ranked[0].m,best=-Infinity;
  for(const {m,score} of ranked){
    const value=score+prefer(m)*(.95-.72*skill)+noise*(Math.random()+Math.random()-1);
    if(value>best){choice=m;best=value}
  }
  return choice;
}
