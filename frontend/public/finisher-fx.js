import {finisherById} from './finishers.js';
import {motionAllowed} from './motion.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const phase=(t,a,b)=>clamp((t-a)/(b-a));
function ease(t,a,b){const x=phase(t,a,b);return x*x*(3-2*x)}
const tau=Math.PI*2;
const mix=(x,y,k)=>x+(y-x)*k;

// Coordinates use an 800-unit board. The moving king is only a drawing.
export function paintFinisher(c,id,t,x=400,y=400,king=null,poster=false){
  const at=(x,y,scale,angle,draw)=>{
    c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);draw();c.restore();
  };
  function fade(a,fn){if(a<=0)return;c.save();c.globalAlpha*=clamp(a);fn();c.restore()}
  function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function oval(x,y,w,h,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill();
  }
  function line(points,color,width=4,fill=false){
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    if(fill){c.closePath();c.fillStyle=color;c.fill()}
    else{c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  }
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    box(x-r,y-r,2*r,2*r,g);
  }
  function ring(x,y,r,h,angle,color,w){
    c.beginPath();c.ellipse(x,y,r,h,angle,0,tau);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function scatter(x,y,p,colors,count=38,reach=330){
    fade(1-p*p,()=>{for(let i=0;i<count;i++){
      const a=i*2.39996,r=(.36+(i*37%67)/100)*reach*Math.sqrt(p),s=(4+i%11)*(1-p*.5);
      at(x+Math.cos(a)*r,y+Math.sin(a)*r+p*p*125,1,i+p*6,()=>box(-s/2,-s/2,s,s,colors[i%colors.length]));
    }});
  }
  function crown(X,Y,k=1,angle=0){
    at(X,Y,k,angle,()=>{
      if(king?.naturalWidth&&king.complete){c.drawImage(king,-50,-50,100,100);return}
      const white='#fbf1db';
      box(-5,-44,10,26,white);box(-14,-36,28,9,white);
      line([-34,-21,0,-13,34,-21,18,14,32,39,-32,39,-18,14],white,0,true);
      box(-22,12,44,4,'#605673');
    });
  }
  c.save();c.lineJoin='round';c.lineCap='round';
  if(poster){
    box(0,0,800,800,'#17243a');
    for(let i=0;i<64;i++)if((i+(i>>3))%2)box(i%8*100,(i>>3)*100,100,100,'#203049');
  }
  const cover=ease(t,0,.17),release=1-ease(t,.83,1);
  c.globalAlpha*=release;
  const dim=id==='paw' ? .24 : id==='bones' ? .98 : .78;
  fade(cover*dim,()=>box(0,0,800,800,'#060915'));
  if(id==='soul'){
    const a=ease(t,.05,.31),X=mix(x,400,a),Y=mix(y,383,a);
    fade(1-ease(t,.04,.18),()=>crown(x,y));
    const split=ease(t,.44,.63),burst=phase(t,.61,.92);
    glow(X,Y,260,'#d41a4744');
    const heart=['01110001110','11111011111','11111111111','11111111111','01111111110','00111111100','00011111000','00001110000','00000100000'];
    const size=(poster?24:16)*(.35+.65*a)*(1+.045*Math.sin(t*46));
    fade(ease(t,.06,.17)*(1-burst),()=>{
      for(let j=0;j<heart.length;j++)for(let i=0;i<11;i++)if(heart[j][i]==='1'){
        const sign=i<[5,5,6,5,6,5,4,5,6][j]?-1:1;
        const u=(i-5.5)*size+sign*(split*29+burst*(20+i%3*60));
        const v=(j-4.5)*size+split*sign*12+burst*burst*(i*23+30);
        box(X+u,Y+v,size+.3,size+.3,j===1&&i===2?'#ffb1b1':j>5?'#ce153c':'#ff3153');
      }
    });
    if(burst)scatter(400,385,burst,['#ff294d','#ff8388','#d31748'],56);
    if(poster||t>.2&&t<.62)for(let i=0;i<18;i++)box(400+Math.cos(i*2.4)*(190+i*6),380+Math.sin(i*2.4)*(150+i*6),6,6,'#fa617d');
  }else if(id==='totem'){
    fade(1-ease(t,0,.22),()=>crown(x,y,1-.6*cover));
    const rise=ease(t,.03,.43),fall=phase(t,.6,.94),gap=ease(t,.56,.77);
    const Y=450-65*rise+fall*fall*230;
    glow(400,Y,330,'#d9b73748');
    const rows=['....gggggg....','...gYYYYYYg...','...gYyyyyYg...','...gGEEGEEg...','...gGEEGEEg...','...gYYggYYg...','gg..ggyygg..gg','gYgggYGGYgggYg','.gYYyGEEGyYYg.','..gggYGGYggg..','....gYYYYg....','....gYyyYg....','....gYggYg....','....gg..gg....'];
    const palette={g:'#ae702d',Y:'#ffdb65',y:'#fff3ae',G:'#384737',E:'#55e9a1'};
    fade(rise*(1-fall),()=>{for(const side of [-1,1]){
      at(400+side*gap*142,Y+side*gap*22,(poster?1.24:1)*(.72+.28*rise),side*gap*.62,()=>{
        rows.forEach((row,j)=>[...row].forEach((v,i)=>{
          if(v==='.'||(i<([7,7,6,7,8,7,6,7,8,7,7,6,7,7][j])?-1:1)!==side)return;
          box((i-7)*18,(j-7)*18,18.3,18.3,palette[v]);
        }));
        if(t>.47&&t<.61)line([0,-126,-18,-81,18,-54,-18,-9,18,18,-18,68,0,126],'#3b2420',6*ease(t,.47,.56));
      });
    }});
    for(let i=0;i<22;i++)fade(rise*(1-fall),()=>box(400+Math.sin(i*5)*225,400+Math.cos(i*3)*183-50*Math.min(t,.43),8,8,i%2?'#eabb4b':'#67edb7'));
    if(fall)scatter(400,Y,fall,['#fed564','#66e8a9','#99622f']);
  }else if(id==='paw'){
    const side=x>400?1:-1,hit=ease(t,.44,.72),reach=ease(t,.07,.45)-ease(t,.59,.9);
    const X=poster?460:x,Y=poster?440:y;
    crown(X-side*hit*940,Y+hit*hit*300-155*Math.sin(hit*Math.PI),poster?1.42:1,-side*hit*7);
    at(X+side*(1040*(1-reach)+74-150*hit),Y-48+22*Math.sin(t*9),poster?1.42:1,-side*.19,()=>{
      c.scale(-side,1);
      const outline='#572f29',orange='#ea8c42',milk='#ffedcd';
      box(-1120,-79,1108,158,outline);box(-1120,-72,1112,144,orange);
      box(-1120,40,1112,32,milk);
      for(let j=0;j<11;j++){
        const s=-75-j*80;
        line([s,-72,s+32,-72,s+14,-4,s-3,-29],'#b95227',0,true);
      }
      oval(5,0,88,87,outline);oval(5,0,81,80,milk);
      for(let j=0;j<3;j++){
        const px=j===1?73:53,py=(j-1)*47;
        oval(px,py,42,37,outline);oval(px-2,py,38,31,milk);
      }
      oval(28,0,45,66,milk);
      line([49,-23,70,-22],outline,4);line([49,23,70,22],outline,4);
      line([-25,-66,2,-54,-17,-39,-5,-26,-44,-12,-53,-54],orange,0,true);
    });
    if(hit)scatter(X,Y,hit,['#ffdb7b','#fff5da'],17,180);
  }else if(id==='light'){
    const X=poster?400:x,Y=poster?551:y;
    // Silhouettes against the descending column, with lit windows.
    fade(cover*.7,()=>{
      for(let j=0;j<12;j++){
        const h=65+(j*73%170),u=j*70-17;
        box(u,800-h,66,h,'#101020');
        for(let row=1;row*20<h;row++)for(let col=0;col<4;col++)
          if((row*7+col*13+j)%5<2)box(u+8+col*14,800-h+row*20,7,9,'#db9f43');
      }
    });
    const power=ease(t,.15,.46),blast=ease(t,.46,.66),base=mix(400,X,power);
    fade(1-blast,()=>crown(X,Y,1.1));
    glow(base,215,470,'#ffb92662');
    const center=poster?272:mix(250,Math.max(100,Y-240),power);
    fade(cover,()=>{
      c.save();c.shadowColor='#ffb51e';c.shadowBlur=14;
      for(let j=0;j<4;j++)ring(base,center,(145+67*j)*power,37+24*j,(j-1.5)*.49+t*.42,'#ffe460',4);
      for(let j=0;j<12;j++){
        const a=j*tau/12+t*.28;
        line([base,center,base+Math.cos(a)*144,center+Math.sin(a)*69,base+Math.cos(a+.13)*230,center+Math.sin(a+.13)*124,base+Math.cos(a)*510,center+Math.sin(a)*285],'#ffda51',3);
      }
      c.restore();
    });
    const tail=mix(-100,Y+125,ease(t,.29,.52));
    for(const [w,color] of [[150,'#ffc03855'],[92,'#ffdc5299'],[60,'#ffea81'],[31,'#fffde2']]){
      const r=w*(.16+.84*power)*(1+blast*1.35);
      line([base-r,-1,base+r,-1,base+r*.66,tail,base-r*.66,tail],color,0,true);
    }
    glow(X,Y,40+340*blast,'#fff5b4db');
    if(blast)scatter(X,Y,blast,['#ffe677','#fffde8','#493821'],44,400);
  }else if(id==='bones'){
    const enter=ease(t,.05,.29),fall=ease(t,.63,.74);
    // Letterbox closes around the condemned king, then the bars rise in sequence.
    const bars=ease(t,.02,.22);
    box(0,0,800,72*bars,'#030307');box(0,800-72*bars,800,72*bars,'#030307');
    const X=mix(x,400,enter),Y=mix(y,447,enter);
    glow(400,360,360,'#473a7355');
    const bone=(x,y,len,r,w=12)=>at(x,y,1,r,()=>{
      box(-w/2,-len/2,w,len,'#f3f0e2');
      for(const d of [-1,1])for(const s of [-1,1])oval(w*.46*s,d*len/2,w*.68,w*.68,'#f3f0e2');
    });
    fade(enter,()=>{
      for(let i=-2;i<=2;i++){
        const h=140-Math.abs(i)*34;
        box(400+i*132-46,0,92,h,'#201e36');
        line([354+i*132,h,400+i*132,h+45,446+i*132,h],'#201e36',0,true);
        bone(400+i*132,h-14,50,Math.PI/4,8);bone(400+i*132,h-14,50,-Math.PI/4,8);
      }
      for(let i=0;i<4;i++)box(125-i*26,573+i*25,550+i*52,11,'#484465');
      for(const side of [-1,1]){
        for(let i=0;i<4;i++){
          const up=ease(t,.19+i*.045,.34+i*.045);
          bone(400+side*(318-i*53),440+(1-up)*490,215-35*i,0,15);
        }
        bone(400+side*(228-170*fall),376,327,side*(-.54+fall*1.28),26);
      }
      const blade=205+257*fall-48*Math.sin(Math.PI*phase(t,.48,.63));
      line([335,blade-97,465,blade-97,465,blade-18,400,blade+33,335,blade-18],'#e8e5f4',0,true);
      line([335,blade-18,400,blade+33,465,blade-18,400,blade+10],'#9c91bc',0,true);
      box(323,blade-107,154,14,'#ffc564');
    });
    fade(1-fall,()=>crown(X,Y,1+enter*.68));
    if(!poster)fade(ease(t,.25,.35)*(1-ease(t,.64,.73)),()=>{
      c.textAlign='center';c.font='bold 30px monospace';c.fillStyle='#ffda91';
      c.fillText(globalThis.document?.documentElement?.lang==='ru'?'ПРИГОВОР  •  МАТ':'VERDICT  •  CHECKMATE',400,697);
    });
    if(fall)scatter(400,446,phase(t,.68,.95),['#f7f0da','#cf536d','#b0a2dd'],48);
  }
  c.restore();
}

