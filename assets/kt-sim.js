// Учебная шкала КОНТУРа. Приведены только отдельные кадры вымышленного маршрута.
(() => {
  'use strict';
  const pi = Math.PI, tau = pi * 2;
  const clamp = x => Math.max(0, Math.min(1, x));
  const lerp = (a,b,f) => a+(b-a)*f;
  const scale = 4.3;
  const phases = ['Выборка паза','Обход стенки','Сверление'];
  const tools = ['Черновая фреза','Концевая фреза','Сверло'];
  const holes = [[-18,23],[18,23],[18,-23],[-18,-23]];
  // Координаты центра инструмента. Самостоятельные фрагменты без подводов и смен.
  const steps = [
    {op:0, length:3100, code:'G01 X27 Y0', at:f=>[lerp(-27,27,f),0]},
    {op:1, length:2200, code:'G01 X27 Y8', at:f=>[lerp(-27,27,f),8]},
    {op:1, length:1150, code:'G02 X27 Y-8 R8', at:f=>[27+8*Math.sin(pi*f),8*Math.cos(pi*f)]},
    {op:1, length:2200, code:'G01 X-27 Y-8', at:f=>[lerp(27,-27,f),-8]},
    {op:1, length:1150, code:'G02 X-27 Y8 R8', at:f=>[-27-8*Math.sin(pi*f),-8*Math.cos(pi*f)]},
    ...holes.map(([x,y],j)=>({
      op:2, length:1350, code:(j?'':'G81 ')+'X'+x+' Y'+y,
      at:f=>!j?[x,y]:[lerp(holes[j-1][0],x,clamp(f*2)),lerp(holes[j-1][1],y,clamp(f*2))]
    }))
  ];
  let total=0;
  steps.forEach((s,i)=>{ s.start=total; s.label='N'+(i+1)*10; total+=s.length; });
  const starts=phases.map((_,op)=>steps.find(s=>s.op===op).start);
  const frameAt=t=>steps.findIndex((s,i)=>t<s.start+s.length || i===steps.length-1);
  const stage=(w,h)=>{
    const c=document.createElement('canvas');
    c.width=w*2;c.height=h*2;
    const g=c.getContext('2d'); g.scale(2,2);
    return g;
  };
  function grad(g,x,y,w,h,colors){
    const a=g.createLinearGradient(x,y,x+w,y+h);
    colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));
    return a;
  }
  function circle(g,x,y,r,fill,edge,width=1){
    g.beginPath(); g.arc(x,y,r,0,tau);
    if(fill){g.fillStyle=fill;g.fill()}
    if(edge){g.lineWidth=width;g.strokeStyle=edge;g.stroke()}
  }
  function hole(g,x,y,r,counter){
    const face=grad(g,x-r,y-r,2*r,2*r,['#172329','#eff6ff','#647483','#f5fbff','#394647']);
    circle(g,x,y,r+1.5,face,'#54636a',.6);
    if(counter){
      circle(g,x,y,r,grad(g,x-r,y-r,2*r,2*r,['#171e26','#29323b','#c4d2d7','#4c555b']));
      circle(g,x,y+2,r-2,face,'#46525a',.5);
      for(let j=3;j<8;j+=1.1)circle(g,x,y+2,r-j,null,'#32435556',.4);
      y+=2;r*=.60;
    }
    circle(g,x,y,r,grad(g,x,y-r,0,r*2,['#536570','#111a21','#03080d','#11171c']));
    circle(g,x,y+2,r*.81,'#060a0e');
  }
  const plane=g=>g.setTransform(2,-.12,.14,1.66,672,363);
  const plate=(g,y,f,off=0)=>{
    const w=249-off,h=150-off;
    g.beginPath();
    [[-w+21,-h],[w-21,-h],[w,-h+21],[w,h-21],[w-21,h],[-w+21,h],[-w,h-21],[-w,-h+21]].forEach(([u,v])=>g.lineTo(u,v+y));
    g.closePath();g.fillStyle=f;g.fill();
  };
  // Стол, грани и следы предыдущей обработки рисуются один раз на сеанс.
  function base(){
    const g=stage(672,368);
    let seed=812;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    plane(g);
    for(let i=-4;i<=4;i++){
      const y=i*81;
      g.fillStyle=grad(g,-390,y,780,82,['#23272b','#4f575e','#363c43','#1b2024']);
      g.fillRect(-390,y,780,82);
      g.fillStyle=grad(g,0,y,0,20,['#9da6ac','#171a1f','#090c0f','#0f1318','#3d454d']);
      g.fillRect(-390,y,780,20);
      for(let j=0;j<320;j++){
        g.fillStyle=j%3?'#00000023':'#c3d6e51c';
        g.fillRect(rand()*780-410,y+21+rand()*59,rand()*85,.55);
      }
    }
    const wall=grad(g,-249,0,498,0,['#1f2629','#727f8a','#465361','#72808c','#354450','#808d97','#28313a']);
    g.save();g.shadowColor='#03070beb';g.shadowBlur=27;g.shadowOffsetY=18;plate(g,26,wall);g.restore();
    for(let j=24;j>=3;j--)plate(g,j,wall);
    for(const x of [-1,1]){
      for(const y of [-80,80]){
        g.save();g.translate(x*276,y);
        g.fillStyle=grad(g,-27,0,55,0,['#171923','#777d83','#565c63','#363c45','#14171e']);g.fillRect(-27,-34,54,68);
        hole(g,0,0,15,false);
        circle(g,0,0,11,wall);
        g.beginPath();
        for(let i=0;i<6;i++)g.lineTo(6*Math.cos(tau*i/6),6*Math.sin(tau*i/6));
        g.fillStyle='#0d1116';g.fill();g.restore();
      }
    }
    plate(g,0,grad(g,-255,-50,518,110,['#6a747a','#f7ffff','#77818a','#cad8dc','#f9ffff','#697982']));
    plate(g,0,grad(g,-226,-136,430,330,['#9eaeb7','#d6dfe3','#a0aab3','#bdc8cf','#84919d']),3);
    g.save();g.clip();
    for(let j=0;j<2800;j++){
      g.fillStyle=j%2?'#ffffff24':'#161a251d';g.fillRect(rand()*630-370,rand()*300-150,rand()*130+3,.52);
    }
    for(let y=-174;y<220;y+=88)for(let x=-345;x<345;x+=1.7){
      g.beginPath();g.arc(x,y,62+rand(),-.92,.92);
      g.strokeStyle=x%3>1?'#18263025':'#ffffff41';g.lineWidth=.55;g.stroke();
    }
    g.font='14px monospace';g.fillStyle='#eff4f7bd';g.fillText('VM  07',-22,126);
    g.fillStyle='#455260';g.fillText('VM  07',-22,125);g.restore();
    for(const x of [-206,206])for(const y of [-108,108])hole(g,x,y,23,true);
    g.setTransform(2,0,0,2,0,0);
    const vignette=g.createRadialGradient(340,180,120,340,180,390);
    vignette.addColorStop(0,'#00000000');vignette.addColorStop(1,'#080e1691');
    g.fillStyle=vignette;g.fillRect(0,0,672,368);
    return g.canvas;
  }
  function floorTexture(){
    const g=stage(404,150);
    g.fillStyle=grad(g,0,0,404,120,['#536471','#94a4ae','#637481','#a7b3b9','#576973']);g.fillRect(0,0,404,150);
    for(let x=85;x<320;x+=1.42){
      circle(g,x,75,38,null,'#23354655',.7);circle(g,x,75,37.4,null,'#effcff73',.6);
    }
    for(let i=0;i<32;i++){
      g.beginPath();g.roundRect(32+i*.62,19+i*.62,340-1.24*i,112-1.24*i,56-i*.62);
      g.strokeStyle=i%2?'#ffffff4f':'#15263049';g.lineWidth=.5;g.stroke();
    }
    return g.canvas;
  }
  function path(i,f){
    const p=new Path2D(),s=steps[i];
    const segments=i===2||i===4?Math.ceil(f*56):1;
    for(let j=0;j<=segments;j++){
      const [x,y]=s.at(f*j/Math.max(1,segments));
      p.lineTo(x*scale,-y*scale);
    }
    return p;
  }
  function carve(g,layer,grain,i,f){
    layer.clearRect(-202,-75,404,150);
    layer.lineCap='round';layer.lineJoin='round';
    const tracks=[];
    for(let j=0;j<5&&j<=i;j++)tracks.push(path(j,j===i?f:1));
    function trace(color,extra){
      layer.strokeStyle=color;
      tracks.forEach((p,j)=>{layer.lineWidth=scale*(j===0?19:10)+extra;layer.stroke(p)});
    }
    trace('#eef7fe',3);
    trace(grad(layer,-169,0,338,0,['#192029','#3c4956','#17212c','#344553','#121a20']),0);
    layer.save();layer.globalCompositeOperation='source-atop';layer.translate(0,10);
    trace(grain,-4);
    layer.restore();
    g.drawImage(layer.canvas,-202,-75,404,150);
  }
  // Проекция фрезы и оправки. Наружные блики не вращаются вместе с канавками.
  function spindle(g,x,y,op,angle,lift){
    const drill=op===2,r=[40.85,21.5,10.75][op];
    g.save();g.translate(x,y);
    const sh=g.createRadialGradient(10,0,1,10,0,r+23);
    sh.addColorStop(0,'#04080bc0');sh.addColorStop(1,'#04080b00');
    circle(g,10,0,r+23,sh);
    g.translate(0,-lift);
    const flute=drill?'#556472':'#d9aa57',shine=drill?'#c5dae8':'#ffe6ad';
    const metal=grad(g,-r,0,2*r,0,['#2d2925',flute,shine,flute,'#574433','#141719']);
    g.save();g.beginPath();g.rect(-r,-57,2*r,57);g.arc(0,0,r,0,pi);g.clip();
    g.fillStyle=metal;g.fillRect(-r,-57,r*2,57+r);
    const pitch=drill?20:1.04*r;
    for(let j=-5;j<4;j++){
      const h=(j+(angle%1))*pitch;
      g.beginPath();g.moveTo(-r,h-r*.61);g.bezierCurveTo(-r*.45,h-r*.2,r*.36,h-.16*r,r,h+.65*r);
      g.strokeStyle='#282421d6';g.lineWidth=pitch*.52;g.stroke();
      g.strokeStyle='#fcf1d88a';g.lineWidth=1;g.stroke();
    }
    g.restore();
    if(drill)g.translate(0,4);
    const R=op===0?47:drill?27:35;
    const chuck=grad(g,-R,0,R*2,0,['#101418','#475464','#a5b2bc','#435261','#202a33','#3e4c57','#0b1115']);
    for(let j=0;j<29;j++)circle(g,0,-36-j,R,chuck);
    for(let j=0;j<4;j++){
      circle(g,0,-42-j*4,R,null,j%2?'#141c22':'#7b878d',1.45);
    }
    const face=grad(g,-R,-70,2*R,46,['#727f87','#eef2ed','#697784','#323f48','#becbd2']);
    circle(g,0,-65,R,face,'#141a20',1);
    circle(g,0,-65,R-2,chuck);
    for(let j=0;j<15;j++){
      const a=j*tau/15+angle*tau/15;circle(g,(R-8)*Math.cos(a),-65+(R-8)*Math.sin(a),3,'#15191e','#6d7982',.7);
    }
    circle(g,0,-65,R-13,face,'#0e1216',2);
    circle(g,0,-65,R-17,chuck,'#253038');
    circle(g,0,-65,R-20,face,'#b7c1c6');
    circle(g,0,-65,8,'#20272f','#73808c');
    g.restore();
  }
  function scene(canvas){
    const g=canvas.getContext('2d'), blank=base(), layer=stage(404,150);
    layer.translate(202,75);
    const grain=layer.createPattern(floorTexture(),'no-repeat');
    grain.setTransform(new DOMMatrix().translate(-202,-75).scale(.5));
    return (i,f,time,accent)=>{
      const step=steps[i], [u,v]=step.at(f),x=u*scale,y=-v*scale;
      g.resetTransform();g.drawImage(blank,0,0);plane(g);
      carve(g,layer,grain,i,f);
      const drilling=i>=5;
      const sink=clamp((f-(i===5?0:.5))*(i===5?2.3:4));
      holes.forEach(([a,b],j)=>{
        if(j+5<i||(j+5===i&&sink>0))hole(g,a*scale,-b*scale,10.75*(j+5===i?sink:1),false);
        else{
          circle(g,a*scale,-b*scale,11,null,'#31445091',1);
          circle(g,a*scale,-b*scale,2,'#31445091');
        }
      });
      g.save();g.setLineDash([6,5]);
      for(let j=0;j<5;j++){
        if(j<i)continue;
        const p=path(j,1);
        g.lineWidth=2;g.strokeStyle='#18252b95';g.stroke(p);
        g.lineWidth=1;g.strokeStyle='#d2e1e6';g.stroke(p);
      }
      if(drilling){
        g.beginPath();holes.forEach(([a,b])=>g.lineTo(a*scale,-b*scale));
        g.strokeStyle='#7edafe';g.lineWidth=1.6;g.stroke();
      }
      g.restore();
      for(let j=0;j<5&&j<=i;j++){
        const p=path(j,j===i?f:1);
        g.strokeStyle='#14232d99';g.lineWidth=4;g.stroke(p);
        g.strokeStyle=i===j?accent:'#8ee8d7';g.lineWidth=2;g.stroke(p);
      }
      const lift=drilling?Math.max(1-sink,clamp((f-.83)/.17))*20:0;
      spindle(g,x,y,step.op,time/160,lift);
      circle(g,x,y,5,accent,'#1b252e',1.6);
    };
  }
  const icon=d=>'<svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="'+d+'"/></svg>';
  const play=icon('M4 2L17 10 4 18Z'),pause=icon('M4 3H8V17H4ZM12 3H16V17H12Z');
  window.mountKtSim=(root,state={})=>{
    root.innerHTML=`<div class="ks-lab">
      <div class="ks-main">
        <div class="ks-view">
          <canvas width="1344" height="736" role="img" aria-label="Учебная деталь с продольным пазом и отверстиями"></canvas>
          <div class="ks-caption"><span></span><span></span></div>
        </div>
        <div class="ks-side">
          <div class="ks-steps" role="group" aria-label="Переход к операции">${phases.map((name,i)=>`<button type="button" data-op="${i}"><span>T0${i+1}</span> ${name}</button>`).join('')}</div>
          <div class="ks-block"><span></span><code></code><div></div></div>
        </div>
      </div>
      <div class="ks-timeline">
        <button type="button" data-play></button>
        <button type="button" data-prev aria-label="Предыдущий кадр">${icon('M4 3H6V17H4ZM16 3L6 10L16 17Z')}</button>
        <button type="button" data-next aria-label="Следующий кадр">${icon('M14 3H16V17H14ZM4 3L14 10L4 17Z')}</button>
        <input type="range" min="0" max="${total}" step="1" aria-label="Положение на шкале обработки">
        <button type="button" data-rate></button>
      </div>
      <div class="ks-note">Учебные фрагменты FANUC. Время условное. Смена инструмента и подводы пропущены.</div>
    </div>`;
    const q=s=>root.querySelector(s),lab=q('.ks-lab'),slider=q('input'),button=q('[data-play]'),speed=q('[data-rate]');
    const phasesUI=[...lab.querySelectorAll('[data-op]')],paint=scene(q('canvas'));
    const frameText=q('.ks-caption span'),position=q('.ks-caption span:last-child');
    const accent=getComputedStyle(frameText).color;
    const rates=[.5,1,2], events=new AbortController();
    const on=(el,type,fn)=>el.addEventListener(type,fn,{signal:events.signal});
    let t=Number.isFinite(state.time)?clamp(state.time/total)*total:5460;
    let rate=rates.includes(state.rate)?state.rate:1;
    let request=0,last=0,previous=-1;
    const number=n=>n.toFixed(1).replace('.',',');
    function render(){
      const i=frameAt(t),s=steps[i],f=(t-s.start)/s.length,[x,y]=s.at(f);
      const pos='X '+number(x)+'   Y '+number(y);
      const title='Кадр '+(i+1)+' / '+steps.length;
      if(previous!==i || t===total || t===0 || state.time===total || state.time===0){
        previous=i;
        phasesUI.forEach((b,index)=>b.setAttribute('aria-pressed',String(index===s.op)));
        frameText.textContent=title;
        q('.ks-block span').textContent=tools[s.op];
        q('.ks-block code').textContent=s.label+' '+s.code;
        q('.ks-block div').textContent=t===total?'Обработка завершена':s.op===0?'Прямой проход':s.op===1?(i%2?'Стенка паза':'Дуга по часовой'):'Отверстие '+(i-4)+' из 4';
        q('[data-prev]').disabled=t===0;q('[data-next]').disabled=t===total;
      }
      if(position.textContent!==pos)position.textContent=pos;
      slider.value=Math.round(t);
      slider.setAttribute('aria-valuetext',title+' · '+phases[s.op]+' · '+pos);
      state.time=t;state.rate=rate;
      paint(i,f,t,accent);
    }
    function labels(){
      speed.textContent=String(rate).replace('.',',')+'×';
      speed.setAttribute('aria-label','Скорость показа '+speed.textContent+'. Изменить скорость');
      button.innerHTML=request?pause+'Пауза':play+(t===total?'Повтор':'Пуск');
    }
    function stop(){cancelAnimationFrame(request);request=0;labels()}
    function seek(value){t=value;stop();render()}
    const allowFrame=window.vmQuality?.gate(lab,false)??(()=>true);
    function tick(now){
      if(!allowFrame(now)){request=requestAnimationFrame(tick);return}
      t=Math.min(total,t+Math.max(0,now-last)*rate);last=now;
      if(t>=total)stop();else request=requestAnimationFrame(tick);
      render();
    }
    on(button,'click',()=>{
      if(request)return stop();
      if(t===total)t=0;
      last=performance.now();request=requestAnimationFrame(tick);labels();
    });
    on(slider,'input',()=>seek(slider.valueAsNumber));
    on(speed,'click',()=>{rate=rates[(rates.indexOf(rate)+1)%rates.length];state.rate=rate;labels()});
    phasesUI.forEach((b,i)=>on(b,'click',()=>seek(starts[i])));
    on(q('[data-prev]'),'click',()=>seek(steps[Math.max(0,frameAt(t)-1)].start));
    on(q('[data-next]'),'click',()=>seek(steps[frameAt(t)+1]?.start??total));
    on(document,'visibilitychange',()=>{if(document.hidden)stop()});
    labels();render();
    return ()=>{events.abort();stop()};
  };
})();
