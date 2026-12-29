(() => {
  'use strict';
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const radians=Math.PI/180;
  const wrap=deg=>deg>180?deg-360:deg< -180?deg+360:deg;
  const range=3.1;

  function signTexture(T){
    const c=document.createElement('canvas');
    c.width=1080;c.height=460;
    const g=c.getContext('2d');
    const ink=(str,x,y,size,color='#f4f3e7')=>{
      g.font=size+'px Terminus, monospace';g.fillStyle=color;
      g.fillText(str,x,y,990);
    };
    const fade=g.createLinearGradient(0,0,1080,0);
    fade.addColorStop(0,'rgba(9,16,19,.94)');fade.addColorStop(1,'rgba(9,16,19,.74)');
    g.fillStyle=fade;g.fillRect(0,0,c.width,c.height);
    g.strokeStyle='#c2cdc884';g.lineWidth=4;g.strokeRect(2,2,c.width-4,c.height-4);
    g.fillStyle='#ffbc78';g.fillRect(0,0,11,c.height);
    ink('МЕХАНИК   /   АНГАР 04',50,75,46,'#ffc586');
    ink('Создание воздушного ТС',48,176,82);
    ink('Принеси машинокомплект',50,265,54,'#cbd7d6');
    ink('для сборки самолёта.',50,321,54,'#cbd7d6');
    g.fillStyle='#e3e3da';g.fillRect(50,359,65,66);
    ink('E',67,413,58,'#172227');ink('Подробнее',142,411,58);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=4;
    return tex;
  }

  window.mountAirfield=function(el){
    el.innerHTML=`
    <div class="airfield">
      <div class="af-stage">
        <canvas aria-label="Обход механика в ангаре" tabindex="0"></canvas>
        <div class="af-photo" hidden role="img" aria-label="Исходный кадр Ashes World с механиком"></div>
        <div class="af-readouts"><span>АНГАР 04</span><output></output></div>
        <div class="af-bar" aria-live="polite"></div>
        <div class="af-info" hidden>
          <small>АНГАР 04 / МЕХАНИК</small>
          <strong>Создание воздушного ТС</strong>
          <p>Подойди к механику и используй машинокомплект. Он нужен для сборки самолёта.</p>
          <button type="button">[ Вернуться к сцене ]</button>
        </div>
      </div>
      <div class="af-ui">
        <div class="af-travel">
          <label>Дистанция <output></output><input aria-label="Расстояние до механика" type="range" min="2.2" max="6" step=".01" value="5.6"></label>
          <label>Обход <output></output><input aria-label="Угол обхода" type="range" min="-180" max="180" step="1" value="-12"></label>
        </div>
        <div class="af-actions">
          <button type="button" class="af-approach"></button>
          <button type="button" class="af-more" aria-expanded="false">E · Подробнее</button>
          <button type="button" class="af-front">Вид спереди</button>
          <button type="button" class="af-source" aria-pressed="false">Исходный кадр</button>
        </div>
      </div>
    </div>`;
    const q=s=>el.querySelector(s);
    const canvas=q('canvas'),source=q('.af-source'),info=q('.af-info'),more=q('.af-more'),walk=q('.af-approach'),front=q('.af-front');
    const [distance,turn]=el.querySelectorAll('input');
    const T=window.THREE;
    const ctx=T&&(canvas.getContext('webgl2',{antialias:true})||canvas.getContext('webgl',{antialias:true}));
    if(!ctx){
      canvas.hidden=true;q('.af-photo').hidden=false;q('.af-readouts').hidden=true;
      q('.af-ui').hidden=true;q('.af-bar').textContent='Кадр из игры · Для 3D нужен WebGL';
      return;
    }
    const renderer=new T.WebGLRenderer({canvas,context:ctx,antialias:true});
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,1,.04,45);
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.18;
    scene.background=new T.Color(0x243039);
    scene.fog=new T.Fog(0x263039,4.7,23);
    const hangar=window.makeHangar(T),person=window.makeMechanic(T);
    const ambient=new T.HemisphereLight(0xc0d7eb,0xb6a18b,.92);
    scene.add(hangar,person.root,ambient);
    const key=new T.DirectionalLight(0xffdbac,2.8),rim=new T.DirectionalLight(0xa6d7f4,2.6);
    key.position.set(-5,7,3);rim.position.set(2,2,-5);scene.add(key,rim);
    // Подвижная тень механика в зоне разметки. Для дальних объектов тени запечены.
    key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);
    Object.assign(key.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:3,far:14});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias=-.00015;key.shadow.normalBias=.003;
    const screenLight=new T.PointLight(0x98dfed,.073,.58);
    screenLight.position.set(0,1.31,.31);scene.add(screenLight);
    // У механика остаётся тёплый рабочий свет. У ворот холодная лампа
    // подсвечивает порог и мокрый бетон снаружи.
    const workLight=new T.PointLight(0xffc481,0,8),entrance=new T.PointLight(0xa6ddff,0,10);
    workLight.position.set(-1.6,3.55,1.42);entrance.position.set(2.91,5.46,-10.65);
    scene.add(workLight,entrance);
    const contact=document.createElement('canvas');contact.width=contact.height=128;
    const gc=contact.getContext('2d'),shadow=gc.createRadialGradient(64,64,5,64,64,64);
    shadow.addColorStop(0,'#000d');shadow.addColorStop(.54,'#0007');shadow.addColorStop(1,'#0000');
    gc.fillStyle=shadow;gc.fillRect(0,0,128,128);
    const spot=new T.Mesh(new T.PlaneGeometry(1.48,1.02),new T.MeshBasicMaterial({map:new T.CanvasTexture(contact),transparent:true,depthWrite:false}));
    spot.rotation.x=-Math.PI/2;spot.position.set(.03,.012,-.08);
    scene.add(spot);
    // Two readable faces of one stationary plane. No parenting to the camera or billboarding.
    const sign=new T.Group(),tex=signTexture(T);
    const material=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false});
    const geo=new T.PlaneGeometry(1.55,1.55*460/1080);
    for(const direction of [0,Math.PI]){
      const face=new T.Mesh(geo,material);
      face.rotation.y=direction;
      sign.add(face);
    }
    sign.position.set(1.13,1.48,0);
    scene.add(sign);
    const ray=new T.Raycaster(),uv=new T.Vector2();
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const off=new AbortController(),pressed=new Set();
    function listen(node,type,fn,opts={}){node.addEventListener(type,fn,{...opts,signal:off.signal});}
    let frame=0,dead=false,raw=false,expanded=false,move=null,drag=null,previous=0;
    let r=distance.valueAsNumber,angle=turn.valueAsNumber,wasNear=null;
    const near=()=>r<=range;
    const nightSky=new T.Color(0x0f1a2b),mist=new T.Color(0x9baeb7);
    function lighting({night=0,snow=0,wet=0,weather='clear'}){
      const haze=({fog:1,blizzard:.98,storm:.63,snow:.57,sleet:.52,rain:.36})[weather]||0;
      const shade=night+(1-night)*(weather==='storm' ? .64 : haze*.45);
      scene.background.setHex(0x90b5c5).lerp(mist,haze).lerp(nightSky,shade);
      scene.fog.color.copy(scene.background);
      scene.fog.near=10.4-3.1*haze;scene.fog.far=45-18*haze;
      ambient.intensity=.92-.58*shade;
      key.intensity=2.65-1.83*shade;rim.intensity=2.35-1.34*shade;
      workLight.intensity=2.8+22*shade;
      entrance.intensity=4+46*shade;
      screenLight.intensity=.073+.09*shade;
      hangar.setWeather({night,snow,wet,weather});
      request();
    }
    camera.position.set(Math.sin(angle*radians)*r,1.46,Math.cos(angle*radians)*r);
    const weather=window.mountSceneWeather?.({T,scene,camera,renderer,ground:0,scale:1,
      outside:(x,y,z)=>z< -11,redraw:request,onChange:lighting});
    if(!weather){
      lighting(window.getSiteWeather?.()||{});
      listen(window,'site-weather',event=>lighting(event.detail));
    }
    function ui(){
      const inside=near();
      const locked=raw||expanded;
      q('.af-photo').hidden=!raw;
      q('.af-readouts').hidden=raw||expanded;
      info.hidden=!expanded;
      canvas.hidden=raw;
      q('.af-bar').hidden=raw||expanded;
      if(inside!==wasNear){
        q('.af-bar').textContent=inside?'E · Поговорить с механиком':'Подойди к механику';
        wasNear=inside;
      }
      more.disabled=raw||!inside;
      more.setAttribute('aria-expanded',String(expanded));
      more.textContent=expanded?'E · Назад':'E · Подробнее';
      walk.disabled=front.disabled=distance.disabled=turn.disabled=locked;
      walk.textContent=(move?move.to<=range:inside)?'Отойти':'Подойти';
      source.setAttribute('aria-pressed',String(raw));
      source.textContent=raw?'Вернуть 3D':'Исходный кадр';
      const metres=r.toFixed(1).replace('.',',')+' м';
      distance.value=r;turn.value=Math.round(angle);
      distance.previousElementSibling.value=metres;
      turn.previousElementSibling.value=Math.round(angle)+'°';
      q('.af-readouts output').value=metres;
      distance.setAttribute('aria-valuetext',metres);
      turn.setAttribute('aria-valuetext',Math.round(angle)+'°');
    }
    function request(){if(!frame&&!dead&&!raw&&!document.hidden)frame=requestAnimationFrame(draw);}
    const allowFrame=window.vmQuality?.gate(canvas)??(()=>true);
    function draw(now){
      frame=0;
      if(dead||raw||document.hidden)return;
      if(!allowFrame(now)){request();return}
      const dt=Math.max(0,Math.min(.06,(now-previous)/1000));
      previous=now;
      if(move){
        const f=reduce.matches?1:clamp((now-move.start)/900,0,1);
        r=move.from+(move.to-move.from)*f*f*(3-2*f);
        if(f===1)move=null;
        ui();
      }
      if(pressed.size){
        r=clamp(r+dt*2.7*(pressed.has('KeyS')-pressed.has('KeyW')),2.2,6);
        angle=wrap(angle+dt*86*(pressed.has('KeyD')-pressed.has('KeyA')));
        ui();
      }
      const a=angle*radians;
      camera.position.set(Math.sin(a)*r,1.46,Math.cos(a)*r);
      camera.lookAt(.51,1.05,0);
      const moving=!reduce.matches&&!document.documentElement.classList.contains('paused');
      const falling=weather?.update(moving?dt:0);
      if(moving)person.animate(now*.001);
      sign.visible=near();
      material.opacity=clamp((range+.05-r)/.19,0,1);
      window.vmRenderModel(renderer,scene,camera,request);
      if(move||pressed.size||falling||(moving&&!expanded))request();
    }
    function resize(){
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
      renderer.setPixelRatio(window.vmQuality?.resolution(canvas,1.65)??Math.min(window.devicePixelRatio||1,1.65));
      renderer.setSize(w,h,false);
      camera.aspect=w/h;
      camera.fov=Math.max(49,2*Math.atan(.84/camera.aspect)/radians);
      camera.updateProjectionMatrix();request();
    }
    const observer=new ResizeObserver(resize);observer.observe(canvas);
    window.addEventListener('vm-quality',resize,{signal:off.signal});
    function change(nextR,nextAngle){
      move=null;r=clamp(nextR,2.2,6);angle=wrap(nextAngle);ui();request();
    }
    function toggle(){
      if(raw||!near())return;
      move=null;pressed.clear();expanded=!expanded;ui();request();
      (expanded?info.querySelector('button'):more).focus({preventScroll:true});
    }
    more.onclick=info.querySelector('button').onclick=toggle;
    front.onclick=()=>change(r,0);
    walk.onclick=()=>{
      const to=(move?move.to<=range:near())?5.6:2.27;
      move={from:r,to,start:performance.now()};pressed.clear();ui();request();
    };
    source.onclick=()=>{
      move=null;drag=null;pressed.clear();expanded=false;raw=!raw;ui();if(!raw)resize();
    };
    turn.oninput=()=>change(r,turn.valueAsNumber);
    distance.oninput=()=>change(distance.valueAsNumber,angle);
    function pointing(e){
      if(!sign.visible)return false;
      const rect=canvas.getBoundingClientRect();
      uv.set((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height);
      ray.setFromCamera(uv,camera);
      return ray.intersectObjects([person.root,sign],true)[0]?.object.parent===sign;
    }
    listen(canvas,'pointerdown',e=>{
      if(!e.isPrimary||e.button||expanded)return;
      drag={x:e.clientX,y:e.clientY,a:angle,r,moved:false};canvas.setPointerCapture(e.pointerId);
    });
    listen(canvas,'pointermove',e=>{
      if(!e.isPrimary)return;
      if(drag){
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(!drag.moved&&Math.hypot(dx,dy)<5)return;
        drag.moved=true;
        const vertical=Math.abs(dy)>Math.abs(dx);
        change(vertical?drag.r+dy*5/canvas.clientHeight:drag.r,vertical?drag.a:drag.a-dx*255/canvas.clientWidth);
        canvas.style.cursor='grabbing';
      }else canvas.style.cursor=pointing(e)?'pointer':'grab';
    });
    listen(canvas,'pointerup',e=>{
      if(drag&&!drag.moved&&pointing(e))toggle();
      drag=null;canvas.style.cursor='grab';
    });
    listen(canvas,'lostpointercapture',()=>{drag=null;});
    listen(document,'keydown',e=>{
      if(raw||e.ctrlKey||e.altKey||e.metaKey||!el.closest('dialog[open]'))return;
      if(e.code==='KeyE'&&!e.repeat){e.preventDefault();toggle();return;}
      if(expanded||!['KeyA','KeyD','KeyS','KeyW'].includes(e.code))return;
      e.preventDefault();move=null;pressed.add(e.code);request();
    });
    listen(document,'keyup',e=>pressed.delete(e.code));
    listen(window,'blur',()=>pressed.clear());
    listen(reduce,'change',request);
    listen(document,'visibilitychange',()=>{pressed.clear();request();});
    listen(canvas,'webglcontextlost',()=>{raw=true;expanded=false;ui();q('.af-ui').hidden=true;});
    resize();ui();request();
    return ()=>{
      dead=true;cancelAnimationFrame(frame);off.abort();observer.disconnect();
      weather?.dispose();
      const resources=new Set();
      scene.traverse(o=>{
        if(o.geometry)resources.add(o.geometry);
        if(o.isInstancedMesh)resources.add(o);
        if(o.material)for(const m of [].concat(o.material)){
          resources.add(m);
          for(const map of Object.values(m))if(map?.isTexture)resources.add(map);
        }
      });
      for(const item of resources)item.dispose();
      key.shadow.dispose();renderer.dispose();renderer.forceContextLoss();
    };
  };
})();
