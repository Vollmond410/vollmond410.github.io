// Три независимые учебные сцены. Положение инструмента и геометрия зависят
// от позиции на шкале. Обороты управляют только замедленным вращением.
window.mountCnc=function(root,id,state={},open){
  const T=window.THREE;
  const card=state.edm;
  const startWire=card?.openWire;
  if(startWire)delete card.openWire;
  const tabs=[
    {label:'Токарная',machine:'GSK',part:'Ступенчатый вал',create:window.createCncLathe,
      rpm:900,slow:150,frames:'assets/img/cnc-lathe.webp?v=2',action:'Точение'},
    {label:'Фрезерная',machine:'SINO · FANUC',part:'Глухой паз',create:window.createCncMill,
      rpm:3000,slow:300,frames:'assets/img/cnc-mill.webp?v=2',action:'Фрезерование'},
    {label:'Электроэрозия',machine:'DK7755',part:'Внутренний контур',create:kit=>window.createCncWire(kit,card),
      frames:'assets/img/cnc-wire.webp?v=2',action:'Резка'}
  ];
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n)),tau=Math.PI*2;
  const icon=d=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
  const ctl=(key,label,d)=>'<button type="button" data-'+key+' aria-label="'+label+'" title="'+label+'">'+icon(d)+'</button>';
  root.innerHTML=`<section class="cn-lab" aria-label="Мини-симуляторы обработки металла">
    <div class="cn-tabs" role="group" aria-label="Вид обработки">${tabs.map((tab,i)=>'<button type="button" data-scene="'+i+'">'+tab.label+'</button>').join('')}</div>
    <div class="cn-stock" hidden>
      <div role="group" aria-label="Материал заготовки"></div>
      <button type="button" data-cool aria-label="Подача СОЖ" title="Подача СОЖ в учебной сцене">${icon('M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0C19 10 14 6 12 2M8 14a4 4 0 0 0 4 4')}<span></span></button>
    </div>
    <div class="cn-card" hidden>
      <span class="cn-section" aria-hidden="true"></span>
      <div><small>Учебная карта · DK7755</small><strong></strong></div>
      <button type="button" data-wire-card></button>
    </div>
    <div class="cn-view">
      <div class="cn-glass" hidden aria-hidden="true"><canvas></canvas></div>
      <output class="cn-removed" aria-live="off" hidden></output>
      <div class="cn-tools">${ctl('out','Отдалить','M5 12h14')}${ctl('in','Приблизить','M5 12h14M12 5v14')}${ctl('home','Исходный ракурс','M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M8 12h8M12 8v8')}</div>
      <label class="cn-camera">
        ${icon('M4 6h10v12H4zM14 10l6-3v10l-6-3')}
        <select aria-label="Камера">
          <option value="wide">Общий план</option><option value="operator">За стеклом</option>
          <option value="cut">Зона резания</option><option value="tool">За инструментом</option>
          <option value="tray">Поддон</option>
          <option value="auto">Автообзор</option><option value="free">Свободная</option>
        </select>
      </label>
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
  const stock=q('.cn-stock'),cool=q('[data-cool]');
  const metalKeys=Object.entries(stage.alloys).map(([name,spec])=>{
    const b=document.createElement('button');
    b.type='button';b.textContent=name;b.dataset.alloy=name;
    b.style.setProperty('--cn-sample','#'+spec.color.toString(16).padStart(6,'0'));
    b.onclick=()=>{tab.alloy=name;refreshStock();draw()};
    stock.firstElementChild.append(b);
    return b;
  });
  function refreshStock(){
    stock.hidden=flat||(!tab.rpm&&!!card);
    cool.hidden=!tab.rpm;
    cool.setAttribute('aria-pressed',String(tab.cooling));
    cool.querySelector('span').textContent=tab.cooling?'СОЖ вкл.':'СОЖ выкл.';
    metalKeys.forEach(b=>b.setAttribute('aria-pressed',String(tab.alloy===b.dataset.alloy)));
    cameraMode.querySelector('option[value=tray]').hidden=!tab.rpm;
  }
  cool.onclick=()=>{tab.cooling=!tab.cooling;refreshStock();draw()};
  const glass=q('.cn-glass'),pane=glass.firstElementChild,pen=pane.getContext('2d'),removed=q('.cn-removed');
  // Координаты брызг заданы в плоскости двери. При перемотке возвращаются
  // те же капли, при остановке шкалы стекание тоже останавливается.
  const drops=Array.from({length:440},(_,i)=>({
    at:(i+.3)/440,x:.5+.475*Math.sin(i*7.31),y:.07+.68*(i*.68233%1),
    r:1.1+4.8*(i*.87269%1)**3,life:1.7+3.1*(i*.69133%1)
  }));
  const bead=document.createElement('canvas');
  bead.width=bead.height=32;
  const brush=bead.getContext('2d'),fill=brush.createRadialGradient(14,9,1,16,16,15);
  for(const [at,color] of [[0,'#fafdfeb9'],[.24,'#c7e4f03e'],[.56,'#09162231'],[.85,'#020a149a'],[1,'#d7f0ffc9']])fill.addColorStop(at,color);
  brush.fillStyle=fill;brush.beginPath();brush.arc(16,16,15,0,tau);brush.fill();
  function wetWindow(t){
    if(pane.width!==width||pane.height!==height){pane.width=width;pane.height=height}
    pen.clearRect(0,0,width,height);
    for(const drop of drops){
      const {at,r,life}=drop,age=(t-at)*model.duration;
      if(age<=0||age>=life||!model.spraying(at))continue;
      const x=width*drop.x,y=height*drop.y;
      const fall=Math.max(0,age-.37)**1.4*Math.max(0,r-2)*7;
      const drift=1.3*Math.sin(fall*.085);
      pen.globalAlpha=Math.min(1,age*10,(life-age)*1.24);
      if(fall>1){
        const trail=pen.createLinearGradient(x,y,x,y+fall);
        trail.addColorStop(0,'#b7d5e400');trail.addColorStop(1,'#d6ecff50');
        pen.lineWidth=r*.76;pen.strokeStyle=trail;
        pen.beginPath();pen.moveTo(x,y);pen.quadraticCurveTo(x-drift,y+.65*fall,x+drift,y+fall);pen.stroke();
      }
      pen.drawImage(bead,x+drift-r,y+fall-r,2*r,r*(fall>1?2.45:2));
    }
  }
  const cameraMode=q('.cn-camera select'),play=q('[data-play]'),seek=q('.cn-drive input'),rate=q('.cn-drive select');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),aim=new T.Vector3();
  const sceneButtons=[...lab.querySelectorAll('[data-scene]')];
  let tab,model,view,phaseButtons,width=host.clientWidth,height=host.clientHeight;
  let endReveal, endInspect;
  function releaseTools(){
    endReveal?.();endInspect?.();
    endReveal=endInspect=null;
  }
  let frame=0,last=null,visible=true,dead=false,flat=!stage.available,ctx,flatCanvas;
  const changeText=(el,str)=>{if(el.textContent!==str)el.textContent=str};
  const wire=q('.cn-card'),back=q('[data-wire-card]');
  back.textContent=card?'← К карте':'Выбрать материал →';
  back.hidden=typeof open!=='function';
  back.onclick=()=>open('edm');
  if(card){
    wire.querySelector('strong').textContent=card.material+' · '+card.thickness+' мм · '+card.pass;
    wire.style.setProperty('--cn-depth',card.thickness/150*32+'px');
    wire.dataset.metal=card.material;
  }else{
    wire.querySelector('strong').textContent='Толщина и материал';
    q('.cn-section').hidden=true;
  }
  function wireTip(){
    if(tab!==tabs[2]||!card)return '';
    return ' '+(flat?'Толщина и материал показаны на сечении над кадрами.':'Толщина показана в условном масштабе, оттенок обозначает материал.')+
      ' Один учебный рез. Выбор прохода в карте не меняет траекторию и время.';
  }
  function showFlat(){
    flat=true;
    stock.hidden=true;
    view.transition=null;
    canvas.hidden=q('.cn-camera').hidden=q('.cn-tools').hidden=true;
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
    q('.cn-tip').textContent='WebGL недоступен. Покадровый просмотр с фиксированной камерой.'+wireTip();
  }
  // Камера меняет план независимо от скорости программы, в том числе на паузе.
  // Сохраняем текущую точку при ручном повороте, чтобы кадр не прыгал.
  function chooseCamera(mode){
    view.mode=mode;cameraMode.value=mode;
    view.shot=null;view.transition=null;
    draw();schedule();
  }
  function manual(){
    if(view.mode==='free')return;
    view.mode=cameraMode.value='free';
    view.transition=null;
  }
  function frameShot(data,phase){
    if(view.mode==='free')return;
    const config=model.camera,auto=view.mode==='auto';
    const shot=data.changing&&view.mode!=='tray'?'exchange':auto?(tab.t>=1?'wide':config.sequence[phase]):view.mode;
    const pose=config[shot]||config;
    const now=performance.now();
    if(view.shot!==shot){
      view.transition={time:now,elapsed:0,yaw:view.yaw,pitch:view.pitch,zoom:view.zoom,target:view.aim.clone()};
      view.shot=shot;
    }
    const from=view.transition;
    // При первой компиляции шейдеров браузер может пропустить несколько кадров.
    if(from){from.elapsed+=Math.min(80,now-from.time);from.time=now}
    const t=from&&!reduced.matches?Math.min(from.elapsed/(auto?900:540),1):1;
    const ease=t*t*(3-2*t);
    const target=pose.track?data.point:pose.target||config.target;
    aim.fromArray(target);
    if(pose.offset)aim.add(pose.offset);
    const yaw=pose.yaw+(shot==='tool'?(data.heading||0):0);
    const start=from||view,delta=yaw-start.yaw;
    view.yaw=start.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*ease;
    view.pitch=start.pitch+(pose.pitch-start.pitch)*ease;
    view.zoom=start.zoom+((pose.zoom||1)-start.zoom)*ease;
    if(from)view.aim.lerpVectors(from.target,aim,ease);
    else view.aim.copy(aim);
    if(t===1)view.transition=null;
  }
  function draw(){
    if(dead||!width||!height)return;
    const t=tab.t;
    const idx=model.phases.reduce((v,phase,i)=>t>=phase.at?i:v,0);
    const data=model.update(t,tab.angle,tab.playing&&!reduced.matches,tab);
    if(!flat){
      frameShot(data,idx);
      stage.render(model,view,view.aim,width,height);
    }else if(tab.sheet.naturalWidth){
      const n=Math.round((data.sourceTime??t)*39);
      ctx.drawImage(tab.sheet,(n%5)*630,Math.floor(n/5)*300,630,300,0,0,630,300);
    }
    glass.hidden=flat||!(view.mode==='operator'||(view.mode==='auto'&&view.shot==='operator'));
    if(!glass.hidden){
      if(tab.cooling)wetWindow(t);
      else pen.clearRect(0,0,pane.width,pane.height);
    }
    removed.hidden=data.removed==null;
    if(!removed.hidden)changeText(removed,'Снято '+data.removed.toFixed(2).replace('.',',')+' см³');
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
  const allowFrame=window.vmQuality?.gate(canvas)??(()=>true);
  function tick(now){
    frame=0;
    if(dead||!visible||document.hidden)return;
    if(!allowFrame(now)){frame=requestAnimationFrame(tick);return}
    const delta=last===null||!tab.playing?0:Math.min(.25,(now-last)/1000)*tab.rate;
    last=now;tab.t=Math.min(1,tab.t+delta/model.duration);
    if(tab.rpm)tab.angle=(tab.angle+tau*delta*tab.rpm/(60*tab.slow))%tau;
    if(tab.t>=1&&tab.playing){setPlay(false);return}
    draw();
    if(tab.playing||view.transition)frame=requestAnimationFrame(tick);
  }
  function schedule(){
    cancelAnimationFrame(frame);frame=0;last=null;
    if(!dead&&visible&&(tab.playing||view.transition)&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  function setPlay(b){
    tab.playing=b;
    play.innerHTML=b?icon('M8 5v14M16 5v14')+'Пауза':icon('M6 4l13 8-13 8z')+(tab.t===1?'Повтор':'Пуск');
    play.setAttribute('aria-pressed',String(b));
    draw();schedule();
  }
  function position(t){
    tab.t=t;
    tab.angle=tab.rpm?tau*model.duration*t*tab.rpm/(60*tab.slow):0;
    setPlay(false);
  }
  function reset(){
    chooseCamera('wide');
  }
  function zoom(factor){
    manual();view.zoom=clamp(view.zoom*factor,.65,4.5);draw();
  }
  function select(index){
    if(tab===tabs[index])return;
    releaseTools();
    if(tab)tab.playing=false;
    pointers.clear();
    tab=tabs[index];
    if(!tab.model){
      tab.model=stage.build(tab.create);
      tab.t=0;tab.angle=0;tab.rate=1;
      tab.alloy=index===2&&card?card.material:'Сталь';
      tab.cooling=true;
      const {yaw,pitch,target}=tab.model.camera;
      tab.view={yaw,pitch,zoom:1,mode:'wide',shot:'wide',aim:new T.Vector3(...target)};
      tab.playing=!reduced.matches&&!document.documentElement.classList.contains('paused');
    }
    model=tab.model;view=tab.view;tab.phase=-1;
    refreshStock();
    lab.dataset.machine=index;
    wire.hidden=index!==2||(!card&&back.hidden);
    sceneButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    q('.cn-info span').textContent=tab.machine+' · '+tab.part;
    phaseButtons=model.phases.map((phase,i)=>{
      const b=document.createElement('button');b.type='button';
      b.textContent=phase.name;b.onclick=()=>position(phase.preview??phase.at);
      return b;
    });
    q('.cn-phases').replaceChildren(...phaseButtons);
    rate.value=String(tab.rate);
    if(flat)showFlat();
    else{
      cameraMode.value=view.mode;
      q('.cn-tip').textContent=tab.rpm?'Вращение замедлено в '+tab.slow+' раз. Подача задана сценарием. Цвет стружки условно показывает влияние оборотов и охлаждения.':'Старт из отверстия. Ширина реза и свечение увеличены. После замыкания вырезанная часть скрывается.'+wireTip();
    }
    const rpm=q('.cn-rpm');
    rpm.hidden=flat||!tab.rpm;
    rpm.replaceChildren();
    if(!rpm.hidden)window.mountRpm(rpm,{label:index?'Обороты фрезы':'Обороты заготовки',value:tab.rpm},value=>{tab.rpm=value;draw()});
    canvas.setAttribute('aria-label',tab.part+'. Потяни для поворота. Клавиши со стрелками вращают камеру, плюс и минус меняют масштаб, 0 возвращает исходный вид.');
    setPlay(tab.playing);
    if(!flat){
      const context={T,root:model.root,renderer:stage.renderer,camera:stage.camera,redraw:draw,host,kind:'cnc'};
      endReveal=window.vollmondReveal?.(context);
      endInspect=window.vollmondInspect?.(context);
    }
  }
  play.onclick=()=>{if(tab.t>=1){tab.t=0;tab.angle=0}setPlay(!tab.playing)};
  q('[data-begin]').onclick=()=>position(0);
  q('[data-finish]').onclick=()=>{position(1);reset()};
  seek.oninput=()=>position(seek.valueAsNumber/1000);
  rate.onchange=()=>{tab.rate=Number(rate.value)};
  cameraMode.onchange=()=>chooseCamera(cameraMode.value);
  q('[data-in]').onclick=()=>zoom(1.22);q('[data-out]').onclick=()=>zoom(1/1.22);
  q('[data-home]').onclick=reset;
  sceneButtons.forEach((b,i)=>b.onclick=()=>select(i));
  const pointers=new Map();
  function turn(dx,dy){
    manual();view.yaw-=dx;view.pitch=clamp(view.pitch+dy,.06,1.55);draw();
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
  canvas.addEventListener('webglcontextlost',()=>{
    if(dead||flat)return;
    showFlat();releaseTools();q('.cn-rpm').hidden=true;draw();
  });
  select(startWire?2:0);
  const size=new ResizeObserver(()=>{width=host.clientWidth;height=host.clientHeight;draw()});
  size.observe(host);
  window.addEventListener('vm-quality',draw);
  const visibility=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()});
  visibility.observe(host);
  const stop=()=>{if(reduced.matches)setPlay(false)};
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',stop);
  return ()=>{
    window.removeEventListener('vm-quality',draw);
    dead=true;cancelAnimationFrame(frame);size.disconnect();visibility.disconnect();
    document.removeEventListener('visibilitychange',schedule);reduced.removeEventListener('change',stop);
    releaseTools();stage.dispose();
  };
};
