// Preset icons and palettes, stable IDs for saved accounts.
export const avatars=[
 ['','Default','По умолчанию','#34475e'],
 ['♔','White king','Белый король','#566577'],['♚','Black king','Чёрный король','#344053'],
 ['♕','White queen','Белая королева','#775675'],['♛','Black queen','Чёрная королева','#5b486e'],
 ['♖','White rook','Белая ладья','#3c6b7b'],['♜','Black rook','Чёрная ладья','#233f61'],
 ['♗','White bishop','Белый слон','#5b7458'],['♝','Black bishop','Чёрный слон','#32574f'],
 ['♘','White knight','Белый конь','#69533d'],['♞','Black knight','Чёрный конь','#4b3e31'],
 ['♙','White pawn','Белая пешка','#6b7d88'],['♟','Black pawn','Чёрная пешка','#405061'],
 ['👑','Crown','Корона','#6e542e'],['💎','Diamond','Алмаз','#2c6977'],['⚡','Lightning','Молния','#795f29'],
 ['🔥','Fire','Огонь','#723e39'],['❄️','Snow','Снег','#466b89'],['🌙','Moon','Луна','#44466c'],
 ['☀️','Sun','Солнце','#8b6038'],['⭐','Star','Звезда','#665436'],['🐈','Cat','Кот','#675244'],
 ['🦊','Fox','Лиса','#844d3b'],['🐺','Wolf','Волк','#4e596f'],['🦉','Owl','Сова','#5d4c38'],
 ['🐉','Dragon','Дракон','#426c58'],['🐸','Frog','Лягушка','#456c43'],['🐧','Penguin','Пингвин','#35596f'],
 ['🤖','Robot','Робот','#4d627b'],['👻','Ghost','Призрак','#514b6c'],['🎲','Dice','Кубик','#61516a']
];
export function validAvatar(id){return Number.isInteger(id)&&id>=0&&id<avatars.length}
export function paintAvatar(element,id,name='Guest'){
 const [glyph,,,color]=avatars[validAvatar(id)?id:0];
 element.textContent=glyph||name[0]?.toUpperCase()||'G';
 element.classList.toggle('preset-avatar',!!glyph);
 element.style.setProperty('--avatar-color',glyph?color:'');
}