// Original short scores. Route all notes through the existing sound switch.
function score(id,bus){
  const audio=bus?.(),nodes=[];
  if(!audio)return ()=>{};
  const {ctx,master}=audio;
  function note(hz,delay,duration,volume=.12,type='sine',end=hz){
    const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+delay;
    o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+.018);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g);g.connect(master);o.onended=()=>{o.disconnect();g.disconnect()};
    o.start(t);o.stop(t+duration+.01);nodes.push(o);
  }
  if(id==='soul'){
    [76,79,83,81,76,74,71,67,69,64].forEach((m,i)=>{
      const hz=440*2**((m-69)/12);
      note(hz,[.12,.32,.72,.92,1.31,1.55,1.78,2.25,2.42,2.76][i],i===9 ? .82 : .35,.065,'square');
    });
    [165,131,147,123].forEach((f,i)=>note(f,.1+i*.7,.85,.18,'triangle'));
    note(1130,2.25,.25,.09,'triangle',140);
  }else if(id==='totem'){
    [330,494,660,784].forEach((f,i)=>note(f,.18+i*.34,.93,.1));
    [1046,790,554,294].forEach((f,i)=>note(f,2.37+i*.09,.46,.085,'triangle',f*.65));
  }else if(id==='paw'){
    note(340,.65,.6,.1,'sine',128);note(145,1.24,.19,.3,'triangle',51);
    note(590,1.5,.18,.1,'triangle',865);note(865,1.68,.46,.11,'triangle',392);
  }else if(id==='light'){
    [196,294,392,587,784].forEach((f,i)=>note(f,.12+i*.19,1.72,.1,'sine',f*1.03));
    note(190,1.52,1.4,.28,'triangle',38);
  }else{
    [0,.67,1.3,1.65,2.25].forEach((s,i)=>note(i%2?174:110,s,.35,.23,'triangle',60));
    note(440,2.88,.5,.13,'triangle',52);note(88,3.3,1.1,.26,'triangle',36);
  }
  return ()=>{for(const n of nodes)try{n.stop()}catch{}};
}

