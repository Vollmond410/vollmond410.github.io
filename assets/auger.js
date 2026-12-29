// Шнеки для ампул. Геометрия и условная подача в 2D и 3D.
(() => {
// Реконструкция для портфолио. Все линейные величины внутри модели в мм.
  'use strict';
  const tau = 2 * Math.PI;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  // Опорный виток находится в 273 мм от правого торца при нулевом угле.
  const wash = {length:877, bore:18.1, tag:'Мойка ампул', step:'16 → 46', ends:[0,47], origin:37.75};
  const label = {length:748, bore:18.1, tag:'Этикетирование', step:'17', ends:[9,9], origin:(475+8.25)/17};
  const nodes = [[0,0],[40.25,644],[40.75,653],[41.75,674],[42.75,700],
                 [43.75,731],[44.75,767],[45.75,808],[46.75,854],[47.25,877]];
  function centerAt(spec, t) {
    // У этикетирования гладкий поясок слева. Разворот модели
    // меняет направление отсчёта и продольной оси, и угла.
    if (spec === label) return 17*t-8.25;
    let i=1;
    while (i<nodes.length-1 && t>nodes[i][0]) i++;
    const [a,x]=nodes[i-1], [b,y]=nodes[i];
    return x+(y-x)*(t-a)/(b-a);
  }
  function depthAt(spec,x) {
    if (spec===label) return 7*clamp((x-81)/17,0,1);
    // Учитываем, что переходы O0970 начинаются и заканчиваются за торцами.
    if (x<220) return .5+6.5*clamp((x+40)/260,0,1);
    if (x>854) return 7-4.99*clamp((x-854)/30,0,1);
    return 7;
  }
  function dropAt(d, depth) {
    const a=Math.abs(d);
    const h=a<=6 ? depth-6+Math.sqrt(36-a*a) : depth-6-2*(a-6);
    return Math.max(0,h);
  }

  // Полосы идут вдоль винтовой линии. Толщина перемычек меняется с шагом.
  function bodyGeometry(T, spec) {
    const L=spec.length, N=96;
    const offsets=[-6.7,-6.5,-6.25];
    for(let i=0;i<=18;i++) offsets.push(-6*Math.cos(Math.PI*i/18));
    offsets.push(6.25,6.5,6.7);
    const cols=offsets.length+2, rows=(spec===wash?50:47)*N+1;
    const pos=[],norm=[],color=[],idx=[];
    const ends=[[],[]];
    function put(x,y,z,nx,ny,nz,c){
      pos.push(x,y,z);
      const inv=1/Math.hypot(nx,ny,nz);
      norm.push(nx*inv,ny*inv,nz*inv);
      color.push(c,c,c);
    }
    function quad(i,stride,flip){
      const a=i+stride,b=i+1,c=a+1;
      if(flip) idx.push(i,b,a,b,c,a);
      else idx.push(i,a,b,b,a,c);
    }
    for(let i=0;i<rows;i++){
      const x0=centerAt(spec,i/N-1),k=i%N;
      for(const [which,end] of ends.entries()){
        const r=45-dropAt(which*L-x0,depthAt(spec,x0));
        end[k]=Math.min(end[k]||45,r);
      }
    }
    for (let i=0;i<rows;i++){
      const u=i/N-1, angle=tau*u, y=Math.cos(angle),z=Math.sin(angle);
      const x0=centerAt(spec,u), depth=depthAt(spec,x0);
      const speed=(centerAt(spec,u+.001)-centerAt(spec,u-.001))/(.002*tau);
      for(let j=0;j<cols;j++){
        // Общая граница соседних полос точно посередине между их осями.
        const d0=j===0?(centerAt(spec,u-1)-x0)/2:
          j===cols-1?(centerAt(spec,u+1)-x0)/2:offsets[j-1];
        const x=clamp(x0+d0,0,L), d=x-x0;
        const drop=dropAt(d,depth), r=x===0?ends[0][i%N]:x===L?ends[1][i%N]:45-drop;
        const slope=(dropAt(d-.13,depth)-dropAt(d+.13,depth))/.26;
        const a=speed*slope/r;
        put(x,y*r,z*r,-slope,y-z*a,z+y*a,1-.49*drop/7);
        if(i<rows-1 && j<cols-1) quad(i*cols+j,cols,false);
      }
    }
    for(const [which,radii] of ends.entries()){
      const x=which*L, s=which?1:-1, base=pos.length/3;
      const bore=spec===wash&&!which ? 24 : spec.bore;
      for(let i=0;i<=N;i++){
        const a=i*tau/N, y=Math.cos(a),z=Math.sin(a), r=radii[i%N]||45;
        put(x,y*bore,z*bore,s,0,0,.84);
        put(x,y*(r-.55),z*(r-.55),s,0,0,.98);
        put(x,y*r,z*r,s*.58,y,z,.95);
        if(i<N){quad(base+i*3,3,which===1);quad(base+i*3+1,3,which===1);}
      }
    }
    const geo=new T.BufferGeometry();
    for(const [key,data] of Object.entries({position:pos,normal:norm,color}))
      geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
    geo.setIndex(idx);
    return geo;
  }

  function assembly(T, spec) {
    const group=new T.Group(), shaft=new T.Group(), tube=new T.Group(), bearing=new T.Group();
    group.add(shaft,tube,bearing);
    const polymer = new T.MeshPhongMaterial({color:0xe9e9e3,vertexColors:true,specular:0x393834,shininess:41});
    tube.add(new T.Mesh(bodyGeometry(T,spec),polymer));
    const bright=new T.MeshPhongMaterial({color:0xb6bfc7,specular:0xffffff,shininess:34});
    const steel=new T.MeshPhongMaterial({color:0x697681,specular:0xe9f1fb,shininess:22});
    const dark=new T.MeshPhongMaterial({color:0x24292d,specular:0x62676b,shininess:12});
    function turn(parent,mat,profile) {
      // Разделяем нормали торцов и цилиндров на кромках.
      const points=profile.flatMap(([x,r],i)=>{
        const point=new T.Vector2(r,x);
        return i>0 && i<profile.length-1 ? [point,point] : [point];
      });
      const geo=new T.LatheGeometry(points,80), mesh=new T.Mesh(geo,mat);
      mesh.rotation.z=-Math.PI/2;
      parent.add(mesh);
    }
    function ring(parent,mat,x,width,inner,outer,fillet=.3){
      const end=x+width, a=fillet;
      turn(parent,mat,[[x+a,inner],[x,inner+a],[x,outer-a],[x+a,outer],
        [end-a,outer],[end,outer-a],[end,inner+a],[end-a,inner],[x+a,inner]]);
    }
    const L=spec.length;
    // Внутреннюю стенку видно при разнесении деталей.
    turn(tube,new T.MeshPhongMaterial({color:0x8e877b}),[[L,18.1],[spec===wash?15:0,18.1]]);
    if(spec===wash){
      turn(tube,tube.children[1].material,[[15,18.1],[15,24],[0,24]]);
      turn(shaft,steel,[[12,0],[12,21],[.6,21],[0,21.6],[0,23.4],[.6,24],[14.5,24],
        [15,23.5],[15,18.1],[L-.5,18.1],[L,17.6],[L,12.5],[L+46,12.5],[L+47,11.5],[L+47,0]]);
      ring(bearing,bright,0,12,18.4,21);
      ring(bearing,bright,0,12,10,12.9);
      ring(bearing,dark,.42,11,12.9,18.4);
      ring(bearing,steel,.26,.7,16.9,17.6,.09);
    }else{
      turn(shaft,steel,[[-9,0],[-9,7],[-8.5,7.5],[0,7.5],[0,17.6],[.5,18.1],
        [L-.5,18.1],[L,17.6],[L,7.5],[L+8.5,7.5],[L+9,7],[L+9,0]]);
    }
    return {group,shaft,tube,bearing};
  }

  const stills=["assets/img/auger-wash.png", "assets/img/auger-label.png"];
  function gallery(el,first=0,message=''){
    el.innerHTML='<div class="sp-box sp-cad"><div class="sp-stills"><button type="button" aria-pressed="false" aria-label="Увеличить изображение"><img alt=""></button></div>'+
      '<p class="sp-caption"></p><div class="sp-choose"></div></div>';
    const img=el.querySelector('img'),bar=el.querySelector('.sp-choose');
    const viewport=el.querySelector('.sp-stills'), enlarge=viewport.querySelector('button');
    function zoom(active, x=.5, y=.5){
      viewport.classList.toggle('is-zoomed',active);
      enlarge.setAttribute('aria-pressed',active);
      enlarge.setAttribute('aria-label',active?'Вернуть общий вид':'Увеличить изображение');
      viewport.scrollLeft=x*img.clientWidth-viewport.clientWidth/2;
      viewport.scrollTop=y*img.clientHeight-viewport.clientHeight/2;
    }
    enlarge.onclick=e=>{
      const bounds=img.getBoundingClientRect();
      zoom(!viewport.classList.contains('is-zoomed'),
        e.detail?(e.clientX-bounds.left)/bounds.width:.5,
        e.detail?(e.clientY-bounds.top)/bounds.height:.5);
    };
    const names=['Мойка','Этикетирование'];
    const titles=['Мойка ампул · сборка с подшипником','Этикетирование · сборка с валом'];
    function show(i){
      zoom(false);
      img.src=stills[i];img.alt=titles[i];
      el.querySelector('.sp-caption').textContent=message+titles[i];
      [...bar.children].forEach((b,k)=>b.setAttribute('aria-pressed',i===k));
    }
    names.forEach((name,i)=>{
      const b=document.createElement('button');
      b.type='button'; b.textContent=name; b.onclick=()=>show(i);
      bar.appendChild(b);
    });
    show(first);
  }

  function modelTools(T,host,root,renderer,camera,redraw){
    const cleanupA=window.vollmondReveal?.({T,root,renderer,redraw,host,kind:'auger'});
    const cleanupB=window.vollmondInspect?.({T,root,renderer,camera,redraw,host,kind:'auger'});
    return ()=>{cleanupA?.();cleanupB?.()};
  }
  function renderAuger(renderer,scene,camera,draw){
    if(window.vollmondReveal)renderer.render(scene,camera);
    else window.vmRenderModel(renderer,scene,camera,draw);
  }
  // Координаты центра кадра задаются в системе шнека. Обе дорожки
  // сравнения следуют за одной и той же по счёту ампулой в общем масштабе.
  function cameraControls(host,spec,redraw,prepare){
    const select=document.createElement('select'),pair=!spec;
    select.className='sp-camera';
    select.setAttribute('aria-label','Камера');
    for(const [key,name] of [['wide','Общий план'],['operator','От оператора'],['contact','Зона контакта'],
      ['follow','За ампулой'],['auto','Автообзор'],['free','Свободная']]){
      select.add(new Option(name,key));
    }
    host.append(select);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let pose,start,lastShot,previousMark,frame=0;
    function cancel(){
      cancelAnimationFrame(frame);frame=0;start=null;
    }
    function manual(fixed=pose){
      cancel();select.value='free';pose={...fixed};lastShot=null;
    }
    function reset(){
      cancel();select.value='wide';pose=null;lastShot=null;
    }
    select.onchange=()=>{
      if(select.value==='free')manual();
      else {lastShot=null;prepare?.(select.value)}
      redraw();
    };
    function update(state,wide){
      if(select.value==='free')return pose;
      const {marked,phase}=state,automatic=select.value==='auto';
      const shot=automatic?(marked<2?'operator':marked<5?'follow':marked<8?'contact':'wide'):select.value;
      const position=s=>centerAt(s,s.origin+marked+phase);
      let next=wide;
      if(shot==='operator'){
        next={...wide,yaw:.04,tilt:0,pitch:.16};
        if(!pair)Object.assign(next,{x:spec.length-161,span:383,height:173});
      }else if(shot==='contact'||shot==='follow'){
        const follow=shot==='follow',lead=follow?12:0;
        next={yaw:follow ? .98 : -.18,tilt:0,pitch:follow ? .54 : .32,
          span:follow?228:151,height:follow?121:97,y:7,z:43,
          x:position(spec||wash)+lead,x2:pair?position(label)+lead:0};
      }
      const now=performance.now();
      if(pose&&(shot!==lastShot||marked<previousMark&&(shot==='contact'||shot==='follow'))){
        start={pose,time:now,elapsed:0};
      }
      previousMark=marked;lastShot=shot;
      if(!start||reduced.matches){cancel();return pose=next}
      start.elapsed+=Math.min(80,now-start.time);start.time=now;
      const f=Math.min(1,start.elapsed/(automatic?850:560));
      if(f>=1){cancel();return pose=next}
      const ease=f*f*(3-2*f);
      pose={};
      for(const key of Object.keys(next)){
        const a=start.pose[key],d=next[key]-a;
        const angle=key==='yaw'||key==='tilt';
        pose[key]=a+(angle?Math.atan2(Math.sin(d),Math.cos(d)):d)*ease;
      }
      // Переход завершается и на паузе, не изменяя угол шнека.
      if(!frame)frame=requestAnimationFrame(()=>{
        frame=0;
        if(!state.running)redraw();
      });
      return pose;
    }
    return {update,reset,manual,cancel,get pose(){return pose},dispose(){cancel();select.remove()}};
  }

  window.mountAuger=(el,id)=>{
    if(id==='pitch') return mountPitch(el);
    if(id==='rollcad') return gallery(el);
    const spec=id==='auger'?wash:label;
    const L=spec.length;
    const T=window.THREE;
    let renderer;
    try{
      renderer=new T.WebGLRenderer({antialias:true,alpha:true});
    }catch{
      return gallery(el,spec===wash?0:1,'WebGL недоступен. Вид из КОМПАС-3D · ');
    }
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,6000);
    camera.position.z=2600;
    tableLights(T,scene);
    const {group,tube,shaft,bearing}=assembly(T,spec);
    const pivot=new T.Group();
    const line=ampouleLine(T,spec);
    scene.add(pivot);pivot.add(group,line.root);
    el.innerHTML='<div class="sp-box"><div class="sp-view">'+
      '<div class="sp-spec"><span>Ø90 × '+L+' мм</span><span>Шаг <b>'+spec.step+' мм</b></span></div>'+
      '<div class="sp-tools">'+
      '<button type="button" data-zoom="out" aria-label="Отдалить">−</button>'+
      '<button type="button" data-zoom="in" aria-label="Приблизить">+</button>'+
      '<button type="button" data-zoom="reset" aria-label="Исходный вид" title="Исходный вид"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/></svg></button></div>'+
      '<button class="sp-glass" type="button" aria-pressed="true" title="Показать или скрыть ампулы">Ампулы · 2 мл · Ø11</button>'+
      '<span class="sp-key"></span></div>'+
      '<div class="sp-choose"><button type="button">Сборка</button><button type="button">Канавка</button><button type="button">Торец</button><button type="button">Разнести</button></div>'+
      '<div class="sp-drive"></div></div>';
    const find=s=>el.querySelector(s),stage=find('.sp-view'), canvas=renderer.domElement;
    canvas.className='sp-canvas';canvas.tabIndex=0;
    canvas.setAttribute('aria-label',spec.tag+'. Потяни или используй стрелки для поворота, плюс и минус для масштаба. Ноль для сброса.');
    stage.prepend(canvas);
    const glass=find('.sp-glass');
    const modes=[...el.querySelectorAll('.sp-choose button')];
    let w=0,h=0,mode=0,zoom=1,showGlass=true;
    let pan=0,drag=null,cleanup,dead=false;
    const wide={yaw:.84,tilt:-.095,pitch:.39,x:(L+spec.ends[1])/2,x2:0,
      y:0,z:0,span:L*.74+120,height:L*.235+172};
    const rig=cameraControls(stage,spec,draw,shot=>{
      if(['contact','follow','auto'].includes(shot))showGlass=true;
      if(rig.pose&&(pan||zoom!==1)){
        rig.pose.x+=pan;rig.pose.height/=zoom;rig.pose.span/=zoom;
      }
      setMode(0);
    });
    const drive=driveControls(find('.sp-drive'),draw);
    // Угол на обложке −30°. Сводим проекцию оси модели с эскизом и возвращаемся к общему плану.
    let arrival=0,arrivalFrame=0;
    function finishArrival(){
      arrival=0;
      cancelAnimationFrame(arrivalFrame);
    }
    stage.addEventListener('sketch-arrival',()=>{
      const start=performance.now();
      function settle(now){
        if(dead)return;
        const u=Math.max(0,Math.min(1,(now-start-290)/550));
        arrival=matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.classList.contains('paused')?0:1-u*u*(3-2*u);
        draw();
        if(arrival)arrivalFrame=requestAnimationFrame(settle);
      }
      settle(start);
    },{once:true});
    for(const type of ['pointerdown','wheel','keydown'])el.addEventListener(type,finishArrival,{capture:true});
    function draw(){
      if(dead||!w||!h)return;
      const {yaw,tilt,pitch,x,y,z,span,height}=rig.update(drive.state,wide);
      const half=Math.max(span*h/w,height)/(zoom*2);
      camera.top=half;camera.bottom=-half;camera.right=half*w/h;camera.left=-camera.right;
      camera.updateProjectionMatrix();
      pivot.rotation.set(pitch*(1-arrival),yaw*(1-arrival)+.21*arrival,tilt*(1-arrival)+.384*arrival,'ZXY');
      group.position.set(-x-pan,-y,-z);
      group.rotation.x=rollAngle(spec,drive.state);
      line.root.position.copy(group.position);
      if(line.root.visible)line.move(drive.state);
      // При разносе оси остаются параллельны независимо от поворота.
      const shift=mode===3?69:0;
      tube.position.set(0,shift*Math.cos(group.rotation.x),-shift*Math.sin(group.rotation.x));
      shaft.position.set(0,-tube.position.y,-tube.position.z);
      bearing.position.copy(shaft.position);bearing.position.x=mode===3?-95:0;
      renderAuger(renderer,scene,camera,draw);
    }
    function setMode(n){
      mode=n;zoom=1;pan=0;
      glass.setAttribute('aria-pressed',showGlass);
      glass.hidden=mode>=2;
      find('.sp-key').hidden=mode<2;
      line.root.visible=mode<2&&showGlass;
      modes.forEach((button,i)=>button.setAttribute('aria-pressed',i===n));
    }
    function preset(n){
      setMode(n);
      const presets=[
        null,
        [.27,-.035,L-137,348,180,''],
        [1.50,.24,27,223,157,spec===wash?'Подшипник  /  Ø42 × 20':'Вал  /  Цапфа Ø15'],
        [.8,.24,L*.48,L*.80+171,L*.17+301,spec===wash?'Корпус  /  Вал  /  Подшипник':'Корпус  /  Вал']
      ];
      if(!n)rig.reset();
      else {
        const [yaw,tilt,x,span,height,key]=presets[n];
        rig.manual({...wide,yaw,tilt,x,span,height,pitch:n===1 ? .39 : 0});
        find('.sp-key').textContent=key;
      }
      draw();
    }
    function resize(){
      w=stage.clientWidth;h=stage.clientHeight;
      if(!w||!h)return;
      renderer.setPixelRatio(window.vmQuality?.resolution(canvas,2)??Math.min(2,window.devicePixelRatio||1));
      renderer.setSize(w,h,false);draw();
      if(!cleanup)cleanup=modelTools(T,stage,pivot,renderer,camera,draw);
    }
    modes.forEach((b,i)=>b.onclick=()=>preset(i));
    glass.onclick=()=>{
      showGlass=!showGlass;
      if(!showGlass)rig.manual();
      glass.setAttribute('aria-pressed',showGlass);
      line.root.visible=showGlass;
      draw();
    };
    function magnify(ratio){rig.manual();zoom=clamp(zoom*ratio,.48,5);draw();}
    function reset(){drive.reset();preset(0);}
    find('[data-zoom=in]').onclick=()=>magnify(1.25);
    find('[data-zoom=out]').onclick=()=>magnify(.8);
    find('[data-zoom=reset]').onclick=reset;
    canvas.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return;
      canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
      const {yaw,tilt}=rig.pose;
      drag={x:e.clientX,y:e.clientY,yaw,tilt,pan,slide:e.shiftKey};
    };
    canvas.onlostpointercapture=()=>drag=null;
    canvas.onpointermove=e=>{
      if(!drag||!e.isPrimary)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      rig.manual();
      if(drag.slide)pan=clamp(drag.pan-dx*camera.right*2/w,-rig.pose.x,L-rig.pose.x);
      else {rig.pose.yaw=drag.yaw+dx*4/w;rig.pose.tilt=drag.tilt-dy*3/h}
      draw();
    };
    canvas.addEventListener('wheel',e=>{
      if(document.activeElement!==canvas||e.ctrlKey)return;
      e.preventDefault();magnify(Math.exp(-clamp(e.deltaY,-150,150)*.002));
    },{passive:false});
    canvas.onkeydown=e=>{
      if(e.key.startsWith('Arrow'))rig.manual();
      switch(e.key){
        case 'ArrowRight':rig.pose.yaw+=.12;break;case 'ArrowLeft':rig.pose.yaw-=.12;break;
        case 'ArrowUp':rig.pose.tilt+=.1;break;case 'ArrowDown':rig.pose.tilt-=.1;break;
        case '0':reset();break;
        case '+':case '=':magnify(1.2);break;case '-':magnify(1/1.2);break;
        default:return;
      }
      e.stopPropagation();e.preventDefault();draw();
    };
    const observer=new ResizeObserver(resize);
    window.addEventListener('vm-quality',resize);
    observer.observe(stage);
    preset(0);resize();
    return ()=>{
      finishArrival();
      for(const type of ['pointerdown','wheel','keydown'])el.removeEventListener(type,finishArrival,true);
      dead=true;rig.dispose();drive.dispose();observer.disconnect();window.removeEventListener('vm-quality',resize);cleanup?.();
      disposeScene(scene);
      renderer.dispose();renderer.forceContextLoss();
    };
  };


  // Общая шкала времени для отдельных моделей и обеих дорожек сравнения.
  const ampouleRadius=5.5;
  const firstSlot=-38,lastSlot=17;
  function clearance(spec,x){
    const start=spec===wash?0:81;
    return clamp(Math.min(x-start+10,spec.length+10-x)/12,0,1);
  }
  let rpm=30;
  function driveControls(host,draw,autoplay=false){
    host.innerHTML='<div class="sp-actions">'+
      '<button class="sp-play" type="button"></button>'+
      '<button type="button" class="sp-step" aria-label="Повернуть на четверть оборота">+90°</button>'+
      '<input class="sp-angle" type="range" min="0" max="360" step="1" value="0" aria-label="Угол поворота в градусах"><output>0°</output></div>'+
      '<div class="sp-speed"></div>';
    const get=s=>host.querySelector(s), angle=get('.sp-angle');
    const spin=get('.sp-play'), step=get('.sp-step');
    const angleOut=get('.sp-actions output');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let playing=autoplay&&!reduced.matches&&!document.documentElement.classList.contains('paused'),visible=true,last=null,frame=0;
    const state={phase:0, marked:3,running:false,tilt:0};
    let velocity=0;
    const fluidEnabled=()=>!reduced.matches&&!document.documentElement.classList.contains('paused');
    function impulse(deltaRpm){
      if(fluidEnabled())velocity=clamp(velocity-deltaRpm*.17,-11,11);
    }
    // Затухающий отклик на изменение скорости линии. Расчёт за отрезок dt
    // даёт одинаковую частоту покачивания при разной частоте отрисовки.
    function settle(dt){
      if(!fluidEnabled()){state.tilt=velocity=0;return}
      const omega=16.5,damping=3.9,decay=Math.exp(-damping*dt);
      const u=state.tilt,v=(velocity+damping*u)/omega;
      const c=Math.cos(omega*dt),s=Math.sin(omega*dt);
      state.tilt=decay*(u*c+v*s);
      velocity=decay*omega*(v*c-u*s)-damping*state.tilt;
      if(Math.abs(state.tilt)<.003&&Math.abs(velocity)<.035)state.tilt=velocity=0;
    }
    function paint(){
      const deg=Math.round(state.phase*360);
      angle.value=deg;
      if(angleOut.textContent!==deg+'°')angleOut.textContent=deg+'°';
      draw(state);
    }
    function advance(turns){
      const next=state.phase+turns, steps=Math.floor(next);
      state.phase=next-steps;
      state.marked=(state.marked+steps)%9;
    }
    const allowFrame=window.vmQuality?.gate(host)??(()=>true);
    function tick(now){
      if(!allowFrame(now)){frame=requestAnimationFrame(tick);return}
      const dt=last===null?0:Math.min(.15,(now-last)/1000);
      if(state.running)advance(dt*rpm/60);
      settle(dt);last=now;paint();
      if(state.running||state.tilt||velocity)frame=requestAnimationFrame(tick);
    }
    function sync(){
      cancelAnimationFrame(frame);last=null;
      const active=visible&&!document.hidden;
      state.running=playing&&active;
      if(active&&(playing||state.tilt||velocity))frame=requestAnimationFrame(tick);
      spin.textContent=playing?'Пауза':'Вращать';
      spin.setAttribute('aria-pressed',playing);
    }
    function pause(){playing=false;state.tilt=velocity=0;sync();}
    function reset(){pause();state.phase=0;state.marked=3;paint();}
    spin.onclick=()=>{playing=!playing;impulse(playing?rpm:-rpm);sync();};
    step.onclick=()=>{pause();advance(.25);paint();};
    angle.oninput=()=>{pause();state.phase=Number(angle.value)/360;paint();};
    window.mountRpm(get('.sp-speed'),{label:'Скорость',name:'Обороты шнека',min:1,max:90,value:rpm},n=>{
      if(state.running)impulse(n-rpm);
      rpm=n;
    });
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
    observer.observe(host.parentElement);
    const motion=()=>{if(reduced.matches){pause();paint()}};
    reduced.addEventListener('change',motion);
    document.addEventListener('visibilitychange',sync);
    if(playing)impulse(rpm);
    sync();
    return {state,reset,paint,dispose(){
      playing=false;observer.disconnect();cancelAnimationFrame(frame);
      reduced.removeEventListener('change',motion);
      document.removeEventListener('visibilitychange',sync);
    }};
  }

  function tableLights(T,scene){
    scene.add(new T.HemisphereLight(0xfffcf6,0xb7bdca,1.14));
    function light(color,intensity,x,y,z){
      const o=new T.DirectionalLight(color,intensity);o.position.set(x,y,z);scene.add(o);
    }
    light(0xfff3dd,2.1,-2,5,3);
    light(0xd0e2ff,2.2,0,2,-4);
    light(0xe9f3ff,.5,-2,-1,1);
  }

  function disposeScene(scene){
    const materials=new Set(),geometries=new Set();
    scene.traverse(o=>{
      if(!o.isMesh)return;
      if(o.isInstancedMesh)o.dispose();
      geometries.add(o.geometry);materials.add(o.material);
    });
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
  }

  // Нейтральная этикетка без названия или состава препарата.
  function printMask(T){
    const sheet=document.createElement('canvas');
    sheet.width=512;sheet.height=256;
    const ctx=sheet.getContext('2d');
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold 54px Arial, sans-serif';
    ctx.fillText('2 мл',256,132);
    const mask=new T.CanvasTexture(sheet);
    mask.anisotropy=4;
    return mask;
  }

  // Форма по фотографии пользователя. Масштаб задан наружным Ø11 мм.
  // Профиль от донышка к перетяжке и округлой запаянной вершине.
  // Все ампулы одного ряда используют одну геометрию и один вызов отрисовки.
  function glassRow(T,count,spec){
    const r=ampouleRadius;
    const profile=[[0,.38],[3.6,.38],[4.4,.03],[4.95,.05],[5.32,.42],[r,1.15],
      [r,32.6],[5.44,33.6],[5.23,34.4],[4.88,35.05],[4.25,35.65],
      [3.52,36.12],[3.16,36.55],[3.05,37.0],[3.1,37.4],[3.48,38.0],
      [3.88,38.7],[4.1,39.6],[4.13,40.4],[4.02,41.5],[3.34,46.1],
      [2.83,50.4],[2.55,54.5],[2.43,55.25],[2.2,55.9],[1.87,56.43],
      [1.34,56.87],[.72,57.15],[0,57.25]];
    const geo=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),40);
    const mask=spec===label?printMask(T):null;
    // Студийные блики и кромки стекла вычисляются по нормалям в системе камеры.
    geo.setAttribute('highlight',new T.InstancedBufferAttribute(new Float32Array(count),1));
    geo.setAttribute('fade',new T.InstancedBufferAttribute(new Float32Array(count),1));
    geo.setAttribute('surfaceTilt',new T.InstancedBufferAttribute(new Float32Array(count),1));
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      defines:mask?{PRINTED:1}:{},
      uniforms:mask?{printMap:{value:mask}}:{},
      vertexShader:`
        attribute float highlight;
        attribute float fade;
        attribute float surfaceTilt;
        varying float vTilt;
        varying vec3 vTravel;
        varying vec3 vAxis;
        varying vec3 vNormal;
        varying vec2 vRadial;
        varying float vHeight, vHot, vFade;
        void main(){
          vNormal=normalMatrix*mat3(instanceMatrix)*normal;
          vAxis=normalize(normalMatrix*mat3(instanceMatrix)*vec3(0.,1.,0.));
          vTravel=normalize(normalMatrix*mat3(instanceMatrix)*vec3(1.,0.,0.));
          vTilt=surfaceTilt;
          vRadial=position.xz;
          vHeight=position.y;
          vHot=highlight;
          vFade=fade;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 vNormal;
        varying vec3 vAxis;
        varying vec3 vTravel;
        varying float vTilt;
        varying vec2 vRadial;
        #ifdef PRINTED
          uniform sampler2D printMap;
        #endif
        varying float vHeight, vHot, vFade;
        float strip(float x,float at,float width){
          return 1.-smoothstep(0.,width,abs(x-at));
        }
        void main(){
          vec3 n=normalize(vNormal);
          float edge=pow(1.-abs(n.z),2.);
          float rim=smoothstep(.72,.99,abs(n.x));
          float side=strip(n.x,-.52,.14)+.46*strip(n.x,.60,.09);
          float glare=pow(max(0.,dot(n,normalize(vec3(-.4,.4,1.)))),27.);
          float thick=1.-smoothstep(.65,1.8,vHeight)+.32*smoothstep(56.1,57.25,vHeight);
          float shoulder=strip(vHeight,35.5,1.6)+.36*strip(vHeight,38.1,.55);
          float shine=side+.76*glare+thick*.48+edge*.49;
          vec3 tint=mix(vec3(.102,.19,.235),vec3(1.,.235,.009),vHot);
          vec3 c=tint*(.38+.35*vHot+.38*max(n.y,0.)+.19*n.x)+.02*vec3(.5,.76,1.);
          c=mix(c,vec3(.006,.021,.027),rim*.96);
          c+=vec3(.91,.97,1.)*(shine+.26*shoulder);
          float a=clamp(.41+rim*.58+shine*.62+.43*vHot+shoulder*.25,0.,1.);
          // Приближение для цилиндрической стенки. Преломлённый луч
          // пересекает уровень воды, поднятый у стенки поверхностным натяжением.
          vec3 axis=normalize(vAxis),eye=vec3(0.,0.,-1.);
          vec3 ray=refract(eye,n,1./1.5);
          float slope=dot(ray,axis)-vTilt*dot(ray,vTravel);
          float chord=10.*abs(dot(ray,n))/max(.35,1.-slope*slope);
          float level=27.8+.52*pow(abs(n.x),5.)+vTilt*vRadial.x;
          float nearY=vHeight-.52*slope-level;
          float farY=vHeight+.9*chord*slope-level;
          float body=smoothstep(.72,1.9,vHeight)*(1.-smoothstep(32.,34.,vHeight));
          float aaWater=clamp(fwidth(vHeight),.095,.7);
          float water=body*(1.-smoothstep(-aaWater,aaWater,nearY));
          float surface=body*abs(water-(1.-smoothstep(-aaWater,aaWater,farY)));
          float meniscus=body*(strip(nearY,0.,.24+aaWater)+.55*strip(farY,0.,.23+aaWater));
          vec3 reflected=reflect(eye,n);
          float windowLight=strip(reflected.x,.54,.11)*smoothstep(.0,.48,reflected.z);
          float caustic=strip(ray.x,-.32,.08)*(.4+.6*strip(vHeight,1.7,1.));
          c=mix(c,c*vec3(.72,.93,1.)+vec3(.02,.056,.075),water);
          c+=vec3(.73,.92,1.)*(.25*caustic*water+.17*surface+.53*meniscus+.6*windowLight);
          a=clamp(a+.08*water+.3*meniscus+.23*surface+.25*windowLight,0.,1.);
          // Метка и надпись лежат на стекле и поворачиваются вместе с ним.
          float d=length(vec2(vRadial.x,vHeight-42.6));
          float aa=clamp(fwidth(d)*.5,.04,.75);
          float dotMark=(1.-smoothstep(1.-aa,1.+aa,d))*step(0.,vRadial.y);
          c=mix(c,vec3(.004,.099,.32),dotMark);
          a=mix(a,1.,dotMark);
          #ifdef PRINTED
            vec2 uv=vec2(atan(vRadial.x,vRadial.y)/6.2831853+.5,(vHeight-8.)/17.);
            float ink=texture2D(printMap,uv).a;
            float paper=1.-smoothstep(8.35,8.65,abs(vHeight-16.5));
            vec3 white=vec3(.94,.955,.96)*(.52+.35*n.z-.15*n.x);
            c=mix(c,mix(white,vec3(.015,.021,.028),ink),paper);
            a=mix(a,1.,paper);
          #endif
          gl_FragColor=vec4(c,a*vFade);
          #include <colorspace_fragment>
        }`
    });
    if(mask)mat.addEventListener('dispose',()=>mask.dispose());
    const row=new T.InstancedMesh(geo,mat,count);
    row.frustumCulled=false;
    row.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return row;
  }

  function ampouleLine(T,spec){
    const cap=lastSlot-firstSlot+1;
    const root=new T.Group(),row=glassRow(T,cap,spec),matrix=new T.Matrix4();
    root.add(row);
    const L=spec.length, start=spec===wash?0:81;
    const rail=(y,z,height,width,color)=>{
      const geo=new T.BoxGeometry(L-start+24,height,width);
      const mat=new T.MeshPhongMaterial({color,specular:0x8995a0,shininess:34});
      const mesh=new T.Mesh(geo,mat);
      mesh.position.set((start+L)/2,y,z);
      root.add(mesh);
    };
    rail(-19.1,50.4,5.2,15.8,0x29343b);
    rail(-17.05,58.4,1.1,.9,0x97a3a6);
    rail(-20.8,58.4,.7,.9,0x555f68);
    const base=new T.CircleGeometry(5.45,24);
    base.rotateX(-Math.PI/2);
    const feet=new T.InstancedMesh(base,new T.MeshBasicMaterial({
      color:0x010507,transparent:true,opacity:.61,depthWrite:false
    }),cap);
    feet.frustumCulled=false;
    feet.renderOrder=-1;
    root.add(feet);
    const {highlight,fade,surfaceTilt}=row.geometry.attributes;
    function move({phase,marked,tilt=0}){
      let count=0;
      for(let i=firstSlot;i<=lastSlot;i++){
        const turn=spec.origin+i+phase;
        const x=centerAt(spec,turn);
        const opacity=clearance(spec,x);
        if(!opacity)continue;
        // На входе и выходе канавка мельче. При переменном шаге даём
        // вертикальному цилиндру зазор и у косой стенки канавки.
        const z= Math.max(47,51.3-.6*depthAt(spec,x));
        matrix.makeTranslation(x,-16.5,z);
        row.setMatrixAt(count,matrix);
        matrix.makeScale(opacity,1,opacity).setPosition(x,-16.46,z);
        feet.setMatrixAt(count,matrix);
        highlight.setX(count,i===marked?1:0);
        fade.setX(count,opacity);
        const pitch=centerAt(spec,turn+.5)-centerAt(spec,turn-.5);
        surfaceTilt.setX(count,clamp(tilt*pitch/20,-.44,.44));
        count++;
      }
      feet.count=row.count=count;
      feet.instanceMatrix.needsUpdate=true;
      surfaceTilt.needsUpdate=highlight.needsUpdate=fade.needsUpdate=row.instanceMatrix.needsUpdate=true;
    }
    return {root,move};
  }

  // На ближней стороне шнека угол в плоскости YZ равен π/2.
  // Поэтому при вращении на −φ в контакт приходит виток origin + i + φ/(2π).
  function rollAngle(spec,state){
    return tau*(.25-spec.origin%1-state.phase);
  }

  // Сравниваем одинаковые по длине отрезки у выходных торцов.
  // Обе сцены рендерятся в отдельных областях одного контекста WebGL.
  const widthInMM=(width,height)=>Math.max(304,2*width*121/height);
  const endMargin=12;
  function compareIn3D(host,toolbar,draw){
    const T=window.THREE;
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
    const canvas=renderer.domElement;
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label','Подача ампул на двух шнеках. Потяни вверх или вниз для смены ракурса.');
    canvas.tabIndex=0;
    host.append(canvas);
    renderer.setScissorTest(true);
    const camera=new T.OrthographicCamera(-1,1,1,-1,.1,6000);
    camera.position.z=2600;
    const scene=new T.Scene(),root=new T.Group();
    tableLights(T,scene);scene.add(root);
    const rows=[wash,label].map(spec=>{
      const pivot=new T.Group();
      const {group}=assembly(T,spec),line=ampouleLine(T,spec);
      root.add(pivot);pivot.add(group,line.root);
      return {spec,group,line,pivot};
    });
    let drag=null,w=0,h=0,cleanup;
    const rig=cameraControls(toolbar,null,draw);
    const orient=(pitch,yaw=rig.pose.yaw)=>{
      rig.manual();rig.pose.pitch=clamp(pitch,-.18,1.42);rig.pose.yaw=clamp(yaw,-1.45,1.45);draw();
    };
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);
      drag={x:e.clientX,y:e.clientY,start:rig.pose.pitch,yaw:rig.pose.yaw};
    };
    canvas.onpointermove=e=>{
      if(drag&&e.isPrimary)orient(drag.start+(drag.y-e.clientY)*2.5/Math.max(h,1),
        drag.yaw+(e.clientX-drag.x)*3/Math.max(w,1));
    };
    canvas.onlostpointercapture=()=>drag=null;
    canvas.onkeydown=e=>{
      if(e.key==='ArrowUp')orient(rig.pose.pitch+.12);
      else if(e.key==='ArrowDown')orient(rig.pose.pitch-.12);
      else if(e.key==='ArrowLeft')orient(rig.pose.pitch,rig.pose.yaw-.12);
      else if(e.key==='ArrowRight')orient(rig.pose.pitch,rig.pose.yaw+.12);
      else if(e.key==='0'||e.key==='Home'){rig.reset();draw()}
      else return;
      e.preventDefault();e.stopPropagation();
    };
    function paint(state){
      const width=host.clientWidth,height=host.clientHeight;
      if(!width||!height)return;
      const ratio=window.vmQuality?.resolution(canvas,2)??Math.min(2,window.devicePixelRatio||1);
      if(w!==width||h!==height||ratio!==renderer.getPixelRatio()){
        renderer.setPixelRatio(ratio);
        w=width;h=height;
        renderer.setSize(w,h,false);
      }
      const gap=27,rowHeight=Math.floor((h-gap)/2);
      if(rowHeight<1)return;
      const initial=widthInMM(w,2*rowHeight);
      const view=rig.update(state,{yaw:0,tilt:0,pitch:.48,y:10,z:23,
        x:wash.length+endMargin-initial/2,x2:label.length+endMargin-initial/2,
        span:initial,height:121});
      const span=Math.max(view.span,view.height*w/rowHeight);
      camera.right=span/2;camera.left=-camera.right;
      camera.top=span*rowHeight/(2*w);camera.bottom=-camera.top;
      camera.updateProjectionMatrix();
      rows.forEach(({spec,pivot,group,line},i)=>{
        const y=i===0?h-rowHeight:0;
        rows.forEach((row,j)=>row.pivot.visible=i===j);
        renderer.setScissor(0,y,w,rowHeight);
        renderer.setViewport(0,y,w,rowHeight);
        // Поворот относительно ряда ампул. Оси параллельны, масштаб одинаковый.
        pivot.rotation.set(view.pitch,view.yaw,view.tilt,'ZXY');
        group.position.set(-(i?view.x2:view.x),-view.y,-view.z);
        line.root.position.copy(group.position);
        group.rotation.x=rollAngle(spec,state);
        line.move(state);
        renderAuger(renderer,scene,camera,draw);
      });
      rows.forEach(row=>row.pivot.visible=true);
    }
    function activate(){
      if(w&&h&&!host.hidden&&!cleanup)cleanup=modelTools(T,host,root,renderer,camera,draw);
    }
    function deactivate(){
      rig.cancel();cleanup?.();cleanup=null;
    }
    return {paint,activate,deactivate,dispose(){
      deactivate();rig.dispose();disposeScene(scene);
      renderer.dispose();renderer.forceContextLoss();canvas.remove();
    }};
  }

  let serial = 0;
  function mountPitch(el) {
    const uid = 'sp-pitch-' + (++serial);
    const length=281;
    const rows=[
      {spec:wash,spans:[[8,24],[57,78],[104,135],[212,258]]},
      {spec:label,spans:[25,59,110,229].map(a=>[a,a+17])}
    ];
    const root = document.createElement('div');
    root.className = 'sp-box sp-pitch';
    root.innerHTML = `
      <div class="sp-pitch-toolbar">
        <div class="sp-switch" role="group" aria-label="Вид сравнения">
          <button type="button" class="sp-3d">3D</button>
          <button type="button" class="sp-2d">2D</button>
        </div>
        <span>Ампулы · 2 мл · Ø11</span>
      </div>
      <div class="sp-compare">` + rows.map(({spec}, i) => `
      <div class="sp-pitch-track">
        <div class="sp-pitch-title"><strong>${spec.tag}</strong><span>${spec.step} мм</span></div>
        <svg class="sp-pitch-view" role="img" aria-label="${spec.tag}, шаг ${spec.step.replace('→','до')} мм. Вид сверху.">
          <defs>
            <radialGradient id="${uid}-glass${i}" cx=".34" cy=".28" r=".75">
              <stop stop-color="#fff" stop-opacity=".85"/>
              <stop offset=".23" stop-color="#b9c9c8" stop-opacity=".44"/>
              <stop offset=".66" stop-color="#526365" stop-opacity=".45"/>
              <stop offset=".83" stop-color="#313a3a" stop-opacity=".8"/>
              <stop offset="1" stop-color="#b5c3c0" stop-opacity=".8"/>
            </radialGradient>
            <g id="${uid}-bottle${i}">
              <circle cx=".6" cy=".8" r="5.6" fill="#060605" opacity=".8"/>
              <circle r="${ampouleRadius-.15}" fill="url(#${uid}-glass${i})" stroke="#bccac9" stroke-width=".3"/>
              <circle r="5.2" fill="currentColor" fill-opacity="var(--sp-glow,0)"/>
              <path d="M-4.1 -.8 A4.2 4.2 0 0 1 -.9 -4.1" fill="none" stroke="#fff" stroke-width=".65"/>
              <circle r="2.55" fill="url(#${uid}-glass${i})" stroke="currentColor" stroke-width=".42"/>
              <path d="M-1.6 -.4Q-1.2 -1.6 0 -1.65" fill="none" stroke="#fff" stroke-width=".35"/>
              <circle cy="3.21" r=".65" fill="#1c6194"/>
            </g>
          </defs>
          <g class="sp-pitch-rail"></g>
          <g class="sp-pitch-items">${`<use href="#${uid}-bottle${i}"/>`.repeat(lastSlot-firstSlot+1)}</g>
        </svg>
      </div>`).join('') + `
        <div class="sp-pair"></div>
      </div>
      <div class="sp-drive"></div>`;
    el.append(root);
    const select=s=>root.querySelector(s),pair=select('.sp-pair'),compare=select('.sp-compare');
    const btn3=select('.sp-3d'), btn2=select('.sp-2d');
    const tracks = [...root.querySelectorAll('svg')].map((svg, i) => ({
      svg, row: rows[i], rail: svg.querySelector('.sp-pitch-rail'),
      group: svg.querySelector('.sp-pitch-items'), bottles: [...svg.querySelectorAll('use')]
    }));
    let model=null, is3D=false;
    const drive=driveControls(select('.sp-drive'),paint,true);
    function paint(state) {
      if(is3D){model.paint(state);return;}
      for (const {row:{spec}, bottles} of tracks) {
        bottles.forEach((node, i) => {
          const x=centerAt(spec,spec.origin+firstSlot+i+state.phase);
          node.setAttribute('x',x-spec.length+length);
          node.setAttribute('opacity',clearance(spec,x));
          node.classList.toggle('is-marked',firstSlot+i===state.marked);
        });
      }
    }
    function resize() {
      if(!is3D) for (const {svg, row, rail, group} of tracks) {
        const w=svg.clientWidth,h=svg.clientHeight;
        if (!w || !h) continue;
        const span=widthInMM(compare.clientWidth,compare.clientHeight);
        const k=w/span, offset=(span-length-endMargin)*k;
        const y = (h - 40) / 2, gap = 7 * k + 5;
        const lineY = h - 28, textY = h - 7;
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        group.setAttribute('transform', `translate(${offset} ${y}) scale(${k})`);
        const spans=row.spans.slice(), pitch=row.spec===wash?16:17;
        // Продлеваем деления до левого края, если видна длинная часть шнека.
        const stride=pitch*Math.ceil(Math.max(56,66/k)/pitch);
        for(let a=spans[0][0]-stride;offset+a*k>4&&a>=length-row.spec.length;a-=stride)
          spans.unshift([a,a+pitch]);
        rail.innerHTML = `
          <rect y="${y-gap}" width="${w}" height="${gap*2}" fill="#101111"/>
          <path d="M0 ${y-gap}h${w} M0 ${y+gap}h${w}" stroke="#676562" stroke-width="2"/>
          <path d="M0 ${y}h${w}" stroke="#454543" stroke-dasharray="4 5"/>
          ${spans.map(([a, b]) => {
            const x = offset+a*k, dx = (b-a)*k;
            return `<path d="M${x} ${lineY}h${dx} M${x} ${lineY-5}v10 M${x+dx} ${lineY-5}v10"
                  stroke="currentColor" fill="none"/>
              <text x="${x+dx/2}" y="${textY}" text-anchor="middle" fill="#dedad4">${b-a}${w > 530 ? ' мм' : ''}</text>`;
          }).join('')}`;
      }
      drive.paint();
      if(is3D)model.activate();
    }
    function show(use3D){
      if(use3D&&!model){
        try{model=compareIn3D(pair,select('.sp-pitch-toolbar'),drive.paint);}
        catch(error){
          use3D=false;
          btn3.disabled=true;
          btn3.title='WebGL недоступен. Показана схема сверху.';
        }
      }
      is3D=use3D;
      btn3.setAttribute('aria-pressed',is3D);
      btn2.setAttribute('aria-pressed',!is3D);
      root.classList.toggle('is-3d',is3D);
      pair.hidden=!is3D;
      if(!is3D)model?.deactivate();
      tracks.forEach(({svg})=>svg.setAttribute('aria-hidden',is3D));
      resize();
    }
    btn3.onclick=()=>show(true);
    btn2.onclick=()=>show(false);
    const observer=new ResizeObserver(resize);
    window.addEventListener('vm-quality',resize);
    observer.observe(root);
    show(true);
    return ()=>{
      drive.dispose();observer.disconnect();window.removeEventListener('vm-quality',resize);
      model?.dispose();root.remove();
    };
  }

})();
