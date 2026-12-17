(() => {
  'use strict';
  // Optimized world-space meshes from the author's s-cassette player.
  const degrees=Math.PI/180;
  const labels={eject:'Крышка', change:'Извлечь кассету',volup:'Громче',voldown:'Тише',play:'Пуск',pause:'Пауза',repeat:'С начала',stop:'Стоп',backward:'−10 с',forward:'+10 с'};
  const decode=(Type,value)=>new Type(Uint8Array.from(atob(value),char=>char.charCodeAt(0)).buffer);
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
  const ease=t=>t*t*(3-2*t);
  window.mountCassetteModel=(canvas,onAction,point)=>{
    const T=window.THREE, data=window.deckParts;
    if(!T||!data)return null;
    const context=canvas.getContext('webgl2',{alpha:true,antialias:true})||canvas.getContext('webgl',{alpha:true,antialias:true});
    if(!context)return null;
    const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.09;
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-120,120,90,-90,1,1600);
    const ray=new T.Raycaster(),pointer=new T.Vector2(),parts={},loader=new T.TextureLoader();
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const paused=()=>reduce.matches||document.documentElement.classList.contains('paused');
    let frame=0,dead=false,last=0;
    function drawSoon(){
      if(dead)return;
      if(!frame)frame=requestAnimationFrame(draw);
    }
    function failed(){if(!dead)canvas.dispatchEvent(new Event('error'));}
    const maps=['albedo','rough','normal'].map(name=>{
      const tex=loader.load(data[name],drawSoon,undefined,failed);
      tex.flipY=false;
      tex.wrapS=tex.wrapT=T.RepeatWrapping;
      tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      if(name==='albedo')tex.colorSpace=T.SRGBColorSpace;
      return tex;
    });
    const deck=new T.Group();
    scene.add(deck);
    const origins={snippell:[-18.43,-6.09,0],snippelr:[18.41,-6.49,0],ejectButton:[0,-13.27,-33.41]};
    for(const [name,values] of Object.entries(data)){
      if(!Array.isArray(values))continue;
      const [xyz,normals,uv,index]=values;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(decode(Int16Array,xyz),n=>n/200),3));
      geo.setAttribute('normal',new T.BufferAttribute(decode(Int8Array,normals),3,true));
      geo.setAttribute('uv',new T.BufferAttribute(Float32Array.from(decode(Int16Array,uv),n=>n/8192),2));
      geo.setIndex(new T.BufferAttribute(decode(Uint16Array,index),1));
      const mat=new T.MeshStandardMaterial({map:maps[0],roughnessMap:maps[1],aoMap:maps[1],aoMapIntensity:.76,
        metalness:name.startsWith('snippel') ? .33:.08,roughness:.89,
        normalMap:maps[2],normalScale:new T.Vector2(.97,.97),side:T.DoubleSide});
      const mesh=new T.Mesh(geo,mat);
      mesh.name=name;
      mesh.castShadow=mesh.receiveShadow=name!=='nameoncas';
      if(origins[name]){
        mesh.position.set(...origins[name]);
        geo.translate(-mesh.position.x,-mesh.position.y,-mesh.position.z);
      }
      mesh.userData.key=name==='buttons'?'eject':name==='nameoncas'?'change':name.endsWith('Button')?name.slice(0,-6):'';
      parts[name]=mesh;
      deck.add(mesh);
    }
    // Apply the control marks in local space so that they follow the physical keys.
    const marks=[];
    function legend(part,x,y,z,width,symbol){
      const plate=document.createElement('canvas');plate.width=plate.height=128;
      const p=plate.getContext('2d');
      p.fillStyle=part==='buttons'||part.includes('ward')?'#221a15dd':'#f3e7d2dc';
      const triangle=(x,y,r)=>{
        p.beginPath();p.moveTo(x,y-39);p.lineTo(x+r,y);p.lineTo(x,y+39);p.fill();
      };
      if(symbol==='play')triangle(34,64,69);
      if(symbol==='pause'){p.fillRect(32,27,22,74);p.fillRect(74,27,22,74);}
      if(symbol==='stop')p.fillRect(30,30,68,68);
      if(symbol==='repeat'){p.fillRect(18,25,14,78);triangle(102,64,-63);}
      if(symbol==='eject'){p.beginPath();p.moveTo(64,22);p.lineTo(110,78);p.lineTo(18,78);p.fill();p.fillRect(18,88,92,14);}
      if(symbol==='forward'){triangle(12,64,50);triangle(64,64,50);}
      if(symbol==='backward'){triangle(116,64,-50);triangle(64,64,-50);}
      const print=new T.Mesh(new T.PlaneGeometry(width,width),new T.MeshBasicMaterial({map:new T.CanvasTexture(plate),transparent:true,depthWrite:false,alphaTest:.1}));
      print.rotation.x=-Math.PI/2;print.position.set(x,y,z);
      print.userData.key=symbol;parts[part].add(print);marks.push(print);
    }
    for(const [k,x] of [['repeat',-48.55],['stop',-31.11],['pause',-13.66],['play',3.77],['eject',21.21]]){
      legend(k==='eject'?'buttons':k+'Button',x,.08,59.4,11.3,k);
    }
    legend('forwardButton',-114.32,9.12,11.93,8.6,'forward');
    legend('backwardButton',-114.32,9.12,46.52,8.6,'backward');
    const label=document.createElement('canvas');
    label.width=768;label.height=160;
    const ink=label.getContext('2d'),texture=new T.CanvasTexture(label);
    texture.colorSpace=T.SRGBColorSpace;
    const title=new T.Mesh(new T.PlaneGeometry(76,15.8),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    title.rotation.x=-Math.PI/2;
    title.position.set(-1,-1.98,-14.5);
    title.userData.key='change';
    deck.add(title);
    function write(name){
      ink.clearRect(0,0,768,160);
      ink.save();
      ink.fillStyle='#35271550';ink.fillRect(25,118,718,2);
      ink.fillStyle='#17213a';ink.textAlign='center';ink.textBaseline='middle';
      ink.font='69px Terminus, monospace';
      ink.translate(384,80);ink.rotate(-.021);ink.fillText(name,0,0,690);
      ink.restore();texture.needsUpdate=true;
    }
    // Световой короб в отражениях корпуса и металлических деталей.
    const studio=document.createElement('canvas'); studio.width=512;studio.height=256;
    const softbox=studio.getContext('2d');
    softbox.fillStyle='#202229';softbox.fillRect(0,0,512,256);
    softbox.fillStyle='#fff5dc';softbox.fillRect(46,45,138,39);
    softbox.fillStyle='#c8e3ff';softbox.fillRect(258,80,62,7);softbox.fillRect(366,46,28,92);
    scene.environment=new T.CanvasTexture(studio);
    scene.environment.mapping=T.EquirectangularReflectionMapping;
    scene.environment.colorSpace=T.SRGBColorSpace;
    scene.add(new T.HemisphereLight(0xfff7e9,0xc0cbdf,1.08));
    const keyLight=new T.DirectionalLight(0xffe9cf,2.6),fill=new T.DirectionalLight(0xc7dffa,1.24);
    keyLight.position.set(-270,385,146);keyLight.target.position.set(-45,-8,14);
    fill.position.set(4,2,-5);scene.add(keyLight,keyLight.target,fill);
    keyLight.castShadow=true;keyLight.shadow.mapSize.set(1024,1024);
    Object.assign(keyLight.shadow.camera,{left:-145,right:145,top:145,bottom:-145,near:180,far:670});
    keyLight.shadow.camera.updateProjectionMatrix();
    keyLight.shadow.bias=-.00015;keyLight.shadow.normalBias=.22;
    const table=new T.Mesh(new T.PlaneGeometry(760,640),new T.ShadowMaterial({opacity:.4,depthWrite:false}));
    table.rotation.x=-Math.PI/2;table.position.set(-45,-23.5,14);table.receiveShadow=true;
    scene.add(table);
    const shadow=document.createElement('canvas');shadow.width=shadow.height=128;
    const sc=shadow.getContext('2d'),g=sc.createRadialGradient(64,64,5,64,64,64);
    g.addColorStop(0,'#000e');g.addColorStop(.68,'#000a');g.addColorStop(1,'#0000');
    sc.fillStyle=g;sc.fillRect(0,0,128,128);
    const shade=new T.Mesh(new T.PlaneGeometry(300,192),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false}));
    shade.rotation.x=-Math.PI/2;shade.position.set(-45,-23.45,14);scene.add(shade);
    let yaw=0,tilt=0,aspect=1,hold=null,hover='',flash='',until=0;
    let tapeFocus=0,keyFocus=0;
    let state,door=0,lift=0,hinge,travel;
    function center(){yaw=-7;tilt=62;drawSoon();}
    function resize(){
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
      renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.setSize(w,h,false);
      aspect=w/h;drawSoon();
    }
    function compose(){
      const a=yaw*degrees,b=tilt*degrees;
      const rotated=Math.abs(Math.sin(a));
      const rest=1-tapeFocus-keyFocus;
      const half=rest*Math.max(86+rotated*36,119/aspect)
        +tapeFocus*Math.max(47,58/aspect)+keyFocus*Math.max(37,61/aspect);
      camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
      const aim=new T.Vector3(-45,-2+door*6,14-door*7).multiplyScalar(rest);
      aim.addScaledVector(new T.Vector3(0,-5,0),tapeFocus);
      aim.addScaledVector(new T.Vector3(-13,0,59),keyFocus);
      camera.position.setFromSphericalCoords(600,Math.PI/2-b,a).add(aim);
      camera.lookAt(aim);
      parts.ejectButton.rotation.x=-door*Math.PI/2;
      for(const obj of [parts.nameoncas,parts.changeButton,title]){
        obj.visible=lift<.999;
        obj.position.y=(obj===title?-1.98:0)+lift*168;
      }
    }
    function animation(from,to,duration){
      return {from,to,started:performance.now(),duration:paused()?0:duration};
    }
    function value(anim,t){
      const f=anim.duration?clamp((t-anim.started)/anim.duration,0,1):1;
      return anim.from+(anim.to-anim.from)*ease(f);
    }
    function draw(now){
      frame=0;if(dead||!state)return;
      const dt=Math.max(0,Math.min(60,now-last));
      last=now;
      if(hinge){door=value(hinge,now);if(door===hinge.to)hinge=null;}
      if(travel){lift=value(travel,now);if(lift===travel.to)travel=null;}
      if(now>=until)flash='';
      const speed=state.wind*5||(+state.playing)*.55;
      if(!paused()&&speed){
        parts.snippell.rotation.y+=dt*speed/1000;parts.snippelr.rotation.y+=dt*speed/1000;
      }
      for(const obj of Object.values(parts)){
        const k=obj.userData.key;
        obj.material.emissive.setHex(k&&k===flash?0x8e4513:k&&k===hover?0x3e2914:k==='play'&&state.playing?0x13341f:0);
        if(k&&(obj===parts.buttons||k!=='eject'&&k!=='change'))obj.position.y=k===flash?-1.35:0;
      }
      compose();
      renderer.render(scene,camera);
      if(point && (tapeFocus || keyFocus)){
        const mark=tapeFocus>keyFocus ? parts.snippelr : marks[2];
        const pin=mark.getWorldPosition(new T.Vector3()).project(camera);
        point((1+pin.x)/2,(1-pin.y)/2);
      }
      if(hinge||travel||flash||(!paused()&&speed))frame=requestAnimationFrame(draw);
    }
    function update(s){
      if(!state||s.name!==state.name){
        if(s.name)write(s.name);
        if(!state)lift=s.name?0:1;
        else travel=animation(lift,s.name?0:1,600);
      }
      if(state&&s.open!==state.open)hinge=animation(door,s.open?1:0,800);
      if(!state)door=+s.open;
      if(state&&state.seq!==s.seq){flash=s.action;until=performance.now()+165;}
      state=s;drawSoon();
    }
    function pick(e){
      const r=canvas.getBoundingClientRect();
      pointer.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
      ray.setFromCamera(pointer,camera);
      const hit=ray.intersectObjects(deck.children.filter(obj=>obj.visible),false)[0];
      let k=hit?.object.userData.key||'';
      if(k==='change'&&!state.open)k='eject';
      if(state.open&&k!=='change'&&k!=='eject'&&!k.startsWith('vol'))k='';
      return k;
    }
    const abort=new AbortController();
    const listen=(name,fn)=>canvas.addEventListener(name,fn,{signal:abort.signal});
    listen('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      hold={x:e.clientX,y:e.clientY,yaw,tilt,drag:false};
      canvas.setPointerCapture(e.pointerId);
    });
    listen('pointermove',e=>{
      if(!e.isPrimary)return;
      if(hold){
        const dx=e.clientX-hold.x,dy=e.clientY-hold.y;
        if(!hold.drag&&Math.hypot(dx,dy)<5)return;
        hold.drag=true;hover='';
        yaw=hold.yaw-dx*280/canvas.clientWidth;
        tilt=clamp(hold.tilt+dy*145/canvas.clientHeight,10,89);
        canvas.style.cursor='grabbing';drawSoon();
      }else{
        const k=pick(e);
        if(k!==hover){hover=k;drawSoon();}
        canvas.title=labels[k]||'Потяни, чтобы осмотреть плеер';canvas.style.cursor=k?'pointer':'grab';
      }
    });
    listen('pointerup',e=>{
      if(!hold||!e.isPrimary)return;
      const click=!hold.drag;
      hold=null;canvas.style.cursor='grab';
      if(click){const k=pick(e);if(k)onAction(k);}
    });
    listen('lostpointercapture',()=>{hold=null;});
    listen('pointerleave',()=>{hover='';drawSoon();});
    listen('webglcontextlost',failed);
    const observer=new ResizeObserver(resize);observer.observe(canvas);
    const motion=new MutationObserver(drawSoon);
    motion.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    reduce.addEventListener('change',drawSoon,{signal:abort.signal});
    center();resize();
    return {center,update,focus(tape,keys){
      tapeFocus=tape;keyFocus=keys;drawSoon();
    },destroy(){
      if(dead)return;dead=true;abort.abort();observer.disconnect();motion.disconnect();cancelAnimationFrame(frame);
      scene.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose();});
      marks.forEach(mark=>mark.material.map.dispose());
      for(const tex of [...maps,texture,shade.material.map])tex.dispose();
      keyLight.shadow.dispose();scene.environment.dispose();
      renderer.dispose();renderer.forceContextLoss();
    }};
  };
})();
