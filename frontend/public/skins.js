// Shared catalog. Prices are enforced by the server.
export const skins = Object.freeze([
  Object.freeze({id:'flat', title:'Wchess Flat', price:30}),
  Object.freeze({id:'standard', title:'Wchess Deluxe', price:50}),
  Object.freeze({id:'paper', title:'Paper', ru:'Бумага', price:35}),
  Object.freeze({id:'arcade', title:'Arcade', ru:'Аркада', price:45}),
  Object.freeze({id:'cats', title:'Cats', ru:'Коты', price:60}),
  Object.freeze({id:'shogun', title:'Shogun', ru:'Сёгун', price:75}),
  Object.freeze({id:'diamond', title:'Diamond', ru:'Бриллиант', price:90}),
  Object.freeze({id:'classic', title:'Wchess Classic', price:0})
]);
export const defaultSkin = 'classic';

// Original flat vector set: chamfered plinth, distinct geometric silhouettes.
export function flatPiece(type, side) {
  const white=side==='w';
  const face=white?'#f8f6ef':'#3e4148';
  const edge=white?'#434954':'#161a22';
  const inset=white?'#aab0b9':'#747a86';
  const shapes={
    p:'<circle cx="48" cy="27" r="13"/><path d="M37 40H59L57 49Q57 61 68 70H28Q39 61 39 49Z"/>',
    r:'<path d="M20 17H31V28H42V17H54V28H65V17H76V36L65 46L68 70H28L31 46L20 36Z"/><path d="M31 46H65" fill="none"/>',
    b:'<path d="M48 13C35 26 27 33 32 44L40 50L37 60L28 70H68L59 60L56 50L64 44C69 33 61 26 48 13Z"/><path d="M55 22L43 38" fill="none" stroke="'+inset+'" stroke-width="4"/><path d="M39 50H57" fill="none"/>',
    n:'<path d="M27 70Q29 53 44 43L46 32L29 46L17 40L23 29L33 18L31 10L45 18L55 15Q76 27 74 52L69 70Z"/><path d="M55 25Q65 37 61 53" fill="none" stroke="'+inset+'"/><circle cx="35" cy="29" r="2.4" fill="'+edge+'" stroke="none"/>',
    q:'<path d="M19 30L34 44L33 20L48 39L63 20L62 44L77 30L65 53L59 60L68 70H28L37 60L31 53Z"/><circle cx="19" cy="27" r="4"/><circle cx="33" cy="17" r="4"/><circle cx="63" cy="17" r="4"/><circle cx="77" cy="27" r="4"/><path d="M32 53H64" fill="none"/>',
    k:'<path d="M44 9H52V17H61V24H52V32H44V24H35V17H44Z"/><path d="M48 32C34 24 19 30 23 43L34 55L38 60L28 70H68L58 60L62 55L73 43C77 30 62 24 48 32Z"/><path d="M48 34V51M35 55H61" fill="none"/>'
  };
  if(!Object.hasOwn(shapes,type))return '';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><g fill="'+face+'" stroke="'+edge+'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+shapes[type]+'<path d="M25 70H71L80 78V85H16V78Z"/><path d="M21 79H75" stroke="'+inset+'" stroke-width="2" fill="none"/></g></svg>';
}

