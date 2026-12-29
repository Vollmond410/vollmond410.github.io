/* Локальные слои неба и оптики. Все расчёты геометрии осадков — в CSS-пикселях. */
(()=>{
'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const clamp=x=>Math.min(1,Math.max(0,x));
const layer=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const playing=()=>!reduced.matches&&!document.documentElement.classList.contains('paused');

function cumulonimbus(source) {
  // Свет от верхней кромки, собственная тень по плотности соседних слоёв.
  const n=source.width,out=layer(n,n),c=out.getContext('2d',{willReadFrequently:true});
  c.drawImage(source,0,0);
  const a=c.getImageData(0,0,n,n),pixels=a.data,density=new Float32Array(n*n);
  for(let i=0;i<density.length;i++)density[i]=pixels[4*i+3]/255;
  for(let i=0;i<density.length;i++){
    let shadow=0;
    for(const d of [3,7,13,22,32])shadow+=density[i-d*n+d]||0;
    const k=clamp(.65+.9*density[i]-1.12*shadow);
    pixels[4*i]=33+182*k;pixels[4*i+1]=45+178*k;pixels[4*i+2]=58+172*k;
    pixels[4*i+3]=255*clamp(density[i]*1.7);
  }
  c.putImageData(a,0,0);return out;
}

function ice(w,h) {
  // Ветвление кристаллов считаем только при изменении размера.
  const s=Math.min(1,1040/w,780/h),out=layer(w*s,h*s),c=out.getContext('2d');
  let seed=127;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function frond(x,y,a,r,order){
    const dx=Math.cos(a)*r,dy=Math.sin(a)*r;
    c.moveTo(x,y);c.lineTo(x+dx,y+dy);
    if(!order)return;
    for(let i=1;i<=5;i++){
      const u=i*.157;
      for(const sign of [-1,1])frond(x+dx*u,y+dy*u,a+sign*(.7+rand()*.28),r*(.28+rand()*.23)*(1-u),order-1);
    }
  }
  for(let edge=0;edge<4;edge++){
    c.save();
    c.translate(edge===1||edge===2?out.width:0,edge>1?out.height:0);
    c.rotate(edge*Math.PI/2);
    const length=edge%2?out.height:out.width;
    const thick=Math.min(out.width,out.height)*.13;
    const fade=c.createLinearGradient(0,0,0,thick);
    fade.addColorStop(0,'#def4ff80');fade.addColorStop(.4,'#accce42e');fade.addColorStop(1,'#abcdea00');
    c.fillStyle=fade;c.fillRect(0,0,length,thick);
    c.strokeStyle='#d5efff';c.lineWidth=.72;
    for(let x=0;x<length;x+=2+rand()*7){
      const size=thick*(.18+rand()*.7+.4*Math.cos(x/length*6.28)**6);
      c.globalAlpha=.12+rand()*.39;
      c.beginPath();frond(x,0,1.05+rand(),size,2);c.stroke();
    }
    c.restore();
  }
  return out;
}

function environment(hero,ctx,clouds) {
  const balls=[],compact=matchMedia('(max-width: 760px), (pointer:coarse)');
  let canopy,crystals,amount=0,oldW,oldH;
  let tier=compact.matches?1:2,span=0,misses=0;
  function sample(ms){
    // Гистерезис вместо ежекaдрового пересоздания буферов и смены качества.
    if(ms>400)return;
    span+=ms;
    if(ms>54)misses+=ms;
    if(span<2300)return;
    const cap=compact.matches?1:2;
    const next=Math.min(cap,Math.max(0,tier+(misses>span*.32?-1:misses<span*.055?1:0)));
    if(next!==tier){tier=next;hero.dataset.quality=['low','balanced','full'][tier]}
    span=misses=0;
  }
  function sky(t,night,clear,stamp){
    canopy??=clouds.map(cumulonimbus);
    const phase=t*.17,lit=(1-night)*clear*(.67+.27*Math.sin(phase));
    ctx.save();
    for(let i=0;i<6;i++){
      const x=-510+((i*423+350+t*(i%2?8:4))%2060);
      if(x>1400)continue;
      stamp(canopy[i%2],x,36+(i%3)*36,790,295+(i%2)*89,(.20+.12*(1-clear))*(1-night*.72));
    }
    const shade=ctx.createLinearGradient(0,0,1080,350);
    const center=.5+.3*Math.sin(phase*.49);
    for(const [u,color] of [[center-.2,'#0e192300'],[center,'#0e1923'],[center+.2,'#0e192300']])shade.addColorStop(u,color);
    ctx.globalAlpha=.16*(1-night);ctx.fillStyle=shade;ctx.fillRect(0,0,1130,620);
    if(lit>.003){
      ctx.globalCompositeOperation='screen';
      for(let i=0;i<5;i++){
        ctx.save();
        ctx.translate(884+Math.cos(phase*.6)*94,-8);
        ctx.rotate(.27+i*.122+Math.sin(phase*.4)*.06);
        ctx.scale(1,4.7);
        const g=ctx.createRadialGradient(0,36,0,0,36,82);
        g.addColorStop(0,'#ffdea3');g.addColorStop(1,'#f9efd000');
        ctx.fillStyle=g;ctx.globalAlpha=lit*(.14+.09*Math.sin(phase+i*3.1));
        ctx.beginPath();ctx.moveTo(-14,0);ctx.lineTo(-76,124);ctx.lineTo(76,124);ctx.lineTo(14,0);ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }
  function refraction(f,t,dt,wet,w,h,x0,y0,z) {
    if(wet<.005){balls.length=0;return}
    const src=hero.querySelector('.scene.is-current');
    if(!src?.naturalWidth)return;
    const cap=Math.min(19,5+Math.ceil(w/120))*[.5,.75,1][tier];
    if(!balls.length||Math.random()<dt*2) {
      const first=!balls.length;
      while(balls.length<cap){
        const prev=balls.at(-1),pair=prev&&balls.length%3===1;
        balls.push({x:pair?prev.x+Math.random()*9:Math.random()*w,
          y:pair?prev.y+30+Math.random()*40:Math.random()*h*(first?.84:.25),
          r:pair?4:6+Math.random()*5,v:0,age:0,wait:pair?3:.1+Math.random()*3});
        if(!first)break;
      }
    }
    f.save();
    for(let i=balls.length-1;i>=0;i--){
      const b=balls[i];
      b.age+=dt;
      if(b.age>b.wait)b.v=Math.min(270,b.v+dt*12*b.r);
      b.y+=b.v*dt;b.x+=Math.sin(t*7+b.r)*dt*b.v*.056;
      if(b.y>h+40){balls.splice(i,1);continue}
      for(let j=i+1;j<balls.length;j++){
        const d=balls[j];
        if(Math.hypot(d.x-b.x,d.y-b.y)>b.r+d.r)continue;
        const ratio=d.r**2/(b.r**2+d.r**2);
        b.x+=(d.x-b.x)*ratio;b.y+=(d.y-b.y)*ratio;
        b.r=Math.hypot(b.r,d.r);b.v=Math.max(d.v,b.v);b.wait=0;balls.splice(j--,1);
      }
    }
    for(const b of balls){
      const r=b.r*(.1+.9*clamp(b.age*2)),ry=r*(1.17+.002*b.v),x=b.x,y=b.y;
      // Кривизна линзы разная на кромке и в центре. Выборка из текущей обложки.
      for(let k=tier+1;k>0;k--){
        const q=k/(tier+1),mag=(.67+q*q*1.15)/z;
        f.save();f.beginPath();f.ellipse(x,y,r*q,ry*q,0,0,6.284);f.clip();
        f.globalAlpha=wet*.84;
        f.drawImage(src,(x-x0)/z-r*mag,(y-y0)/z-ry*mag+ry*.31/z,2*r*mag,2*ry*mag,x-r,y-ry,r*2,ry*2);
        f.restore();
      }
      f.globalAlpha=wet*.64;f.lineWidth=1;f.strokeStyle='#111f2a';
      f.beginPath();f.ellipse(x,y,r,ry,0,0,6.284);f.stroke();
      f.strokeStyle='#d8f6ff';f.beginPath();f.ellipse(x,y,r*.87,ry*.87,0,.7,1.98);f.stroke();
      f.fillStyle='#edfbff';f.beginPath();f.ellipse(x-r*.36,y-ry*.63,r*.15,ry*.08,-.68,0,6.284);f.fill();
    }
    f.restore();
  }
  function frost(w,h,dt,cold,moving){
    amount=moving?clamp(amount+dt*(cold*.084-(1-cold)*.19)):cold*.78;
    if(amount<.005)return;
    if(!crystals||oldW!==w||oldH!==h){oldW=w;oldH=h;crystals=ice(w,h)}
    const pad=(1-amount)*Math.min(w,h)*.085;
    ctx.save();ctx.globalAlpha=amount*.86;
    ctx.drawImage(crystals,-pad,-pad,w+pad*2,h+pad*2);ctx.restore();
  }
  return {sample,sky,refraction,frost,get quality(){return [.52,.75,1][tier]}};
}

const months='янв фев мар апр май июн июл авг сен окт ноя дек'.split(' ');
const num=n=>n.toLocaleString('ru-RU',{useGrouping:'always'});
const total=values=>values.reduce((a,b)=>a+b,0);
function make(tag,cls='',text=''){
  const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
}
function plot(w,h){
  const node=document.createElementNS('http://www.w3.org/2000/svg','svg');
  node.setAttribute('viewBox','0 0 '+w+' '+h);node.setAttribute('aria-hidden','true');
  return node;
}
function spark(counter,points,period){
  if(!points.length)return;
  const max=Math.max(...points),min=Math.min(...points),start=points[0],last=points.at(-1);
  const el=make('span','st-spark'),svg=plot(184,25);
  const series=points.map((v,i)=>[points.length===1?180:4+i*176/(points.length-1),max===min?13:22-18*(v-min)/(max-min)]);
  const [x,y]=series.at(-1);
  svg.innerHTML='<path fill="none" stroke="currentColor" stroke-width="1.5" d="M'+series.join(' L')+'"/><circle fill="currentColor" cx="'+x+'" cy="'+y+'" r="2.7"/>';
  el.title=period+' · '+num(start)+(points.length>1?' → '+num(last):'');
  el.append(svg,make('span','',period));counter.after(el);
}

function comparison(panel,years){
  const a=panel.querySelector('.st-left'),b=panel.querySelector('.st-right');
  const readout=panel.querySelector('output'),graph=panel.querySelector('.st-graph');
  if(years.length<2){panel.hidden=true;return}
  for(const field of [a,b])years.forEach(({year})=>field.add(new Option(year,year)));
  b.selectedIndex=1;
  let month=0;
  function paint(e){
    if(a.value===b.value)(e?.target===b?a:b).selectedIndex=(a.selectedIndex+1)%years.length;
    const pair=[years[a.selectedIndex],years[b.selectedIndex]];
    const max=Math.max(1,...pair.flatMap(y=>y.values));
    const svg=plot(600,138),x=i=>25+i*50,y=v=>127-116*v/max;
    let art='<path d="M0 11H600M0 69H600M0 127H600" fill="none" stroke="#42464a" stroke-dasharray="3 4"/>';
    const focus='<path d="M0 3V135" stroke="#888" stroke-dasharray="3 3"/>';
    art+='<g>'+focus+'</g>';
    pair.forEach(({values},i)=>{
      const points=values.map((v,j)=>x(j)+','+y(v)).join(' ');
      art+='<g class="st-line-'+i+'" stroke-width="2.3" stroke="currentColor" fill="#121619">'+
        '<polyline fill="none" points="'+points+'" '+(i?'stroke-dasharray="6 4"':'')+'/>'+
        values.map((v,j)=>'<circle cx="'+x(j)+'" cy="'+y(v)+'" r="3.3"/>'+
          (pair[i].partial===j?'<circle cx="'+x(j)+'" cy="'+y(v)+'" r="6.8" stroke-dasharray="2 3" stroke-width="1.6" fill="none"/>':'')).join('')+'</g>';
    });
    svg.innerHTML=art;
    graph.replaceChildren(svg);
    const line=svg.querySelector('g');
    function show(i){
      month=i;line.setAttribute('transform','translate('+x(i)+',0)');
      const labels=pair.map(s=>s.year+' · '+(s.values[i]==null?'нет данных':num(s.values[i])+
        (s.partial===i?' (по '+s.last+' число)':'')));
      readout.textContent=months[i]+'   '+labels.join('   /   ');
      graph.querySelectorAll('button').forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)));
    }
    months.forEach((name,i)=>{
      const el=make('button','',name);
      el.type='button';el.onfocus=el.onclick=()=>show(i);
      el.setAttribute('aria-label',name+', '+pair.map(s=>s.year+' — '+(s.values[i]??'нет данных')).join(', '));
      graph.append(el);
    });
    svg.onpointermove=ev=>show(Math.min(11,Math.max(0,Math.floor(12*(ev.clientX-svg.getBoundingClientRect().left)/svg.clientWidth))));
    show(month);
  }
  a.onchange=b.onchange=paint;paint();
}

// Изометрия с ортографической проекцией, сортировкой граней и обратным выбором дня.
function relief(box,picker) {
  const view=box.querySelector('canvas'),turn=box.querySelector('input'),note=box.querySelector('output');
  const ctx=view.getContext('2d');
  let cells=[],frame=0,faces=[],pointer;
  const pick=(e)=>{
    const rect=view.getBoundingClientRect(),x=(e.clientX-rect.left)*view.width/rect.width,y=(e.clientY-rect.top)*view.height/rect.height;
    for(let i=faces.length-1;i>=0;i--)if(ctx.isPointInPath(faces[i].poly,x,y))return faces[i].cell;
  };
  function draw(){
    frame=0;
    if(box.hidden||!view.clientWidth||!cells.length)return;
    const ratio=Math.min(2,devicePixelRatio||1),w=view.width=Math.round(view.clientWidth*ratio),h=view.height=Math.round(view.clientHeight*ratio);
    const cx=w/2,cy=h*.66,theta=turn.valueAsNumber*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta);
    const scale=Math.min((w-16*ratio)/(54*c+7*Math.abs(s)),h*.53/(.48*(54*Math.abs(s)+7*c)));
    const max=Math.max(1,...cells.map(d=>d.value));
    const tones=Array.from({length:5},(_,i)=>getComputedStyle($('#activity .scale i:nth-child('+(i+1)+')')).backgroundColor);
    const project=(x,y,z)=>[cx+scale*(x*c-y*s),cy+scale*.48*(x*s+y*c)-z];
    faces=[];
    const sorted=cells.slice().sort((a,b)=>(a.x-b.x)*s+(a.y-b.y)*c);
    function face(cell,vertices,dark){
      const poly=new Path2D();
      vertices.forEach(([x,y],i)=>i?poly.lineTo(x,y):poly.moveTo(x,y));
      poly.closePath();ctx.fillStyle=tones[cell.el.dataset.level];ctx.fill(poly);
      if(dark){ctx.fillStyle='rgba(0,0,0,'+dark+')';ctx.fill(poly)}
      if(!dark&&cell.el.dataset.date===picker.value){
        ctx.strokeStyle='#fff';ctx.lineWidth=1.5*ratio;ctx.stroke(poly);
      }
      faces.push({poly,cell});
    }
    for(const d of sorted){
      const z=ratio+d.value/max*h*.34,r=.44;
      const corners=[[-r,-r],[r,-r],[r,r],[-r,r]];
      const top=corners.map(([x,y])=>project(d.x+x,d.y+y,z));
      const lower=top.map(([x,y])=>[x,y+z]);
      for(const i of [s<0?3:1,2]){
        const j=(i+1)%4;face(d,[lower[i],lower[j],top[j],top[i]],i===2?.27:.49);
      }
      face(d,top,0);
    }
    const selected=cells.find(o=>o.el.dataset.date===picker.value);
    note.textContent=selected?.el.title||'Выбери день на рельефе';
  }
  const queue=()=>{if(!frame&&!box.hidden)frame=requestAnimationFrame(draw)};
  view.onpointerdown=e=>{
    if(e.button)return;
    view.setPointerCapture(e.pointerId);pointer={x:e.clientX,angle:turn.valueAsNumber};
  };
  view.onpointermove=e=>{
    if(pointer&&Math.abs(pointer.x-e.clientX)>4){
      pointer.moved=true;turn.value=pointer.angle+(e.clientX-pointer.x)*.16;
      turn.dispatchEvent(new Event('input',{bubbles:true}));
    }else if(!pointer){
      const d=pick(e);if(d)note.textContent=d.el.title;
    }
  };
  view.onpointerup=e=>{
    const d=!pointer?.moved&&pick(e);pointer=null;
    if(d){d.el.click();queue()}
  };
  view.onpointercancel=()=>{pointer=null};
  turn.oninput=queue;
  if(window.ResizeObserver)new ResizeObserver(queue).observe(view);
  return (year)=>{
    if(!year||box.hidden)return;
    const y=year.year,offset=new Date(Date.UTC(y,0,1)).getUTCDay();
    const el=$('#calendar [data-date="'+y+'-01-01"]')?.parentElement;
    if(!el)return;
    cells=year.days.map((value,i)=>({x:Math.floor((i+offset)/7)-26,y:(i+offset)%7-3,value,el:el.children[i+offset]}));
    queue();
  };
}

