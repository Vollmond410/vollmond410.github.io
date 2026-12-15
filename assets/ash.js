(() => {
  'use strict';
  // Сцены портфолио полностью локальны. Все координаты условные.
  let serial = 0;
  const rose='#ee8998', milk='#e8e4dc', ink='#101114', rust='#b8654c', grey='#979096';
  const times = (count, f) => Array.from({length:count}, (_,i)=>f(i)).join('');
  const clamp = (n,l,h) => Math.min(h,Math.max(l,n));
  const rnd = seed => () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
  const group = (x,y,body,scale=1) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
  const line = (d,stroke=grey,width=1,extra='') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
  const path = (d,fill,stroke='none',w=1) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const rect = (x,y,w,h,fill,stroke='none') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}"/>`;
  const oval = (x,y,w,h,c,stroke='none')=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}" stroke="${stroke}"/>`;
  const dot = (x,y,r,c,stroke) => oval(x,y,r,r,c,stroke);
  const text = (x,y,t,c=milk,sz=18) => `<text x="${x}" y="${y}" text-anchor="middle" fill="${c}" font-size="${sz}">${t}</text>`;
  const shade = (key,a,b) => `<linearGradient id="${key}" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const btn = (id,name,active=null,disabled=false) => `<button type="button" data-do="${id}"${active===null?'':' aria-pressed="'+active+'"'}${disabled?' disabled':''}>${name}</button>`;
  const row = (...args) => `<div class="aw-row">${args.join('')}</div>`;
  const modes = (items,current) => row(...items.map(([id,name])=>btn(id,name,current===id)));
  const format = (n)=>n.toFixed(2).replace('.',',');
  function mount(container,id) {
    const prefix = 'aw'+(++serial)+'-';
    const board = document.createElement('div');
    board.className='aw-scene aw-'+id;
    board.innerHTML='<div class="aw-art"><svg viewBox="0 0 600 294" role="img"></svg></div><div class="aw-status" role="status"></div><div class="aw-actions"></div>';
    container.replaceChildren(board);
    const q=s=>board.querySelector(s), svg=q('svg'), controls=q('.aw-actions'), status=q('.aw-status');
    let activeBackground,layer;
    const scene=(label,content,background=null)=>{
      svg.setAttribute('aria-label',label);
      // Во время движения створок дальний план и освещение не меняются.
      if(background && background!==activeBackground){
        svg.innerHTML=background.replaceAll('AW-',prefix)+'<g data-moving></g>';
        layer=svg.querySelector('[data-moving]');
      }
      activeBackground=background;
      (background?layer:svg).innerHTML=content.replaceAll('AW-',prefix);
    };
    const position=e=>{
      const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      return [Math.round(p.x),Math.round(p.y)];
    };
    const actions=markup=>{
      const key=document.activeElement?.dataset?.do;
      controls.innerHTML=markup;
      if(key && /^[a-z0-9-]+$/.test(key)) controls.querySelector('[data-do="'+key+'"]')?.focus({preventScroll:true});
    };
    let frame=0,stopped=false;
    const stop=()=>cancelAnimationFrame(frame);
    const run=(duration,step)=>{
      stop();
      const start=performance.now();
      function tick(now){
        if(stopped || !board.isConnected)return;
        const t=clamp((now-start)/duration,0,1);
        step(t);
        if(t<1 && !stopped) frame=requestAnimationFrame(tick);
      }
      frame=requestAnimationFrame(tick);
    };
    const demos={race,gather,camp,brush,hideouts,barn};
    const dispatch=demos[id]({scene,q,svg,position,status,actions,run,stop,board});
    function click(e){
      const target=e.target.closest('button[data-do]');
      if(target && !target.disabled)dispatch(target.dataset.do);
    }
    controls.addEventListener('click',click);
    return ()=>{stopped=true;stop();dispatch.dispose?.();controls.removeEventListener('click',click);board.remove();};
  }

  // Схема вымышленной локации и графитовый фон.
  function terrain(seed=42){
    const R=rnd(seed);
    return '<defs>'+shade('AW-bg','#262a2d','#111216')+'</defs>'+rect(0,0,600,294,'url(#AW-bg)')+
      times(25,i=>line('M'+(i*25)+' 0v294','#39383b',.5))+times(12,i=>line('M0 '+(i*25)+'h600','#39383b',.5))+
      times(200,()=>dot(Math.floor(R()*600),Math.floor(R()*294),.7,'#4e4b48'))+
      times(17,i=>line('M-10 '+(i*23-35)+times(62,k=>' L'+k*10+' '+(i*23-34+Math.round(15*Math.sin(.28*k+i*.45)+7*Math.cos(.17*k-i*.35)))),'#656059',.6,'opacity=".43"'));
  }
  function chart(){
    const water='M-20 142 C87 57 131 166 248 145 S466 -10 620 68';
    const roads=['M-20 20L70 78L115 178L188 217L266 216L381 157L643 170','M39 319L115 178L218 64L328 38L400 94L494 234L634 256','M161 325L218 64L192 -12M328 38L351 -15M510 -10L401 93L380 158L346 231L494 234L594 106','M-30 98L70 78L218 64M116 178L182 157L265 216L317 294M456 323L494 234L530 165L585 -28'];
    const r=rnd(22);
    return terrain()+line(water,'#638294',24)+line(water,'#344e5b',22)+line(water,'#2d424c',13)+
      times(43,()=>rect(Math.round(r()*590),Math.round(r()*290),5+r()*14,5+r()*5,'#464346','#222124'))+
      roads.map(d=>line(d,'#111316',9)+line(d,'#686664',5)+line(d,'#4b4746',3)).join('')+
      group(560,33,path('M0 -17L11 12L0 6L-11 12Z',milk)+path('M0 -17L11 12L0 6Z',rose))+
      line('M24 258v7h65v-7M56 265v-6',milk,1.3);
  }

  function race({q,scene,svg,position,status,actions,run,stop}){
    const names=['Маяк','Север','Пепел'],colors=[rose,'#83cef1','#f8c175'];
    const sample=()=>[[115,178],[218,64],[328,38],[400,94],[494,234],[346,231],[266,216]];
    let points=sample(),phase=0;
    const base=chart();
    function draw(){
      phase=0;
      const d='M'+points.join(' L');
      scene('План спринта. Нажмите на карту, чтобы добавить контрольную точку.',base+
        (points.length>1?line(d,ink,8)+line(d,rose,4):'')+
        points.map(([x,y],i)=>dot(x,y,12,i?ink:rose,milk)+text(x,y+5,i||'С',i?milk:ink,16)).join(''));
      status.textContent=points.length>1?'Спринт · '+(points.length-1)+' КП · добавляй точки на схеме':'Поставь на схеме старт и хотя бы одну точку.';
      actions(row(btn('undo','Убрать КП',null,!points.length),btn('reset','Очистить',null,!points.length),btn('sample','Пример'),btn('go','Старт',null,points.length<2)));
    }
    svg.classList.add('aw-map');
    svg.addEventListener('click',e=>{
      if(phase)return;
      if(points.length>=12){status.textContent='Маршрут заполнен. Нажми «Старт» или убери точку.';return;}
      const [x,y]=position(e),p=[clamp(x,16,584),clamp(y,16,278)];
      if(points.some(([a,b])=>Math.hypot(a-p[0],b-p[1])<26)){status.textContent='Укажи точку чуть дальше от предыдущих.';return;}
      points.push(p);draw();
    });
    function start(){
      phase=1;
      const d='M'+points.join(' L');
      const result=[0,1,2].map((id)=>({id,time:points.slice(1).reduce((s,[x,y],i)=>s+Math.hypot(x-points[i][0],y-points[i][1])/(13+Math.sin((x+y)*.092+id*2)),0)})).sort((a,b)=>a.time-b.time);
      const duration=result[2].time;
      scene('Демонстрационный спринт, три участника.',base+line(d,ink,10)+line(d,milk,3,'class="aw-line"')+
        points.map(([x,y])=>dot(x,y,5,ink,milk)).join('')+
        '<g class="aw-runners">'+times(3,i=>'<g>'+path('M12 0L-8 -7L-5 0L-8 7Z',colors[i],ink,1.5)+'</g>')+'</g>'+
        rect(0,258,600,36,ink)+names.map((t,i)=>text(141*i+70,282,t,colors[i],20)).join('')+
        '<text class="aw-clock" fill="#ffffee" font-size="21" x="577" y="283" text-anchor="end"></text>');
      const route=q('.aw-line'), len=route.getTotalLength(), runners=q('.aw-runners').children, time=q('.aw-clock');
      status.textContent='Идёт заезд · ускоренное воспроизведение';
      actions(row(btn('cancel','Остановить')));
      run(4650,t=>{
        time.textContent=format(duration*t)+' с';
        for(const {id,time} of result){
          const p=Math.min(1,t*duration/time);
          const f=Math.min(1,Math.max(0,p+.018*Math.sin(p*4*Math.PI+id)*Math.sin(Math.PI*p)));
          const pt=route.getPointAtLength(f*len),a=route.getPointAtLength(f*len-1),b=route.getPointAtLength(f*len+1);
          runners[id].setAttribute('transform',`translate(${pt.x} ${pt.y}) rotate(${Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI}) translate(0 ${(id-1)*11})`);
        }
        if(t===1){
          phase=2;
          scene('Результаты демонстрационной гонки',base+rect(61,27,478,240,'#0f1012fa','#62595b')+
            text(300,74,'ИТОГИ СПРИНТА',milk,25)+result.map(({id,time},i)=>group(0,113+52*i,
              line('M94 -20H506','#4b4448')+text(119,11,'0'+(i+1),grey,22)+text(240,11,names[id],colors[id],22)+text(439,11,format(time)+' с',milk,22))).join(''));
          status.textContent='Победитель · '+names[result[0].id]+' · '+format(result[0].time)+' с';
          actions(row(btn('edit','Изменить трассу'),btn('go','Ещё заезд')));
        }
      });
    }
    draw();
    return key=>{
      stop();
      if(key==='go')return start();
      if(key==='undo')points.pop();
      if(key==='reset')points=[];
      if(key==='sample')points=sample();
      draw();
    };
  }

  function rock(x,y,s,c='#807e74'){
    return group(x,y,oval(1,0,18,4,'#101115a6')+
      path('M-16 -5L-9 -19L4 -22L16 -9L10 0L-8 1Z',c,ink)+path('M-16 -5L-4 -9L4 -22L-9 -19Z','#fff2')+
      path('M-4 -9L16 -9L10 0L-8 1Z','#0005')+line('M-8 -15L-3 -17L1 -15L10 -13','#f8e6d677'),s);
  }
  function billet(x,y,s){
    return group(x,y,path('M-36 -14L13 -31L41 -21L-10 -3Z','#fed486',ink)+
      path('M-36 -14L-40 -2L-10 10V-3Z','#965442',ink)+path('M-10 -3L41 -21L46 -9L-10 10Z','#bf8144',ink)+
      line('M-10 -3L41 -21','#ffffbd',2),s);
  }
  function gather({q,scene,status,actions,run,stop}){
    const labels=['Руда','Крупицы','Слитки'],colors=['#ccc4bb','#edbc6c','#ff955a'];
    const icons=[rock,(x,y,s)=>rock(x,y,s,'#f8bc5c'),billet];
    const slots=['Собрать','Промыть','Переплавить'];
    let counts=[1,0,0],washing=0,mode=0,busy=false;
    const bench=rect(0,0,600,294,'#17171b')+times(20,i=>line(`M${i*32} 0v294`,'#26262c'))+
      times(10,i=>line(`M0 ${i*32}h600`,'#26262c'))+line('M364 25V268','#494348');
    const ore=rock(175,213,6.1)+rock(250,229,2.9)+rock(91,220,1.9)+
      times(7,i=>rock(102+26*i,250-Math.sin(i)*10,.52+i%2*.25,i%3?'#7f7979':'#dcab5d'))+
      path('M145 141L183 126L189 114L202 124L193 145L228 150L187 157L174 179L168 152Z','#dbaa61','#9f6842')+
      line('M150 140L183 128L193 134L170 149','#ffe7a4',3);
    const pan=oval(177,185,139,71,ink)+path('M37 139Q50 248 177 249Q296 248 318 139Z','#56565b',ink)+
      oval(177,142,141,87,'#767377',ink)+oval(177,142,129,78,'#394957','#9aa0a5')+
      oval(177,157,113,58,'#526772','#839499')+oval(177,159,78,40,'#41535f','#869a9c')+
      times(9,i=>line(`M${80+i*11} ${112-i*3}l18 11`,'#8dacb1',4))+
      times(13,i=>rock(110+(i*61)%138,150+(i*17)%47,.21+(i%3)*.17,i%3?'#968d83':'#efbd59'))+
      line('M81 148Q83 193 166 206M231 112Q264 123 267 154','#d6f2f6',2);
    const furnace=rect(76,55,195,174,'#39363a',grey)+times(5,i=>line(`M85 ${70+7*i}H259`,'#181619',3))+
      rect(94,103,158,109,ink)+rect(108,121,130,80,'#af5143')+rect(118,134,110,66,'#fc9759')+
      times(5,i=>path(`M${117+22*i} 200q25 -37 11 -55q28 25 6 55Z`,'#fee689'))+
      rect(61,205,225,17,'#4e4a4b',ink)+rect(61,205,225,3,'#fec281')+billet(167,213,1.1)+billet(222,239,.9);
    const equipment=[ore,pan,furnace];
    function display(note){
      const bag=labels.map((t,i)=>group(382,13+88*i,
        rect(0,0,198,79,'#121315',i===mode?rose:'#433e40')+icons[i](34,49,i===2?.62:1.28)+
        text(126,29,t,grey,19)+text(126,62,counts[i],colors[i],28))).join('');
      scene('Инвентарь. '+labels.map((name,i)=>name+' '+counts[i]).join(', '),bench+equipment[mode]+bag+
        text(177,34,['СБОР РУДЫ','ПРОМЫВКА','ПЛАВКА'][mode],milk,19)+
        rect(35,270,287,5,'#433f41')+'<rect class="aw-progress" x="35" y="270" width="0" height="5" fill="#ef8297"/>');
      status.textContent=note;
      actions(busy?row(btn('cancel','Отменить действие')):row(...slots.map((t,i)=>btn(String(i),t,null,i>0&&!counts[i-1]))));
    }
    display('В рюкзаке уже есть руда. Попробуй её промыть.');
    return k=>{
      if(k==='cancel'){stop();busy=false;display('Отменено. Все предметы сохранены.');return;}
      const n=Number(k);
      if(busy || (n>0&&!counts[n-1]))return;
      mode=n;busy=true;display(['Собираем руду…','Промываем породу…','Выплавляем слиток…'][n]);
      const meter=q('.aw-progress');
      run(1700,t=>{
        meter.setAttribute('width',287*t);
        if(t===1){
          busy=false;
          if(n>0)counts[n-1]--;
          const empty=n===1 && ++washing%3===2;
          if(!empty)counts[n]++;
          display(empty?'Пустая порода. Руда потрачена, крупиц нет.':['В рюкзаке ещё один кусок руды.','Найдены крупицы. Теперь доступна плавка.','Готовый слиток добавлен в рюкзак.'][n]);
        }
      });
    };
  }

  // Одна площадка для генератора поселений и кисти окружения.
  function pine(x,y,s,c='#445656'){
    const trunk=oval(4,0,19,4,'#0006')+rect(-2,-24,4,24,'#836659');
    return group(x,y,trunk+times(4,i=>group(0,-10-12*i,path('M-23 0L0 -37L23 0L4 -4L13 5L-8 2L-12 5L-10 -3Z',c,ink,.5)+
      path('M0 -37L-23 0L-5 -12L-9 -4L0 -3Z','#c9ebe426')+path('M3 -25L23 0L3 -5L13 5L-1 0Z','#090b1099'),1-i*.15)),s);
  }
  function clearing(){
    const R=rnd(521);
    return terrain()+
      oval(315,165,240,111,'#57514869')+oval(288,159,179,93,'#68635840')+
      times(36,i=>pine(i*18,35+R()*28,.55+R()*.66,'#2c3b39'))+
      line('M280 325C333 234 568 282 650 135','#7d746755',27)+
      line('M280 325C333 234 568 282 650 135','#9e887080',18,'stroke-dasharray="2 7"')+
      times(17,i=>pine(i%2?R()*48:600-R()*53,i*14+37,.53+R()*.86))+
      times(115,()=>{const x=Math.round(R()*600), y=Math.round(R()*294);return line(`M${x} ${y}l-3 -4m3 4v-6m0 6l4 -3`,'#99896988');});
  }
  function crate(x,y,s){
    return group(x,y,oval(3,0,30,6,'#090910aa')+
      path('M-25 -27L8 -34L25 -27L-8 -19Z','#b59a79',ink)+
      path('M-8 -19L25 -27V-3L-8 6Z','#997158',ink)+path('M-8 -19L-25 -27V-3L-8 6Z','#583f38',ink)+
      line('M-4 -16L21 -22V-6L-4 1Z M-4 -16L21 -6 M-4 1L21 -22 M-20 -21V-7L-12 -2V-16Z','#372d28',2)+
      line('M-6 -15L19 -21M-16 -24L15 -30','#d4b895',1.8),s);
  }
  function tent(x,y,s){
    return group(x,y,oval(2,0,50,10,'#0007')+path('M-54 -3L-2 -18L49 1L-17 13Z','#493b32',ink)+
      path('M-49 -1L-24 -44L16 -50L-4 -7Z','#938562',ink)+
      path('M-48 -1L-24 -44L-2 7Z','#ac9b74',ink)+path('M-23 -37L-35 1L-8 5Z','#1b1918',ink)+
      path('M-24 -44L16 -50L45 -3L-2 7Z','#6e6e55',ink)+
      line('M-23 -43L-2 5M1 -47L21 2M16 -50L45 -3M-49 -2L-24 -44L16 -50','#cac29e',1.5)+
      line('M-24 -44L-55 12M-24 -44L-3 15M10 -44L39 0','#b9ac8b',.9),s);
  }
  function barrel(x,y,s){
    return group(x,y,oval(2,1,18,4,'#0006')+rect(-12,-27,24,27,'#803d39',ink)+oval(0,0,12,4,'#803d39')+
      rect(-7,-27,3,28,'#b06152')+oval(0,-27,12,4,'#c5816f',ink)+dot(4,-27,1.7,ink)+
      line('M-12 -20q12 6 24 0M-12 -7q12 6 24 0','#342c30',3),s);
  }
  function workbench(x,y,s){
    return group(x,y,oval(4,0,42,9,'#0007')+line('M-33 -34V-4M14 -25V4M32 -34V-5','#141419',5)+
      path('M-40 -28L8 -20L39 -28L-14 -36Z','#ad8367',ink)+line('M-40 -28L8 -20L39 -28','#69432e',4)+
      rect(4,-41,18,14,'#984242',ink)+line('M8 -42V-45H17V-42M-26 -30L-11 -28',milk,1.5),s);
  }
  function mast(x,y,s){
    return group(x,y,oval(3,0,16,5,'#0007')+line('M-12 0L0 -86L12 0M-10 -15L6 -34L-6 -53L3 -66M-8 -64H8M-10 -73H10','#bbb5a3',1.8)+
      dot(0,-86,8,'#f38b9455')+dot(0,-86,3,rose),s);
  }
  function fire(x,y,s){
    return group(x,y,oval(0,0,34,14,'#ec804430')+
      times(9,i=>rock(17*Math.sin(i*.7),6*Math.cos(i*.7)+5,.43))+
      path('M0 0Q-16 -9 -7 -28Q-4 -13 7 -39Q23 -17 0 0','#df7040')+
      path('M0 0Q-6 -5 5 -19Q13 -6 0 0','#ffe3a2'),s);
  }
  function camp({scene,status,actions}){
    const place=[['tent','Лагерь'],['stock','Склад'],['shop','Мастерская']];
    const plans={
      tent:[tent,mast,tent,crate,fire,workbench,barrel,crate],
      stock:[crate,mast,crate,barrel,crate,crate,barrel,workbench,crate,crate],
      shop:[tent,mast,crate,workbench,barrel,workbench,barrel,rock,crate]
    };
    const coords=[[143,116],[276,113],[418,102],[205,164],[308,155],[457,175],[143,226],[375,232],[251,226],[511,119]];
    const base=clearing();
    let plan='tent',variant=1,empty=false;
    function draw(){
      const R=rnd(732+variant*1234);
      const positions=plans[plan].map((fn,i)=>{
        const [x,y]=coords[i];
        return {x:x+Math.floor(R()*26)-13,y:y+Math.floor(R()*20)-10,fn};
      });
      // Соседние слоты в каждом ряду меняются местами, мачта остаётся сзади.
      if(variant%2===0)[positions[0].fn,positions[3].fn]=[positions[3].fn,positions[0].fn];
      if(variant%3!==1)[positions[2].fn,positions[6].fn]=[positions[6].fn,positions[2].fn];
      if(variant%3===0)[positions[4].fn,positions[7].fn]=[positions[7].fn,positions[4].fn];
      const props=positions.sort((a,b)=>a.y-b.y).map(({fn,x,y})=>fn(x,y,fn===crate?1.18:1.07)).join('');
      const label=empty?'Пустой участок':place.find(([k])=>k===plan)[1]+' · вариант '+variant+' · '+positions.length+' объектов';
      scene(label,base+(empty?'':props)+pine(554,288,1.55)+pine(29,276,1.6)+pine(80,291,1.2));
      actions(modes(place,plan)+row(btn('clear',empty?'Показать объекты':'Пустой участок',empty),btn('more','Сменить планировку')));
      status.textContent=label;
    }
    draw();
    return key=>{
      if(key==='clear')empty=!empty;
      else{empty=false;if(key==='more')variant++;else{plan=key;variant=1;}}
      draw();
    };
  }

  function brush({q,scene,svg,position,status,actions}){
    let radius=18,density=6,species='trees',held=null,previous,paintFrame=0;
    const history=[],R=rnd(532),base=clearing();
    const kinds=[['trees','Сосны'],['stone','Камни'],['mix','Смесь']];
    actions(modes(kinds,species)+'<div class="aw-fields">'+
      [['r','Радиус',5,35,radius],['n','Плотность',1,16,density]].map(([name,label,min,max,value])=>
        `<label>${label} <output></output><input type="range" min="${min}" max="${max}" value="${value}" name="${name}" aria-label="${label}"></label>`).join('')+
      '</div>'+row(btn('undo','Отменить мазок'),btn('clear','Очистить')));
    scene('Участок для размещения деревьев и камней. Можно рисовать с зажатой кнопкой или клавишей ввода.',base+
      '<defs>'+group(0,0,pine(0,0,1,'#697d6b')).replace('<g ','<g id="AW-pine" ')+
      group(0,0,rock(0,0,1)).replace('<g ','<g id="AW-rock" ')+'</defs>'+
      '<g class="aw-scatter"></g><g class="aw-cursor" transform="translate(300 150)">'+
      '<circle fill="#e4778422" stroke="#f398a3" stroke-width="2" stroke-dasharray="6 4"/>'+line('M-7 0H7M0 -7V7',rose,1.8)+'</g>');
    svg.setAttribute('tabindex','0');
    svg.classList.add('aw-paint');
    const cursor=q('.aw-cursor'),layer=q('.aw-scatter'),refs=[...svg.querySelectorAll('defs > g')];
    const r=q('[name=r]'),n=q('[name=n]');
    let loc=[300,150];
    function move(p){
      loc=[clamp(p[0],0,600),clamp(p[1],0,294)];
      cursor.setAttribute('transform',`translate(${loc[0]} ${loc[1]})`);
    }
    function edit(){
      radius=r.valueAsNumber;density=n.valueAsNumber;
      r.previousElementSibling.textContent=radius+' м';
      n.previousElementSibling.textContent=density+' шт.';
      cursor.querySelector('circle').setAttribute('r',radius*2.35);
    }
    function render(){
      const all=history.flat().sort((a,b)=>a.y-b.y);
      layer.innerHTML=all.map(p=>`<use href="#${refs[p.type].id}" transform="translate(${p.x} ${p.y}) scale(${p.s})"/>`).join('');
      q('[data-do=undo]').disabled=q('[data-do=clear]').disabled=!history.length;
      status.textContent=all.length>=240?'Лимит сцены · 240 объектов. Отмени мазок или очисти участок.':'Объектов · '+all.length+' / 240  ·  мазков · '+history.length;
    }
    function dab(){
      const all=history.flat(),batch=history[history.length-1];
      previous=loc;
      for(let i=0,accepted=0;i<density*5 && accepted<density && all.length<240;i++){
        const d=Math.sqrt(R())*radius*2.35,a=R()*Math.PI*2;
        const x=Math.round(loc[0]+Math.cos(a)*d),y=Math.round(loc[1]+Math.sin(a)*d);
        if(x<8 || x>592 || y<21 || y>290 || all.some(p=>(p.x-x)**2+(p.y-y)**2<105))continue;
        const type=species==='mix'?Number(R()<.45):Number(species==='stone');
        const p={x,y,type,s:(.35+R()*.38).toFixed(2)};
        all.push(p);batch.push(p);accepted++;
      }
      if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;render();});
    }
    function finish(){
      if(held!==null && !history.at(-1)?.length)history.pop();
      held=null;
      render();
    }
    edit();
    r.addEventListener('input',edit);n.addEventListener('input',edit);
    svg.addEventListener('pointerdown',e=>{
      if(!e.isPrimary || e.button!==0)return;
      held=e.pointerId;svg.setPointerCapture(held);
      move(position(e));history.push([]);dab();
    });
    svg.addEventListener('pointermove',e=>{
      if(!e.isPrimary)return;
      move(position(e));
      if(e.pointerId===held && Math.hypot(previous[0]-loc[0],previous[1]-loc[1])>radius)dab();
    });
    svg.addEventListener('lostpointercapture',finish);
    svg.addEventListener('keydown',e=>{
      const delta={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]}[e.key];
      if(delta){e.preventDefault();move([loc[0]+delta[0],loc[1]+delta[1]]);}
      else if(e.key===' ' || e.key==='Enter'){e.preventDefault();history.push([]);dab();if(!history.at(-1).length)history.pop();}
    });
    render();
    const dispatch=k=>{
      if(k==='clear')history.length=0;
      else if(k==='undo')history.pop();
      else{
        species=k;
        for(const [key] of kinds)q('[data-do="'+key+'"]').setAttribute('aria-pressed',String(key===k));
      }
      render();
    };
    dispatch.dispose=()=>cancelAnimationFrame(paintFrame);
    return dispatch;
  }

  // Укрытия используют общие элементы фасада и отдельную кинематику ворот.
  function sky(seed=77){
    const R=rnd(seed);
    return '<defs>'+shade('AW-sky','#2b2e37','#b89988')+shade('AW-soil','#423f40','#17191c')+'</defs>'+
      rect(0,0,600,294,'url(#AW-sky)')+dot(441,75,35,'#ffd9a983')+
      path('M0 119L105 61L140 90L209 38L307 123L366 90L402 122L524 65L600 102V222H0Z','#3f4146')+
      times(45,i=>pine(i*15,143+R()*46,.7+R()*.9,'#282d30'))+rect(0,176,600,118,'url(#AW-soil)')+
      times(60,()=>line(`M${Math.floor(R()*600)} ${182+Math.floor(R()*111)}h${Math.floor(R()*30)}`,'#9b8e8038'))+
      line('M-10 5Q139 71 299 15Q449 61 610 21M-10 7Q139 79 299 23Q449 73 610 21','#1f2025',1.8)+
      rect(295,6,6,190,'#27272b')+rect(282,16,33,3,ink);
  }
  function car(){
    return group(0,0,
      oval(0,0,69,9,'#0009')+rect(-49,-26,13,28,ink)+rect(36,-26,13,28,ink)+
      path('M-47 -5L-50 -35L-36 -60H36L50 -35L47 -5Z','#9a5142',ink,2)+
      path('M-41 -36L-33 -56H33L41 -36Z','#343437',ink,1.5)+
      path('M-33 -55L-15 -55L-35 -37H-40ZM-30 -37L-9 -55H8L-11 -37Z','#626260')+
      rect(-49,-36,98,22,'#ac6150',ink)+rect(-26,-31,52,16,ink)+rect(-51,-12,102,7,'#827c71',ink)+
      times(4,i=>line(`M-23 ${-29+i*4}h46`,'#8e8581',1.2))+
      [-1,1].map(a=>dot(37*a,-24,8,'#e1bc8a',ink)+dot(37*a,-24,4,'#ffe6b1')).join(''));
  }
  const styles={
    garage:['#797674','#444349','#8d4649','#ffb77a'],
    box:['#4e6d80','#26394a','#425765','#c2e9ef'],
    shed:['#817566','#544c44','#74534b','#f4bf83']
  };
  function facade(type,compact,value,solo=false){
    const [walls,side,gate,light]=styles[type],shed=type==='shed',box=type==='box';
    const width=(box?91:109)*(compact ? .79 : 1),top=compact?109:131;
    const door=(box?72:79)*(compact ? .78 : 1),h=top-19;
    const w=width,begin=-w;
    const canopy=shed?path(`M${-w-9} ${-top+1}L0 ${-top-38}L${w+9} ${-top+1}Z`,walls,ink,2)+
      line(`M${-w-9} ${-top}L0 ${-top-38}L${w+9} ${-top}`,side,8)+
      times(4,i=>rect(-16,-top-18+4*i,32,2,ink)):
      rect(-w-4,-top-6,w*2+8,8,side,ink);
    function panel(openWidth,height,right){
      const size=Math.max(2,openWidth);
      return `<g transform="scale(${size/80} 1)">`+rect(0,-height,80,height,gate,ink)+
        times(8,i=>line(`M${4+i*10} ${-height+4}v${height-7}`,side,2))+
        line(`M3 ${-height+4}H77V-3H3Z`,'#1f2125',4)+
        (box?line(`M20 ${-height}V0M55 ${-height}V0`,'#968e83',4):
          line(`M6 ${-height+8}L74 -8M6 -8L74 ${-height+8}`,side,5))+
        rect(right?10:65,-height*.49,5,14,'#bebbb1',ink)+
        rect(right?3:65,-height+12,12,4,light)+'</g>';
    }
    let gates;
    if(shed){
      gates=group(-door+door*2.03*value,0,panel(2*door,h,true));
    }else{
      const swing=value*1.86,k=Math.cos(swing),walk=door*Math.sin(swing)*.24;
      gates=[1,-1].map(sign=>`<g transform="translate(${-sign*door} 0) matrix(${sign*k} ${walk/door} 0 1 0 0)">${panel(door,h,false)}</g>`).join('');
    }
    return oval(4,4,w+28,16,'#08080a72')+
      path(`M${w} 0l17 -12v${-top+10}l-17 2Z`,side,ink)+rect(begin,-top,w*2,top,walls,ink)+
      (type==='garage'?times(7,i=>line(`M${begin} ${-top+i*16+8}h${w*2}`,'#474347',1)):
        times(Math.floor(w*2/7),i=>line(`M${begin+5+i*7} ${-top}v${top}`,side,2)))+
      canopy+rect(-door-4,-h-4,2*door+8,h+4,ink)+
      rect(-door,-h,door*2,h,'#201e22')+rect(-door+6,-h+6,2*door-12,h*.52,'#363437')+
      line(`M${-door} -3L${-door+22} -32H${door-22}L${door} -3M${-door+22} -32V${-h+12}M${door-22} -32V${-h+12}`,'#68605a',1)+
      rect(-23,-h+11,46,3,light)+group(0,-5,car(),.92)+gates+
      rect(-29,-top+2,58,8,side,ink)+rect(-20,-top+4,40,4,light)+
      (box?path(`M${-door} 0H${door}l10 19H${-door-10}Z`,'#6c7377',ink):'')+
      (solo?group(-108,6,barrel(0,0,1.2))+crate(103,14,1.02):'');
  }
  function overhead(type,compact,t){
    const w=(type==='box'?61:81)*(compact ? .8 : 1),h=compact?147:180;
    const swing=t*1.86,d=w*.72,side=styles[type][0];
    const gates=type==='shed'?line(`M${-d+2*d*t} 0h${2*d}`,rose,6):
      [-1,1].map(k=>line(`M${k*d} 0l${-Math.cos(swing)*d*k} ${Math.sin(swing)*d}`,rose,5)).join('');
    return rect(-w,-h,2*w,h,'#353539',side)+
      line(`M${-d} 0H${-w}V${-h}H${w}V0H${d}`,side,7)+
      group(0,-h/2,rect(-31,-52,62,104,'#0b0b0e88')+rect(-27,-51,54,102,rust,ink)+
        rect(-24,-46,48,32,'#443933',ink)+rect(-23,-9,46,37,ink)+rect(-19,-8,38,21,'#b0604e')+
        rect(-20,17,40,10,'#59636a')+rect(-24,43,12,6,milk)+rect(12,43,12,6,milk))+gates;
  }
  const ease=t=>t*t*(3-2*t);
  function hideouts({scene,actions,status,run,stop}){
    let type='garage',plan=false,t=0,opened=false;
    const entries=[['garage','Гараж'],['box','Контейнер'],['shed','Сарай']];
    const back=sky(),blueprint=terrain();
    function draw(){
      const title=entries.find(([k])=>k===type)[1]+'. Обычный и компактный варианты';
      const size=type==='shed' ? .75 : .94;
      const views=[false,true].map((small,i)=>group(142+302*i-(type==='shed'?33:0),plan?205:221,
        plan?overhead(type,small,t):facade(type,small,t),plan ? .89 : size)).join('');
      scene(title,views+rect(0,266,600,28,ink)+
        text(142,286,'ОБЫЧНЫЙ',milk,18)+text(444,286,'КОМПАКТНЫЙ',rose,18),plan?blueprint:back);
    }
    function menu(){
      actions(modes(entries,type)+row(btn('gate',opened?'Закрыть ворота':'Открыть ворота'),btn('plan',plan?'Вид спереди':'Вид сверху')));
      status.textContent=type==='shed'?'Откатные ворота · нужна площадка сбоку':'Распашные ворота · нужно место перед въездом';
    }
    draw();menu();
    return key=>{
      if(key==='gate'){
        opened=!opened;
        const from=t,goal=Number(opened);
        run(750,k=>{t=from+(goal-from)*ease(k);draw();});
      }else if(key==='plan'){plan=!plan;draw();}
      else{stop();opened=false;t=0;type=key;draw();}
      menu();
    };
  }

  function barn({q,scene,status,actions,run,stop}){
    const map=chart(),exterior=sky(91);
    function radio(){
      const dial=rect(57,42,486,208,'#393b39',ink)+rect(65,49,470,192,'#242527','#868384')+
        rect(86,68,256,89,'#101715',ink)+text(208,109,'97.4 МГц','#e6bc7e',34)+
        times(31,i=>line(`M${95+i*7.9} 148v${i%5?-9:-19}`,'#ceaf76',1.8))+
        line('M206 120V148',rose,3)+times(5,i=>rect(88+i*51,173,44,41,i===2?rust:'#888078',ink))+
        times(12,i=>rect(366,71+i*6,143,3,ink))+
        [396,478].map((x,i)=>dot(x,189,34,ink,grey)+dot(x,189,27,'#494949','#706f70')+
          dot(x,189,21,'#282828')+line(`M${x} 189l${i?13:-13} -17`,milk,3)).join('')+
        line('M108 42V-10','#747575',7)+rect(93,26,30,18,ink);
      scene('Полевой приёмник, сигнал на частоте 97,4 МГц.',terrain()+dial);
      status.textContent='В эфире новый сигнал · 97,4 МГц';
      actions(row(btn('listen','Принять сообщение')));
    }
    function search(wrong=false){
      const sites=[['А',102,76],['Б',227,206],['В',481,125]];
      const target=sites.map(([label,x,y],i)=>group(x,y,
        (i===1?pine(-37,14,.77)+pine(-62,-6,.62)+pine(-18,37,.62):i===0?mast(-38,17,.6):crate(53,15,.9))+
        dot(0,0,22,ink,rose)+text(0,7,label,milk,22))).join('');
      scene('Три гаража. У первого вышка, у второго сосны, у третьего ящики.',map+target);
      status.textContent=(wrong?'Пусто. ':'')+'«Старый пикап в гараже у трёх сосен»';
      actions(row(btn('a','А · Вышка'),btn('b','Б · Сосны'),btn('c','В · Ящики')));
    }
    function reveal(t){
      scene('Пикап за воротами гаража',group(296,238,facade('garage',false,t,true),1.46),exterior);
    }
    radio();
    return key=>{
      stop();
      if(key==='listen')search();
      if(key==='a'||key==='c')search(true);
      if(key==='b'){
        reveal(0);status.textContent='Гараж у сосен. Слышен скрип старых петель.';
        actions(row(btn('door','Открыть ворота'),btn('radio','К приёмнику')));
      }
      if(key==='door'){
        status.textContent='Открываем гараж…';
        actions(row(btn('radio','К приёмнику')));
        run(1200,t=>{
          reveal(ease(t));
          if(t===1){
            status.textContent='Найден пикап. Теперь его можно восстановить.';
            actions(row(btn('repair','Восстановить'),btn('radio','Сначала')));
          }
        });
      }
      if(key==='repair'){
        const stage=document.createElement('div');
        window.mountRestorationDemo(stage);
        q('.aw-art').hidden=true;
        q('.aw-art').before(stage);
        stage.className='aw-car';
        status.textContent='Переключай этапы восстановления пикапа.';
        actions(row(btn('radio','Вернуться к приёмнику')));
      }
      if(key==='radio'){
        q('.aw-car')?.remove();q('.aw-art').hidden=false;radio();
      }
    };
  }
  window.mountAsh=mount;
})();
