export const initialElo=1000;
const K=32;

export function eloChange(white,black,winner){
  const actual=winner==='w'?1:winner==='b'?0:0.5;
  const expected=1/(1+10**((black-white)/400));
  const raw=K*(actual-expected);
  // Round once for both sides, with symmetric ties and a zero floor.
  const w=Math.min(black,Math.max(-white,Math.sign(raw)*Math.round(Math.abs(raw))))||0;
  return {w,b:w===0?0:-w};
}
