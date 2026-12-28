// Данные площадки переходят между вкладками только в пределах открытого портфолио.
window.mountWorldEditor=(host,id,state)=>{
  const lab=document.createElement('div');
  lab.className='we-lab';
  lab.innerHTML=`
    <div class="we-scene">
      <div class="we-divider" hidden>
        <span>До</span><span>После</span>
        <button type="button" role="slider" aria-label="Разделитель до и после" aria-valuemin="8" aria-valuemax="92" aria-valuenow="50">↔</button>
      </div>
      <div class="we-top"><span></span><output></output></div>
      <button class="we-night" type="button" data-do="night" aria-label="Ночное освещение" aria-pressed="false">Ночь</button>
      <div class="we-tools">
        <button type="button" data-do="in" aria-label="Приблизить" title="Приблизить">+</button>
        <button type="button" data-do="out" aria-label="Отдалить" title="Отдалить">−</button>
        <button type="button" data-do="plan" title="Вид сверху" aria-label="Вид сверху" aria-pressed="false">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 6l8-4 8 4-8 4zM2 10l8 4 8-4M2 14l8 4 8-4"/></svg>
        </button>
        <button type="button" data-do="view" aria-label="Вернуть исходный ракурс" title="Исходный ракурс">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 7V2h5m6 0h5v5m0 6v5h-5m-6 0H2v-5M13 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0"/></svg>
        </button>
      </div>
    </div>
    <div class="we-status"><span></span><output></output>
      <button type="button" data-do="stages" aria-pressed="false" hidden>По шагам</button>
      <button type="button" data-do="compare" aria-pressed="false">До и после</button></div>
    <div class="we-build" hidden>
      <output aria-live="polite"></output>
      <button type="button" data-do="prev-step" aria-label="Предыдущий этап">←</button>
      <input type="range" min="0" step="1" value="0" aria-label="Этап строительства">
      <button type="button" data-do="next-step" aria-label="Следующий этап">→</button>
      <button type="button" data-do="run-build">Показать</button>
    </div>
    <div class="we-controls"></div>`;
  host.append(lab);
  const q=s=>lab.querySelector(s),stage=window.createWorldStage(q('.we-scene'),id);
  if(!stage){
    lab.textContent='Для 3D-редактора нужен WebGL. Открой сайт в браузере с аппаратным ускорением.';
    return;
  }
  const {canvas}=stage,controls=q('.we-controls');
  const stages=q('[data-do=stages]'),panel=q('.we-build'),stepper=q('.we-build input'),play=q('[data-do=run-build]');
  stages.hidden=id!=='camp'&&id!=='world';
  let autoBuild=0;
  function pauseBuild(){
    clearInterval(autoBuild);autoBuild=0;play.textContent='Показать';
  }
  function showStep(n){
    const total=id==='world'?state.n:stage.stageCount;
    stepper.max=total;stepper.value=n;
    const i=stepper.valueAsNumber,caption=stage.step(i,id==='world'?state.n:0);
    q('.we-build output').textContent=i+' / '+total+' · '+caption;
    stepper.setAttribute('aria-valuetext',caption);
    q('[data-do=prev-step]').disabled=i<=0;
    q('[data-do=next-step]').disabled=i>=total;
    if(i===total)pauseBuild();
  }
  function sequence(on){
    pauseBuild();
    if(placement)place(false);
    stages.setAttribute('aria-pressed',String(on));
    panel.hidden=!on;controls.hidden=on;
    if(on)showStep(0);
    else showStep(+stepper.max);
  }
  stepper.oninput=()=>{pauseBuild();showStep(stepper.valueAsNumber)};
  const divider=q('.we-divider'),grip=divider.querySelector('button');
  let splitPercent=50;
  function setSplit(p){
    splitPercent=Math.min(92,Math.max(8,Math.round(p)));
    divider.style.left=splitPercent+'%';
    grip.setAttribute('aria-valuenow',splitPercent);
    stage.compare(divider.hidden?0:splitPercent/100);
  }
  grip.onpointerdown=e=>{if(e.isPrimary&&e.button===0)grip.setPointerCapture(e.pointerId)};
  grip.onpointermove=e=>{
    if(!grip.hasPointerCapture(e.pointerId))return;
    const r=canvas.getBoundingClientRect();
    setSplit(100*(e.clientX-r.left)/r.width);
  };
  grip.onkeydown=e=>{
    const p={ArrowLeft:splitPercent-2,ArrowRight:splitPercent+2,Home:8,End:92}[e.key];
    if(p!==undefined){e.preventDefault();e.stopPropagation();setSplit(p)}
  };
  const area=['camp','ui','brush'].includes(id),workshop=['shelter','hideouts'].includes(id);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const names={garage:'Гараж',container:'Контейнер',barn:'Сарай',tent:'Палатка',truck:'Пикап',tower:'Вышка',
    crates:'Ящики',drum:'Бочка',lamp:'Фонарь',fence:'Забор',tree:'Сосна',rock:'Камень',bush:'Куст'};
  const titles={camp:'Площадка',ui:'Объекты',brush:'Кисть',hideouts:'Укрытия',shelter:'Гараж',world:'Переправа'};
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),one=n=>n.toFixed(1);
  const presets={camp:'Лагерь',depot:'Склад',shop:'Мастерская'};
  const layout={
    camp:[['tent',-6,-3,19],['tent',.3,-7,4],['tower',10,-6,-19],['truck',5,4,-35],
      ['fence',-10,-9,4],['fence',-6,-9,4],['fence',-2,-9.6,12],['crates',-1,2],['drum',1,1],
      ['crates',6,-4,30],['lamp',-7,1],['tree',-11,6],['rock',-9,6.6],['bush',-6,7]],
    depot:[['container',-7,-3,38],['container',1,-5,9],['container',6,-5,9],['crates',-6,4,-21],['crates',-7,2],
      ['crates',2,3],['lamp',-1,-1],['tower',11,-5],['truck',8,6,74],['drum',-.5,3],['drum',.35,3.3],
      ['fence',-12,-6,90],['fence',-12,-2,90],['tree',-12,6],['bush',-10,7]],
    shop:[['garage',-3,-4,5],['truck',-1,5,21],['barn',7,-4,-12],['crates',8,4,36],['drum',-7,4.2],
      ['lamp',-8,3],['fence',-11,1,90],['fence',-11,5,90],['bush',-10.5,8],['rock',8,7]]
  };
  function loadPreset(type,flip){
    state.type=type;state.flip=flip;
    state.items=layout[type].map(([type,x,z,angle=0])=>({
      id:state.serial++,type,x:flip?-x:x,z,angle:flip?-angle:angle,y:0
    }));
    state.key=state.items[0].id;
  }
  if(!state.items){
    Object.assign(state,{serial:1,undo:[],material:'tree',radius:3,count:4,add:'crates',
      hideout:'garage',n:7,bend:3,lift:1.2});
    loadPreset('camp',false);
  }
  const current=()=>state.items.find(i=>i.id===state.key);
  let mode=id==='brush'?'paint':area?'move':'orbit',placement;
  let door=1,roof=id!=='shelter',goal=door,doorFrame,drag,previousPitch,showPlan=false;
  const maxItems=140;
  function snapshot(){
    state.undo.push({items:state.items.map(i=>({...i})),key:state.key,type:state.type,flip:state.flip});
    if(state.undo.length>25)state.undo.shift();
  }
  function restore(){
    if(!state.undo.length)return;
    Object.assign(state,state.undo.pop());
    renderControls();sync();
  }
  function info(label,value){q('.we-status span').textContent=label;q('.we-status output').textContent=value}
  function updateStatus(){
    const obj=current();
    if(!area)return;
    q('.we-top output').textContent=presets[state.type]+' · '+state.items.length;
    const hint=mode==='pan'?'Сдвиг камеры':mode==='orbit'?'Вращение камеры':mode==='paint'?'Проведи по земле':'Выбери и перетащи объект';
    stage.handles(mode==='move'&&!placement&&id==='ui');
    canvas.style.cursor=mode==='paint'||placement?'crosshair':'grab';
    if(placement)info(names[state.add]+' · укажи место на земле','X '+one(placement.x)+'  Y '+one(-placement.z)+' м');
    else if(id==='brush')info(state.items.length>=maxItems?'Площадка заполнена':hint,'Мазки · '+new Set(state.items.map(x=>x.stroke).filter(Boolean)).size);
    else if(obj)info(names[obj.type]+' · '+obj.id,'X '+one(obj.x)+'  Y '+one(-obj.z)+'  Z '+one(obj.y)+' м');
    else info(hint,'Метры');
    if(q('[data-do=undo]'))q('[data-do=undo]').disabled=!state.undo.length;
    for(const action of ['copy','add'])if(q('[data-do='+action+']'))q('[data-do='+action+']').disabled=state.items.length>=maxItems;
  }
  function sync(){
    if(area){
      stage.sync(state.items,id==='brush'||placement?null:state.key);
      updateStatus();
    }else if(workshop){
      const type=id==='shelter'?'garage':state.hideout;
      const compact=id==='hideouts';
      const items=compact?[
        {id:1,type,x:-5.5,z:0},{id:2,type,x:5.5,z:0,scale:.76}
      ]:[{id:1,type,x:0,z:0},{id:2,type:'truck',x:0,z:.6,y:.1},{id:3,type:'lamp',x:-5,z:4}];
      stage.sync(items,null,door,roof);
      q('.we-top output').textContent=compact?'100%  /  76%':'В разрезе';
      if(!compact&&roof)q('.we-top output').textContent='Общий вид';
      const sizes={garage:[8,10],container:[3,7],barn:[7,9]}[type];
      const size=f=>sizes.map(v=>Number((v*f).toFixed(1))).join(' × ')+' м';
      info(names[type]+' · '+size(1),compact?'Компактное · '+size(.76):'Пикап · 2,1 × 4,8 м');
    }else{
      const length=stage.bridge.update(state.n,state.bend,state.lift);
      q('.we-top output').textContent='Пролётов · '+state.n;
      info('Полотно · 6 м','Длина '+one(length)+' м');
      stage.shadows();
    }
  }
  const btn=(action,text,chosen)=>'<button type="button" data-do="'+action+'"'+
    (chosen==null?'':' aria-pressed="'+chosen+'"')+'>'+text+'</button>';
  const select=(key,caption,items,active)=>'<select data-key="'+key+'" aria-label="'+caption+'">'+Object.entries(items)
    .map(([k,label])=>'<option value="'+k+'"'+(String(active)===k?' selected':'')+'>'+label+'</option>').join('')+'</select>';
  const bar=(key,label,value,min,max,step=1,unit='')=>`<label>${label}<output>${value}${unit}</output>
    <input type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-key="${key}" aria-label="${label}" data-unit-text="${unit}"></label>`;
  const row=(...values)=>'<div class="we-row">'+values.join('')+'</div>';
  function renderControls(){
    const obj=current(),modes=id==='brush'?{paint:'Кисть',orbit:'Камера',pan:'Сдвиг'}:{move:'Перенос',orbit:'Камера',pan:'Сдвиг'};
    const modeRow=row(...Object.keys(modes).map(k=>btn(k,modes[k],mode===k)),btn('undo','Отменить'));
    const addRow=row(select('add','Новый объект',names,state.add),placement?btn('place','Поставить')+btn('cancel','Отмена'):btn('add','+ Добавить'));
    let html='';
    if(id==='camp'){
      html=row(...Object.keys(presets).map(k=>btn(k,presets[k],state.type===k)),btn('layout','План '+(state.flip?'Б':'А')))+
        addRow+modeRow;
    }else if(id==='brush'){
      html=row(select('material','Что разместить',{tree:'Сосны',rock:'Камни',bush:'Кусты',mixed:'Смешанная кисть'},state.material),btn('clear','Очистить мазки'))+
        row(bar('radius','Радиус',state.radius,1,7,.5,' м'),bar('count','Плотность',state.count,1,10))+modeRow;
    }else if(id==='ui'){
      const options=Object.fromEntries(state.items.map(i=>[i.id,names[i.type]+' · '+i.id]));
      html=(obj?row(select('key','Выбранный объект',options,state.key),btn('focus','К объекту'),btn('copy','Копия'),btn('remove','Удалить'))+
        row(bar('angle','Поворот',obj.angle,-180,180,1,'°'),bar('y','Высота',obj.y,0,6,.1,' м')):'')+addRow+modeRow;
    }else if(workshop){
      html=(id==='hideouts'?row(...['garage','container','barn'].map(k=>btn(k,names[k],k===state.hideout))):'')+
        row(btn('door',goal?'Закрыть ворота':'Открыть ворота'),btn('roof',roof?'Снять крышу':'Вернуть крышу'),btn('above','Вид сверху',showPlan));
    }else{
      html=row(bar('n','Пролёты',state.n,4,12),bar('bend','Изгиб',state.bend,-7,7,.5,' м'),bar('lift','Подъём',state.lift,0,4,.2,' м'))+
        row(btn('straight','Прямой мост'),btn('curve','Изогнутый'),btn('low','К воде'));
    }
    controls.innerHTML=placement?addRow:html;
    updateStatus();
  }
  function location(x){return clamp(x,-15,15)}
  function preview(p){
    if(!p)return;
    placement=p.set(location(p.x),0,location(p.z));
    stage.preview(state.add,placement);updateStatus();
  }
  function place(commit){
    if(commit)add({x:placement.x,z:placement.z,y:0,angle:0,type:state.add});
    placement=null;stage.preview(null);renderControls();sync();
  }
  function assemble(){
    if(id==='camp')stage.assemble();
    if(id==='world')stage.assemble(state.n);
  }
  function add(item){
    if(state.items.length>=maxItems)return;
    snapshot();
    const obj={...item,id:state.serial++};
    delete obj.stroke;
    state.items.push(obj);state.key=obj.id;mode='move';
  }
  function plan(value){
    if(value&&!showPlan){previousPitch=stage.view.pitch;stage.view.pitch=1.56}
    else if(!value&&showPlan)stage.view.pitch=previousPitch;
    showPlan=value;
    for(const b of lab.querySelectorAll('[data-do=plan],[data-do=above]'))b.setAttribute('aria-pressed',String(value));
    stage.refresh();
  }
  function animateDoor(){
    cancelAnimationFrame(doorFrame);
    const start=performance.now(),from=door;
    function frame(now){
      const p=reduce.matches?1:clamp((now-start)/650,0,1);
      door=from+(goal-from)*p*p*(3-2*p);stage.gate(door);
      if(p<1)doorFrame=requestAnimationFrame(frame);
    }
    frame(start);
  }
  lab.onclick=e=>{
    const button=e.target.closest('button');
    if(!button||!button.dataset.do)return;
    const k=button.dataset.do,obj=current();
    switch(k){
      case 'stages':
        if(!divider.hidden)q('[data-do=compare]').click();
        return sequence(panel.hidden);
      case 'prev-step':case 'next-step':pauseBuild();return showStep(stepper.valueAsNumber+(k==='prev-step'?-1:1));
      case 'run-build':
        if(autoBuild)return pauseBuild();
        if(stepper.valueAsNumber===+stepper.max)showStep(0);
        play.textContent='Пауза';
        autoBuild=setInterval(()=>{if(!document.hidden)showStep(stepper.valueAsNumber+1)},1150);
        return;
      case 'compare':
        if(!panel.hidden)sequence(false);
        divider.hidden=!divider.hidden;
        button.setAttribute('aria-pressed',String(!divider.hidden));
        setSplit(splitPercent);return;
      case 'night':return;
      case 'place':return place(true);
      case 'cancel':return place(false);
      case 'in':return stage.zoom(1.18);
      case 'out':return stage.zoom(1/1.18);
      case 'view':plan(false);return stage.reset();
      case 'above':case 'plan':return plan(!showPlan);
      case 'move':case 'orbit':case 'pan':case 'paint':mode=k;stage.cursor(null);break;
      case 'low':plan(false);stage.view.pitch=.15;stage.view.yaw=.21;stage.refresh();return;
      case 'straight':Object.assign(state,{n:6,bend:0,lift:0});break;
      case 'curve':Object.assign(state,{n:9,bend:6,lift:2});break;
      case 'layout':snapshot();loadPreset(state.type,!state.flip);break;
      case 'camp':case 'shop':case 'depot':snapshot();loadPreset(k,false);break;
      case 'garage':case 'container':case 'barn':state.hideout=k;break;
      case 'door':goal=goal?0:1;animateDoor();break;
      case 'roof':roof=!roof;break;
      case 'focus':return stage.focus(state.key);
      case 'undo':return restore();
      case 'copy':add({...obj,x:obj.x>11?obj.x-3:obj.x+3,z:location(obj.z+1)});break;
      case 'remove':snapshot();state.items=state.items.filter(i=>i!==obj);state.key=state.items[0]?.id;break;
      case 'clear':snapshot();state.items=state.items.filter(i=>!i.stroke);if(!current())state.key=state.items[0]?.id;break;
      case 'add':{
        const r=canvas.getBoundingClientRect();
        const point=stage.groundAt({clientX:r.left+r.width*.5,clientY:r.top+r.height*.66});
        mode='move';preview(point);canvas.focus({preventScroll:true});break;
      }
    }
    renderControls();sync();
    if(['camp','depot','shop','layout','straight','curve'].includes(k))assemble();
    q('[data-do="'+k+'"]')?.focus({preventScroll:true});
  };
  let editing;
  controls.oninput=e=>{
    const input=e.target,k=input.dataset.key;
    if(input.tagName==='SELECT'){
      state[k]=k==='key'?Number(input.value):input.value;
      if(k==='add'&&placement)preview(placement);
      if(k==='key'){renderControls();sync()}
      return;
    }
    const value=input.valueAsNumber;
    if(k==='y'||k==='angle'){
      if(editing!==input){snapshot();editing=input}
      current()[k]=value;
    }else state[k]=value;
    input.previousElementSibling.textContent=value+input.dataset.unitText;
    sync();
  };
  controls.onchange=e=>{
    editing=null;
    if(e.target.dataset.key==='n')assemble();
  };
  function shiftAxis(axis,delta){
    const obj=current(),key=axis.field,value=obj[key]+delta*axis.sign;
    obj[key]=key==='y'?Math.round(clamp(value,0,6)*100)/100:location(value);
    const input=q('[data-key=y]');
    if(input){input.value=obj.y;input.previousElementSibling.textContent=one(obj.y)+' м'}
    sync();
    stage.nearest(new THREE.Vector3(obj.x,obj.y,obj.z),obj.id);
  }
  for(const axis of stage.axes){
    const b=axis.button;
    b.onpointerdown=e=>{
      if(!e.isPrimary||drag||e.button!==0)return;
      b.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:axis.sx,sy:axis.sy,kind:'axis'};
    };
    b.onpointermove=e=>{
      if(drag?.id!==e.pointerId||drag.kind!=='axis')return;
      const step=(e.clientX-drag.x)*drag.sx+(e.clientY-drag.y)*drag.sy;
      if(!step)return;
      if(!drag.moved){snapshot();drag.moved=true}
      drag.x=e.clientX;drag.y=e.clientY;shiftAxis(axis,step);
    };
    b.onlostpointercapture=()=>{drag=null;stage.nearest(null)};
    b.onkeydown=e=>{
      if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      if(!e.repeat)snapshot();
      shiftAxis(axis,(e.key==='ArrowRight'||e.key==='ArrowUp'?1:-1)*(e.shiftKey?1:.1));
    };
    b.onblur=b.onkeyup=()=>stage.nearest(null);
  }
  function paint(p){
    const stroke=drag.stroke;
    if(!p||Math.abs(p.x)>16||Math.abs(p.z)>16||state.items.length>=maxItems)return;
    if(drag.last&&drag.last.distanceTo(p)<Math.max(.7,state.radius*.45))return;
    if(!drag.last)snapshot();
    drag.last=p;
    for(let i=0;i<state.count&&state.items.length<maxItems;i++){
      const r=state.radius*Math.sqrt(Math.random()),a=Math.random()*2*Math.PI;
      const x=p.x+r*Math.cos(a),z=p.z+r*Math.sin(a);
      if(Math.abs(x)>16||Math.abs(z)>16)continue;
      const type=state.material==='mixed'?['rock','bush','tree'][Math.floor(Math.random()*3)]:state.material;
      state.items.push({id:state.serial++,type,x,z,y:0,stroke,angle:Math.floor(Math.random()*360)-180,scale:.69+Math.random()*.55});
    }
    sync();
  }
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||drag)return;
    stage.finish();
    const p=stage.groundAt(e);
    let kind=e.shiftKey||e.button===1?'pan':e.button===2?'orbit':mode;
    if(!panel.hidden||(!divider.hidden&&e.clientX<divider.getBoundingClientRect().left))kind='orbit';
    if(placement&&kind==='move'){kind='place';preview(p)}
    if(kind==='move'){
      const key=stage.pick(e);
      if(!key||!p)kind='orbit';
      else{state.key=key;stage.mark(key);renderControls()}
    }
    canvas.setPointerCapture(e.pointerId);
    drag={kind,x:e.clientX,y:e.clientY,id:e.pointerId};
    if(kind==='paint'){drag.stroke=state.serial;paint(p)}
    if(kind==='move'){drag.dx=current().x-p.x;drag.dz=current().z-p.z}
  };
  canvas.onpointermove=e=>{
    if(!e.isPrimary)return;
    const p=stage.groundAt(e);
    if(placement&&(!drag||drag.kind==='place'))preview(p);
    if(mode==='paint')stage.cursor(p,state.radius);
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
    if(drag.kind==='paint')paint(p);
    if(drag.kind==='orbit'){plan(false);stage.turn(-dx*.009,dy*.007)}
    if(drag.kind==='pan')stage.pan(dx,dy);
    if(drag.kind==='move'&&p){
      if(!drag.moved){snapshot();drag.moved=true}
      current().x=location(p.x+drag.dx);current().z=location(p.z+drag.dz);sync();
      const obj=current();stage.nearest(p.set(obj.x,obj.y,obj.z),obj.id);
    }
  };
  canvas.onpointerleave=()=>stage.cursor(null);
  canvas.onpointerup=e=>{
    if(drag?.id===e.pointerId&&drag.kind==='place'&&placement&&stage.groundAt(e))place(true);
  };
  canvas.onlostpointercapture=()=>{drag=null;stage.cursor(null);if(!placement)stage.nearest(null)};
  canvas.addEventListener('wheel',e=>{e.preventDefault();stage.zoom(Math.exp(-clamp(e.deltaY,-150,150)*.0015))},{passive:false});
  canvas.onkeydown=e=>{
    if(placement){
      if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();e.stopPropagation();place(e.key==='Enter');return}
      if(e.key.startsWith('Arrow')){
        e.preventDefault();e.stopPropagation();
        placement.x+=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
        placement.z+=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
        preview(placement);return;
      }
    }
    const steps={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]};
    if(Object.hasOwn(steps,e.key)){e.preventDefault();plan(false);stage.turn(...steps[e.key])}
    if(e.key==='+'||e.key==='=')stage.zoom(1.2);
    if(e.key==='-')stage.zoom(1/1.2);
    if(e.code==='KeyZ'&&e.ctrlKey&&area){e.preventDefault();restore()}
  };
  q('.we-top span').textContent=titles[id];
  renderControls();sync();assemble();stage.draw();
  return ()=>{pauseBuild();cancelAnimationFrame(doorFrame);stage.dispose()};
};