export function createFinishers(bus){
  let current=null;
  function clear(){
    const job=current;if(!job)return;
    current=null;cancelAnimationFrame(job.frame);job.stop();
    job.canvas.remove();job.cell?.classList.remove('fx-victim');job.host.classList.remove('finishing');
  }
  function finish(){
    const callbacks=current?.after||[];
    clear();for(const fn of callbacks)fn();
  }
  function play(host,board,id,index,preview=false){
    const item=finisherById(id);
    if(!item||!host||document.hidden||(!preview&&(!motionAllowed()||index<0||index>=64)))return false;
    clear();
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
    if(!c)return false;
    canvas.width=canvas.height=800;canvas.className='finisher-canvas';canvas.setAttribute('aria-hidden','true');
    const cell=board?.children[index],king=cell?.querySelector('img.piece');
    const job={canvas,host,cell,after:[],stop:()=>{}};
    current=job;
    host.append(canvas);host.classList.add('finishing');cell?.classList.add('fx-victim');
    const X=index%8*100+50,Y=(index>>3)*100+50;
    let start;
    function frame(now){
      if(current!==job)return;
      if(!canvas.isConnected||document.hidden||(!preview&&(!motionAllowed()||!cell?.isConnected)))return finish();
      start??=now;
      const t=clamp((now-start)/item.ms);
      if(t>=1)return finish();
      c.clearRect(0,0,800,800);
      try{paintFinisher(c,id,t,X,Y,king)}catch(error){console.warn(error);return finish()}
      job.frame=requestAnimationFrame(frame);
    }
    try{job.stop=score(id,bus)}catch{}
    job.frame=requestAnimationFrame(frame);
    return true;
  }
  return {play,clear,finish,after(fn){if(current)current.after.push(fn);else fn()}};
}
