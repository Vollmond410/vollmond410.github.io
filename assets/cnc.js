// Три независимые учебные сцены. Положение инструмента и геометрия зависят
// от позиции на шкале. Обороты управляют только замедленным вращением.
window.mountCnc=function(root){
  const T=window.THREE;
  const tabs=[
    {label:'Токарная',machine:'GSK',part:'Ступенчатый вал',create:window.createCncLathe,
      rpm:900,slow:150,frames:'assets/img/cnc-lathe.webp',action:'Точение'},
    {label:'Фрезерная',machine:'SINO · FANUC',part:'Глухой паз',create:window.createCncMill,
      rpm:3000,slow:300,frames:'assets/img/cnc-mill.webp',action:'Фрезерование'},
    {label:'Электроэрозия',machine:'DK7755',part:'Внутренний контур',create:window.createCncWire,
      frames:'assets/img/cnc-wire.webp',action:'Резка'}
  ];
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n)),tau=Math.PI*2;
  const icon=d=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
  const ctl=(key,label,d)=>'<button type="button" data-'+key+' aria-label="'+label+'" title="'+label+'">'+icon(d)+'</button>';
  root.innerHTML=`<section class="cn-lab" aria-label="Мини-симуляторы обработки металла">
    <div class="cn-tabs" role="group" aria-label="Вид обработки">${tabs.map((tab,i)=>'<button type="button" data-scene="'+i+'">'+tab.label+'</button>').join('')}</div>
    <div class="cn-view">
      <div class="cn-tools">${ctl('out','Отдалить','M5 12h14')}${ctl('in','Приблизить','M5 12h14M12 5v14')}${ctl('home','Исходный ракурс','M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M8 12h8M12 8v8')}</div>
      <button type="button" class="cn-follow" aria-pressed="false">${icon('M3 12h5m8 0h5M12 3v5m0 8v5M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0')}Зона резания</button>
    </div>
    <div class="cn-info"><span></span><b></b><output></output></div>
    <div class="cn-phases" role="group" aria-label="Перейти к этапу"></div>
    <div class="cn-drive">
      <button type="button" data-play></button>
      ${ctl('begin','Вернуть заготовку','M5 5v14M19 5L8 12l11 7z')}
      ${ctl('finish','Показать готовую деталь','M19 5v14M5 5l11 7-11 7z')}
      <input type="range" min="0" max="1000" value="0" aria-label="Ход обработки">
      <output></output>
      <select aria-label="Скорость воспроизведения">${[.25,.5,1,2,4].map(v=>'<option value="'+v+'">'+String(v).replace('.',',')+'×</option>').join('')}</select>
    </div>
    <div class="cn-rpm"></div>
    <div class="cn-tip"></div>
  </section>`;
  const q=s=>root.querySelector(s),lab=q('.cn-lab'),host=q('.cn-view');
  const stage=window.createCncStage(T,host),canvas=stage.canvas;
  const follow=q('.cn-follow'),play=q('[data-play]'),seek=q('.cn-drive input'),rate=q('.cn-drive select');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),aim=new T.Vector3();
  const sceneButtons=[...lab.querySelectorAll('[data-scene]')];
  let tab,model,view,phaseButtons,width=host.clientWidth,height=host.clientHeight;
  let frame=0,last=null,visible=true,dead=false,flat=!stage.available,ctx,flatCanvas;
  const changeText=(el,str)=>{if(el.textContent!==str)el.textContent=str};
  function showFlat(){
    flat=true;
    canvas.hidden=follow.hidden=q('.cn-tools').hidden=true;
    if(!flatCanvas){
      flatCanvas=document.createElement('canvas');
      flatCanvas.width=630;flatCanvas.height=300;
      host.append(flatCanvas);ctx=flatCanvas.getContext('2d');
    }
    flatCanvas.setAttribute('aria-label',tab.part+' · покадровый просмотр');
    if(!tab.sheet){
      const im=tab.sheet=new Image();
      im.onload=()=>{if(!dead&&tab.sheet===im)draw()};
      im.onerror=()=>{if(!dead&&tab.sheet===im)q('.cn-tip').textContent='Кадры не загрузились. Открой пример повторно.'};
      im.src=tab.frames;
    }
    ctx.clearRect(0,0,630,300);
    q('.cn-tip').textContent='WebGL недоступен. Покадровый просмотр с фиксированной камерой.';
  }
  function draw(){
    if(dead||!width||!height)return;
    const t=tab.t;
    const data=model.update(t,tab.angle,tab.playing);
    if(!flat){
      aim.fromArray(view.follow?data.point:model.camera.target);
      stage.render(model,view,aim,width,height);
    }else if(tab.sheet.naturalWidth){
      const n=Math.round(t*39);
      ctx.drawImage(tab.sheet,(n%5)*630,Math.floor(n/5)*300,630,300,0,0,630,300);
    }
    const idx=model.phases.reduce((v,phase,i)=>t>=phase.at?i:v,0);
    if(tab.phase!==idx){
      phaseButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===idx)));
      tab.phase=idx;
    }
    changeText(q('.cn-info b'),t===1?'Готово':data.cut?tab.action:data.operation||model.phases[idx].name);
    changeText(q('.cn-info output'),data.readout);
    changeText(q('.cn-drive output'),Math.round(t*100)+'%');
    seek.value=Math.round(t*1000);
    seek.setAttribute('aria-valuetext',model.phases[idx].name+' · '+Math.round(100*t)+'%');
  }
  function tick(now){
    frame=0;
    if(dead||!tab.playing||!visible||document.hidden)return;
    const delta=last===null?0:Math.min(.25,(now-last)/1000)*tab.rate;
    last=now;tab.t=Math.min(1,tab.t+delta/model.duration);
    if(tab.rpm)tab.angle=(tab.angle+tau*delta*tab.rpm/(60*tab.slow))%tau;
    if(tab.t>=1){setPlay(false);return}
    draw();
    frame=requestAnimationFrame(tick);
  }
  function schedule(){
    cancelAnimationFrame(frame);frame=0;last=null;
    if(!dead&&visible&&tab.playing&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  function setPlay(b){
    tab.playing=b;
    play.innerHTML=b?icon('M8 5v14M16 5v14')+'Пауза':icon('M6 4l13 8-13 8z')+(tab.t===1?'Повтор':'Пуск');
    play.setAttribute('aria-pressed',String(b));
    schedule();draw();
  }
  function position(t){
    tab.t=t;
    tab.angle=tab.rpm?tau*model.duration*t*tab.rpm/(60*tab.slow):0;
    setPlay(false);
  }
  function reset(){
    view.yaw=model.camera.yaw;view.pitch=model.camera.pitch;view.zoom=1;view.follow=false;
    follow.setAttribute('aria-pressed','false');draw();
  }
  function zoom(factor){
    view.zoom=clamp(view.zoom*factor,.65,4.5);draw();
  }
  function select(index){
    if(tab===tabs[index])return;
    if(tab)tab.playing=false;
    pointers.clear();
    tab=tabs[index];
    if(!tab.model){
      tab.model=stage.build(tab.create);
      tab.t=0;tab.angle=0;tab.rate=1;
      tab.view={...tab.model.camera,zoom:1,follow:false};
      tab.playing=!reduced.matches&&!document.documentElement.classList.contains('paused');
    }
    model=tab.model;view=tab.view;tab.phase=-1;
    lab.dataset.machine=index;
    sceneButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    q('.cn-info span').textContent=tab.machine+' · '+tab.part;
    phaseButtons=model.phases.map((phase,i)=>{
      const b=document.createElement('button');b.type='button';
      b.textContent=phase.name;b.onclick=()=>position(phase.at);
      return b;
    });
    q('.cn-phases').replaceChildren(...phaseButtons);
    rate.value=String(tab.rate);
    if(flat)showFlat();
    else{
      follow.setAttribute('aria-pressed',String(view.follow));
      q('.cn-tip').textContent=tab.rpm?'Вращение замедлено в '+tab.slow+' раз. Обороты меняют только вращение, подача задана сценарием.':'Старт из отверстия. Ширина реза и свечение увеличены. После замыкания вырезанная часть скрывается.';
    }
    const rpm=q('.cn-rpm');
    rpm.hidden=flat||!tab.rpm;
    rpm.replaceChildren();
    if(!rpm.hidden)window.mountRpm(rpm,{label:index?'Обороты фрезы':'Обороты заготовки',value:tab.rpm},value=>{tab.rpm=value});
    canvas.setAttribute('aria-label',tab.part+'. Потяни для поворота. Клавиши со стрелками вращают камеру, плюс и минус меняют масштаб, 0 возвращает исходный вид.');
    setPlay(tab.playing);
  }
  play.onclick=()=>{if(tab.t>=1){tab.t=0;tab.angle=0}setPlay(!tab.playing)};
  q('[data-begin]').onclick=()=>position(0);
  q('[data-finish]').onclick=()=>{position(1);reset()};
  seek.oninput=()=>position(seek.valueAsNumber/1000);
  rate.onchange=()=>{tab.rate=Number(rate.value)};
  follow.onclick=()=>{
    if(view.follow)return reset();
    view.follow=true;view.zoom=2.1;follow.setAttribute('aria-pressed','true');draw();
  };
  q('[data-in]').onclick=()=>zoom(1.22);q('[data-out]').onclick=()=>zoom(1/1.22);
  q('[data-home]').onclick=reset;
  sceneButtons.forEach((b,i)=>b.onclick=()=>select(i));
  const pointers=new Map();
  function turn(dx,dy){
    view.yaw-=dx;view.pitch=clamp(view.pitch+dy,.06,1.55);draw();
  }
  canvas.tabIndex=0;
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
  };
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.onpointermove=e=>{
    const old=pointers.get(e.pointerId);
    if(!old)return;
    const x=e.clientX,y=e.clientY;
    if(pointers.size===1)turn((x-old[0])*.009,(y-old[1])*.008);
    else{
      const [a,b]=[...pointers].find(([id])=>id!==e.pointerId)[1];
      zoom(Math.hypot(x-a,y-b)/Math.max(1,Math.hypot(old[0]-a,old[1]-b)));
    }
    pointers.set(e.pointerId,[x,y]);
  };
  canvas.ondblclick=reset;
  canvas.onkeydown=e=>{
    const act={ArrowLeft:()=>turn(.13,0),ArrowRight:()=>turn(-.13,0),ArrowUp:()=>turn(0,.1),ArrowDown:()=>turn(0,-.1),
      '0':reset,'+':()=>zoom(1.2),'=':()=>zoom(1.2),'-':()=>zoom(1/1.2),' ':()=>play.click()}[e.key];
    if(act){e.preventDefault();e.stopPropagation();act()}
  };
  canvas.addEventListener('webglcontextlost',()=>{if(dead||flat)return;showFlat();q('.cn-rpm').hidden=true;draw()});
  select(0);
  const size=new ResizeObserver(()=>{width=host.clientWidth;height=host.clientHeight;draw()});
  size.observe(host);
  const visibility=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()});
  visibility.observe(host);
  const stop=()=>{if(reduced.matches)setPlay(false)};
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',stop);
  return ()=>{
    dead=true;cancelAnimationFrame(frame);size.disconnect();visibility.disconnect();
    document.removeEventListener('visibilitychange',schedule);reduced.removeEventListener('change',stop);
    stage.dispose();
  };
};