// One shared fold pattern per piece. The palette changes with the player.
const paper={
  k:[
    [3,'46,6 54,6 54,14 62,14 62,22 54,22 54,34 46,34 46,22 38,22 38,14 46,14'],
    [0,'44,4 52,4 52,12 60,12 60,20 52,20 52,32 44,32 44,20 36,20 36,12 44,12'],
    [1,'15,26 48,35 81,26 66,61 83,88 13,88 30,61'],
    [0,'15,26 48,35 45,54'],[2,'15,26 45,54 30,61'],[0,'48,35 81,26 45,54'],
    [3,'45,54 81,26 66,61'],[4,'30,61 45,54 66,61'],
    [0,'13,88 30,61 64,71'],[2,'30,61 66,61 64,71'],[1,'13,88 64,71 83,88'],[3,'66,61 83,88 64,71']
  ],
  q:[
    [1,'8,23 30,35 26,15 40,29 48,7 57,29 71,15 67,35 88,23 65,62 78,88 18,88 31,62'],
    [0,'8,23 30,35 26,15 40,29 48,7 52,42 35,58'],
    [0,'48,7 57,29 71,15 67,35 52,42'],[2,'8,23 35,58 31,62'],
    [3,'31,62 88,23 61,58'],[2,'88,23 65,62 61,58'],[4,'31,62 61,58 65,62'],
    [0,'18,88 31,62 60,75'],[2,'31,62 65,62 60,75'],[3,'65,62 78,88 60,75']
  ],
  b:[
    [1,'48,8 71,39 60,60 77,88 19,88 34,60 26,38'],
    [0,'48,8 56,19 31,48 26,38'],[4,'56,19 60,25 31,48'],
    [0,'60,25 71,39 34,60 31,48'],[3,'34,60 71,39 60,60'],
    [0,'19,88 34,60 59,69'],[2,'34,60 60,60 59,69'],[3,'60,60 77,88 59,69']
  ],
  n:[
    [1,'8,44 35,19 39,8 66,23 78,43 74,65 84,88 17,88 40,62 48,42 21,53'],
    [0,'8,44 39,8 32,41'],[3,'8,44 32,41 21,53'],[4,'21,53 32,41 48,42'],
    [2,'39,8 48,42 32,41'],[0,'39,8 66,23 48,42'],[2,'66,23 78,43 48,42'],
    [4,'40,62 48,42 78,43'],[3,'40,62 78,43 74,65'],[0,'17,88 40,62 74,65'],[2,'17,88 74,65 84,88']
  ],
  r:[
    [1,'17,14 30,14 30,24 41,24 41,14 55,14 55,24 66,24 66,14 79,14 79,35 65,47 65,63 80,88 16,88 31,63 31,47 17,35'],
    [0,'17,14 30,14 30,24 41,24 41,14 55,14 55,24 66,24 66,14 79,14 79,35 17,35'],
    [3,'17,35 79,35 31,47'],[2,'79,35 65,47 31,47'],[0,'31,47 65,47 31,63'],
    [3,'31,63 65,47 65,63'],[0,'16,88 31,63 61,71'],[2,'31,63 65,63 61,71'],[3,'65,63 80,88 61,71']
  ],
  p:[
    [1,'48,20 67,34 60,55 74,88 22,88 36,55 29,34'],
    [0,'29,34 48,20 67,34 43,43'],[2,'29,34 43,43 36,55'],
    [3,'43,43 67,34 60,55'],[4,'36,55 43,43 60,55'],
    [0,'22,88 36,55 52,69'],[2,'36,55 60,55 52,69'],[3,'52,69 60,55 74,88']
  ]
};
export function paperPiece(type,side){
  if(!Object.hasOwn(paper,type))return '';
  const colors=side==='w'?['#fffaf0','#f3e9db','#e0d4c4','#bfb2a2','#938879']:
    ['#41444d','#30323b','#262830','#1b1d25','#11131a'];
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">'+
    paper[type].map(([tone,points])=>'<polygon points="'+points+'" fill="'+colors[tone]+'" stroke="'+colors[tone]+'" stroke-width=".55" stroke-linejoin="round"/>').join('')+'</svg>';
}