function stats(data){
  const years=data.years.map(({year,days})=>{
    const values=[],active=[];
    days.forEach((v,i)=>{
      const m=new Date(Date.UTC(year,0,i+1)).getUTCMonth();
      values[m]=(values[m]||0)+v;active[m]=(active[m]||0)+Number(v>0);
    });
    const date=new Date(Date.UTC(year,0,days.length)),month=date.getUTCMonth(),last=date.getUTCDate();
    const partial=new Date(Date.UTC(year,month+1,0)).getUTCDate()===last?-1:month;
    return {year,days,values,active,last,partial};
  }).sort((a,b)=>b.year-a.year);
  const sorted=years.slice().reverse(),history=data.metrics||[];
  const byMonth='По месяцам · с '+sorted[0].year;
  spark($('#total'),sorted.flatMap(y=>y.values),byMonth);
  spark($('#active-days'),sorted.flatMap(y=>y.active),byMonth);
  const format=d=>d.slice(5).split('-').reverse().join('.');
  for(const [id,key] of [['files','languages'],['base-files','files']]){
    const samples=history.filter(r=>r[key]);
    if(samples.length)spark($('#'+id),samples.map(s=>total(Object.values(s[key]))),
      samples.length>1?format(samples[0].date)+' — '+format(samples.at(-1).date):'Замер '+format(samples[0].date));
  }
  const panel=$('#activity'),grid=$('#calendar'),picker=$('#pick-date'),bar=make('div','st-tools');
  bar.innerHTML='<button type="button" class="st-color" aria-pressed="false" title="Переключить палитру календаря">Зелёный</button>'+
    '<button type="button" class="st-toggle" aria-expanded="false" aria-controls="st-relief">Рельеф</button>'+
    '<button type="button" class="st-compare" aria-expanded="false" aria-controls="st-compare">Сравнить годы</button>'+
    '<button type="button" class="st-peak"></button>';
  const chart=make('div','st-panel'),box=make('div','st-panel');
  chart.id='st-compare';chart.hidden=box.hidden=true;box.id='st-relief';
  box.innerHTML='<label>Рельеф <select aria-label="Год рельефа"></select></label>'+
    '<label>Поворот <input type="range" min="-32" max="32" value="-11" aria-label="Поворот рельефа"></label>'+
    '<canvas aria-label="Рельеф активности за год. Для выбора с клавиатуры используй календарь под графиком."></canvas><output></output>';
  chart.innerHTML='<label class="st-line-0">Год <select class="st-left" aria-label="Первый год"></select></label>'+
    '<label class="st-line-1">Сравнить с <select class="st-right" aria-label="Второй год"></select></label>'+
    '<div class="st-graph"></div><output></output>';
  panel.querySelector('.chart-top').after(bar,chart,box);
  const color=$('.st-color'),toggle=$('.st-toggle'),compare=$('.st-compare'),peak=$('.st-peak');
  const yearSelect=box.querySelector('select');
  years.forEach(({year})=>yearSelect.add(new Option(year,year)));
  comparison(chart,years);
  compare.hidden=years.length<2;
  const render=relief(box,picker);
  const redraw=()=>render(years[yearSelect.selectedIndex]);
  function palette(orange){
    panel.classList.toggle('st-accent',orange);color.setAttribute('aria-pressed',String(orange));
    color.textContent=orange?'Фирменный':'Зелёный';redraw();
  }
  try{palette(localStorage.getItem('vm-calendar')==='accent')}catch{}
  color.onclick=()=>{
    const accent=!panel.classList.contains('st-accent');palette(accent);
    try{localStorage.setItem('vm-calendar',accent?'accent':'classic')}catch{}
  };
  for(const [button,target] of [[compare,chart],[toggle,box]]){
    button.onclick=()=>{
      target.hidden=!target.hidden;button.setAttribute('aria-expanded',String(!target.hidden));
      if(target===box)redraw();
    };
  }
  yearSelect.onchange=redraw;
  const selection=()=>{
    if(!box.hidden&&picker.value){
      yearSelect.value=picker.value.slice(0,4);redraw();
    }
  };
  picker.addEventListener('change',selection);
  grid.addEventListener('click',selection);grid.addEventListener('focusin',selection);
  function range(){
    const available=years.filter(y=>y.year>=Number(picker.min.slice(0,4))&&y.year<=Number(picker.max.slice(0,4)));
    yearSelect.disabled=available.length===1;
    yearSelect.value=picker.value.slice(0,4)||String(available[0].year);
    const max=Math.max(...available.flatMap(y=>y.values));
    const dates=available.flatMap(y=>y.values.map((n,i)=>n===max?y.year+'-'+String(i+1).padStart(2,'0'):'').filter(Boolean));
    const key=dates[0];
    peak.hidden=!max;
    if(key){
      const name=months[Number(key.slice(5))-1]+' '+key.slice(0,4);
      peak.textContent='Пик · '+name+' · '+num(max);
      peak.title='Перейти к самому активному дню пикового месяца';
      peak.onclick=()=>{
        const buttons=all('#calendar [data-date^="'+key+'"]');
        const record=years.find(y=>y.year===Number(key.slice(0,4)));
        const idx=Date.UTC(record.year,Number(key.slice(5))-1,1);
        const first=(idx-Date.UTC(record.year,0,1))/86400000;
        const values=record.days.slice(first,first+buttons.length);
        const best=buttons[values.indexOf(Math.max(...values))];
        best?.focus();best?.click();
      };
    }
    grid.querySelectorAll('[data-month]').forEach(label=>label.classList.toggle('st-record',!!max&&dates.includes(label.dataset.month)));
    redraw();
  }
  new MutationObserver(range).observe(grid,{childList:true});
  range();
}
// Накладка повторяет метрики заголовка, так что имя остаётся редактируемым.
function lettering(){
  const hero=$('.hero'),title=hero.querySelector('h1'),wrap=title.parentNode;
  const frame=make('div','st-blueprint'),label=make('span');
  frame.setAttribute('aria-hidden','true');
  const scale=plot(600,150);
  scale.setAttribute('preserveAspectRatio','none');
  scale.innerHTML='<g stroke="currentColor" fill="none" stroke-width="1">'+
    '<path d="M7 25V5M586 25V5M1 12H265M330 12H594M1 19L13 5M580 19L592 5M10 132H587M67 130L111 148H164"/>'+
    '<path d="M0 75H600M299 29V140" stroke-dasharray="14 5 2 5"/><path d="M446 56a39 39 0 0 1 36-36l18-15h36"/>'+
    '</g><g fill="currentColor" font-size="13"><text x="281" y="16">8×1</text><text x="120" y="146">45°</text><text x="505" y="16">R4</text></g>';
  frame.append(label,scale);wrap.append(frame);
  function fit(){
    if(!title.offsetWidth)return;
    const rect=title.getBoundingClientRect(),width=hero.clientWidth,origin=wrap.getBoundingClientRect();
    const style=getComputedStyle(title);
    label.textContent=title.textContent;
    Object.assign(frame.style,{width:rect.width+'px',height:title.offsetHeight+'px',
      top:(rect.top-origin.top)+'px',left:(rect.left-origin.left)+'px',fontSize:style.fontSize,
      lineHeight:style.lineHeight,letterSpacing:style.letterSpacing});
    frame.style.setProperty('--factor',width/rect.width);
    frame.style.setProperty('--start',(rect.left-hero.getBoundingClientRect().left)+'px');
    scale.querySelector('text').textContent=Array.from(title.textContent).length+'×1';
    scale.style.display=title.offsetHeight>parseFloat(style.fontSize)*1.25?'none':'';
  }
  let pending=false;
  const swatch=layer(26,12).getContext('2d',{willReadFrequently:true});
  function contrast(){
    if(pending)return;
    pending=true;
    requestAnimationFrame(()=>{
      pending=false;
      const photo=hero.querySelector('.scene.is-current');
      if(!photo?.naturalWidth||!title.offsetWidth)return;
      const box=photo.getBoundingClientRect(),r=title.getBoundingClientRect();
      const p=getComputedStyle(photo).objectPosition.split(' ').map(parseFloat);
      const zoom=Math.max(box.width/photo.naturalWidth,box.height/photo.naturalHeight);
      const sx=(r.left-box.left-(box.width-photo.naturalWidth*zoom)*p[0]/100)/zoom;
      const sy=(r.top-box.top-(box.height-photo.naturalHeight*zoom)*p[1]/100)/zoom;
      try{
        swatch.drawImage(photo,sx,sy,r.width/zoom,r.height/zoom,0,0,26,12);
        const a=swatch.getImageData(0,0,26,12).data;
        let luma=0;
        for(let i=0;i<a.length;i+=4)luma+=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];
        hero.style.setProperty('--st-bright',clamp(luma/(26*12*132)).toFixed(2));
      }catch{hero.style.setProperty('--st-bright','.46')}
    });
  }
  function update(){fit();contrast()}
  if(window.ResizeObserver){
    const resize=new ResizeObserver(update);resize.observe(title);resize.observe(hero);resize.observe(wrap);
    resize.observe(wrap.querySelector('.profession'));
  }
  hero.addEventListener('scenechange',contrast);
  hero.querySelectorAll('.scene').forEach(p=>p.addEventListener('load',contrast));
  const copyChanged=new MutationObserver(update);
  for(const node of wrap.querySelectorAll('[data-copy]'))copyChanged.observe(node,{childList:true,characterData:true,subtree:true});
  document.fonts.ready.then(update);update();
}

