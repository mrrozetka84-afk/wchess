// Shared catalog. Prices are enforced by the server.
export const skins = Object.freeze([
  Object.freeze({id:'flat', title:'Wchess Flat', price:30}),
  Object.freeze({id:'standard', title:'Wchess Deluxe', price:50}),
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
