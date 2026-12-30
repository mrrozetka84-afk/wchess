// Illustrated atlas tiles, stable IDs for saved accounts.
export const avatars=[
 ['','Default','По умолчанию','#34475e'],
 ['white-king','White king','Белый король','#566577'],['black-king','Black king','Чёрный король','#344053'],
 ['white-queen','White queen','Белая королева','#775675'],['black-queen','Black queen','Чёрная королева','#5b486e'],
 ['white-rook','White rook','Белая ладья','#3c6b7b'],['black-rook','Black rook','Чёрная ладья','#233f61'],
 ['white-bishop','White bishop','Белый слон','#5b7458'],['black-bishop','Black bishop','Чёрный слон','#32574f'],
 ['white-knight','White knight','Белый конь','#69533d'],['black-knight','Black knight','Чёрный конь','#4b3e31'],
 ['white-pawn','White pawn','Белая пешка','#6b7d88'],['black-pawn','Black pawn','Чёрная пешка','#405061'],
 ['crown','Crown','Корона','#6e542e'],['diamond','Diamond','Алмаз','#2c6977'],['lightning','Lightning','Молния','#795f29'],
 ['fire','Fire (classic)','Огонь (классика)','#723e39'],['snow','Snow','Снег','#466b89'],['moon','Moon','Луна','#44466c'],
 ['sun','Sun','Солнце','#8b6038'],['star','Star','Звезда','#665436'],['cat','Cat','Кот','#675244'],
 ['fox','Fox','Лиса','#844d3b'],['wolf','Wolf','Волк','#4e596f'],['owl','Owl','Сова','#5d4c38'],
 ['dragon','Dragon (classic)','Дракон (классика)','#426c58'],['frog','Frog','Лягушка','#456c43'],['penguin','Penguin','Пингвин','#35596f'],
 ['robot','Robot','Робот','#4d627b'],['ghost','Ghost','Призрак','#514b6c'],['dice','Dice','Кубик','#61516a'],
 ['dragon-v2','Dragon','Дракон','#426c58'],['fire-v2','Fire','Огонь','#723e39']
];
export function validAvatar(id){return Number.isInteger(id)&&id>=0&&id<avatars.length}
export function adminAvatar(id){return [16,25,31,32].includes(id)}
export function paintAvatar(element,id,name='Guest'){
 const selected=validAvatar(id)?id:0;
 element.textContent=selected?'':(Array.from(name)[0]?.toUpperCase()||'G');
 element.classList.toggle('preset-avatar',selected>0);
 const classic=selected===16||selected===25;
 element.classList.toggle('classic-avatar',classic);
 element.style.setProperty('--avatar-color',selected?avatars[selected][3]:'');
 if(selected){
   element.dataset.avatarId=String(selected);
   element.style.setProperty('--avatar-x',((selected-1)%6)*20+'%');
   element.style.setProperty('--avatar-y',Math.floor((selected-1)/6)*(classic?25:20)+'%');
 }else{
   delete element.dataset.avatarId;
   element.style.removeProperty('--avatar-x');
   element.style.removeProperty('--avatar-y');
 }
}
