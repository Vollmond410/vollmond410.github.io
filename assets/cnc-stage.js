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
  // Параметры относятся только к внешнему виду учебной модели.
  // Цвет стружки — иллюстрация условий, не измерение температуры.
  const alloys={
    'Сталь':{color:0xc2ced8,rough:.34,mirror:1,hot:0xa36a33,oxide:0x344c78},
    'Латунь':{color:0xf7ba52,rough:.27,mirror:1.13,hot:0xb47731,oxide:0x654130},
    'Алюминий':{color:0xebf0f3,rough:.46,mirror:.78,hot:0xbec5ce,oxide:0x7d838b},
    'Медь':{color:0xf18a59,rough:.22,mirror:1.22,hot:0xba5427,oxide:0x542a24}
  };
  // Дополняем отражения от студийного окружения пересечением отражённого
  // луча с локальными плоскостями ограждения, суппорта и головки. Координаты
  // инструмента, заготовки и камеры те же, что и при отрисовке самой сцены.
  function machineFinish(kind,{blank=[],polished=[],chuck=[],shavings=[]}){
    const tool={value:new T.Vector4()},clock={value:new T.Vector2()};
    const originals=[...new Set([...blank,...polished])].map(mat=>({
      mat,rough:mat.roughness,level:mat.envMapIntensity,tone:mat.color.clone()
    }));
    const chipMaterials=[...new Set(shavings)];
    function coat(material,face){
      const lathe=kind==='lathe';
      material.customProgramCacheKey=()=>kind+'-'+face;
      material.onBeforeCompile=shader=>{
        shader.uniforms.cnTool=tool;shader.uniforms.cnClock=clock;
        shader.vertexShader='varying vec3 cnWorld,cnLocal;\n'+shader.vertexShader.replace(
          '#include <project_vertex>','#include <project_vertex>\ncnLocal=position;cnWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
        shader.fragmentShader=`
          uniform vec4 cnTool;
          uniform vec2 cnClock;
          varying vec3 cnWorld,cnLocal;
          float cnBand(float value,float center,float halfWidth,float blur){
            return 1.-smoothstep(halfWidth,halfWidth+blur,abs(value-center));
          }
        `+shader.fragmentShader;
        const tracks=face!=='cut'?'':lathe?`
          float r=length(cnLocal.yz);
          float angle=r>.001 ? atan(cnLocal.y,cnLocal.z) : 0.;
          float x=cnLocal.x;
          // Винтовая риска на шейке и концентрические кольца на уступе.
          float pass=r>14. ? .05+(66.-x)*.39/90. :
                     r>10. ? .55+(66.-x)*.19/58. : .85+(66.-x)*.115/28.;
          float age=cnClock.x-pass*24.;
          float machined=(1.-smoothstep(19.6,20.,r))*step(0.,age)*step(-24.,x);
          // При положительном вращении патрона резец подаётся в сторону −X.
          float phase=(x+r)*12.56637+angle;
          float groove=r>.001 ? atan(cnWorld.y,cnWorld.z) : 0.;
          float runoff=sin(groove+age*2.7+.35*sin(x*.93))+.16*sin(x*3.4);
          float wet=cnClock.y*machined*(1.-smoothstep(.15,2.4,age))*
            (.34+.66*smoothstep(-.7,.45,runoff));
        `:`
          // След дуги зуба меняет направление на обратном проходе.
          float x=cnWorld.x,z=cnWorld.z;
          float direction=cnWorld.y< -3.001 ? -1. : 1.;
          float chord=sqrt(max(.0,64.-z*z));
          float edge=x*direction-chord;
          float phase=edge*8.15;
          float elapsed=(direction>0. ? 3.08 : 20.1)+clamp((edge+39.)/78.,0.,1.)*7.7;
          float age=max(0.,cnClock.x-elapsed);
          float machined=1.;
          float runoff=sin(.91*x-.32*z+sin(.62*z+age*2.8))+.17*cos(3.2*x);
          float wet=cnClock.y*(1.-smoothstep(.32,3.8,age))*
            (.46+.54*smoothstep(-.7,.16,runoff))*smoothstep(-8.,-6.,z);
        `;
        // На переднем поле плиты струя расходится от паза к кромке.
        // Время последнего прохода считается в координатах самой детали.
        const flow=kind==='mill'?`
          float cnSpan=(cnWorld.z-8.)/22.;
          float cnSide=cnClock.x<18.78 ? 1. : -1.;
          float cnArrival=(cnSide>0. ? 3.08 : 20.1)+
            ((cnWorld.x+cnSpan*7.)*cnSide+39.)*7.7/78.;
          float cnAge=cnClock.x-cnArrival;
          float cnRipples=sin(cnWorld.x*1.85+cnSpan*2.7+.7*cos(cnSpan*6.-cnAge*7.));
          float wet=cnClock.y*cnBand(cnWorld.x+cnSpan*7.,0.,39.,2.)*
            smoothstep(.0,.11,cnSpan)*smoothstep(-.19,.02,cnAge-cnSpan*.67+cnRipples*.076)*
            (1.-smoothstep(.16,2.1,cnAge-cnSpan*.60+cnRipples*.23));
          roughnessFactor=max(.11,roughnessFactor-.18*wet);
        `:'float wet=0.;';
        const cut=tracks?tracks+`
          float ridges=cos(phase)*machined*(1.-smoothstep(1.7,5.6,fwidth(phase)));
          roughnessFactor=clamp(roughnessFactor+.054*ridges-.15*wet,.105,.94);
          diffuseColor.rgb*=1.+.069*ridges;
        `:flow;
        const reflection=`
          vec3 cnRay=inverseTransformDirection(reflect(normalize(-vViewPosition),normal),viewMatrix);
          vec3 cnPoint=cnWorld+cnRay*(84./max(.12,abs(cnRay.z)));
          float shade=0.;
          float lamp=cnBand(cnPoint.y,41.,2.8,6.)+cnBand(cnPoint.y,56.,1.,5.);
          float panels=cnBand(mod(cnPoint.y+14.,11.),5.5,.9,1.8)*cnBand(cnPoint.y,9.,24.,6.);
          shade+=.28*panels*step(cnRay.z,0.);
        `+(lathe?`
          vec3 cnHit=cnWorld+cnRay*((cnTool.z+23.-cnWorld.z)/max(.01,cnRay.z));
          float support=cnBand(cnHit.x,cnTool.x+10.,13.,5.)*cnBand(cnHit.y,-8.,11.,4.);
          shade+=.60*support*step(.01,cnRay.z);
          lamp+=cnBand(cnHit.x,cnTool.x+6.,4.,3.)*cnBand(cnHit.y,1.,2.,3.)*step(.01,cnRay.z);
          vec3 cnJaw=cnWorld+cnRay*((-47.-cnWorld.x)/min(-.01,cnRay.x));
          float cnRadius=length(cnJaw.yz);
          float cnAngle=cnRadius>.001 ? atan(cnJaw.z,cnJaw.y)-cnTool.w-.26 : 0.;
          shade+=.34*step(cnRay.x,-.01)*cnBand(cnRadius,29.,8.,5.)*smoothstep(.48,.84,cos(3.*cnAngle));
        `:`
          vec3 cnHit=cnWorld+cnRay*((cnTool.y+36.-cnWorld.y)/max(.01,cnRay.y));
          float distanceToTool=length(cnHit.xz-cnTool.xz);
          shade+=.30*cnBand(distanceToTool,0.,7.,15.)*step(.01,cnRay.y);
          lamp+=.33*cnBand(distanceToTool,17.,1.,8.)*step(.01,cnRay.y);
        `)+`
          float polish=clamp(1.2-roughnessFactor,0.,1.);
          outgoingLight*=1.-shade*polish;
          outgoingLight+=cnBand(cnPoint.x,0.,115.,34.)*lamp*.29*polish*mix(vec3(1.),diffuseColor.rgb,.48);
          outgoingLight=mix(outgoingLight,outgoingLight*vec3(.52,.81,.97)+vec3(.055,.15,.22),wet*.78);
          outgoingLight+=cnBand(wet,.64,.04,.16)*vec3(.053,.081,.11);
        `;
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+cut)
          .replace('#include <opaque_fragment>',reflection+'\n#include <opaque_fragment>');
      };
    }
    polished.forEach(mat=>coat(mat,'cut'));
    chuck.forEach(mat=>coat(mat,'chuck'));
    let previous=null,heat=-1;
    const target=new T.Color(),oxidized=new T.Color();
    return (settings,point,elapsed,angle=0)=>{
      const {alloy='Сталь',rpm=0,cooling=true}=settings;
      tool.value.set(...point,angle);clock.value.set(elapsed,cooling?1:0);
      const sample=alloys[alloy]||alloys['Сталь'];
      if(previous!==sample){
        for(const {mat,tone,rough,level} of originals){
          mat.color.setHex(sample.color).multiplyScalar(.37+.72*tone.g);
          mat.roughness=Math.max(.12,rough+sample.rough-.34);
          mat.envMapIntensity=level*sample.mirror;
        }
      }
      const amount=(cooling ? .42 : .72)*Math.min(1,Math.sqrt(rpm/(kind==='lathe'?1600:4800)))+(cooling?0:.28);
      if(previous!==sample||heat!==amount){
        heat=amount;previous=sample;
        target.setHex(sample.color).lerp(oxidized.setHex(sample.hot),Math.min(1,heat*1.65))
          .lerp(oxidized.setHex(sample.oxide),Math.min(1,Math.max(0,(heat-.44)*2.1)));
        chipMaterials.forEach((mat,i)=>{
          mat.color.copy(target).multiplyScalar(.72+.18*(i%3));
          mat.roughness=.21+heat*.17;
        });
      }
    };
  }
  // Неподвижный поддон перед станиной. Слой растёт пропорционально
  // снятому объёму. Положение завитков сохраняется при обратной перемотке.
  function swarfTray(parent,geo,mat,z,y){
    const tray=group(parent,0,y,z),steel=metal(0x48515b,.47),shade=metal(0x222930,.62,.47);
    box(tray,shade,206,3,44,0,-1.5,0,.7);
    for(const side of [-1,1]){
      box(tray,steel,206,5,2,0,1.8,side*22,.3);
      box(tray,steel,2,6,46,102*side,2,0,.45);
    }
    const curls=instances(tray,geo,mat,760,(o,i,n)=>{
      const x=rand()*179-89,depth=rand()*33-16;
      const pile=(1-Math.abs(depth)/22)*(.48+.52*Math.cos(.067*x)**2);
      o.position.set(x,1+pile*(i/n)**2*6,depth);
      o.scale.setScalar(.91+.76*rand());
      o.rotation.set(rand()*Math.PI,rand()*6.28,rand()*6.28);
    }).items;
    const falling=instances(tray,geo,mat,13);
    return {
      camera:{target:[0,y+9,z-2],yaw:-.19,pitch:.76,zoom:1.19},
      update(fraction,moving,time){
        curls.count=Math.round(760*fraction);
        falling.items.visible=moving&&fraction>0;
        if(!falling.items.visible)return;
        falling.update((o,i)=>{
          const u=(time*2.35+i*.618)%1;
          o.position.set(66*Math.sin(i*2.4+Math.floor(time*2.35+i*.618)),24*(1-u*u)+2,-24+u*(13+i*2));
          o.scale.setScalar(Math.min(1.3,9*u,10*(1-u)));
          o.rotation.set(i+5*u,i*3+9*u,u*7);
        });
      }
    };
  }
  function build(factory){
    const root=group(scene);
    root.visible=false;
    const model=factory({T,root,metal,group,mesh,box,cyl,bolt,coolant,instances,rand,machineFinish,swarfTray,live:!!renderer});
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
    const maxScale=Math.min(1.75,Math.sqrt(1500000/(w*h)));
    const scale=window.vmStudio?.resolution(canvas,maxScale)??Math.min(maxScale,devicePixelRatio||1);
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
  return {canvas,build,render,camera,renderer,dispose,alloys,available:!!renderer};
};
