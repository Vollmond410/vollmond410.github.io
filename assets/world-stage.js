// Сцена портфолио, все координаты локальны. X вправо, Y вверх, Z к камере.
window.createWorldStage=(host,id)=>{
  const T=window.THREE,canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{antialias:true})||canvas.getContext('webgl',{antialias:true});
  if(!context)return null;
  const renderer=new T.WebGLRenderer({canvas,context,antialias:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,240);
  const target=new T.Vector3(),kit=window.createWorldKit(T),river=id==='world';
  const workshop=id==='shelter'||id==='hideouts',reach=workshop?16:river?29:26;
  const bridge=river?window.createWorldBridge(T):null;
  if(bridge)scene.add(bridge.root);
  const deg=Math.PI/180,clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  let seed=127;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const owned=new Set();
  function track(asset){owned.add(asset);return asset}
  function mesh(geo,mat,parent=scene){
    const o=new T.Mesh(track(geo),track(mat));o.receiveShadow=true;parent.add(o);return o;
  }
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','3D-сцена. Поворот стрелками, приближение клавишами плюс и минус');
  host.append(canvas);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.09;
  scene.background=new T.Color(0x9ca9ab);
  scene.fog=new T.FogExp2(scene.background,river?.016:workshop?.019:.014);
  const hemi=new T.HemisphereLight(0xdbf1ff,0x89796f,1.43);
  scene.add(hemi);
  const sun=new T.DirectionalLight(0xffddb5,2.85);
  sun.position.set(-23,32,14);sun.castShadow=true;
  sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach,near:.21,far:99});
  sun.shadow.normalBias=.018;sun.shadow.bias=-.00022;
  scene.add(sun);
  const skyLight=new T.DirectionalLight(0xcde3ff,.5);
  skyLight.position.set(6,7,-13);scene.add(skyLight);
  // Смешиваем грунт, колеи и пятна хвои в одной текстуре. Случайные
  // величины воспроизводимы, при смене инструмента лес остаётся на месте.
  function paint(size,draw){
    const source=document.createElement('canvas');source.width=source.height=size;
    const c=source.getContext('2d');draw(c,size);
    const tex=track(new T.CanvasTexture(source));tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex;
  }
  const extent=176;
  const ground=paint(1536,(c,n)=>{
    const data=c.createImageData(n,n),d=data.data;
    const noise=new Float32Array(65536);
    for(let i=0;i<noise.length;i++)noise[i]=random();
    const cell=(x,y)=>noise[(x&255)+256*(y&255)];
    const lerp=(a,b,t)=>a+(b-a)*t;
    const f=(x,y)=>{
      const a=Math.floor(x),b=Math.floor(y);
      return lerp(lerp(cell(a,b),cell(a+1,b),x-a),lerp(cell(a,b+1),cell(a+1,b+1),x-a),y-b);
    };
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=(i+j*n)*4,x=(i/n-.5)*extent,z=(j/n-.5)*extent;
      const m=f(i/24,j/24)*.6+f(i/7,j/7)*.4;
      const edge=workshop?9:16;
      const gravel=clamp((river?Math.abs(z)-3:Math.hypot(x,z)-edge)*.27+(m-.5)*2.1,0,1);
      const dirt=62+m*54+random()*32;
      d[k]=dirt-47*gravel;d[k+1]=dirt-10-25*gravel;d[k+2]=dirt-22-29*gravel;d[k+3]=255;
    }
    c.putImageData(data,0,0);
    c.translate(n/2,n/2);c.scale(n/extent,n/extent);
    if(river){
      c.fillStyle='#484a47';c.fillRect(-88,-3,176,6);
      c.fillStyle='#b9ac85';
      for(let x=-85;x<87;x+=4)c.fillRect(x,0,1.85,.13);
    }else{
      c.strokeStyle='#4b3b3277';c.lineWidth=.4;
      for(const x of [-.88,.88]){
        c.beginPath();c.moveTo(x,55);c.bezierCurveTo(x-3,24,x+6,10,x+.6,.3);c.stroke();
      }
    }
    for(let i=0;i<27000;i++){
      const x=random()*72-36,z=random()*72-36;
      c.fillStyle=i%2?'#211d1a42':'#e3dac32c';c.fillRect(x,z,.04+random()*.23,.11);
    }
  });
  const terrain=new T.PlaneGeometry(extent,extent,168,168);
  terrain.rotateX(-Math.PI/2);
  const terrainHeight=(x,z)=>{
    const d=Math.hypot(x,z);
    if(river){
      // Русло изгибается вдали от моста. Участок между его устоями ровный.
      const bend=clamp((Math.abs(z)-12)/17,0,1);
      const bank=Math.abs(x+Math.sin(z*.09)*bend*5);
      const h=clamp((bank-11+Math.sin(z*.38)*bend)/(5+bend*3),0,1);
      if(h<1)return -6*(1-h*h*(3-2*h));
    }
    const edge=river?Math.abs(z):d;
    const factor=clamp((edge-(workshop?11:river?6:23))/15,0,1);
    return factor*(1.6+Math.sin(x*.31)*1.12+Math.cos(z*.32)*1.2+Math.sin((x+z)*.24)*.43+
      Math.max(0,d-35)*(.24+.08*Math.sin(z*.26)));
  };
  const pos=terrain.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setY(i,terrainHeight(pos.getX(i),pos.getZ(i)));
  terrain.computeVertexNormals();
  const soil=mesh(terrain,new T.MeshStandardMaterial({map:ground,bumpMap:ground,bumpScale:.21,roughness:.92}));
  // Снег задерживается на неровностях. Колеи и разметка просвечивают сквозь наст.
  const snowCover={value:0},wetness={value:0};
  soil.material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{snowCover,wetness});
    shader.fragmentShader='uniform float snowCover, wetness;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float grain = smoothstep(.032, .21, diffuseColor.r);
      float cover = smoothstep(.1, 1.15, snowCover * (.75 + .55 * grain));
      diffuseColor.rgb *= 1. - wetness * (.58 - grain * .23);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.71,.81,.9) * (.77 + .23 * grain), cover);
    `);
  };
  if(river){
    const ripple=paint(512,(c,n)=>{
      c.fillStyle='#395962';c.fillRect(0,0,n,n);
      for(let i=0;i<2400;i++){
        c.fillStyle=i%2?'#cfddd932':'#0e293a45';
        c.fillRect(random()*n,random()*n,random()*23+2,random()*2);
      }
    });
    ripple.wrapS=ripple.wrapT=T.RepeatWrapping;ripple.repeat.set(2,8);
    const water=mesh(new T.PlaneGeometry(54,extent*2),new T.MeshStandardMaterial({map:ripple,bumpMap:ripple,bumpScale:.17,roughness:.31}));
    water.rotation.x=-Math.PI/2;water.position.y=-4;
  }
  const forest=new T.Group();scene.add(forest);
  function scatter(type,x,z,scale,i){
    const obj=kit.make(type,i);obj.position.set(x,terrainHeight(x,z)-.13,z);
    obj.rotation.y=random()*6.28;obj.scale.setScalar(scale);forest.add(obj);
    obj.traverse(m=>{if(m.isMesh&&Math.hypot(x,z)>reach)m.castShadow=false});
  }
  for(let i=0;i<165;i++){
    const a=6.28*random(),r=(workshop?12:24)+random()*43;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(river&&(Math.abs(x)<17||Math.abs(z)<5||terrainHeight(x,z)<-1))continue;
    if(!river&&z>0&&Math.abs(x)<6)continue;
    scatter('tree',x,z,.63+random()*1.14,i);
  }
  for(let i=0;i<60;i++){
    const a=2*Math.PI*random(),r=(workshop?8:18)+random()*12;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(river&&(Math.abs(x)<13||Math.abs(z)<4))continue;
    scatter(i%3?'bush':'rock',x,z,.64+random(),i);
  }
  // Низкие тени контакта под объектами сохраняют читаемость в тени деревьев.
  const shade=paint(96,c=>{
    const g=c.createRadialGradient(48,48,8,48,48,48);
    g.addColorStop(0,'#0009');g.addColorStop(.58,'#0005');g.addColorStop(1,'#0000');
    c.fillStyle=g;c.fillRect(0,0,96,96);
  });
  const shadowMat=track(new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}));
  const square=track(new T.PlaneGeometry(1,1));
  const tint=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'#ff903e';
  const outline=new T.Box3Helper(new T.Box3(),new T.Color(tint));
  outline.material.depthTest=false;outline.material.transparent=true;outline.material.opacity=.95;
  outline.renderOrder=10;outline.visible=false;scene.add(outline);
  track(outline.geometry);track(outline.material);
  const ring=mesh(new T.RingGeometry(.978,1,80),new T.MeshBasicMaterial({color:tint,side:T.DoubleSide,depthTest:false,transparent:true,opacity:.95}));
  ring.rotation.x=-Math.PI/2;ring.renderOrder=11;ring.visible=false;
  const objects=new Map(),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const badge=document.createElement('span'),measure=document.createElement('output');
  badge.className='we-step';measure.className='we-gap';
  badge.hidden=measure.hidden=true;host.append(badge,measure);
  const segment=track(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]));
  const ruler=new T.Line(segment,track(new T.LineDashedMaterial({color:0xffe6aa,dashSize:.28,gapSize:.14,
    transparent:true,depthTest:false,depthWrite:false})));
  ruler.frustumCulled=false;ruler.renderOrder=12;ruler.visible=false;scene.add(ruler);
  const mid=new T.Vector3();
  function nearest(point,key){
    let best=Infinity,other;
    if(point)for(const obj of objects.values()){
      if(obj.userData.key===key)continue;
      const d=point.distanceTo(obj.position);
      if(d<best){best=d;other=obj}
    }
    ruler.visible=!!other;measure.hidden=!other;
    if(other){
      segment.setFromPoints([point,other.position]);ruler.computeLineDistances();
      mid.copy(point).lerp(other.position,.5);
      measure.textContent='До №'+other.userData.key+' · '+best.toFixed(2)+' м';
    }
    refresh();
  }
  const ghostMat=track(new T.MeshBasicMaterial({color:0x8bf6dd,transparent:true,opacity:.38,depthWrite:false}));
  let ghost;
  function preview(type,point){
    if(ghost&&ghost.name!==type){scene.remove(ghost);ghost=null}
    if(type){
      if(!ghost){
        ghost=kit.make(type);
        ghost.traverse(node=>{if(node.isMesh){node.material=ghostMat;node.castShadow=false}});
        scene.add(ghost);
      }
      ghost.position.copy(point);
    }
    nearest(point);
  }
  // Оси редактора соответствуют подписи координат в панели. Z направлена вверх.
  const gizmo=new T.Group();scene.add(gizmo);
  const axes=['X','Y','Z'].map((name,i)=>{
    const color=['#ff796c','#8de987','#78c5ff'][i];
    const direction=[new T.Vector3(1,0,0),new T.Vector3(0,0,-1),new T.Vector3(0,1,0)][i];
    const mat=new T.MeshBasicMaterial({color,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
    const rod=mesh(new T.CylinderGeometry(.019,.019,.78,8),mat,gizmo);
    const tip=mesh(new T.ConeGeometry(.076,.19,12),mat,gizmo);
    for(const shape of [rod,tip]){
      shape.renderOrder=13;shape.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction);
      shape.position.copy(direction).multiplyScalar(shape===rod?.39:.87);
    }
    const button=document.createElement('button');
    button.type='button';button.className='we-axis';button.textContent=name;button.hidden=true;
    button.title='Перетащи по '+name+' или нажми стрелку';
    button.setAttribute('aria-label',button.title);
    button.style.setProperty('--axis',color);host.append(button);
    return {button,direction,field:['x','z','y'][i],sign:i===1?-1:1};
  });
  let selected,handles=false;
  function screen(point,w,h){
    const p=point.clone().project(camera);
    return {x:w*(1+p.x)*.5,y:h*(1-p.y)*.5,visible:p.z<=1&&p.z>=-1};
  }
  function drawHelpers(w,h){
    const move=(el,p)=>{el.style.left=p.x+'px';el.style.top=p.y+'px'};
    if(ruler.visible){
      const p=screen(mid,w,h);
      p.x=clamp(p.x,73,w-73);p.y=clamp(p.y,28,h-18);move(measure,p);
    }
    gizmo.visible=!!(handles&&outline.visible&&!ghost);
    if(!gizmo.visible){for(const axis of axes)axis.button.hidden=true;return}
    const origin=outline.box.getCenter(gizmo.position),a=screen(origin,w,h);
    const unit=camera.position.distanceTo(origin)*2*Math.tan(camera.fov*deg/2)/h;
    const length=(w<520?67:82)*unit;
    gizmo.scale.setScalar(length);
    for(const axis of axes){
      const {button,direction}=axis;
      const p=screen(origin.clone().addScaledVector(direction,length),w,h);
      let dx=p.x-a.x,dy=p.y-a.y,d=Math.hypot(dx,dy);
      // В торец ось не проецируется. Оставляем захват рядом с центром.
      if(d<19){dx=0;dy=-19;d=19}
      const step=Math.min(unit*2,length/d)/d;
      axis.sx=dx*step;axis.sy=dy*step;
      const end={x:clamp(a.x+dx*(1+16/d),20,w-20),y:clamp(a.y+dy*(1+16/d),20,h-20)};
      button.hidden=!a.visible||!p.visible||a.x<0||a.x>w||a.y<0||a.y>h||end.x<split*w;move(button,end);
    }
  }
  const lamps=Array.from({length:2},()=>{
    const bulb=new T.PointLight(0xffbf72,0,16,2);scene.add(bulb);return bulb;
  });
  const day=host.querySelector('[data-do=night]');
  let darkness=0,raf,disposed=false,last=0,build=null;
  const stages=['Рельеф','Постройки','Ограждения','Техника','Растительность','Свет'];
  const phases={fence:2,truck:3,crates:3,drum:3,tree:4,bush:4,rock:4,lamp:5};
  function lighting(state){
    const {night,wet,snow}=state;
    darkness=night;
    day.setAttribute('aria-pressed',String(night>.5));
    day.textContent=night>.5?'День':'Ночь';
    hemi.intensity=1.43-night*1.12-wet*.11;
    sun.color.setHex(0xffddb5).lerp(new T.Color(0x89aeff),night);
    sun.intensity=(2.85-2.28*night)*(1-.55*wet);
    skyLight.intensity=.5-night*.31;
    scene.background.setHex(0x9ca9ab).lerp(new T.Color(0x10192a),night);
    snowCover.value=snow;wetness.value=wet;
    soil.material.roughness=.92-.74*wet;
    kit.lighting(night,wet);bridge?.surface(state);refresh();
  }
  const weather=window.mountSceneWeather?.({T,scene,camera,renderer,ground:0,scale:1,redraw:refresh,onChange:lighting});
  day.onclick=()=>{
    if(window.setSiteNight&&weather)window.setSiteNight(darkness<=.5);
    else lighting({night:darkness<=.5?1:0,snow:0,wet:0});
  };
  function lightLamps(){
    let i=0;
    for(const bulb of lamps)bulb.intensity=0;
    for(const obj of objects.values())if(obj.name==='lamp'&&obj.visible&&i<lamps.length){
      const bulb=lamps[i++];
      bulb.position.set(0,5.48,1.246);obj.localToWorld(bulb.position);
      bulb.intensity=darkness*148*obj.scale.y;
    }
  }
  function assemble(spans=0){
    if(bridge)bridge.root.visible=true;
    build={spans,start:null};
    refresh();
  }
  function advance(now,finish=false){
    if(!build)return;
    renderer.shadowMap.needsUpdate=true;
    build.start??=now;
    const {spans,start}=build;
    const duration=spans?215:355,total=spans||stages.length;
    const t=finish?total:build.manual??(reduce.matches?total:Math.min((now-start)/duration,total));
    const phase=Math.min(Math.floor(t),total-1);
    badge.hidden=t>=total||build.manual!=null;
    badge.textContent=(phase+1)+' / '+total+' · '+(spans?'Пролёт':stages[phase]);
    if(spans){
      bridge.root.visible=build.manual!==0;
      bridge.show(build.manual!=null?Math.max(1,build.manual):phase+1);
    }
    else{
      const rise=i=>{const f=clamp(t-i,0,1);return f*f*(3-2*f)};
      soil.position.y=build.manual!=null?0:(rise(0)-1)*1.5;
      forest.scale.y=Math.max(.001,rise(4));forest.visible=t>4;
      if(build.manual!=null){forest.scale.y=1;forest.visible=t>0}
      for(const obj of objects.values()){
        const f=rise(phases[obj.name]||1);
        obj.visible=f>0;
        obj.scale.y=obj.scale.x*Math.max(.001,f);
      }
      outline.visible=!!selected&&t>=total;
    }
    if(t>=total||build.manual!=null)build=null;
    else refresh();
  }
  function step(n,spans=0){
    build={spans,manual:n,start:null};
    advance(performance.now());shadows();
    return spans?(n?'Пролёт '+n:'Берега'):n?stages[n-1]:'Пустая площадка';
  }
  const allowFrame=window.vmQuality?.gate(canvas)??(()=>true);
  function refresh(){
    if(!raf&&!disposed)raf=requestAnimationFrame(now=>{raf=null;if(allowFrame(now))draw();else refresh()});
  }
  function shadows(){
    renderer.shadowMap.needsUpdate=true;refresh();
  }
  function mark(key){
    const obj=objects.get(key);
    selected=obj;
    outline.visible=!!obj;
    if(obj){
      obj.updateWorldMatrix(true,true);
      outline.box.setFromObject(obj.children[0]).expandByScalar(.04);
    }
    refresh();
  }
  function sync(items,key,doors=1,roof=true){
    advance(performance.now(),true);
    shadows();
    const active=new Set();
    for(const item of items){
      const {id:key,type,x,z,y=0,angle=0,scale=1}=item;
      active.add(key);
      let obj=objects.get(key);
      if(!obj||obj.name!==type){
        if(obj)scene.remove(obj);
        obj=new T.Group();obj.name=type;obj.userData.key=key;
        const model=kit.make(type,key);
        obj.add(model);
        const size=new T.Box3().setFromObject(model).getSize(new T.Vector3());
        const shadow=new T.Mesh(square,shadowMat);shadow.rotation.x=-Math.PI/2;
        shadow.scale.set(size.x*1.65,size.z*1.65,1);
        obj.add(shadow);objects.set(key,obj);scene.add(obj);
      }
      obj.position.set(x,y,z);obj.rotation.y=angle*deg;obj.scale.setScalar(scale);
      obj.children[1].position.y=(.027-y)/scale;
      const state=obj.children[0].userData;
      if(state.roof){state.roof.visible=roof;state.open(doors)}
    }
    for(const [key,obj] of objects)if(!active.has(key)){scene.remove(obj);objects.delete(key)}
    mark(key);
  }
  const view={};
  let split=0;
  // Два прохода с общей камерой и одним состоянием погоды. Слева остаётся
  // только исходная площадка. Убираем также тени ещё не построенных объектов.
  function compare(value){split=clamp(value,0,1);refresh()}
  function drawBaseline(){
    const hidden=[...objects.values(),bridge?.root,ring,gizmo,outline,ruler,ghost,...lamps].filter(o=>o?.visible);
    const shadowsOn=renderer.shadowMap.enabled;
    try{
      hidden.forEach(o=>o.visible=false);
      renderer.shadowMap.enabled=false;
      renderer.setScissor(0,0,Math.round(canvas.width*split),canvas.height);
      renderer.setScissorTest(true);
      renderer.render(scene,camera);
    }finally{
      renderer.setScissorTest(false);
      renderer.shadowMap.enabled=shadowsOn;
      hidden.forEach(o=>o.visible=true);
    }
  }
  const reset=()=>{
    view.yaw=river?.39:workshop?.52:.43;
    view.pitch=river?.52:id==='shelter'?.8:workshop?.43:.64;
    view.zoom=1;
    target.set(0,river?-.15:workshop?1.7:1.55,0);
    refresh();
  };
  function draw(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h||disposed)return;
    const maxRatio=Math.min(1.7,Math.sqrt(1500000/w/h));
    const ratio=window.vmStudio?.resolution(canvas,maxRatio)??Math.min(maxRatio,devicePixelRatio||1);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio))renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
    camera.aspect=w/h;
    const span=river?53:id==='shelter'?24:workshop?31:39;
    const distance=span/(2*Math.tan(camera.fov*deg/2)*Math.min(camera.aspect,1.82)*view.zoom);
    camera.position.setFromSphericalCoords(distance,Math.PI/2-view.pitch,view.yaw).add(target);
    // Убираем из линии обзора только фоновый лес. Посаженные кистью
    // объекты остаются в сцене при любом развороте камеры.
    const s=Math.sin(view.yaw),c=Math.cos(view.yaw);
    for(const obj of forest.children){
      const dx=obj.position.x-target.x,dz=obj.position.z-target.z;
      const along=dx*s+dz*c,side=Math.abs(dx*c-dz*s);
      const visible=!(obj.name==='tree'&&along>0&&along<distance*Math.cos(view.pitch)+3&&
        side<span*.5&&obj.position.y+obj.scale.y*10>target.y+along*Math.tan(view.pitch)-6);
      if(obj.visible!==visible){obj.visible=visible;renderer.shadowMap.needsUpdate=true}
    }
    const now=performance.now(),dt=Math.min(.1,(now-(last||now))/1000);last=now;
    camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    advance(now);drawHelpers(w,h);lightLamps();
    if(weather?.update(dt,distance))refresh();
    renderer.render(scene,camera);
    if(split)drawBaseline();
  }
  function turn(dx,dy){view.yaw+=dx;view.pitch=clamp(view.pitch+dy,.11,1.563);refresh()}
  function zoom(factor){view.zoom=clamp(view.zoom*factor,.62,3.8);refresh()}
  function focus(key){
    const obj=objects.get(key);
    if(obj){target.copy(obj.position);target.y+=1.2;view.zoom=1.85;refresh()}
  }
  function pan(dx,dz){
    const s=(river?44:workshop?20:34)/view.zoom/host.clientWidth;
    const a=view.yaw;
    target.x=clamp(target.x-s*(dx*Math.cos(a)+dz*Math.sin(a)),-reach,reach);
    target.z=clamp(target.z-s*(-dx*Math.sin(a)+dz*Math.cos(a)),-reach,reach);
    refresh();
  }
  const pointer=new T.Vector2(),ray=new T.Raycaster(),floor=new T.Plane(new T.Vector3(0,1,0),0);
  function rayAt(e){
    const r=canvas.getBoundingClientRect();
    pointer.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
    ray.setFromCamera(pointer,camera);return ray;
  }
  function groundAt(e){return rayAt(e).ray.intersectPlane(floor,new T.Vector3())}
  function pick(e){
    const hits=rayAt(e).intersectObjects([...objects.values()].map(g=>g.children[0]),true);
    let obj=hits[0]?.object;
    while(obj&&obj.parent!==scene)obj=obj.parent;
    return obj?.userData.key;
  }
  function cursor(point,radius){
    ring.visible=!!point;
    if(point){ring.position.set(point.x,.04,point.z);ring.scale.setScalar(radius)}
    refresh();
  }
  function gate(amount){
    for(const group of objects.values())group.children[0].userData.open?.(amount);
    shadows();
  }
  const observer=new ResizeObserver(refresh);
  observer.observe(host);reset();
  window.addEventListener('vm-quality',refresh);
  function dispose(){
    window.removeEventListener('vm-quality',refresh);
    disposed=true;cancelAnimationFrame(raf);observer.disconnect();weather?.dispose();
    for(const item of owned)item.dispose();
    bridge?.dispose();kit.dispose();sun.shadow.dispose();renderer.dispose();renderer.forceContextLoss();
  }
  return {canvas,view,bridge,draw,refresh,reset,sync,mark,pick,groundAt,cursor,gate,turn,zoom,pan,focus,dispose,
    axes,preview,nearest,assemble,step,stageCount:stages.length,shadows,compare,finish:()=>advance(performance.now(),true),handles(value){handles=value;refresh()}};
};