function covers(){
  for(const role of all('.role')){
    const cover=role.querySelector('.role-cover'),art=cover.querySelector('.art');
    const dust=make('i','st-embers'),haze=make('i','st-depth');
    art.prepend(haze,dust);
    if(role.classList.contains('production')){
      const reflection=plot(160,94);reflection.classList.add('st-visor');
      reflection.innerHTML='<defs><linearGradient id="st-metal" x2="0" y2="1"><stop stop-color="#98b9c9"/><stop offset=".42" stop-color="#324756"/><stop offset=".56" stop-color="#e0e9fa"/><stop offset="1" stop-color="#304352"/></linearGradient></defs>'+
        '<path d="M12 16H154M15 20H155M12 77H151M14 81H151M125 23V76" fill="none" stroke="#8299af"/>'+
        '<g fill="url(#st-metal)"><rect x="17" y="36" width="82" height="22" rx="4"/><rect x="11" y="22" width="18" height="52"/>'+
        '<path d="M95 47L107 41V32H131V62H107V53Z"/><g class="st-spindle"><path d="M51 0H82V15L74 28H60L51 15Z"/><path d="M63 27H72V39H63Z"/>'+
        '<path d="M66 39l-15-6m16 6-7-10m7 10 18-3m-17 2 12-6" fill="none" stroke="#ffd087" class="st-cut"/></g></g>';
      art.prepend(reflection);
    }
    if(window.IntersectionObserver)new IntersectionObserver(([entry])=>cover.classList.toggle('st-live',entry.isIntersecting)).observe(cover);
    else cover.classList.add('st-live');
    function aim(x,y){
      if(!playing())return;
      cover.style.setProperty('--pan-x',x+'px');cover.style.setProperty('--pan-y',y+'px');
    }
    cover.addEventListener('pointermove',ev=>{
      if(ev.pointerType!=='mouse')return;
      const r=cover.getBoundingClientRect();
      aim(8*((ev.clientX-r.left)/r.width-.5),6*((ev.clientY-r.top)/r.height-.5));
    });
    cover.addEventListener('pointerleave',()=>aim(0,0));
    for(const icon of role.querySelectorAll('.project-list button>svg')){
      const id='st-etch-'+icon.parentNode.dataset.work;
      icon.insertAdjacentHTML('afterbegin','<defs><linearGradient id="'+id+'" x1="0" x2="0" y1="0" y2="1">'+
        '<stop stop-color="#ffe2c0"/><stop offset=".24" stop-color="var(--accent-light)"/><stop offset=".47" stop-color="#b57b4e"/>'+
        '<stop offset=".52" stop-color="#ffe1b9"/><stop offset=".68" stop-color="var(--accent-light)"/><stop offset="1" stop-color="var(--accent)"/></linearGradient></defs>');
      icon.style.setProperty('--etch','url(#'+id+')');
    }
  }
}

