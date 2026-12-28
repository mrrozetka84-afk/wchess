// Shared variant catalogue and validation. Positive forward means toward the enemy.
const axes=[[1,0],[-1,0],[0,1],[0,-1]], diagonals=[[1,1],[1,-1],[-1,1],[-1,-1]];
const jumps=(a,b)=>[...new Set([[a,b],[a,-b],[-a,b],[-a,-b],[b,a],[b,-a],[-b,a],[-b,-a]].map(x=>x.join(',')))].map(x=>x.split(',').map(Number));
const rays=xs=>xs.map(([r,c])=>[r,c,1]), leaps=xs=>xs.map(([r,c])=>[r,c,0]);
const knight=leaps(jumps(2,1)), rook=rays(axes), bishop=rays(diagonals), king=leaps([...axes,...diagonals]);
const definitions=[
 ['a','Archbishop','Архиепископ','◇',[...bishop,...knight]],
 ['c','Chancellor','Канцлер','✚',[...rook,...knight]],
 ['d','Dragon','Дракон','▲',[...rook,...leaps(diagonals)]],
 ['g','Griffin','Грифон','✿',[...bishop,...leaps(axes)]],
 ['h','Hawk','Ястреб','◈',leaps(jumps(3,2))],
 ['j','Jester','Шут','✣',[...knight,...leaps(diagonals)]],
 ['l','Lion','Лев','✷',[...king,...leaps(jumps(2,0))]],
 ['s','Sentinel','Страж','⬟',leaps(axes)],
 ['u','Unicorn','Единорог','✧',[...knight,...leaps(jumps(3,1))]],
 ['v','Viper','Гадюка','≈',leaps([[1,0],[1,1],[1,-1],[-1,0],[-2,0]])],
];
export const MOD_PIECES=Object.freeze(Object.fromEntries(definitions.map(([id,en,ru,symbol,moves])=>[id,{id,en,ru,symbol,moves}])));
export const MOD_IDS=Object.freeze(Object.keys(MOD_PIECES));
// Metadata only, so pre-update games remain playable without reintroducing retired pieces.
const archived={
  e:{en:'Elephant',ru:'Слон-боевой',symbol:'◆'},
  f:{en:'Ferz',ru:'Ферзь-старший',symbol:'✦'},
  i:{en:'Ibex',ru:'Ибекс',symbol:'⌁'},
  m:{en:'Marshal',ru:'Маршал',symbol:'▣'},
  o:{en:'Oracle',ru:'Оракул',symbol:'◉'},
  t:{en:'Tower',ru:'Башня',symbol:'▥'},
  w:{en:'Wizard',ru:'Волшебник',symbol:'✴'},
  x:{en:'Crossbow',ru:'Арбалет',symbol:'✕'},
  y:{en:'Yak',ru:'Як',symbol:'⬢'},
  z:{en:'Zebra',ru:'Зебра',symbol:'≋'}
};
export const knownModIds=[...MOD_IDS,...Object.keys(archived)];
export const cataloguePiece=id=>MOD_PIECES[id]??archived[id];
export const standardMoves={n:knight,b:bishop,r:rook,q:[...rook,...bishop],k:king};
export const MAX_RULES=32;
export const pieceName=(id,lang='en')=>cataloguePiece(id)?.[lang==='ru'?'ru':'en'];
export function defaultVariant(){
 return {layout:[...Array(8).fill(null),...'pppppppp',...'rnbqkbnr'],rules:Object.fromEntries(MOD_IDS.map(id=>[id,MOD_PIECES[id].moves.map(x=>[...x])]))};
}
export function normalizeVariant(input){
 if(!input||!Array.isArray(input.layout)||input.layout.length!==24||!input.rules||typeof input.rules!=='object'||Array.isArray(input.rules))throw Error('Invalid custom rules');
 if(Object.keys(input.rules).some(id=>!MOD_IDS.includes(id)))throw Error('Invalid custom rules');
 const layout=input.layout.map(p=>{if(p===null)return null;if(typeof p!=='string'||p.length!==1||!('pnbrqk'.includes(p)||Object.hasOwn(MOD_PIECES,p)))throw Error('Invalid custom rules');return p;});
 if(layout.filter(p=>p==='k').length!==1)throw Error('Exactly one king per side is required');
 const rules={};
 for(const id of MOD_IDS){
  const vectors=input.rules[id];
  if(!Array.isArray(vectors)||vectors.length>MAX_RULES)throw Error('Invalid custom rules');
  const unique=new Set();
  rules[id]=vectors.map(v=>{
   if(!Array.isArray(v)||v.length!==3||!v.every(Number.isInteger)||Math.abs(v[0])>7||Math.abs(v[1])>7||(!v[0]&&!v[1])||![0,1].includes(v[2])||v[2]&&Math.max(Math.abs(v[0]),Math.abs(v[1]))!==1)throw Error('Invalid custom move');
   const key=v.slice(0,2).join(',');if(unique.has(key))throw Error('Invalid custom move');unique.add(key);return [...v];
  });
  if(layout.includes(id)&&!rules[id].length)throw Error('Every placed custom piece needs a move');
 }
 return {layout,rules};
}
export function variantPosition(config){
 const board=Array(64).fill(null);
 config.layout.forEach((p,i)=>{if(p){const w=40+i;board[w]=p.toUpperCase();board[(7-(w>>3))*8+w%8]=p;}});
 return {board,turn:'w',rights:'',ep:-1,half:0,full:1,mods:config.rules};
}
// Visitor returns true to stop; rays cannot jump over a blocker.
export function customTargets(board,from,side,vectors,visit){
 const r=from>>3,c=from%8;
 for(const [forward,dx,ray] of vectors||[]){
  const dy=side==='w'?-forward:forward;
  for(let n=1;n<=(ray?7:1);n++){
   const rr=r+dy*n,cc=c+dx*n;if(rr<0||rr>7||cc<0||cc>7)break;
   const to=rr*8+cc;if(visit(to))return true;if(board[to])break;
  }
 }
 return false;
}
export function variantPieceSVG(id,side){
 const p=cataloguePiece(id);if(!p)return '';
 const fill=side==='w'?'#f7f4e8':'#273445',edge=side==='w'?'#263447':'#111822',ink=side==='w'?'#263447':'#d7e5f7';
 // Distinct glyph and letter remain legible on a phone-sized board.
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><path d="M25 67L32 54V23L48 10L64 23V54L71 67L80 78V86H16V78Z" fill="'+fill+'" stroke="'+edge+'" stroke-width="4" stroke-linejoin="round"/><text x="48" y="46" font-family="Arial,sans-serif" text-anchor="middle" font-size="31" font-weight="bold" fill="'+ink+'">'+p.symbol+'</text><text x="48" y="64" font-family="Arial,sans-serif" text-anchor="middle" font-size="17" font-weight="bold" fill="'+ink+'">'+id.toUpperCase()+'</text><path d="M22 78H74" stroke="'+ink+'" stroke-width="2"/></svg>';
}
