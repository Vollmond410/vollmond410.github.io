(() => {
  'use strict';
  // Сцены портфолио полностью локальны. Все координаты условные.
  let serial = 0;
  const accent='var(--accent)', milk='#e8e4dc', ink='#101114', grey='#979096';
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
    svg.innerHTML=(materials(id)+'<g data-back></g><g data-moving></g>'+finishLayer).replaceAll('AW-',prefix);
    const back=svg.querySelector('[data-back]'),layer=svg.querySelector('[data-moving]');
    let activeBackground='';
    const scene=(label,content,background='')=>{
      svg.setAttribute('aria-label',label);
      if(background!==activeBackground){
        back.innerHTML=background.replaceAll('AW-',prefix);
        activeBackground=background;
      }
      layer.innerHTML=content.replaceAll('AW-',prefix);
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
    const dispatch=demos[id]({scene,q,svg,position,status,actions,run,stop,board,prefix});
    function click(e){
      const target=e.target.closest('button[data-do]');
      if(target && !target.disabled)dispatch(target.dataset.do);
    }
    controls.addEventListener('click',click);
    return ()=>{stopped=true;stop();dispatch.dispose?.();controls.removeEventListener('click',click);board.remove();};
  }


  // Микрофактура и заготовки определяются один раз на сцену. В движении меняются только передние слои.
  const mat = name => `url(#AW-${name})`;
  const use = (id,x=0,y=0,s=1) => `<use href="#AW-${id}" transform="translate(${x} ${y}) scale(${s})"/>`;
  const round = (x,y,w,h,r,c,stroke='none')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${stroke}"/>`;
  const metallic = (id,cs,orientation='x')=>{
    const radial=orientation==='o',type=radial?'radialGradient':'linearGradient';
    return `<${type} id="AW-${id}" ${radial?'':orientation==='y'?'x2="0%" y2="100%"':'x2="100%" y2="0%"'}>`+
      cs.map((c,i)=>`<stop offset="${i/(cs.length-1)}" stop-color="${c.slice(0,7)}" stop-opacity="${c.length>7?parseInt(c.slice(7),16)/255:1}"/>`).join('')+`</${type}>`;
  };
  function grit(seed,n,w,h) {
    const R=rnd(seed),v=f=>+f.toFixed(2);
    return times(3,j=>line(times(n,()=>`M${v(R()*w)} ${v(R()*h)}l${v(R()**4*5+.05)} ${v((R()-.7)*.8)}`),
      ['#f3d9ac68','#120f0ebc','#5a2a19aa'][j],.48+j*.12));
  }
  function materials(id){
    const R=rnd(712);
    return '<defs>'+
      metallic('edge',['#4b504f','#a0a5a2','#f1e7d2','#686d70','#2a3033','#c1bbb0','#494b48'])+
      metallic('zinc',['#141b20','#787873','#c4b8a2','#757676','#515253','#333739','#252627','#484643','#1a1d1e'])+
      metallic('iron',['#242829','#464b48','#3c4242','#303536','#1d2224','#121719'],'y')+
      metallic('copper',['#3a1c17','#97553a','#a06546','#783d2c','#683227','#4c2922','#1f1919'])+
      metallic('bronze',['#4a2b17','#dda65a','#86522c','#bc783b','#edbd71','#8d5727','#3a230f'])+
      metallic('seam',['#898b84','#444749','#141718','#292d30'],'y')+
      metallic('shadow',['#000000f5','#030407a3','#05070900'],'o')+
      metallic('shade',['#14151600','#0a0a0b11','#0204098c'],'o')+
      metallic('lamp',['#ffdf95ee','#ff9e4950','#ff633900'],'o')+
      metallic('heat',['#fff3b6','#ffce66','#ef611e','#8d2416','#3c1311'],'o')+
      metallic('beam',['#fff7cd55','#ffdf9c07'],'y')+
      metallic('glass',['#a6c1cb','#52636a','#243338','#101819'],'y')+
      metallic('tint',['#e8e4d710','#0a101830','#060c0fb8'],'y')+
      metallic('wood',['#a49275','#786248','#5f4e3d','#382f29'],'y')+
      '<pattern id="AW-scratches" patternUnits="userSpaceOnUse" width="79" height="73">'+grit(888,167,79,73)+'</pattern>'+
      '<pattern id="AW-dents" patternUnits="userSpaceOnUse" width="62" height="57">'+times(55,()=>{
        const x=(R()*62)|0,y=(R()*57)|0;
        return line(`M${x} ${y}l-1 2 .8 1 -.4 ${1+Math.round(R()**4*12)}`,R()<.8?'#280f0c66':'#e2cb993a',.6+R());
      })+'</pattern>'+
      '<pattern id="AW-vent" patternUnits="userSpaceOnUse" width="5" height="4">'+rect(0,0,5,4,'#363d3c')+dot(2.4,2.4,1.8,'#767a71')+dot(2.4,1.7,1.8,'#080d0f')+'</pattern>'+
      '<pattern id="AW-board" patternUnits="userSpaceOnUse" width="53" height="21">'+
      rect(0,0,53,21,'#453a32')+times(34,()=>line(`M${Math.floor(R()*53)} ${Math.floor(R()*20)}h${Math.ceil(R()*41)}`,R()<.6?'#150d0c55':'#f1bc8a33',.5))+
      line('M0 19H53','#9f856666')+line('M0 20H53','#0f0d0e',1.5)+'</pattern>'+
      '<g id="AW-screw">'+dot(0,.5,2.7,'#090d0d')+dot(0,0,2.2,mat('edge'))+line('M-1 -1L1 1M-1 1L1 -1','#25282a',.8)+'</g>'+
      '<filter id="AW-grain" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">'+
      '<feTurbulence type="fractalNoise" baseFrequency=".68" numOctaves="3" seed="23"/>'+
      '<feColorMatrix type="saturate" values="0"/></filter>'+
      (id==='gather'||id==='race'?'':times(4,i=>`<g id="AW-fir${i}">${needles(i)}</g>`))+
      (id==='gather'||id==='camp'||id==='brush'?['#696359','#86837e','#f5c46b'].map((c,i)=>
        `<g id="AW-gravel${i}">${rock(0,0,1,c)}</g>`).join(''):'')+
      ((id==='barn'||id==='hideouts')?garageParts(id==='barn'):'')+
      '</defs>';
  }
  const finishLayer = '<g pointer-events="none">'+
    '<rect width="600" height="294" filter="url(#AW-grain)" opacity=".32" style="mix-blend-mode:overlay"/>'+
    '<ellipse cx="300" cy="147" rx="415" ry="213" fill="url(#AW-shade)" opacity=".66"/></g>';
  const stain = (x,y,w,h,opacity=.6)=>`<g opacity="${opacity}">${rect(x,y,w,h,mat('scratches'))+rect(x,y,w,h,mat('dents'))}</g>`;

  // Карта района с воздушной перспективой, отметками рельефа и промзонами.
  function terrain(seed=42){
    const R=rnd(seed);
    return '<defs>'+shade('AW-bg','#263335','#172025')+'</defs>'+rect(0,0,600,294,mat('bg'))+
      times(22,i=>line('M-10 '+(i*18-35)+times(62,k=>' L'+k*10+' '+(i*18-34+Math.round(20*Math.sin(.28*k+i*.45)+9*Math.cos(.17*k-i*.35)))),'#c9bb8a22',.75))+
      times(13,i=>line('M'+(i*50)+' 0v294','#c5ccbe20',.6))+times(6,i=>line('M0 '+(i*50)+'h600','#c5ccbe20',.6))+
      times(16,i=>line('M-5 '+(i*20+R()*3)+'L620 '+(i*20+R()*3),'#05060618',.5));
  }
  function chart(){
    const water='M-20 142 C87 57 131 166 248 145 S466 -10 620 68';
    const roads=['M-20 20L70 78L115 178L188 217L266 216L381 157L643 170','M39 319L115 178L218 64L328 38L400 94L494 234L634 256','M161 325L218 64L192 -12M328 38L351 -15M510 -10L401 93L380 158L346 231L494 234L594 106','M-30 98L70 78L218 64M116 178L182 157L265 216L317 294M456 323L494 234L530 165L585 -28'];
    const r=rnd(22);
    const industry=[[4,167,-25],[80,21,-4],[137,209,24],[266,80,-13],[231,247,6],[390,192,-5],[478,93,15],[557,186,5]];
    const structures=industry.map(([x,y,a])=>`<g transform="translate(${x} ${y}) rotate(${a})">`+
      rect(-3,-3,58,33,'#5d625777')+times(7,i=>{
        const w=i<3?13:9, h=(i<3?11:6)+Math.floor(r()*6),x=i<3?i*18:(i-3)*13,y=i<3?0:18;
        return rect(x+2,y+2,w,h,'#050b10aa')+rect(x,y,w,h,'#797974','#171d1f')+rect(x,y,w,h/2,'#aea898')+line(`M${x} ${y+1}h${w}`,'#dad0ba',.5);
      })+'</g>').join('');
    return terrain()+
      times(20,()=>{const x=Math.round(r()*580),y=Math.round(r()*286);
        const point=()=>{const a=r()*Math.PI*2,d=Math.sqrt(r());return 'M'+Math.round(x+Math.cos(a)*d*58)+' '+Math.round(y+Math.sin(a)*d*32)+'h.5';};
        const d=times(119,point);
        return line(d,'#0e1919bb',5,'stroke-linecap="round"')+line(d,'#5061498c',3,'stroke-linecap="round" transform="translate(-1 -1)"');
      })+
      line(water,'#758579',26)+line(water,'#1d343c',24)+line(water,'#426375',18)+line(water,'#2e525e',14)+line(water,'#315762',7)+
      structures+roads.map((d,i)=>line(d,'#090d0d',i<2?9:6)+line(d,'#a69b83',i<2?6:3)+line(d,'#514f47',i<2?4:2)+line(d,'#dbceae88',.55,'stroke-dasharray="4 4"')).join('')+
      line('M-5 72L50 140 86 230 123 278 213 333M375 -8L434 65 546 138 643 183','#181918',3)+
      line('M-5 72L50 140 86 230 123 278 213 333M375 -8L434 65 546 138 643 183','#c3beb0',1.8,'stroke-dasharray="6 3"')+
      rect(0,0,600,294,mat('scratches'))+
      group(560,33,dot(0,0,20,'#111a1ed9','#bfc4bb88')+path('M0 -16L9 12L0 6L-9 12Z',milk)+path('M0 -16L9 12L0 6Z',accent))+
      line('M24 258v7h65v-7M56 265v-6',milk,1.3);
  }
  function vehicle(color){
    return round(-12,-5,24,11,3,'#06080ac9')+round(-11,-5.5,22,10,2,color,ink)+
      path('M-8 -4H5L7 .5L5 3.5H-8Z','#1b2b30')+rect(-5,-4,7,7.5,color)+
      line('M3 -3.5L5 -2M3 .5L5 2M8 -4h2M8 3h2','#fcf7db',1.35);
  }

  function race({q,scene,svg,position,status,actions,run,stop}){
    const names=['Маяк','Север','Пепел'],colors=[accent,'#83cef1','#f8c175'];
    const sample=()=>[[115,178],[218,64],[328,38],[400,94],[494,234],[346,231],[266,216]];
    let points=sample(),phase=0;
    const base=chart();
    function draw(){
      phase=0;
      const d='M'+points.join(' L');
      scene('План спринта. Нажмите на карту, чтобы добавить контрольную точку.',base+
        (points.length>1?line(d,ink,8)+line(d,accent,4):'')+
        points.map(([x,y],i)=>dot(x,y,12,i?ink:accent,milk)+text(x,y+5,i||'С',i?milk:ink,16)).join(''));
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
        '<g class="aw-runners">'+times(3,i=>'<g>'+vehicle(colors[i])+'</g>')+'</g>'+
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
    const R=rnd(15+Math.round(x+y)),u=n=>+n.toFixed(2);
    const boundary='M-16 -5L-14 -7L-14 -10L-9 -18L-6 -19L-5 -21L2 -22L6 -20L8 -17L11 -17L14 -13L16 -9L15 -4L10 0L6 -.4L2 1L-8 1L-11 0Z';
    return group(x,y,oval(1,0,24,7,mat('shadow'))+
      path(boundary,c)+path(boundary,mat('tint'))+
      path('M-16 -5L-14 -10L-9 -18L-5 -20L2 -22L6 -20L1 -17L-3 -11L-8 -10Z','#fff2')+
      path('M-3 -11L2 -22L-7 -18L-10 -14L-5 -15Z','#dad4c540')+
      path('M-8 -10L-3 -11L-1 -14L2 -9L11 -10L15 -5L10 0L6 -.4L2 1L-8 1Z','#0003')+
      times(3,j=>line(times(18,()=>`M${u(R()*19-10)} ${u(R()*13-16)}l${u(R()*3-1.6)} ${u(R()*3-1)}`),['#08090a66','#fcf8de66','#a2a3a188'][j],.25))+
      path(boundary,mat('scratches'))+
      line('M-9 -18L-6 -19L-5 -21L2 -22L6 -20M-12 -10L-4 -14L-1 -15','#e5e2d785',.25),s);
  }
  function billet(x,y,s){
    return group(x,y,oval(1,0,58,18,mat('shadow'))+path('M-36 -14L13 -31L41 -21L-10 -3Z',mat('bronze'))+
      path('M-36 -14L-40 -2L-10 10V-3Z','#88461e')+path('M-10 -3L41 -21L46 -9L-10 10Z',mat('bronze'))+
      path('M-36 -14L13 -31L41 -21L46 -9L-10 10L-40 -2Z',mat('scratches'))+
      line('M-36 -14L-10 -3L41 -21M-10 -3V9','#fff1ad',1.25)+line('M-26 -14L14 -28L31 -21L-10 -7Z','#523116',.8),s);
  }
  function equipmentSet(){
    const R=rnd(371);
    // Мелкая россыпь в трещинах слоистого камня.
    function seam(points,width){
      let fissure='',grains='';
      for(let i=1;i<points.length;i++){
        const [x0,y0]=points[i-1],[x1,y1]=points[i],n=Math.ceil(Math.hypot(y1-y0,x1-x0)/2);
        for(let j=0;j<n;j++){
          const x=x0+(x1-x0)*j/n+R()*2-1,y=y0+(y1-y0)*j/n+R()*2-1;
          const size=width*(.05+.75*R()**2);
          fissure+=(fissure?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);
          if(R()<.17)continue;
          grains+=path('M'+x+' '+y+'l'+size+' -1 .7 '+(-.47*size)+' '+(-size*1.6)+' '+(size*.55)+'Z',
            ['#c59555','#9e6d39','#f2ca84','#74502b','#f2ddad'][Math.floor(R()*5)]);
        }
      }
      return line(fissure,'#1c1715bf',width*1.2)+line(fissure,'#8a6935',width*.42)+grains;
    }
    const ore=rock(175,213,6.1)+
      seam([[94,166],[117,154],[134,156],[150,144],[160,142],[168,130],[183,128],[203,110],[210,102]],3.4)+
      seam([[135,156],[141,159],[145,167],[154,170],[156,186]],1.5)+
      seam([[183,128],[189,138],[210,140],[222,134],[243,132]],2.2)+
      seam([[149,144],[146,135],[153,121],[149,108]],1.6)+
      rock(250,229,2.9)+rock(91,220,1.9)+
      times(10,i=>rock(85+21*i,250-Math.sin(i)*10,.33+i%3*.21,i%4?'#7f7979':'#dcab5d'));
    const pan=oval(177,208,186,59,mat('shadow'))+
      path('M36 142Q50 248 177 249Q296 248 318 142Z',mat('zinc'))+
      oval(177,142,141,87,mat('zinc'),'#cdccc6')+oval(177,142,135,81,'#232a2f','#0d0e0e')+
      oval(177,142,133,80,mat('iron'),'#8f999c')+
      times(5,i=>oval(177,143+i*4,131-i*10,77-i*5,'none','#0f171b'))+
      oval(177,153,124,69,mat('glass'),'#9ca8a3')+oval(177,160,91,48,'#292f2f96','#a1b5b54d')+
      times(15,i=>line(`M${64+i*6} ${117-i*2.7}l${26-i} ${11+i*.5}`,'#0d161c99',2))+
      times(65,i=>use(i%6?'gravel1':'gravel2',116+(i*61)%138,150+(i*17)%47,.08+(i%4)*.085))+
      times(3,i=>line(times(72,()=>{const t=R()*Math.PI*2,r=R()*.8;return `M${170+Math.cos(t)*r*131} ${148+Math.sin(t)*r*80}q${R()*4} -1 ${R()*17} 0`;}),
        ['#edf7ff80','#c6d9cd6a','#19282888'][i],.6))+
      line('M65 138Q55 179 110 198M213 89Q288 99 297 146M231 191Q260 177 265 160','#d6f2f6bb',1.6)+
      line('M40 143C52 253 289 255 314 140','#d2d3cbc4',1.6);
    const furnace=oval(175,220,185,54,mat('shadow'))+rect(60,55,230,174,mat('iron'),'#807f78')+
      stain(60,55,230,174)+rect(72,69,204,147,'#110f0d','#67655b')+
      rect(82,77,184,139,mat('heat'))+times(7,i=>rect(83,77+i*19,183,2,'#763110a1')+
      rect(104+(i%2)*37,77+i*19,2,18,'#8e411ba8')+rect(183+(i%2)*37,77+i*19,2,18,'#8e411ba8'))+
      oval(175,192,87,18,'#ffb438')+
      times(90,i=>oval(102+R()*143,182+R()*17,2+R()*6,2+R()*3,['#3d1c13','#811e0f','#f8510e','#ffad3f'][i%4]))+
      times(28,i=>{
        const x=100+R()*143, h=12+R()*78;
        return path(`M${x-4} 194q-10 -20 2 -36t7 ${36-h}q-2 ${h*.4} 6 ${h*.72}L${x+6} 194Z`,i%2?'#ffcd5980':'#fff59479');
      })+path('M108 132Q171 121 239 132L218 190H127Z',mat('zinc'))+
      oval(173,132,65,10,'#ffc554','#ac390b')+oval(173,133,59,7,'#fff6bb')+
      oval(175,157,164,124,mat('lamp'))+
      times(39,()=>line(`M${100+R()*142} ${92+R()*104}l2 -4`,'#ffecd3a1',R()+.3))+
      rect(47,199,254,26,mat('iron'))+line('M47 199H301','#ffc699',2)+
      stain(47,200,254,24)+billet(124,220,.98)+billet(219,232,1.13);
    return [ore,pan,furnace];
  }

  function gather({q,scene,status,actions,run,stop}){
    const labels=['Руда','Крупицы','Слитки'],colors=['#ccc4bb','#edbc6c','#ff955a'];
    const icons=[rock,(x,y,s)=>rock(x,y,s,'#f8bc5c'),billet];
    const slots=['Собрать','Промыть','Переплавить'];
    let counts=[1,0,0],washing=0,mode=0,busy=false;
    const bench=rect(0,0,600,294,mat('iron'))+rect(0,0,365,294,mat('board'))+
      rect(0,0,365,294,mat('tint'))+stain(0,0,365,294)+rect(0,0,365,42,'#0e1114c0');
    const equipment=equipmentSet();
    function display(note){
      const bag=labels.map((t,i)=>group(382,13+88*i,
        rect(0,0,198,79,'#121315',i===mode?accent:'#433e40')+icons[i](34,49,i===2?.62:1.28)+
        text(126,29,t,grey,19)+text(126,62,counts[i],colors[i],28))).join('');
      scene('Инвентарь. '+labels.map((name,i)=>name+' '+counts[i]).join(', '),bench+equipment[mode]+bag+
        text(177,34,['СБОР РУДЫ','ПРОМЫВКА','ПЛАВКА'][mode],milk,19)+
        rect(35,270,287,5,'#433f41')+'<rect class="aw-progress" x="35" y="270" width="0" height="5" fill="var(--accent)"/>');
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

  // Одна крона состоит из нескольких ярусов хвои. Силуэты переиспользуются в лесу и кисти.
  function needles(i){
    const R=rnd(2519+i*69),n=v=>+v.toFixed(1),height=73+R()*14;
    const trunk=path(`M-1.6 0L-.3 ${-height}H.3L1.5 0Z`,mat('wood'));
    const levels=times(4,j=>{
      const branches=times(8,k=>{
        const t=(k*4+j)/32,y=-height+t*(height-16),w=(3+16*t**.75)*(.52+R()*.53);
        const dir=R()>.5?-1:1;
        return times(2,b=>{
          const sign=b?-dir:dir,len=w*(.5+.65*R()),drop=3+R()*8+t*4;
          const point=(u,v)=>n(sign*len*u)+' '+n(y+drop*u**.68+v);
          return `M0 ${n(y-2)} `+times(10,m=>`L${point(m*.1,R()*2-2)} ${point(m*.1+.035,R()*3-1)}`)+
            `L${point(1,-1)}`+times(9,m=>`L${point(.93-m*.1,1+R()*3)} ${point(.86-m*.1,1+R()*6)} `)+`L0 ${n(y+4)}Z`;
        });
      });
      return path(branches,['#131e1c','#1b2926','#23322a','#354237'][j]);
    });
    return trunk+levels+path(`M-.35 ${-height-3}h.7l1.5 12h-4Z`,'#26392e');
  }
  function pine(x,y,s){
    return group(x,y,oval(-5,0,26,6,mat('shadow'))+use('fir'+(Math.round(x+y)&3)),s);
  }
  function clearing(){
    const R=rnd(32);
    const track='M15 120C206 111 252 212 261 314';
    return '<defs>'+shade('AW-land','#78816d','#272524')+shade('AW-fog','#93a09eae','#a79f7e00')+'</defs>'+
      rect(0,0,600,294,mat('land'))+
      times(45,k=>pine(k*14,39+R()*25,.41+R()*.8))+
      rect(0,0,600,112,mat('fog'))+
      path('M-3 84Q140 22 397 66T604 232V295H115Z','#7c705644')+
      line(track,'#5f503a99',60)+line(track,'#b3a27d39',38)+line(track,'#453a2f66',21)+
      line(track,'#92846a44',15)+
      oval(354,115,269,133,'#a7937010')+
      group(0,55,grit(818,530,600,240))+
      times(138,()=>{
        const x=R()*610,y=R()*272+35;
        return line(`M${x|0} ${y|0}l2 -3 -1 3 2 -1 -2 2h3`,'#a49d6677',.7);
      })+
      path('M266 224l14 -4h25l-4 3 15 1 -12 4 -39 -1 -10 -3M103 110l12 -3h21l5 3 -9 1h-20','#8d978d6e')+
      times(10,k=>pine(6+R()*30,k*21+44,.6+R()*.5)+pine(551+R()*55,k*20+49,.7+R()*.7))+
      times(50,i=>{
        const x=i%2?R()*74:600-R()*75,y=R()*261+42;
        return use('gravel'+(i%2),x,y,.11+R()*.35);
      })+
      '<g opacity=".58">'+path('M452 -7H505L354 235H244ZM524 0H531L393 223H375Z',mat('beam'))+'</g>';
  }
  function crate(x,y,s){
    return group(x,y,oval(-5,0,42,12,mat('shadow'))+
      path('M-26 -27L-15 -34H26L16 -27Z','#967f5c')+
      path('M16 -27L26 -34V-9L16 0Z','#3a2f24')+
      rect(-26,-27,42,27,mat('board'),ink)+
      line('M-26 -21H16M-26 -14H16M-26 -7H16','#080b0966',1.3)+
      times(2,i=>group(-21+i*30,0,rect(0,-27,4,27,mat('wood'),ink)+
        path('M0 -27l11 -7h4l-11 7Z','#b39b76')+dot(2,-23,.8,ink)+dot(2,-4,.8,ink)))+
      rect(-12,-19,6,8,'#beaf8a')+line('M-11 -17h4M-11 -15h3M-11 -13h3',ink,.8)+
      line('M-1 -13v-6l-2 2m4 0l-2 -2M4 -13v-6l-2 2m4 0l-2 -2','#ae9a6b')+stain(-26,-26,42,26),s);
  }
  function tent(x,y,s){
    const roof='M-50 -5Q-40 -24 -34 -44L-2 -61Q19 -59 47 -11L17 2Z';
    return group(x,y,oval(-7,-3,75,17,mat('shadow'))+
      path(roof,'#6f6b4c')+path(roof,mat('tint'))+
      path('M-51 -6Q-42 -12 -32 -44L-1 -61L-8 -36L-16 -9Z','#d1c79a48')+
      path('M-50 -5L-34 -45Q-25 -45 -16 -18L-9 0Z','#4a4937')+
      path('M-42 -4Q-35 -19 -33 -38L-20 -2Z','#151814')+
      path('M-34 -43Q-33 -24 -18 -4L-24 -3L-32 -19Z','#8a8366')+
      path('M-8 -2L-32 -44Q-21 -48 1 -61L45 -12Z','#88906445')+
      times(5,i=>line(`M${-31+i*7} ${-44-i*4}q${13+i*3} 12 ${24+i*5} ${44+i*1.6}`,'#27291ca9',1.3))+
      path('M-50 -4L-49 -9L-8 -4L45 -17L47 -11L-8 2Z','#202523')+
      line('M-65 -1L-34 -45L0 -61L58 -20M-34 -45L5 9M-14 -53L35 2M0 -61L57 -7','#b8af98',.7)+
      path(roof,mat('scratches'))+oval(-32,-13,15,12,mat('lamp'))+rect(-33,-17,2,6,'#ffe7a4'),s);
  }
  function barrel(x,y,s){
    return group(x,y,oval(-3,0,21,6,mat('shadow'))+oval(0,-2,11,3,mat('copper'))+
      rect(-11,-31,22,29,mat('copper'))+rect(-11,-19,22,7,'#ffecb96b')+stain(-10,-31,20,30)+
      times(3,j=>path(`M-11 ${-24+j*10}q11 4 22 0v2q-11 4 -22 0Z`,mat('zinc')))+
      oval(0,-31,11,3,'#574436','#867362')+oval(-6,-31,2,1,ink),s);
  }
  function workbench(x,y,s){
    return group(x,y,oval(-4,-2,52,10,mat('shadow'))+
      oval(-32,0,10,3,mat('shadow'))+oval(26,0,10,3,mat('shadow'))+
      times(2,i=>rect(-34+i*58,-30,4,30,mat('wood'))+rect(-25+i*58,-34,3,25,mat('zinc')))+
      rect(-33,-11,60,4,mat('wood'))+path('M-39 -29L-28 -38H40L29 -29Z','#897661')+
      rect(-39,-29,68,4,mat('wood'))+path('M29 -29L40 -38v4L29 -25Z','#352e27')+
      group(10,-32,round(-10,-10,26,11,1,mat('copper'),ink)+line('M-3 -10v-4h10v4',ink,2)+
        line('M-10 -6H16',ink)+use('screw',-6,-6,.62)+use('screw',11,-6,.62))+
      rect(-28,-37,6,6,mat('bronze'))+rect(-19,-34,14,2,mat('edge'))+stain(-32,-38,58,8),s);
  }
  function mast(x,y,s){
    return group(x,y,oval(-2,0,24,5,mat('shadow'))+
      line('M-36 6L0 -73L34 -6M-29 -6L0 -73L29 3','#867d6d',.6)+
      path('M-2 0L-1 -97H1L2 0Z',mat('zinc'))+
      line('M-11 0L0 -85L10 0M-8 -28H7M-5 -54H5M-9 -4L6 -28L-4 -55L2 -73M9 -4L-6 -28L4 -55L-2 -73','#303435',1.3)+
      line('M-15 -75H15M-11 -82h22M-7 -89H7M-11 -66H11','#383f3d',1.7)+
      rect(-5,-19,11,16,mat('iron'),ink)+dot(0,-95,7,mat('lamp'))+dot(0,-95,1.8,'#ff5522'),s);
  }
  function fire(x,y,s){
    const R=rnd(55);
    return group(x,y,oval(0,0,37,8,mat('shadow'))+oval(0,-1,18,5,mat('heat'))+
      times(12,i=>use('gravel0',Math.cos(i*.52)*18,Math.sin(i*.52)*5,.24))+
      line('M-14 3L12 -7M-12 -6L14 3M5 4L-7 -8','#311d10',3.3)+
      dot(0,-11,40,mat('lamp'))+
      times(14,i=>path(`M${Math.floor(R()*20-10)} -2q-4 -7 ${R()*5} ${-5-R()*18}q1 10 5 18Z`,i%3?'#ffc46281':'#fff69696'))+
      times(17,()=>dot(R()*22-8,-10-R()*30,.6,'#ffb35e')),s);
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
      scene(label,(empty?'':props)+pine(554,288,1.55)+pine(29,276,1.6)+pine(80,291,1.2),base);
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

  function brush({q,scene,svg,position,status,actions,prefix}){
    let radius=18,density=6,species='trees',held=null,previous,paintFrame=0;
    const history=[],R=rnd(532),base=clearing();
    const kinds=[['trees','Сосны'],['stone','Камни'],['mix','Смесь']];
    actions(modes(kinds,species)+'<div class="aw-fields">'+
      [['r','Радиус',5,35,radius],['n','Плотность',1,16,density]].map(([name,label,min,max,value])=>
        `<label>${label} <output></output><input type="range" min="${min}" max="${max}" value="${value}" name="${name}" aria-label="${label}"></label>`).join('')+
      '</div>'+row(btn('undo','Отменить мазок'),btn('clear','Очистить')));
    scene('Участок для размещения деревьев и камней. Можно рисовать с зажатой кнопкой или клавишей ввода.',base+
      '<defs>'+times(4,i=>`<g id="AW-pine${i}">${oval(-5,0,26,6,mat('shadow'))+use('fir'+i)}</g>`)+'</defs>'+
      '<g class="aw-scatter"></g><g class="aw-cursor" transform="translate(300 150)">'+
      '<circle fill="color-mix(in srgb, var(--accent) 13%, transparent)" stroke="var(--accent)" stroke-width="2" stroke-dasharray="6 4"/>'+line('M-7 0H7M0 -7V7',accent,1.8)+'</g>');
    svg.setAttribute('tabindex','0');
    svg.classList.add('aw-paint');
    const cursor=q('.aw-cursor'),layer=q('.aw-scatter');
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
      layer.innerHTML=all.map(p=>{
        const ref=p.type?'gravel'+(p.x%2):'pine'+((p.x+p.y)%4);
        return use(ref,p.x,p.y,p.s);
      }).join('').replaceAll('AW-',prefix);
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
        const p={x,y,type,s:(.27+R()*.3+y/1200).toFixed(2)};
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
    return '<defs>'+shade('AW-sky','#253747','#d5bba0')+shade('AW-soil','#635e54','#1c1e20')+'</defs>'+
      rect(0,0,600,178,mat('sky'))+oval(428,83,220,146,mat('lamp'))+
      times(26,i=>oval(R()*620,R()*88,R()*108+28,7+R()*19,i%2?'#a7b3b918':'#36383d12'))+
      times(3,j=>path('M0 195'+times(151,i=>`L${i*4} ${Math.round(97+j*22+14*Math.cos(i*.088-j*5)+6*Math.sin(i*.22)+R()*6)}`)+'V195Z',
        ['#6b7172','#505b5e','#343d40'][j]))+
      [30,112,227,245,485,507,556].map((x,i)=>group(x,138,
        path('M-3 0L-1.6 -66H1.6L3 0Z','#46494b')+times(3,k=>rect(-2,-62+k*9,4,4,'#915641'))+
        dot(0,-66,5,mat('lamp'))+dot(0,-66,1,'#ff5539')+
        path('M-2 -67Q-22 -83 -86 -95Q-25 -92 2 -67Z','#b7c1c346'),.66+i%3*.29)).join('')+
      times(54,i=>pine(i*12,166+R()*15,.32+R()*.48))+
      rect(0,0,600,178,mat('beam'))+rect(0,176,600,118,mat('soil'))+
      path('M118 177L-30 279H15L137 178ZM386 177L566 301H630L414 177Z','#241e1db0')+
      path('M75 249l85 -4 105 3 35 -2 79 4 -90 5 -72 -1 -43 4 -62 -4ZM377 230l146 -3 -12 7 -85 4 -95 -4Z','#9b9b8e4d')+
      group(0,174,grit(344,427,600,120))+
      times(75,()=>line(`M${R()*592|0} ${185+Math.floor(R()*107)}h${R()*33|0}`,'#d7c6a738'))+
      line('M-10 5Q139 71 299 15Q449 61 610 21M-10 7Q139 79 299 23Q449 73 610 21M-10 8Q147 94 310 22Q442 94 612 18','#1a2023',1.25)+
      rect(295,6,6,190,mat('wood'))+rect(282,16,33,3,ink)+rect(282,23,33,3,ink)+
      times(5,i=>rect(284+i*7,12,3,5,'#343b3c'));
  }
  function car(){
    return oval(0,0,69,12,mat('shadow'))+
      round(-49,-26,13,28,2,ink)+round(36,-26,13,28,2,ink)+
      path('M-47 -5L-50 -35L-40 -58Q-39 -63 -32 -63H32Q39 -63 40 -58L50 -35L47 -5Z',mat('copper'),ink,2)+
      path('M-42 -36L-36 -58H36L42 -36Z',mat('glass'),'#948f80')+
      line('M-34 -37L-14 -39M1 -37L26 -39',ink,2)+
      line('M-45 -34L-52 -44M45 -34L52 -44','#998d82',2)+
      path('M-42 -36L42 -36L49 -31L-49 -31Z','#9d6450')+
      round(-50,-32,100,21,3,mat('copper'),ink)+round(-28,-31,56,17,2,mat('vent'),'#968e83')+
      times(4,i=>rect(-26,-29+i*4,52,1,mat('edge')))+
      rect(-52,-13,104,6,mat('seam'),ink)+rect(-15,-10,30,7,'#39332c',ink)+
      [-1,1].map(a=>round(53*a-4,-47,8,7,2,mat('iron'),ink)+
        dot(38*a,-23,8,mat('edge'),ink)+dot(38*a,-23,6,mat('glass'),ink)+
        dot(37*a,-25,2,'#fce5b99c')+rect(38*a-4,-15,8,2,'#dd843f')).join('')+
      stain(-49,-32,98,22);
  }
  function receiver(){
    const tuner=round(84,66,261,90,8,'#0e1111','#888a7f')+round(90,73,249,75,3,'#211d15')+
      oval(213,110,128,50,mat('lamp'))+round(90,73,249,75,3,'#1814108f')+
      text(216,110,'97.4 МГц','#ffdf9a',33)+
      times(61,i=>line(`M${97+i*3.9} 143v${i%5?-7:-16}`,'#efca8c',i%5?.7:1.5))+
      line('M206 117V147','#f05134',2)+line('M90 77H339M90 79H338','#e1e9d742')+
      path('M92 75H208L167 146H92ZM220 75H228L187 146H179Z','#f0f3db14');
    const dial=(x,a)=>group(x,191,dot(0,3,34,mat('shadow'))+dot(0,0,31,mat('seam'),ink)+
      times(54,i=>line('M0 -30V-26',i%2?'#141718':'#92918a',1.2,`transform="rotate(${i*360/54})"`))+
      dot(0,0,25,mat('zinc'),ink)+dot(0,0,21,mat('iron'),'#919487')+
      line(`M0 0L${a} -17`,'#f1deb2',2)+dot(0,0,4,mat('zinc'),ink));
    return rect(0,0,600,294,mat('board'))+rect(0,0,600,294,mat('tint'))+
      oval(304,247,299,45,mat('shadow'))+round(88,23,426,54,10,mat('iron'),ink)+
      rect(103,32,394,19,ink)+rect(126,0,6,47,mat('edge'))+rect(120,28,18,24,mat('zinc'))+
      round(56,42,488,208,16,mat('seam'),ink)+round(63,47,474,196,10,mat('iron'),'#70746f')+
      round(71,55,458,179,6,'#252b2a','#0d0e0e')+stain(73,56,454,177,.48)+tuner+
      round(362,67,152,77,8,mat('vent'),ink)+
      times(9,i=>rect(363,70+i*8,149,2,mat('seam')))+
      times(4,i=>use('screw',i%2?529:71,i<2?54:237,1.3))+
      round(85,171,260,48,3,'#0d1010')+
      times(5,i=>group(90+i*51,174,round(0,0,45,40,3,i===2?mat('copper'):mat('zinc'),ink)+
        round(2,1,41,33,2,i===2?'#b96543':mat('iron'),'#100d0b')+
        times(4,k=>rect(7,8+k*3,31,1,mat('seam')))+rect(16,26,13,2,i===2?'#ffc271':'#8c897e')))+
      dial(396,-10)+dial(479,11)+dot(439,194,12,mat('lamp'))+dot(439,194,3,'#f8a450')+
      rect(67,50,466,191,mat('scratches'));
  }


  const styles={
    garage:['#797674','#444349','#7f4640','#ffb77a'],
    box:['#4e6d80','#26394a','#425765','#c2e9ef'],
    shed:['#817566','#544c44','#74534b','#f4bf83']
  };
  function gateLeaf(type,h){
    const [,side,gate]=styles[type],box=type==='box',shed=type==='shed';
    const rib=times(8,i=>`M${4+i*10} ${-h+4}v${h-7}`);
    return rect(0,-h,80,h,gate,ink)+rect(0,-h,80,h,mat('tint'))+
      line(rib,'#181b1c66',4)+line(rib,'#c7c1af77',.6,'transform="translate(-2 0)"')+stain(0,-h,80,h,.8)+
      line(`M3 ${-h+3}H77V-3H3Z`,'#171c1d',4)+line(`M4 ${-h+5}H76V-5H4Z`,side,1)+
      (box?[19,56].map(x=>rect(x,-h+4,3,h-8,mat('edge'))+
        times(4,i=>rect(x-1,-h+11+i*(h-23)/3,6,3,mat('seam')))+
        rect(x-1,-33,15,3,mat('seam'))).join(''):
        line(`M6 ${-h+8}L74 -8M6 -8L74 ${-h+8}`,'#222528',4)+
        line(`M6 ${-h+7}L74 -9M6 -9L74 ${-h+7}`,'#b4ac9877',1)+
        rect(5,-h*.5,70,4,mat('seam')))+
      times(3,j=>rect(0,-h+12+j*(h-29)/2,14,4,mat('seam'))+use('screw',10,-h+14+j*(h-29)/2,.55))+
      rect(shed?10:65,-h*.49,5,14,mat('edge'),ink)+rect(62,-h+9,9,10,'#c5bf9e')+
      line(`M63 ${-h+11}h7m-7 2h7m-7 2h4`,ink,.8)+rect(0,-h,80,h,mat('scratches'));
  }
  function garageBody(type,compact){
    const [walls,side,,light]=styles[type],shed=type==='shed',box=type==='box';
    const {w,top,door,h}=buildingSize(type,compact);
    const roof=`M${-w-9} ${-top+1}L0 ${-top-38}L${w+9} ${-top+1}`;
    const canopy=shed?path(roof+'Z',mat('wood'),ink,2)+line(roof,'#1b1f20',8)+
      line(roof,'#878580',2.4,'transform="translate(0 -3)"')+rect(-18,-top-21,36,19,mat('vent'),ink):
      rect(-w-4,-top-6,w*2+8,8,mat('seam'),ink);
    const face=type==='garage'?times(9,i=>line(`M${-w} ${-top+i*14+8}h${w*2}M${-w+7+14*(i%2)} ${-top+i*14-6}v14M${w-7-14*(i%2)} ${-top+i*14-6}v14`,'#181e2077',1.4)):
      times(Math.floor(w*2/7),i=>rect(-w+4+i*7,-top,3,top,mat('zinc')));
    return oval(4,4,w+55,24,mat('shadow'))+
      path(`M${w} 0l17 -12v${-top+10}l-17 2Z`,side,ink)+rect(-w,-top,w*2,top,walls,ink)+
      face+rect(-w,-top,w*2,top,mat('tint'))+stain(-w,-top,w*2,top)+canopy+
      rect(-door-5,-h-4,2*door+10,h+4,mat('zinc'),ink)+
      rect(-door,-h,door*2,h,'#101215')+rect(-door+13,-h+13,2*door-26,h-45,mat('board'))+
      rect(-door+13,-h+13,2*door-26,h-45,mat('tint'))+
      path(`M${-door} 0L${-door+13} -32H${door-13}L${door} 0Z`,mat('iron'))+
      rect(-23,-h+11,46,3,light)+path(`M-23 ${-h+14}H23L58 -20H-58Z`,mat('beam'))+
      group(0,-5,car(),compact ? .79:.94)+
      (box?path(`M${-door} 0H${door}l10 19H${-door-10}Z`,mat('seam'),ink):'');
  }
  function buildingSize(type,compact){
    const box=type==='box',top=compact?109:131;
    return {w:(box?91:109)*(compact ? .79:1),top,door:(box?72:79)*(compact ? .78:1),h:top-19};
  }
  // Неподвижные элементы гаража и створки хранятся как SVG-символы. При анимации меняются только матрицы.
  function garageParts(barn){
    return (barn?['garage']:Object.keys(styles)).map(type=>times(barn?1:2,i=>{
      const key=type+i;
      return `<g id="AW-${key}">${garageBody(type,i)}</g><g id="AW-${key}-leaf">${gateLeaf(type,buildingSize(type,i).h)}</g>`;
    })).join('')+(barn?`<g id="AW-supplies">${barrel(-108,6,1.2)+crate(103,14,1.02)}</g>`:'');
  }
  function facade(type,compact,value,solo=false){
    const key=type+Number(compact),{top,door}=buildingSize(type,compact);
    const leaf=use(key+'-leaf'),light=styles[type][3];
    let gates;
    if(type==='shed'){
      gates=`<g transform="translate(${-door+door*2.03*value} 0) scale(${2*door/80} 1)">${leaf}</g>`;
    }else{
      const swing=value*1.86,k=Math.cos(swing),walk=door*Math.sin(swing)*.24;
      gates=[1,-1].map(sign=>`<g transform="translate(${-sign*door} 0) matrix(${sign*k*door/80} ${walk/80} 0 1 0 0)">${leaf}</g>`).join('');
    }
    return use(key)+gates+rect(-26,-top+2,52,8,mat('seam'),ink)+rect(-19,-top+4,38,3,light)+
      oval(0,-top+6,53,17,mat('lamp'))+path(`M-19 ${-top+7}H19L50 ${-top+52}H-50Z`,mat('beam'))+
      (solo?use('supplies'):'');
  }
  function overhead(type,compact,t){
    const w=(type==='box'?61:81)*(compact ? .8 : 1),h=compact?147:180;
    const swing=t*1.86,d=w*.72,side=styles[type][0];
    const gates=type==='shed'?line(`M${-d+2*d*t} 0h${2*d}`,accent,6):
      [-1,1].map(k=>line(`M${k*d} 0l${-Math.cos(swing)*d*k} ${Math.sin(swing)*d}`,accent,5)).join('');
    return rect(-w,-h,2*w,h,mat('iron'),side)+rect(-w,-h,2*w,h,mat('scratches'))+
      line(`M${-d} 0H${-w}V${-h}H${w}V0H${d}`,side,7)+
      group(0,-h/2,oval(0,0,45,77,mat('shadow'))+round(-27,-51,54,102,5,mat('copper'),ink)+
        rect(-24,-46,48,32,mat('board'),ink)+rect(-23,-9,46,37,mat('glass'),ink)+rect(-19,-8,38,21,mat('copper'))+
        rect(-20,17,40,10,mat('glass'))+rect(-24,43,12,6,milk)+rect(12,43,12,6,milk)+
        rect(-27,49,54,3,mat('edge'))+rect(-27,-48,54,95,mat('scratches')))+
      (type==='shed'?line(`M${d} 0h${2*d}`,'#ffc79488',2,'stroke-dasharray="4 4"'):
        [-1,1].map(k=>line(`M0 0A${d} ${d} 0 0 ${k<0?1:0} ${k*d*(1-Math.cos(1.86))} ${Math.sin(1.86)*d}`,'#ffc79488',2,'stroke-dasharray="4 4"')).join(''))+gates;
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
        text(142,286,'ОБЫЧНЫЙ',milk,18)+text(444,286,'КОМПАКТНЫЙ',accent,18),plan?blueprint:back);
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
      scene('Полевой приёмник, сигнал на частоте 97,4 МГц.',receiver());
      status.textContent='В эфире новый сигнал · 97,4 МГц';
      actions(row(btn('listen','Принять сообщение')));
    }
    function search(wrong=false){
      const sites=[['А',102,76],['Б',227,206],['В',481,125]];
      const target=sites.map(([label,x,y],i)=>group(x,y,
        oval(i===2?52:-44,0,53,60,mat('lamp'))+
        (i===1?pine(-39,14,.85)+pine(-62,0,.65)+pine(-18,37,.61):i===0?mast(-40,25,.66):crate(53,15,.98))+
        dot(0,0,22,ink,accent)+text(0,7,label,milk,22))).join('');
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