function controls(){
  const work=$('#work'),demo=work.querySelector('.work-demo'),head=$('#expand-work');
  const btn=make('button','st-clean');
  btn.type='button';btn.hidden=true;
  btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" width="20" height="20" aria-hidden="true"><rect x="2" y="3" width="20" height="18" rx="1"/><path d="M2 15h20M6 18h3m2 0h3m2 0h2"/></svg>';
  head.before(btn);
  function set(on){
    work.classList.toggle('st-compact',on);
    btn.title=on?'Вернуть панели':'Свернуть панели';
    btn.setAttribute('aria-label',btn.title);btn.setAttribute('aria-pressed',String(on));
  }
  function refresh(){
    btn.hidden=!demo.querySelector('.vm-stage,.ct-view,.vr-stage,.sp-view,.cn-view,.we-scene');
    if(btn.hidden||!work.open)set(false);
  }
  btn.onclick=()=>set(!work.classList.contains('st-compact'));
  new MutationObserver(refresh).observe(demo,{childList:true});
  new MutationObserver(()=>{set(false);refresh()}).observe(work,{attributes:true,attributeFilter:['data-example','open']});
  set(false);refresh();
  const paint=el=>{
    const a=Number(el.min||0),b=Number(el.max||100);
    const pct=100*clamp((el.valueAsNumber-a)/(b-a||1));
    el.style.setProperty('--fill',pct.toFixed(2)+'%');
    const hint=(el.getAttribute('aria-label')||'')+' '+(el.closest('label')?.textContent||'');
    el.classList.toggle('st-ticks',!!el.closest('.vm-rpm')||/оборот|скорост|об\/мин|rpm/i.test(hint));
  };
  const sliders='input[type="range"]:not(#month-range)';
  const bind=node=>{
    if(node.nodeType!==1)return;
    if(node.matches(sliders))paint(node);
    if(node.childElementCount)node.querySelectorAll(sliders).forEach(paint);
  };
  bind(document.body);
  const additions=new MutationObserver(events=>{
    for(const e of events)for(const child of e.addedNodes)bind(child);
  });
  additions.observe(work,{childList:true,subtree:true});
  additions.observe(document.body,{childList:true});
  for(const name of ['change','input'])document.addEventListener(name,e=>{
    if(e.target.matches(sliders))paint(e.target);
  },true);
  // Синхронизация регуляторов, которые изменяет сама демонстрация.
  const sync=()=>{if(!document.hidden)all('#work[open] input[type=range],.st-panel:not([hidden]) input[type=range]').forEach(paint)};
  work.addEventListener('click',()=>requestAnimationFrame(sync));
  work.addEventListener('input',()=>requestAnimationFrame(sync));
}

document.addEventListener('DOMContentLoaded',()=>{lettering();covers();controls()},{once:true});
// Меняем разрешение буфера, не скорость анимации, координаты указателя или физику.
const timing=new WeakMap(),mobile=matchMedia('(pointer:coarse), (max-width:760px)');
function screenCap(){return !mobile.matches?2:$('.hero')?.dataset.quality==='low'?1.2:1.55}
function resolution(canvas,limit){
  const now=performance.now();
  if(!timing.has(canvas))timing.set(canvas,{before:now,load:0,span:0,factor:1});
  const state=timing.get(canvas),dt=now-state.before;
  state.before=now;
  // Пропуски при ожидании действий и возвращении на вкладку не считаем потерей кадров.
  if(dt>6&&dt<145&&!document.hidden){
    state.span+=dt;if(dt>44)state.load+=dt;
    if(state.span>=2600){
      const step=state.load>.42*state.span?-.16:state.load<.04*state.span?.08:0;
      state.factor=Math.max(.68,Math.min(1,state.factor+step));
      state.span=state.load=0;
    }
  }
  return Math.min(limit,Math.max(.9,Math.min(limit,screenCap())*state.factor));
}
window.vmStudio={environment,stats,resolution,screenCap};
})();
