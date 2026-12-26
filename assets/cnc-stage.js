// Общий стол просмотра. Координаты локальные, ось Y направлена вверх.
window.createCncStage=(T,host)=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(18,1,.5,1400);
  const materials=new Map(),geometries=new Map(),roots=[];
  let renderer,environment;
  const canvas=document.createElement('canvas');
  try{
    const options={antialias:true,alpha:true,powerPreference:'low-power'};
    const context=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options);
    if(context)renderer=new T.WebGLRenderer({canvas,context,...options});
  }catch{renderer=null}
  if(renderer){
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.setClearColor(0x000000,0);
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=.97;
    scene.add(new T.HemisphereLight(0xe4efff,0x939da9,.42));
    // Прямоугольные источники света и тёмные полосы отражаются на металле.
    const softbox=document.createElement('canvas');
    softbox.width=512;softbox.height=256;
    const c=softbox.getContext('2d'),bg=c.createLinearGradient(0,0,0,256);
    for(const [at,color] of [[0,'#939ba4'],[.27,'#464f5a'],[.52,'#202632'],[.61,'#59616b'],[.67,'#12151c'],[1,'#363e48']])bg.addColorStop(at,color);
    c.fillStyle=bg;c.fillRect(0,0,512,256);
    for(const [x,y,w,h,tint] of [[0,42,128,40,'#ffffff'],[132,42,85,40,'#e7f2ff'],[24,90,8,105,'#abb8c0'],[255,94,186,12,'#e3ebf9'],[360,25,118,28,'#ffffff'],[398,133,14,52,'#7b8697'],[454,66,21,76,'#e6e1d7'],[180,169,100,6,'#697787']]){
      c.fillStyle=tint;c.fillRect(x,y,w,h);
    }
    environment=new T.CanvasTexture(softbox);
    environment.mapping=T.EquirectangularReflectionMapping;
    environment.colorSpace=T.SRGBColorSpace;
    scene.environment=environment;
    function light(color,power,x,y,z){
      const o=new T.DirectionalLight(color,power);o.position.set(x,y,z);scene.add(o);return o;
    }
    const key=light(0xfff3e5,1.8,-130,220,90);
    key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);
    Object.assign(key.shadow.camera,{left:-124,right:124,top:118,bottom:-118,near:1,far:560});
    key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.12;key.shadow.bias=-.00015;
    light(0xbdd9ff,1.1,10,110,-136);light(0xeaf0ff,.8,96,23,88);
    const spot=new T.PointLight(0xfff6e1,6900,205);
    spot.position.set(45,76,45);
    scene.add(spot);
  }
  host.append(canvas);
  // Микрориски на корпусе и оснастке. Сами рабочие поверхности имеют
  // свои текстурные координаты, привязанные к геометрии прохода.
  const bytes=new Uint8Array(512*512*4);
  let seed=2881;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let i=0,stripe=0;i<bytes.length;i+=4){
    if(i%2048===0)stripe=rand()*24;
    const f=168+stripe+Math.floor(rand()*63);
    bytes.set([f,f,f,255],i);
  }
  const grain=new T.DataTexture(bytes,512,512);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;
  grain.needsUpdate=true;
  function metal(color,roughness=.34,metalness=.78){
    const key=[color,roughness,metalness].join(':');
    if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,roughness,metalness,map:grain,roughnessMap:grain,envMapIntensity:1.32}));
    return materials.get(key);
  }
  function geometry(id,build){
    if(!geometries.has(id))geometries.set(id,build());
    return geometries.get(id);
  }
  function place(parent,obj,x=0,y=0,z=0){
    obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  function group(parent,...at){return place(parent,new T.Group(),...at)}
  function mesh(parent,geo,mat,...at){
    const obj=new T.Mesh(geo,mat);obj.receiveShadow=true;obj.castShadow=!mat.transparent;
    return place(parent,obj,...at);
  }
  function box(parent,mat,w,h,d,x,y,z,bevel=0){
    const geo=geometry(['b',w,h,d,bevel].join(':'),()=>{
      if(!bevel)return new T.BoxGeometry(w,h,d);
      const r=Math.min(bevel,Math.min(w,h,d)*.48);
      const g=new T.BoxGeometry(2,2,2,4,4,4);
      const {position:p,normal:n}=g.attributes;
      const half=new T.Vector3(w/2,h/2,d/2),core=half.clone().addScalar(-r),v=new T.Vector3(),a=new T.Vector3();
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i);
        a.copy(v).multiplyScalar(2).clampScalar(-1,1);
        v.multiplyScalar(2).sub(a).normalize();
        a.multiply(core).addScaledVector(v,r);
        p.setXYZ(i,a.x,a.y,a.z);n.setXYZ(i,v.x,v.y,v.z);
      }
      return g;
    });
    return mesh(parent,geo,mat,x,y,z);
  }
  function cyl(parent,mat,r,len,x,y,z,axis='y',segments=48){
    const o=mesh(parent,geometry('c'+segments,()=>new T.CylinderGeometry(1,1,1,segments)),mat,x,y,z);
    o.scale.set(r,len,r);
    if(axis==='x')o.rotation.z=-Math.PI/2;
    if(axis==='z')o.rotation.x=Math.PI/2;
    return o;
  }
  function bolt(parent,x,y,z,r,axis='y'){
    const obj=group(parent,x,y,z);
    if(axis==='x')obj.rotation.z=-Math.PI/2;
    if(axis==='z')obj.rotation.x=Math.PI/2;
    const dim=metal(0x11161d,.52,.45);
    cyl(obj,dim,r*1.1,r*.14,0,.02,0,'y',24);
    cyl(obj,metal(0x59636e,.29),r,r*.38,0,r*.18,0,'y',32);
    cyl(obj,dim,r*.51,r*.08,0,r*.36,0,'y',6);
    return obj;
  }
  // Частицы одного типа делят геометрию и вызов отрисовки. При перемотке
  // позиции определяются временем сцены, а не количеством прошедших кадров.
  function instances(parent,geo,mat,count,seedPlacement){
    const items=new T.InstancedMesh(geo,mat,count),pose=new T.Object3D();
    items.frustumCulled=false;
    parent.add(items);
    if(!seedPlacement)items.instanceMatrix.setUsage(T.DynamicDrawUsage);
    function update(placeItem){
      for(let i=0;i<count;i++){
        placeItem(pose,i,count);
        pose.updateMatrix();
        items.setMatrixAt(i,pose.matrix);
      }
      items.instanceMatrix.needsUpdate=true;
    }
    if(seedPlacement)update(seedPlacement);
    return {items,update};
  }
  // Шланг с наконечником и струя СОЖ. Координаты заданы от точки
  // попадания. Крепление следует за суппортом или корпусом шпинделя.
  function coolant(parent,route,runoff){
    const anchor=group(parent),stream=group(anchor);
    const points=route.map(p=>new T.Vector3(...p)),mouth=points[0];
    const axis=mouth.clone().normalize(),up=new T.Vector3(0,1,0);
    const socket=mouth.clone().addScaledVector(axis,6);
    const hose=new T.CatmullRomCurve3([socket,...points.slice(1)]);
    mesh(anchor,new T.TubeGeometry(hose,28,1.8,8),metal(0x235983,.42,.3));
    const collar=metal(0x32688e,.36,.25);
    for(let i=0;i<8;i++){
      const p=hose.getPointAt(i/8);
      cyl(anchor,collar,2.1,1.18,p.x,p.y,p.z,'y',12).quaternion.setFromUnitVectors(up,hose.getTangentAt(i/8));
    }
    function along(parent,mat,rTop,rBottom,start,end){
      const obj=mesh(parent,new T.CylinderGeometry(rTop,rBottom,end-start,12),mat);
      obj.position.copy(axis).multiplyScalar((start+end)/2);
      obj.quaternion.setFromUnitVectors(up,axis);
      return obj;
    }
    const len=mouth.length();
    along(anchor,metal(0xe88e36,.34,.32),2.28,1.08,len,len+6.6);
    along(anchor,metal(0x1b2532,.44),.84,.84,len-.12,len+.1);
    const fluid=new T.MeshStandardMaterial({color:0xbce7fa,metalness:.14,roughness:.13,
      transparent:true,opacity:.46,depthWrite:false,envMapIntensity:1.75});
    along(stream,fluid,.55,.88,0,len);
    const beads=instances(stream,geometry('drop',()=>new T.SphereGeometry(1,7,5)),fluid,50);
    const aim=new T.Quaternion().setFromUnitVectors(up,axis);
    function update(p,i){
      const f=(time*(i<14?84:34)+i*.618034)%1;
      if(i<14){
        p.position.copy(mouth).multiplyScalar(1-f);
        p.position.x+=Math.cos(i*2.4)*f*.63;
        p.position.z+=Math.sin(i*2.4)*f*.63;
        p.quaternion.copy(aim);p.scale.set(.24,1.25,.24);
      }else if(i<30){
        const r=f*(3+i%7);
        p.position.set(r*Math.cos(i*2.4),f*(1-f)*(5+i%13),r*Math.sin(i*2.4));
        p.rotation.set(0,0,0);p.scale.setScalar((.19+i%4*.085)*(1-f*f));
      }else{
        runoff(p,i,f);
      }
    }
    let time;
    return (t,cut,x,y,z)=>{
      anchor.position.set(x,y,z);
      stream.visible=cut;
      if(cut){time=t;beads.update(update)}
    };
  }
  function build(factory){
    const root=group(scene);
    root.visible=false;
    const model=factory({T,root,metal,group,mesh,box,cyl,bolt,coolant,instances,rand});
    roots.push(root);
    return {...model,root};
  }
  function render(model,view,aim,w,h){
    const aspect=w/h,span=model.camera.width*Math.max(1,aspect/2.1)/view.zoom;
    const distance=model.camera.width*1.95;
    camera.aspect=aspect;
    camera.fov=360/Math.PI*Math.atan(span/(2*distance*aspect));
    camera.updateProjectionMatrix();
    camera.position.setFromSphericalCoords(distance,Math.PI/2-view.pitch,view.yaw).add(aim);
    camera.lookAt(aim);
    if(model.guard)model.guard.visible=camera.position.z>-73;
    roots.forEach(r=>r.visible=r===model.root);
    const scale=Math.min(1.75,devicePixelRatio||1,Math.sqrt(1500000/(w*h)));
    const width=Math.round(w*scale),height=Math.round(h*scale);
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
    renderer.render(scene,camera);
    return camera;
  }
  function dispose(){
    const geo=new Set(geometries.values()),mats=new Set(materials.values()),textures=new Set();
    scene.traverse(o=>{
      if(o.geometry)geo.add(o.geometry);
      if(o.material)for(const m of [].concat(o.material))mats.add(m);
      if(o.isInstancedMesh)o.dispose();
      o.shadow?.dispose();
    });
    for(const m of mats){
      for(const field of Object.values(m))if(field?.isTexture)textures.add(field);
      m.dispose();
    }
    for(const g of geo)g.dispose();
    for(const tex of textures)tex.dispose();
    environment?.dispose();
    renderer?.dispose();renderer?.forceContextLoss();
  }
  return {canvas,build,render,camera,renderer,dispose,available:!!renderer};
};
