export const finishers=Object.freeze([
  {id:'soul',ru:'Последняя душа',en:'Last Soul',price:150,ms:3650,poster:.39},
  {id:'totem',ru:'Тотем бессмертия',en:'Undying Totem',price:250,ms:4050,poster:.45},
  {id:'paw',ru:'Кошачья лапа',en:'Cat Paw',price:150,ms:2850,poster:.43},
  {id:'light',ru:'Луч света',en:'Pillar of Light',price:300,ms:3250,poster:.54},
  {id:'bones',ru:'Костяной суд',en:'Bone Tribunal',price:300,ms:4600,poster:.61}
].map(item=>Object.freeze(item)));
export const finisherById=id=>finishers.find(item=>item.id===id);
