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
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.09;
  scene.background=new T.Color(0x9ca9ab);
  scene.fog=new T.FogExp2(scene.background,river?.016:workshop?.019:.014);
  scene.add(new T.HemisphereLight(0xdbf1ff,0x89796f,1.43));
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
  mesh(terrain,new T.MeshStandardMaterial({map:ground,bumpMap:ground,bumpScale:.21,roughness:.92}));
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
  const objects=new Map();
  let raf,disposed=false;
  function refresh(){
    if(!raf&&!disposed)raf=requestAnimationFrame(()=>{raf=null;draw()});
  }
  function mark(key){
    const obj=objects.get(key);
    outline.visible=!!obj;
    if(obj){
      obj.updateWorldMatrix(true,true);
      outline.box.setFromObject(obj.children[0]).expandByScalar(.04);
    }
    refresh();
  }
  function sync(items,key,doors=1,roof=true){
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
    const ratio=Math.min(1.7,devicePixelRatio||1,Math.sqrt(1500000/w/h));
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
      obj.visible=!(obj.name==='tree'&&along>0&&along<distance*Math.cos(view.pitch)+3&&
        side<span*.5&&obj.position.y+obj.scale.y*10>target.y+along*Math.tan(view.pitch)-6);
    }
    camera.lookAt(target);camera.updateProjectionMatrix();renderer.render(scene,camera);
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
    refresh();
  }
  const observer=new ResizeObserver(refresh);
  observer.observe(host);reset();
  function dispose(){
    disposed=true;cancelAnimationFrame(raf);observer.disconnect();
    for(const item of owned)item.dispose();
    bridge?.dispose();kit.dispose();sun.shadow.dispose();renderer.dispose();renderer.forceContextLoss();
  }
  return {canvas,view,bridge,draw,refresh,reset,sync,mark,pick,groundAt,cursor,gate,turn,zoom,pan,focus,dispose};
};
