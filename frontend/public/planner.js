export function createPlanner({planLayer,board,toggle,help,clear,onDraw,canToggle=()=>true}){
  const marks=new Map();
  let plannerOn=false,stroke=null;
  function setPlanner(on){
    plannerOn=on;stroke=null;
    if(!on)marks.clear();
    planLayer.classList.toggle('active',on);
    board.inert=on;
    toggle.setAttribute('aria-pressed',String(on));
    if(help)help.hidden=!on;
    drawMarks();
  }
  function resetPlanner(){setPlanner(false)}
  function markSquare(e){
    const b=planLayer.getBoundingClientRect();
    const x=Math.floor((e.clientX-b.left)*8/b.width),y=Math.floor((e.clientY-b.top)*8/b.height);
    return x>=0&&x<8&&y>=0&&y<8?y*8+x:-1;
  }
  function drawMarks(){
    onDraw?.();
    planLayer.replaceChildren();
    if(clear)clear.hidden=!marks.size;
    function paint({from,to,color}){
      if(to<0)return;
      const x=from%8*100+50,y=(from>>3)*100+50;
      const dx=(to%8-from%8)*100,dy=((to>>3)-(from>>3))*100;
      const shape=document.createElementNS('http://www.w3.org/2000/svg',from===to?'circle':'path');
      if(from===to){
        shape.setAttribute('cx',x);shape.setAttribute('cy',y);shape.setAttribute('r',42);
        shape.setAttribute('stroke',color);shape.setAttribute('stroke-width',9);
        shape.setAttribute('fill','none');
      }else{
        const length=Math.hypot(dx,dy)-7,base=length-38;
        shape.setAttribute('transform','translate('+x+' '+y+') rotate('+Math.atan2(dy,dx)*180/Math.PI+')');
        shape.setAttribute('d','M0 -9 H'+base+' V-26 L'+length+' 0 L'+base+' 26 V9 H0 Z');
        shape.setAttribute('fill',color);
      }
      shape.setAttribute('opacity','.84');planLayer.append(shape);
    }
    marks.forEach(paint);if(stroke)paint(stroke);
  }
  toggle.onclick=()=>{if(canToggle())setPlanner(!plannerOn)};
  if(clear)clear.onclick=()=>{marks.clear();stroke=null;drawMarks()};
  planLayer.oncontextmenu=e=>e.preventDefault();
  planLayer.onpointerdown=e=>{
    if(!plannerOn||stroke||![0,2].includes(e.button))return;
    const from=markSquare(e);if(from<0)return;
    e.preventDefault();planLayer.setPointerCapture(e.pointerId);
    stroke={from,to:from,id:e.pointerId,color:e.shiftKey||e.button===2?'#ef4257':'#ffc04d'};
    drawMarks();
  };
  planLayer.onpointermove=e=>{
    if(stroke?.id!==e.pointerId)return;
    const to=markSquare(e);if(to!==stroke.to){stroke.to=to;drawMarks()}
  };
  planLayer.onpointerup=e=>{
    if(stroke?.id!==e.pointerId)return;
    const to=markSquare(e),key=stroke.from+'-'+to;
    const removed=marks.get(key)?.color===stroke.color;
    if(to>=0){
      if(removed)marks.delete(key);
      else marks.set(key,{...stroke,to});
    }
    stroke=null;drawMarks();
    if(!removed&&to>=0)planLayer.children[[...marks.keys()].indexOf(key)]?.classList.add('mark-ink');
  };
  planLayer.onlostpointercapture=planLayer.onpointercancel=e=>{
    if(stroke?.id===e.pointerId){stroke=null;drawMarks()}
  };
  return {reset:resetPlanner,set:setPlanner,toggle:()=>toggle.click(),get active(){return plannerOn},get hasMarks(){return marks.size>0}};
}