// The masks describe the light interior on a 20×20 pixel grid.
// Add a one-pixel stepped outline, leaving the bishop slit transparent.
const arcade={
  k:['.........##','.........##','.......######','.........##','.........##','....############','...##############','...##############','....############','......########','.......######','.......######','......########','.....##########','...##############','...##############'],
  q:['.........##','...##....##....##','...##...####...##','...###..####..###','....############','....############','.....##########','......########','.......######','.......######','......########','.....##########','...##############','...##############'],
  b:['.........##','........####','.......######','......#####..#','.....#####..###','.....####..####','.....##########','......########','........####','........####','.......######','......########','....############','....############'],
  n:['.........###','........#####','.......#######','......#########','.....##########','....############','...#############','...####...######','.........#######','........########','.......#########','......##########','.....###########','....############','....############'],
  r:['....##...##...##','....##...##...##','....############','....############','....############','......########','.......######','.......######','.......######','......########','.....##########','....############','....############'],
  p:['.........##','.......######','.......######','.......######','........####','.........##','........####','.......######','......########','.....##########','.....##########']
};
export function arcadePiece(type,side){
  if(!Object.hasOwn(arcade,type))return '';
  const mask=arcade[type],ink='#190f30';
  const filled=(x,y)=>mask[y]?.[x]==='#';
  let edge='',face='';
  for(let y=-1;y<=mask.length;y++)for(let x=0;x<20;x++){
    const inside=filled(x,y);
    if(!inside&&!filled(x-1,y)&&!filled(x+1,y)&&!filled(x,y-1)&&!filled(x,y+1))continue;
    if(type==='b'&&!inside&&x>=9&&x<=12&&y>=3&&y<=5)continue;
    const pixel='M'+x+' '+(y+18-mask.length)+'h1v1h-1z';
    edge+=pixel;
    if(inside)face+=pixel;
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" shape-rendering="crispEdges"><path fill="'+ink+'" d="'+edge+'"/>'+
    (side==='w'?'<path fill="#fff5df" d="'+face+'"/>':'')+'</svg>';
}

// Artwork is drawn in a 96-unit square with a common baseline.
function illustrated(type,side,theme){
  if(!['k','q','b','n','r','p'].includes(type))return '';
  const white=side==='w', ink='#10131c', ivory='#fff4df';
  const face=white?ivory:ink,detail=white?ink:ivory;
  const path=(d,fill=face,stroke=ink,width=3.5)=>
    '<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round" stroke-linecap="round"/>';
  const spot=(x,y,r,fill=detail,stroke='none')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="3"/>';
  const svg=art=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">'+art+'</svg>';
  const cross='M44 5H52V13H60V21H52V30H44V21H36V13H44Z';
  if(theme==='cats'){
    const eyes=(y,r=2.7)=>spot(37,y,r)+spot(59,y,r)+path('M45 '+(y+3)+'h6l-3 3z',detail,'none',0);
    const whiskers=path('M29 52L13 49M29 56L14 58M67 52L83 49M67 56L82 58','none',detail,2);
    const base=' Q75 54 63 63 Q77 71 78 87 H18 Q19 71 33 63 Q21 54 21 45 Z';
    const cat='M21 45 Q21 34 25 22 Q31 22 38 30 Q48 27 58 30 Q65 22 71 22 Q75 34 75 45'+base;
    if(type==='n')return svg(path('M17 86Q20 75 31 65L43 50 23 54Q13 54 11 43L32 23 33 10 45 18 51 9 60 22Q82 39 70 67Q78 75 80 86Z')+
      spot(34,36,2.7)+spot(17,45,1.7)+path('M51 40L63 38M51 44H64M51 48L62 51','none',detail,2));
    if(type==='r')return svg(path('M30 46Q27 34 32 19L41 26H55L64 19Q69 35 66 46Z')+eyes(36,2.2)+
      path('M17 42H79V58H70V75L77 86H19L26 75V58H17Z')+
      [34,62].map(x=>spot(x,44,6,face,white?ink:'#67758a')).join(''));
    if(type==='p')return svg('<g transform="translate(9.6 17.4) scale(.8)">'+path(cat)+eyes(46)+whiskers+'</g>');
    if(type==='k')return svg(path(cross)+path(cat)+eyes(46)+whiskers);
    if(type==='q')return svg(path('M21 45Q20 31 24 24L34 30 30 14 42 23 48 9 54 23 66 14 62 30 72 24Q76 31 75 45'+base)+
      [30,48,66].map(x=>spot(x,x===48?9:14,4,ivory,ink)).join('')+eyes(46)+whiskers);
    return svg(path('M28 34Q30 19 48 6Q66 19 68 34Z')+path('M42 29L59 16','none',detail,3.8)+
      path('M21 45Q21 34 26 24L38 35H58L70 24Q75 34 75 45'+base)+eyes(48)+whiskers);
  }
  if(theme==='shogun'){
    const gold='#ffe5a7',red='#bf3627';
    const foot=path('M30 57H66Q79 75 79 87H17Q17 75 30 57Z');
    const band=path('M29 57H67L70 63H26Z',red,'none',0);
    if(type==='n')return svg(path('M17 87L45 49 23 57Q15 54 12 47L33 24 32 13 42 19 42 8Q79 24 74 66L81 87Z')+
      path('M51 20Q72 31 69 67H35L39 61H64Q66 37 51 20Z',red,'none',0));
    if(type==='r')return svg(foot+path('M30 44H66V58H30Z')+band+
      path('M12 32Q32 37 31 15L37 20H59L65 15Q64 37 84 32Q78 46 65 46H31Q18 46 12 32Z',ink)+
      path('M20 38Q48 42 76 38Q70 43 63 43H33Q26 43 20 38Z',gold,'none',0)+path('M35 21H61V24H35Z',gold,'none',0));
    if(type==='p')return svg('<g transform="translate(9.6 17.4) scale(.8)">'+foot+spot(48,41,17,face,ink)+band+'</g>');
    if(type==='q')return svg(foot+path('M29 57L21 23 38 35 48 12 58 35 75 23 67 57Z')+
      [21,48,75].map(x=>spot(x,x===48?12:23,6,face,ink)).join('')+band);
    if(type==='b')return svg(foot+path('M31 57Q14 39 48 8Q82 39 65 57Z')+
      path('M41 47Q54 36 59 23','none',white?ink:gold,3.5)+band);
    return svg(path('M8 57L29 32H67L88 57Q73 70 8 57Z',ink)+path(cross,gold)+foot+
      path('M28 57L33 40H63L68 57Z')+band+path('M13 13L25 18Q48 48 71 18L83 13Q75 45 48 45Q21 45 13 13Z',gold));
  }
}

export const catPiece=(type,side)=>illustrated(type,side,'cats');
export const shogunPiece=(type,side)=>illustrated(type,side,'shogun');

const cuts={
  k:'16,26 34,26 48,31 62,26 80,26 66,60 81,87 15,87 30,60',
  q:'10,23 26,30 24,16 36,25 48,6 60,25 72,16 70,30 86,23 66,60 80,87 16,87 30,60',
  b:'25,36 48,7 71,36 61,60 77,87 19,87 35,60',
  r:'19,13 31,13 31,23 41,23 41,13 55,13 55,23 65,23 65,13 77,13 77,36 66,45 66,60 80,87 16,87 30,60 30,45 19,36',
  p:'25,35 36,22 60,22 71,35 55,55 74,87 22,87 41,55',
  n:'10,43 34,20 34,9 45,15 49,8 70,20 81,50 72,66 81,87 16,87 24,68 47,43 21,53'
};
export function diamondPiece(type,side){
  if(!Object.hasOwn(cuts,type))return '';
  const white=side==='w';
  const colors=white?['#ffffff','#ddf8ff','#b3edff','#78d7fa','#49bce8','#396c97']:['#374e81','#253868','#172953','#101d40','#081634','#06112a'];
  const outline=colors[5],glint=white?'#fff':'#55e4f2';
  const poly=(points,fill,stroke=fill,width=.5)=>'<polygon points="'+points+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round"/>';
  const vertices=cuts[type].split(' '),hub=type==='n'?'59,47':type==='p'?'48,39':'48,50';
  const tones=[1,0,2,1,3,2,4,1,3,0,2,4,1,0,3,1,2];
  let art=type==='k'?poly('44,5 52,5 52,12 60,12 60,19 52,19 52,32 44,32 44,19 36,19 36,12 44,12',colors[1],outline,2):'';
  art+=poly(cuts[type],colors[2]);
  const facets=vertices.map((p,i)=>poly(p+' '+vertices[(i+1)%vertices.length]+' '+hub,colors[tones[i%tones.length]])).join('');
  art+='<defs><clipPath id="gem"><polygon points="'+cuts[type]+'"/></clipPath></defs><g clip-path="url(#gem)">'+facets;
  if(type==='n'){
    art+=poly('16,87 24,68 72,66',colors[2])+poly('24,68 64,50 72,66',colors[3])+poly('49,65 81,50 68,60',glint);
  }else{
    art+=poly('12,87 48,69 86,87',colors[3])+poly('48,69 86,87 70,55',colors[1])+
      poly('12,87 48,69 48,75',glint);
    art+=poly(type==='r'?'20,34 77,33 65,38':type==='p'?'24,34 48,39 71,34 48,42':
      '15,27 48,41 81,27 48,47',glint);
    if(type==='b')art+=poly('40,44 60,21 63,26',outline);
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">'+art+'</g>'+poly(cuts[type],'none',outline,2.3)+'</svg>';
}

export function visibleSkin(id,enabled=true){
  return enabled&&skins.some(s=>s.id===id)?id:defaultSkin;
}
