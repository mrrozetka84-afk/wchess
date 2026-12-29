// A presentation-only effect. Coin amounts always come from a confirmed reward.
export function isNewOnlineWin(first,previous,next,side){
  return !first&&!previous&&next?.winner===side&&
    Number.isSafeInteger(next.rewardAmount)&&next.rewardAmount>0;
}

export function createVictory($, schedule=setTimeout, unschedule=clearTimeout){
  const root=$('victory-fx'),amountText=$('victory-amount'),balanceRow=$('victory-wallet'),
    balanceText=$('victory-balance');
  let timer=null;
  function clear(){
    if(timer!==null)unschedule(timer);
    timer=null;
    root.hidden=true;
  }
  function show(amount,balance){
    if(!Number.isSafeInteger(amount)||amount<=0)return false;
    clear();
    amountText.textContent='+'+amount+' Wcoin';
    balanceRow.hidden=!Number.isSafeInteger(balance)||balance<0;
    balanceText.textContent=balanceRow.hidden?'':String(balance)+' Wcoin';
    root.hidden=false;
    timer=schedule(clear,2800);
    return true;
  }
  return {show,clear};
}
