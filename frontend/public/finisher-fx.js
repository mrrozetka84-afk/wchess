import {finisherById} from './finishers.js';
import {motionAllowed} from './motion.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const phase=(t,a,b)=>clamp((t-a)/(b-a));
function ease(t,a,b){const x=phase(t,a,b);return x*x*(3-2*x)}
const tau=Math.PI*2;
const mix=(x,y,k)=>x+(y-x)*k;

const salvo=[.33,.455,.58];
// Pick three distinct firing lanes, always facing inward from the far edges.
function battery(x,y,poster){
  if(poster)return [[137,269],[663,269],[400,596]];
  const u=x<400?680:120,v=y<400?680:120;
  const inset=a=>Math.min(680,Math.max(120,a));
  return [[u,inset(y)],[inset(x),v],[u,v]];
}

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
  const dim=id==='paw' ? .24 : id==='bones' ? .83 : id==='light' ? .19 : .78;
  if(id!=='soul')fade(cover*dim,()=>box(0,0,800,800,'#060915'));
  if(id==='soul'){
    // Cut both halves and the falling fragments from the actual board image.
    fade(cover,()=>box(0,0,800,800,'#000000'));
    const split=ease(t,.17,.212),burst=phase(t,.46,.8);
    const k=poster?2.45:1;
    const seam=[0,-54,0,-20,-6,-12,4,-3,-5,9,3,18,-2,31,0,54];
    fade(cover*(1-burst),()=>glow(x,y,105*k,'#d6375277'));
    function shard(sign,top,bottom){
      c.save();
      c.beginPath();c.moveTo(seam[0],seam[1]);
      for(let i=2;i<seam.length;i+=2)c.lineTo(seam[i],seam[i+1]);
      c.lineTo(sign*54,54);c.lineTo(sign*54,-54);c.closePath();c.clip();
      c.beginPath();c.moveTo(0,top);c.lineTo(sign*56,top-13);
      c.lineTo(sign*56,bottom-13);c.lineTo(0,bottom);c.closePath();c.clip();
      crown(0,0);
      c.restore();
    }
    c.save();c.shadowColor='#ff4869';c.shadowBlur=cover*6;
    if(!split)crown(x,y,k);
    else fade(1-ease(t,.625,.8),()=>{
      for(const sign of [-1,1]){
        const X=x+sign*7*k*split,Y=y+sign*2*k*split;
        at(X,Y,k,sign*.044*split,()=>{
          if(!burst)return shard(sign,-80,80);
          const cuts=[-80,-25,-6,9,26,80];
          for(let i=0;i<5;i++){
            const vx=sign*(92+(i*83+sign*29)%175),vy=63*i-205;
            at(vx*burst,vy*burst+292*burst*burst,1-.48*burst,sign*(i-2.6)*burst,
              ()=>shard(sign,cuts[i],cuts[i+1]));
          }
        });
      }
    });
    c.restore();
    if(burst)scatter(x,y,burst,['#ff294d','#ff8388','#d31748'],28,212);
  }else if(id==='totem'){
    fade(1-ease(t,0,.22),()=>crown(x,y,1-.6*cover));
    const rise=ease(t,.03,.43),fall=phase(t,.6,.94),gap=ease(t,.56,.77);
    const Y=450-65*rise+fall*fall*230;
    glow(400,Y,330,'#d9b73748');
    // Each row follows the supplied pixel reference, including its stepped wings.
    const rows=[
      '....brrrrb....',
      '...rggggggr...',
      '...bgWWphgb...',
      '...bdchpcdb...',
      '...bWeccWeb...',
      '...bEshhEsb...',
      '...bdchhcdb...',
      'bbbbrcggcrbbbb',
      'bpcbhcccccbcpb',
      '.bbbgWhggcbbb.',
      '...bpccccdb...',
      '...brrrrrrb...',
      '....bdccdb....',
      '....bdccdb....',
      '.....bbbb.....'
    ];
    const palette={
      b:'#804415',r:'#99551e',d:'#b77536',c:'#d69a58',
      g:'#eed282',p:'#f8e79b',h:'#fff6bf',W:'#fffef2',
      e:'#51ed84',E:'#27e77e',s:'#00ad4d'
    };
    // Trace the same stair-step seam that divides the pixels into two pieces.
    const seam=[7,7,6,7,7,8,7,6,7,8,7,7,6,7,7];
    const scale=(poster?1.24:1)*(.72+.28*rise);
    fade(rise*(1-fall),()=>{
      for(const side of [-1,1]){
        at(400+side*gap*142,Y+side*gap*22,scale,side*gap*.62,()=>{
          rows.forEach((row,j)=>[...row].forEach((v,i)=>{
            if(v==='.'||(i<seam[j]?-1:1)!==side)return;
            box((i-7)*18,(j-7.5)*18,18.3,18.3,palette[v]);
          }));
        });
      }
      const crack=ease(t,.47,.56)*(1-ease(t,.56,.59));
      if(crack>0)at(400,Y,scale,0,()=>{
        const path=[0,-135];
        seam.forEach((cut,j)=>{
          const u=(cut-7)*18,v=(j-7.5)*18;
          path.push(u,v,u,v+18);
        });
        line(path,'#472411',4*crack);
      });
    });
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
    // The top edge is the source. No camera movement or scenery.
    const charge=ease(t,.04,.39),drop=ease(t,.405,.495);
    const impact=ease(t,.48,.54),tail=1-ease(t,.63,.82);
    const bottom=(y+39)*drop;
    fade(1-impact,()=>crown(x,y));
    fade(charge*tail,()=>glow(x,0,125,'#ffe690ce'));
    if(drop>0&&tail>0){
      const width=(9+42*impact)*tail;
      fade(tail,()=>{
        for(const [scale,color] of [[1.75,'#ffbd2526'],[1.23,'#ffd64b70'],[1,'#ffe675'],[.76,'#fffac2'],[.55,'#fffffa']]){
          const r=width*scale;
          box(x-r,0,r*2,bottom,color);
        }
        glow(x,bottom,40+97*impact,'#fff4ae');
      });
    }
    fade(impact*tail,()=>glow(x,y,134,'#fffacd'));
    if(impact)scatter(x,y,phase(t,.5,.85),['#ffe276','#fffce4'],16,123);
  }else if(id==='bones'){
    const ivory='#fffdf2',shade='#aec4d5',ink='#080e1a',ice='#6ceaff';
    const impact=ease(t,.595,.64);
    const gun=(open,power)=>{
      // Twin hinged tusks around a hexagonal bore, with a rook crest.
      const plate=(points,color)=>line(points,color,0,true);
      plate([-67,-27,-47,-30,-49,-13,-37,-11,-36,-29,-22,-32,-22,32,-36,29,-37,11,-49,13,-47,30,-67,27,-57,0],shade);
      plate([-51,-15,-31,-42,1,-37,23,-23,18,0,23,23,1,37,-31,42,-51,15],ivory);
      plate([-33,0,-12,-15,14,-13,28,0,14,13,-12,15],ink);
      for(const side of [-1,1]){
        c.save();c.scale(1,side);
        plate([-41,14,-27,34,8,24,-8,12],ink);
        plate([-26,20,-21,28,-9,22,-14,17],power>.1?ice:shade);
        plate([-31,39,-6,32,14,21,6,36,-24,45],shade);
        at(5,20,1,-.28+open*.82,()=>{
          plate([-9,-8,40,-9,59,2,43,9,10,9,-7,4],ivory);
          plate([5,-8,10,-16,15,-8,22,-8,28,-19,33,-8],ivory);
          plate([0,5,39,2,59,2,43,9,10,9],shade);
        });
        c.restore();
      }
      plate([-32,0,-20,-7,-13,0,-20,7],ice);
      fade(power,()=>{
        glow(26,0,42,'#57dfffcc');
        oval(25,0,8+power*7,8+power*7,'#ffffff');
      });
    };
    fade(cover,()=>glow(x,y,108,'#65bbff6b'));
    fade(1-impact,()=>crown(x,y));
    const shots=battery(x,y,poster).map(([u,v],n)=>{
      const fire=salvo[n],age=t-fire;
      const enter=ease(age,-.31,-.17),leave=ease(t,.78,.9);
      const power=ease(age,-.14,-.01)*(1-ease(t,.7,.8));
      const recoil=18*ease(age,0,.022)*(1-ease(age,.022,.13));
      const angle=Math.atan2(y-v,x-u);
      const range=Math.hypot(y-v,x-u)+recoil+144*(1-enter+leave);
      const X=x-Math.cos(angle)*range,Y=y-Math.sin(angle)*range;
      const beam=ease(age,0,.018)*(1-ease(t,.675+n*.022,.755+n*.022));
      return {X,Y,angle,range,beam,power,age,alpha:enter*(1-leave)};
    });
    // Paint the beams behind every weapon so crossings do not hide the jaws.
    for(const {X,Y,angle,range,beam,age} of shots){
      if(!beam)continue;
      at(X,Y,1,angle,()=>{
        const end=mix(28,range+66,ease(age,0,.021));
        const width=beam*(1+.34*(1-ease(age,.022,.075)));
        for(const [w,color] of [[74,'#59caff37'],[54,'#88edff99'],[42,'#e1fdff'],[33,'#fff']])
          box(22,-w*width/2,end-22,w*width,color);
      });
    }
    for(const {X,Y,angle,power,age,alpha} of shots){
      fade(alpha,()=>at(X,Y,1,angle,()=>gun(ease(age,-.095,-.005)*(1-ease(t,.75,.84)),power)));
    }
    fade(impact*(1-ease(t,.65,.79)),()=>glow(x,y,149,'#edffff'));
    if(impact)scatter(x,y,phase(t,.61,.92),[ivory,ice,shade],36,240);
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
    note(1040,.62,.125,.095,'triangle',154);
    note(1090,1.68,.22,.11,'triangle',165);
    note(195,1.7,.54,.12,'triangle',45);
  }else if(id==='totem'){
    [330,494,660,784].forEach((f,i)=>note(f,.18+i*.34,.93,.1));
    [1046,790,554,294].forEach((f,i)=>note(f,2.37+i*.09,.46,.085,'triangle',f*.65));
  }else if(id==='paw'){
    note(340,.65,.6,.1,'sine',128);note(145,1.24,.19,.3,'triangle',51);
    note(590,1.5,.18,.1,'triangle',865);note(865,1.68,.46,.11,'triangle',392);
  }else if(id==='light'){
    // Resolve the rising chord before the strike at .495 * 3.25 seconds.
    [220,330,440,554.37,659.25,880].forEach((f,i)=>note(f,.08+i*.156,1.27-i*.135,.077,'sine'));
    note(110,.07,1.22,.13,'triangle',220);
    note(1760,1.35,.265,.085,'sine',205);
    note(162,1.609,1.28,.27,'triangle',41);
    note(94,1.609,.92,.19,'sine',49);
    [659.25,880,1318.51,1760].forEach((f,i)=>note(f,1.66+.084*i,1.3-i*.09,.046,'sine'));
  }else{
    const duration=finisherById('bones').ms/1000;
    salvo.forEach((when,n)=>{
      const start=when*duration;
      note(140+n*40,start-.53,.51,.085,'triangle',885+n*130);
      note(950,start,.22,.072,'sawtooth',105);
      note(237-n*30,start,.72,.16,'triangle',51);
      note(92,start+.035,.54,.12,'sine',39);
    });
    note(120,duration*.605,1.05,.17,'triangle',32);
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
  function play(host,board,id,index,preview=false,previewKing=null){
    const item=finisherById(id);
    if(!item||!host||document.hidden||(!preview&&(!motionAllowed()||index<0||index>=64)))return false;
    clear();
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
    if(!c)return false;
    canvas.width=canvas.height=800;canvas.className='finisher-canvas';canvas.setAttribute('aria-hidden','true');
    const cell=board?.children[index],king=preview?previewKing:cell?.querySelector('img.piece');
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
