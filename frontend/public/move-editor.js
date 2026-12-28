import { customTargets, MAX_RULES } from './variants.js';

// Editor coordinates are relative to White, just like rules stored by the engine.
export function offset(from,to){
  return [(from>>3)-(to>>3),to%8-from%8];
}
export function line(from,to){
  const [f,x]=offset(from,to);
  if(from===to || (f && x && Math.abs(f)!==Math.abs(x)))return null;
  return [Math.sign(f),Math.sign(x)];
}

export function preview(rules,from){
  const targets=new Map();
  const empty=Array(64).fill(null);
  for(const vector of rules){
    customTargets(empty,from,'w',[vector],to=>{
      const flags=targets.get(to) || {jump:false,slide:false};
      flags[vector[2]?'slide':'jump']=true;
      targets.set(to,flags);
    });
  }
  return targets;
}

export function toggleMove(rules,from,to,slide){
  const vector=slide?line(from,to):offset(from,to);
  if(!vector || from===to)return {error:'direction'};
  const [f,x]=vector;
  const i=rules.findIndex(v=>v[0]===f && v[1]===x);
  const next=rules.slice();
  if(i>=0 && rules[i][2]===Number(slide)){
    next.splice(i,1);
    return {rules:next,action:'removed'};
  }
  if(i<0 && next.length>=MAX_RULES)return {error:'limit'};
  next[i<0?next.length:i]=[f,x,Number(slide)];
  return {rules:next,action:i<0?'added':'replaced'};
}
