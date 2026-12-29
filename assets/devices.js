(() => {
  'use strict';
  // Модели s_pda. Координаты в миллиметрах, экран 540 × 960.
  const cases = [
    ['Графитовый литой','#626770'],['Модульный красный','#9e4034'],
    ['Ударостойкий','#696d4c'],['Со стальной заплатой','#6e5346'],
    ['Серебристый со скобой','#aaa9a1'],['Охристый терминал','#d0933d'],
    ['Открытая рама','#363f47'],['Ремонтный радиотерминал','#3f5149'],
    ['Песочный связной','#bea17a'],['Серый с округлым хватом','#7f898f'],
    ['Гравированный сплав','#565b65'],['Ребристый цельнолитой','#6f726e']
  ];
  const themes = [
    ['Babylon','#ffbb63','#121615'],['Полевой терминал','#bee28f','#0f2015'],
    ['Тихий режим','#b6cadd','#10151e'],['Архив','#473b2c','#d5cba9'],
    ['Промышленный терминал','#ff8465','#261813'],['Ретро-ОС','#68ffae','#002f23'],
    ['Фокус','#ede9ee','#121112']
  ];
  const tau=Math.PI*2;
  const keyActions={first:'map',second:'log',third:'previousTheme',home:'home',fourth:'nextTheme',fifth:'home',sixth:'power'};
  const panelKeys={power:'sixth',home:'home',map:'first',log:'second'};
  // Конфигурация звуков и загрузки из s_pda. Управление камерой беззвучно.
  const bootMs=5000;
  const sounds={
    hardware:'assets/audio/pda/clickbutton.ogg',
    tap:'assets/audio/pda/tap.ogg',
    boot:'assets/audio/pda/boot.ogg',
    ready:'assets/audio/pda/startup.ogg'
  };
  const n2=n=>String(n).padStart(2,'0');
  const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
  const codes=['S-01','GT-11','RM-12','OD-13','ST-14','AG-15','TR-16','EX-17','RX-18','SD-19','GR-20','AL-21','RC-22'];
  const cache=new Map(),pendingFiles=new Map();
  // Сайт запрашивает только выбранную модель. В автономном HTML все пакеты уже зарегистрированы.
  window.VMPdaAsset=(id,data)=>cache.set(id,data);
  function asset(id,background=false){
    if(cache.has(id))return Promise.resolve(cache.get(id));
    if(pendingFiles.has(id))return pendingFiles.get(id);
    const task=new Promise((resolve,reject)=>{
      const tag=document.createElement('script');
      if(background)tag.fetchPriority='low';
      tag.src='assets/data/pda/'+n2(id)+'.js';
      tag.onload=tag.onerror=()=>{
        tag.remove();
        if(cache.has(id))resolve(cache.get(id)); else reject(Error('PDA '+id));
      };
      document.head.append(tag);
    }).finally(()=>pendingFiles.delete(id));
    pendingFiles.set(id,task);
    return task;
  }
  async function decode(T,data,screen,onTextures,gl){
    const bytes=Uint8Array.from(atob(data.mesh),c=>c.charCodeAt(0));
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const buffer=new DataView(await new Response(stream).arrayBuffer());
    onTextures();
    const loader=new T.TextureLoader();
    const images=await Promise.all(data.images.map(s=>loader.loadAsync('data:image/webp;base64,'+s)));
    for(const tex of images){
      tex.flipY=false;
      tex.wrapS=tex.wrapT=T.RepeatWrapping;
      tex.anisotropy=4;
    }
    const materials=data.materials.map(([rgb,roughness,metalness,color,mr,normal,strength],i)=>{
      if(color>=0)images[color].colorSpace=T.SRGBColorSpace;
      return new T.MeshStandardMaterial({
        color:new T.Color(...rgb),roughness,metalness,map:images[color]||null,
        normalMap:images[normal]||null,normalScale:new T.Vector2(strength,strength),
        metalnessMap:images[mr]||null,roughnessMap:images[mr]||null,
        side:T.DoubleSide,envMapIntensity:.85,
        // Отделяем совпадающие слои накладок от основы в буфере глубины.
        polygonOffset:true,polygonOffsetUnits:-i,polygonOffsetFactor:0
      });
    });
    const lcd=new T.MeshBasicMaterial({map:screen,toneMapped:false,side:T.DoubleSide});
    const body=new T.Group();
    let offset=0;
    for(const [key,material,n,count,stride,minU,uvStep] of data.parts){
      const geo=new T.BufferGeometry(),pos=new Float32Array(n*3),norm=new Int8Array(n*3);
      const uv=new Float32Array(n*2),tan=stride===17?new Int8Array(n*4):null;
      for(let j=0;j<n;j++,offset+=stride){
        for(let a=0;a<3;a++){
          pos[3*j+a]=buffer.getInt16(offset+2*a,true)*.004;
          norm[3*j+a]=buffer.getInt8(offset+6+a);
        }
        for(let a=0;a<2;a++)uv[2*j+a]=minU+buffer.getUint16(offset+9+2*a,true)*uvStep;
        if(tan)for(let a=0;a<4;a++)tan[4*j+a]=buffer.getInt8(offset+13+a);
      }
      const index=new Uint16Array(count);
      for(let j=0;j<count;j++,offset+=2)index[j]=buffer.getUint16(offset,true);
      geo.setIndex(new T.BufferAttribute(index,1));
      geo.setAttribute('position',new T.BufferAttribute(pos,3));
      geo.setAttribute('normal',new T.BufferAttribute(norm,3,true));
      if(tan)geo.setAttribute('tangent',new T.BufferAttribute(tan,4,true));
      if(key==='display'){
        geo.computeBoundingBox();
        const {min,max}=geo.boundingBox;
        for(let j=0;j<n;j++){
          uv[2*j]=(pos[3*j]-min.x)/(max.x-min.x);
          uv[2*j+1]=(pos[3*j+1]-min.y)/(max.y-min.y);
        }
      }
      geo.setAttribute('uv',new T.BufferAttribute(uv,2));
      const part=new T.Mesh(geo,key==='display'?lcd:materials[material]);
      part.name=key;
      if(key!=='PDA'){
        part.position.z=.04;
        part.material.polygonOffset=true;
        part.material.polygonOffsetUnits=-22;
      }
      body.add(part);
    }
    const bounds=new T.Box3().setFromObject(body),center=bounds.getCenter(new T.Vector3());
    for(const part of body.children)part.position.sub(center);
    body.scale.setScalar(1/(bounds.max.y-bounds.min.y));
    // Обмеряем детали один раз в прямом виде. Корпуса имеют разные габариты.
    body.updateMatrixWorld(true);
    function measure(name) {
      const area=new T.Box3().setFromObject(body.getObjectByName(name));
      return {point:area.getCenter(new T.Vector3()),size:area.getSize(new T.Vector3())};
    }
    const display=measure('display'), home=measure('home');
    let glass;
    if(gl&&window.vmOpticalGlass){
      const lcdPart=body.getObjectByName('display');
      glass=new T.Mesh(lcdPart.geometry,window.vmOpticalGlass(T));
      glass.position.copy(lcdPart.position);glass.position.z+=.57;
      glass.raycast=()=>{};glass.renderOrder=5;glass.name='cover';
      body.add(glass);
    }
    return {body,display,home,back:body.clone(),dispose(){
      for(const part of body.children)if(part!==glass)part.geometry.dispose();
      glass?.material.dispose();
      for(const item of [...images,...materials,lcd])item.dispose();
    }};
  }

  // Растеризация для устройств без WebGL. Используем те же буферы, UV и матрицы,
  // поэтому выбор кнопок лучом совпадает с видимым положением корпуса.
  function softwareRenderer(canvas,T){
    const pen=canvas.getContext('2d');
    const textures=new WeakMap(),view=new T.Matrix4(),matrix=new T.Matrix4(),normal=new T.Matrix3();
    let pixels,depth,vertices=new Float32Array(0);
    const scratch=document.createElement('canvas'),read=scratch.getContext('2d',{willReadFrequently:true});
    function texture(map){
      if(!map)return null;
      let sample=textures.get(map);
      if(sample?.version===map.version)return sample;
      const image=map.image,w=image.width,h=image.height;
      if(map.isCanvasTexture){
        sample=image.getContext('2d').getImageData(0,0,w,h);
      }else{
        scratch.width=w;scratch.height=h;
        read.drawImage(image,0,0);
        sample=read.getImageData(0,0,w,h);
      }
      sample.version=map.version;
      textures.set(map,sample);
      return sample;
    }
    function draw(mesh){
      if(!mesh.isMesh)return;
      const {geometry:g,material:m}=mesh;
      const {position,uv,normal:n}=g.attributes;
      const tri=g.index.array,P=position.array,N=n.array,V=uv.array;
      const w=canvas.width,h=canvas.height,buf=pixels.data;
      const mat=matrix.multiplyMatrices(view,mesh.matrixWorld).elements;
      const rot=normal.setFromMatrix4(mesh.matrixWorld).elements;
      const inv=1/Math.hypot(rot[0],rot[1],rot[2])/(n.normalized?127:1);
      const tex=texture(m.map),tw=tex?.width,th=tex?.height;
      const lit=!m.isMeshBasicMaterial,flip=m.map?.flipY;
      const bias=(m.polygonOffsetUnits||0)*.000001;
      const rgb=m.color;
      if(vertices.length<position.count*4)vertices=new Float32Array(position.count*4);
      const out=vertices;
      for(let i=0,j=0;i<P.length;i+=3,j+=4){
        const x=P[i],y=P[i+1],z=P[i+2];
        out[j]=(mat[0]*x+mat[4]*y+mat[8]*z+mat[12]+1)*w*.5-.5;
        out[j+1]=(1-mat[1]*x-mat[5]*y-mat[9]*z-mat[13])*h*.5-.5;
        out[j+2]=mat[2]*x+mat[6]*y+mat[10]*z+mat[14]+bias;
        const nx=N[i]*inv,ny=N[i+1]*inv,nz=N[i+2]*inv;
        const a=rot[0]*nx+rot[3]*ny+rot[6]*nz,b=rot[1]*nx+rot[4]*ny+rot[7]*nz,c=rot[2]*nx+rot[5]*ny+rot[8]*nz;
        const key=Math.max(0,-.47*a+.62*b+.63*c),rim=Math.max(0,.76*a+.56*b-.34*c);
        out[j+3]=lit ? .55+.68*key+.56*rim+.25*Math.max(0,c):1;
      }
      for(let i=0;i<tri.length;i+=3){
        const a=tri[i]*4,b=tri[i+1]*4,c=tri[i+2]*4;
        const x=out[a],y=out[a+1],bx=out[b],by=out[b+1],cx=out[c],cy=out[c+1];
        const area=(bx-x)*(cy-y)-(cx-x)*(by-y);
        if(Math.abs(area)<.0001)continue;
        const x0=Math.max(0,Math.ceil(Math.min(x,bx,cx))),x1=Math.min(w-1,Math.floor(Math.max(x,bx,cx)));
        const y0=Math.max(0,Math.ceil(Math.min(y,by,cy))),y1=Math.min(h-1,Math.floor(Math.max(y,by,cy)));
        const dx=(cy-y)/area,dy=(x-cx)/area,ex=(y-by)/area,ey=(bx-x)/area;
        for(let row=y0;row<=y1;row++){
          let s=(x0-x)*dx+(row-y)*dy,t=(x0-x)*ex+(row-y)*ey;
          for(let col=x0,j=row*w+x0;col<=x1;col++,j++,s+=dx,t+=ex){
            const r=1-s-t;
            if(r<-.00001||s<-.00001||t<-.00001)continue;
            const z=r*out[a+2]+s*out[b+2]+t*out[c+2];
            if(z>=depth[j])continue;
            depth[j]=z;
            const k=r*out[a+3]+s*out[b+3]+t*out[c+3];
            let red=255,green=255,blue=255;
            if(tex){
              const u=r*V[a/2]+s*V[b/2]+t*V[c/2],v=r*V[a/2+1]+s*V[b/2+1]+t*V[c/2+1];
              const px=Math.floor((u-Math.floor(u))*tw),py=Math.floor((v-Math.floor(v))*th);
              const p=4*((flip?th-1-py:py)*tw+px);
              red=tex.data[p];green=tex.data[p+1];blue=tex.data[p+2];
            }
            buf[j*4]=red*rgb.r*k;buf[j*4+1]=green*rgb.g*k;buf[j*4+2]=blue*rgb.b*k;buf[j*4+3]=255;
          }
        }
      }
    }
    return {
      setSize(w,h){
        const ratio=Math.min(1,Math.sqrt(550000/(w*h)));
        w=Math.max(1,Math.round(w*ratio));h=Math.max(1,Math.round(h*ratio));
        if(pixels&&canvas.width===w&&canvas.height===h)return;
        canvas.width=w;canvas.height=h;
        pixels=pen.createImageData(w,h);depth=new Float32Array(w*h);
      },
      clear(){pen.clearRect(0,0,canvas.width,canvas.height);},
      render(scene,camera){
        if(!pixels)this.setSize(canvas.width,canvas.height);
        pixels.data.fill(0);depth.fill(Infinity);
        camera.updateMatrixWorld();scene.updateMatrixWorld();
        view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        scene.traverseVisible(draw);
        pen.putImageData(pixels,0,0);
      },
      dispose(){pixels=null;depth=null;vertices=null;scratch.width=scratch.height=1;},
      forceContextLoss(){}
    };
  }

  function studio(canvas,panel,schedule){
    const T=window.THREE;
    const context=T&&(canvas.getContext('webgl2',{alpha:true,antialias:true})||canvas.getContext('webgl',{alpha:true,antialias:true}));
    if(!T)return null;
    const renderer=context ? new T.WebGLRenderer({canvas,context,alpha:true,antialias:true}) : softwareRenderer(canvas,T);
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,8);
    const root=new T.Group();
    scene.add(root);
    camera.position.z=3;
    const ray=new T.Raycaster(),pointer=new T.Vector2();
    const screen=new T.CanvasTexture(panel);
    screen.colorSpace=T.SRGBColorSpace;
    screen.anisotropy=4;
    // Отражения студийных рассеивателей на металле, стекле и резине.
    const softbox=document.createElement('canvas');
    softbox.width=1024;softbox.height=512;
    const c=softbox.getContext('2d');
    const horizon=c.createLinearGradient(0,0,0,512);
    ['#c5ceda','#353d45','#1b1918','#676461'].forEach((col,i)=>horizon.addColorStop(i/3,col));
    c.fillStyle=horizon;c.fillRect(0,0,1024,512);
    c.fillStyle='#fff9ea';c.fillRect(510,95,125,155);
    c.fillStyle='#eef7ff';c.fillRect(50,85,110,220);c.fillRect(827,95,41,270);
    const env=new T.CanvasTexture(softbox);
    env.mapping=T.EquirectangularReflectionMapping;
    env.colorSpace=T.SRGBColorSpace;
    scene.environment=env;
    const lamp=(color,power,x,y,z)=>{
      const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l);return l;
    };
    scene.add(new T.HemisphereLight(0xe3edff,0xd7b89c,.74));
    const keyLight=lamp(0xffeed9,2.4,-3,4,4);
    lamp(0xc3deff,1.3,4,1,2);
    lamp(0xdce9ff,3.8,1,3,-4);
    lamp(0xffdcb4,1.1,-3,0,-2);
    const glow=new T.PointLight(0xffad5e,0,.112);
    if(context){
      scene.add(glow);
      renderer.shadowMap.enabled=true;
      renderer.shadowMap.type=T.PCFSoftShadowMap;
      keyLight.castShadow=true;
      keyLight.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?512:1024);
      keyLight.shadow.normalBias=.00045;
      Object.assign(keyLight.shadow.camera,{left:-.82,right:.82,top:.82,bottom:-.82,near:4,far:9});
      keyLight.shadow.camera.updateProjectionMatrix();
    }
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const keys=new Map();
    let current=null,dead=false,generation=0,cleanupB;
    function setupKeys(){
      // У сменных корпусов под колпачком home есть вторая деталь — неподвижный обод.
      for(const [index,part] of current.body.children.entries()){
        if(!keyActions[part.name])continue;
        const bounds=part.geometry.boundingBox;
        const old=keys.get(part.name);
        if(old&&old.center.z>bounds.max.z)continue;
        const center=bounds.getCenter(new T.Vector3());
        center.z=bounds.max.z;
        keys.set(part.name,{part,back:current.back.children[index],center,z:part.position.z,
          material:part.material,color:part.material.color.clone(),
          travel:Math.min(.62,(bounds.max.z-bounds.min.z)*.65),depth:0,held:false,until:0,time:0});
      }
      for(const {part,back} of keys.values())part.castShadow=back.castShadow=true;
      for(const copy of [current.body,current.back]){
        for(const part of copy.children)part.receiveShadow=!part.castShadow&&part.name!=='display';
      }
    }
    function press(name){
      const key=keys.get(name);
      if(!key)return;
      const now=performance.now();
      key.time=now;key.held=true;key.until=now+95;schedule();
    }
    function release(){
      for(const key of keys.values())if(key.held){key.held=false;schedule()}
    }
    function updateKeys(){
      const now=performance.now();
      const instant=reduce.matches||!context||document.documentElement.classList.contains('paused');
      glow.intensity=0;
      let pressure=0;
      for(const k of keys.values()){
        const target=k.held||now<k.until?1:0;
        if(!target&&!k.depth)continue;
        const dt=Math.max(.001,(now-k.time)*.001);k.time=now;
        k.depth=instant?target:target+(k.depth-target)*Math.exp(-dt*(target?46:27));
        if(Math.abs(target-k.depth)<.003)k.depth=target;
        k.back.position.z=k.part.position.z=k.z-k.depth*k.travel;
        pressure=Math.max(pressure,k.depth);
        k.material.color.copy(k.color).multiplyScalar(1-.38*k.depth);
        if(k.depth>0){
          glow.position.copy(k.center);glow.position.z+=4;
          const cap=current.back.visible&&Math.cos(current.body.rotation.y)<0?k.back:k.part;
          cap.localToWorld(glow.position);
          glow.intensity=k.depth*.00022;
        }
        if(k.depth!==target||(!k.held&&target))schedule();
      }
      if(!instant&&pressure){
        current.body.rotation.x+=pressure*.017;
        current.body.rotation.z-=pressure*.006;
        current.back.rotation.x-=pressure*.017;
      }
    }
    function clear(){
      if(!current)return;
      cleanupB?.();cleanupB=null;keys.clear();
      root.remove(current.body,current.back);
      current.dispose();current=null;
    }
    return {
      press,release,
      async select(i,progress){
        const seq=++generation;
        clear();
        renderer.clear();
        try{
          const source=await asset(i);
          if(dead||generation!==seq)return false;
          progress('геометрия');
          const item=await decode(T,source,screen,()=>{
            if(!dead && generation===seq)progress('текстуры');
          },context);
          if(dead||generation!==seq){item.dispose();return false;}
          current=item;
          root.add(item.body,item.back);
          setupKeys();
          return true;
        }catch(e){if(!dead&&generation===seq)throw e;return false;}
      },
      hit(x,y,down=false){
        if(!current)return;
        ray.setFromCamera(pointer.set(2*x-1,1-2*y),camera);
        const hit=ray.intersectObjects([current.body,...(current.back.visible?[current.back]:[])],true)[0];
        if(!hit)return;
        const key=hit.object.name;
        if(key==='display')return touch(hit.uv.x,1-hit.uv.y);
        if(down)press(key);
        return keyActions[key];
      },
      draw(st,changed){
        if(!current)return;
        const w=canvas.clientWidth,h=canvas.clientHeight;
        if(!w||!h)return;
        const maxRatio=Math.min(2,Math.max(1.5,window.devicePixelRatio||1));
        const ratio=window.vmStudio?.resolution(canvas,2)??maxRatio;
        const width=Math.round(w*ratio),height=Math.round(h*ratio);
        if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
        const {screenFocus:s=0,keyFocus:k=0}=st, amount=s+k;
        const dual=st.dual,aspect=w/h,yaw=st.angle*Math.PI/180,tilt=st.pitch*Math.PI/180;
        const {display,home}=current;
        const lcdSpan=1.075*Math.max(display.size.y,display.size.x/aspect);
        const keySpan=Math.max(.31,.41/aspect);
        const span=Math.max(dual?1.19:1.13,(dual?1.53:.82)/aspect)*(1-amount)
          +s*lcdSpan+k*keySpan;
        const offset=dual ? .385*(1-amount):0;
        canvas.parentNode.style.setProperty('--shift',offset*h/span+'px');
        camera.top=span/2;camera.bottom=-span/2;
        camera.right=span*aspect/2;camera.left=-camera.right;
        current.body.position.x=-offset;
        current.body.rotation.set(tilt*(1-amount),yaw*(1-amount),0,'YXZ');
        current.back.position.x=.385+amount*Math.max(.75,aspect*span*.65);
        current.back.rotation.set(-tilt,Math.PI+yaw,0,'YXZ');
        current.back.visible=dual && amount<.97;
        camera.position.set(0,0,3);
        if(amount) {
          camera.position.x=s*display.point.x+k*home.point.x;
          camera.position.y=s*display.point.y+k*(home.point.y+.1*keySpan);
          // Наконечник выноски попадает на клавишу и правую кромку дисплея.
          const pin=canvas.parentNode.querySelector('.detail-pin');
          if(pin) {
            pin.style.left=Math.min(w-32,w/2+35+s*display.size.x*h/(span*2))+'px';
            pin.style.top=h*(.33*s+.60*k)-50+'px';
          }
        }
        camera.updateProjectionMatrix();
        if(changed)screen.needsUpdate=true;
        updateKeys();
        if(context){
          window.vmRenderModel(renderer,scene,camera,schedule,current);
          if(!cleanupB&&window.vollmondInspect){
            cleanupB=window.vollmondInspect({T,root,renderer,camera,redraw:schedule,host:canvas.parentNode,kind:'device'})||(()=>{});
          }
        }
        else renderer.render(scene,camera);
      },
      dispose(){
        dead=true;generation++;clear();
        keyLight.shadow.dispose();screen.dispose();env.dispose();renderer.dispose();renderer.forceContextLoss();
      }
    };
  }
  const touch=(x,y)=>y>.87?['home','map','log'][Math.min(2,Math.floor(3*x))]:y>.18?'map':null;
  // Демонстрационные данные без привязки к игровому серверу.
  function display(panel,st){
    const c=panel.getContext('2d'),[name,fg,bg]=themes[st.theme];
    const ink=st.theme===3?'#201c16':'#e0e5df';
    const fill=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    const print=(s,x,y,px,col=ink,align='left')=>{
      c.font=px+'px Terminus, monospace';c.textAlign=align;c.textBaseline='middle';
      c.fillStyle=col;c.fillText(s,x,y,482);
    };
    const stroke=(color,width,draw)=>{
      c.beginPath();draw();c.lineWidth=width;c.strokeStyle=color;c.stroke();
    };
    const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill();};
    fill(0,0,540,960,st.power?bg:'#131619');
    if(!st.power)return;
    const time=new Date();
    print(n2(time.getHours())+':'+n2(time.getMinutes()),28,43,35);
    for(let i=0;i<4;i++)fill(379+12*i,52-i*6,7,6+i*6,fg);
    fill(450,31,53,27,ink);fill(453,34,47,21,bg);fill(456,37,35,15,fg);fill(504,38,5,13,ink);
    fill(24,78,492,2,fg+'66');
    if(st.boot){
      const frac=limit(1-(st.boot-performance.now())/bootMs,0,1);
      print('BABYLON',270,405,85,fg,'center');
      print('ЗАПУСК  '+Math.round(frac*100)+'%',270,523,34,ink,'center');
      fill(40,575,460,7,fg+'33');fill(40,575,460*frac,7,fg);
      return;
    }
    print(['ПОЛЕВОЙ КПК','КАРТА','ЖУРНАЛ'][st.page],25,135,58,fg);
    if(st.page===2){
      print('СЕКТОР  07',30,229,32);
      ['Проверить приёмник','Найти лагерь','Дойти до ангара'].forEach((label,i)=>{
        const y=328+i*136;
        fill(27,y-45,486,2,fg+'5e');
        print(i<2?'[x]':'[ ]',27,y+13,42,fg);
        print(label,114,y+13,41);
      });
      print('ВЫПОЛНЕНО  2 / 3',30,757,36,fg);
    }else{
      const bottom=st.page===1?814:592;
      c.save();c.beginPath();c.rect(0,191,540,bottom-191);c.clip();
      fill(0,191,540,635,fg+'10');
      // Горизонтали, координатная сетка, русло и дорога.
      for(const [x,y,a,b] of [[152,288,146,209],[464,699,210,165],[83,720,124,150],[516,223,137,156]]){
        for(let i=1;i<=13;i++)stroke(fg+(i%4?'34':'65'),i%4?1.7:2.7,()=>{
          for(let j=0;j<=140;j++){
            const phase=tau*j/140;
            const r=i/13*(1+.085*Math.cos(phase*4+y)+.04*Math.sin(phase*7+i*.22)+.12*Math.sin(3*phase+x));
            c.lineTo(x+a*r*Math.cos(phase),y+b*r*Math.sin(phase));
          }
        });
      }
      for(let i=0;i<9;i++){
        fill(23+i*76,190,1,640,ink+'37');fill(0,191+i*76,540,1,ink+'37');
      }
      stroke('#528398',21,()=>{
        c.moveTo(464,140);c.bezierCurveTo(271,356,522,272,354,462);c.bezierCurveTo(265,564,332,703,115,850);
      });
      const road=()=>{
        c.moveTo(-20,608);c.bezierCurveTo(110,422,161,556,289,400);c.lineTo(363,386);c.lineTo(564,292);
      };
      stroke(bg,13,road);stroke(ink+'bb',6,road);
      fill(315,244,181,57,bg+'ef');print('АНГАР',405,274,40,ink,'center');
      c.setLineDash([12,10]);
      stroke(fg,5,()=>{c.moveTo(166,498);c.lineTo(252,421);c.lineTo(404,366);});
      c.setLineDash([]);
      dot(405,366,24,bg);dot(405,366,18,fg);dot(405,366,10,bg);
      dot(165,500,40,fg+'46');dot(165,500,24,bg);dot(165,500,15,fg);
      fill(23,211,95,48,bg);print('07-Б',70,237,32,fg,'center');
      c.restore();
      if(st.page===0){
        print('Дойти до ангара',28,663,53);
        print(name.toUpperCase(),29,750,31,fg);
      }
    }
    fill(0,834,540,2,fg+'66');
    ['Домой','Карта','Журнал'].forEach((label,i)=>{
      if(st.page===i)fill(i*180,835,180,120,fg);
      print(label,i*180+90,890,41,i===st.page?bg:ink,'center');
    });
    const gloss=c.createLinearGradient(0,0,540,960);
    gloss.addColorStop(0,'#e1f3ff23');gloss.addColorStop(.42,'#e1f3ff05');gloss.addColorStop(1,'#00000012');
    fill(0,0,540,960,gloss);
  }
  const views=new Map();
  // Общий пакет данных для предзагрузки и просмотра. Декодируем при открытии.
  window.vmWarmPda=(shells,index)=>asset(shells?(index??views.get('shells')?.shell??0)+1:0,true);
  let mounted;
  // Тот же корпус и экран в общей сцене, без второго холста WebGL и обработчиков КПК.
  window.vmPdaModel=async T=>{
    const st={power:true,page:0,theme:0,...(mounted?.st||views.get('pda')),boot:0};
    const id=mounted?.shells?st.shell+1:0;
    const source=await asset(id);
    const panel=document.createElement('canvas');panel.width=540;panel.height=960;
    display(panel,st);
    const screen=new T.CanvasTexture(panel);
    screen.colorSpace=T.SRGBColorSpace;screen.anisotropy=4;
    try{
      const item=await decode(T,source,screen,()=>{},true);
      item.body.userData.example=id?'shells':'pda';
      return item.body;
    }catch(error){screen.dispose();throw error}
  };
  window.mountDevice=(container,id,mediaTail,inspectModel,loadAsset,loadingSketch)=>{
    const node=document.createElement('div'),shells=id==='shells';
    node.className='vm-device';
    const button=(key,label)=>'<button type="button" data-do="'+key+'">'+label+'</button>';
    const controls=shells?'<div class="vm-line">'+button('prev','←')+'<span class="vm-title" aria-live="polite"></span>'+button('next','→')+'</div>'+
      '<div class="vm-shells">'+cases.map(([name,col],i)=>'<button type="button" data-do="'+i+'" style="--sample:'+col+'" title="'+name+'" aria-label="'+name+'">'+n2(i+1)+'</button>').join('')+'</div>':
      '<div class="vm-actions">'+button('power','Питание')+button('home','Домой')+button('map','Карта')+button('log','Журнал')+'</div>';
    node.innerHTML='<div class="vm-stage"><canvas tabindex="0" role="img"></canvas><div class="vm-tag"></div><div class="vm-msg" role="status"></div></div>'+
      '<div class="vm-console">'+controls+'<div class="vm-line"><label class="vm-angle">Поворот<input aria-label="Поворот устройства" type="range" min="-180" max="180"></label>'+
      (!shells?'<select class="vm-theme" aria-label="Тема КПК">'+themes.map(([name],i)=>'<option value="'+i+'">'+name+'</option>').join('')+'</select>':'')+
      button('dual','Обе стороны')+button('reset','Прямо')+'</div></div>';
    container.replaceChildren(node);
    const $=q=>node.querySelector(q),btn=k=>$('[data-do="'+k+'"]');
    const canvas=$('canvas'),angle=$('.vm-angle input'),theme=$('.vm-theme'),status=$('.vm-msg'),tag=$('.vm-tag');
    const panel=document.createElement('canvas');panel.width=540;panel.height=960;
    const hint='Потяни, чтобы повернуть';
    const st={power:true,boot:0,page:shells?1:0,shell:0,theme:0,angle:-21,pitch:7,dual:node.clientWidth>455,...views.get(id)};
    mounted={st,shells};
    let world=null,killed=false,frame=0,lastScreen='',drag=null,timer,signalTimer;
    // Светодиод отклика работает и без звука. Новое касание продлевает импульс.
    function signal(){
      clearTimeout(signalTimer);
      tag.classList.add('vm-blink');
      signalTimer=setTimeout(()=>tag.classList.remove('vm-blink'),140);
    }
    const voices=new Map();
    function sound(key){
      if(killed||document.hidden||typeof Audio==='undefined')return;
      mediaTail?.stop();
      const fx=voices.get(key)||new Audio(sounds[key]);
      voices.set(key,fx);fx.volume=.45;fx.currentTime=0;
      fx.play().catch(()=>{});
    }
    function silence(){for(const fx of voices.values())fx.pause();}
    function onVisibility(){if(document.hidden){world?.release();silence()}else update();}
    document.addEventListener('visibilitychange',onVisibility);
    window.addEventListener('pagehide',silence);
    if(shells){
      btn('prev').setAttribute('aria-label','Предыдущий корпус');
      btn('next').setAttribute('aria-label','Следующий корпус');
    }
    canvas.title=hint;
    const allowFrame=window.vmQuality?.gate(canvas,false)??(()=>true);
    function draw(now){
      frame=0;
      if(killed)return;
      if(!allowFrame(now)){schedule();return}
      if(st.boot&&performance.now()>=st.boot){
        st.boot=0;sound('ready');signal();update();
      }
      const signature=[st.page,st.power,st.theme,Math.floor(Date.now()/60000),st.boot?Math.floor(performance.now()/55):0].join('/');
      const changed=signature!==lastScreen;
      if(changed){
        display(panel,st);
        lastScreen=signature;
      }
      if(world)world.draw(st,changed);
      if(st.boot)timer=setTimeout(schedule,55);
    }
    function schedule(){
      clearTimeout(timer);
      if(!killed&&!frame)frame=requestAnimationFrame(draw);
    }
    function update(){
      if(killed)return;
      const name=shells?cases[st.shell][0]:'КПК',code=codes[shells?st.shell+1:0];
      tag.textContent=code;
      tag.classList.toggle('vm-on',st.power);
      canvas.setAttribute('aria-label',name+'. '+(!st.power?'Выключен. ':st.boot?'Загрузка. ':['Главная. ','Карта. ','Журнал. '][st.page])+hint);
      angle.value=Math.round(st.angle);
      btn('dual').setAttribute('aria-pressed',String(st.dual));
      node.classList.toggle('vm-single',!st.dual);
      if(shells){
        $('.vm-title').textContent=code+' · '+name;
        cases.forEach((v,i)=>btn(i).setAttribute('aria-pressed',String(i===st.shell)));
      }else{
        btn('power').setAttribute('aria-pressed',String(st.power));
        btn('power').textContent=st.power?'Выкл.':'Вкл.';
        btn('power').setAttribute('aria-label',st.power?'Выключить КПК':'Включить КПК');
        ['home','map','log'].forEach((k,i)=>{
          btn(k).setAttribute('aria-pressed',String(st.power&&!st.boot&&st.page===i));
          btn(k).disabled=!!st.boot||(!st.power&&k!=='home');
        });
        theme.value=st.theme;
      }
      schedule();
    }
    async function load(){
      const which=shells?st.shell+1:0;
      const label=document.createElement('span'),meter=document.createElement('progress');
      label.textContent='Загрузка '+codes[which]+'…';
      meter.className='vm-progress';
      meter.setAttribute('aria-label','Загрузка модели КПК');
      status.replaceChildren(loadingSketch('devices'),label,meter);
      status.setAttribute('aria-busy','true');
      try{
        if(await world.select(which,stage=>{
          label.textContent='Сборка '+codes[which]+' · '+stage;
        })){
          status.removeAttribute('aria-busy');
          status.textContent='';
          signal();schedule();
        }
      }catch{
        status.removeAttribute('aria-busy');
        status.textContent='Не удалось открыть '+codes[which]+'. ';
        status.insertAdjacentHTML('beforeend',button('retry','Повторить'));
      }
    }
    function action(k){
      if(!k||killed)return;
      if(k==='reset'||k==='dual') inspection?.reset();
      if(k==='reset'){st.angle=0;st.pitch=0;}
      else if(k==='dual')st.dual=!st.dual;
      else if(k==='retry')return load();
      else if(k==='power'||(k==='home'&&!st.power)){
        silence();sound('hardware');
        st.power=!st.power;st.page=0;
        st.boot=st.power?performance.now()+bootMs:0;
        if(st.power)sound('boot');
      }else if(['home','map','log'].includes(k)){
        if(st.boot||!st.power)return;
        sound(k==='home'?'hardware':'tap');
        st.page=['home','map','log'].indexOf(k);
      }else if(k==='previousTheme'||k==='nextTheme'){
        if(!st.power||st.boot)return;
        st.theme=(st.theme+themes.length+(k==='nextTheme'?1:-1))%themes.length;
        sound('hardware');
      }else if(shells){
        sound('tap');
        st.shell=k==='prev'?(st.shell+11)%12:k==='next'?(st.shell+1)%12:Number(k);
        load();
      }
      if(k!=='reset'&&k!=='dual')signal();
      update();
    }
    const panelKey=e=>panelKeys[e.target.closest('[data-do]')?.dataset.do];
    const releaseKeys=()=>world?.release();
    const events=new AbortController();
    node.addEventListener('pointerdown',e=>{
      if(e.button===0&&e.isPrimary&&!e.target.closest(':disabled'))world?.press(panelKey(e));
    });
    node.addEventListener('keydown',e=>{
      if(!e.repeat&&[' ','Enter'].includes(e.key))world?.press(panelKey(e));
    });
    for(const ev of ['pointerup','pointercancel','keyup','blur'])window.addEventListener(ev,releaseKeys,{signal:events.signal});
    node.addEventListener('click',e=>action(e.target.closest('[data-do]')?.dataset.do));
    angle.addEventListener('input',()=>{inspection?.reset();st.angle=+angle.value;update();});
    theme?.addEventListener('change',()=>{
      st.theme=Number(theme.value);
      if(!st.power)action('power');else {sound('tap');signal();update();}
    });
    const wrapped=v=>((v+180)%360+360)%360-180;
    const hints={home:'Домой',map:'Карта',log:'Журнал',previousTheme:'Предыдущая тема',nextTheme:'Следующая тема'};
    function hitAt(x,y,down=false){
      const r=(world?canvas:panel).getBoundingClientRect();
      const u=(x-r.left)/r.width,v=(y-r.top)/r.height;
      return world?world.hit(u,v,down):touch(u,v);
    }
    canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      drag={x:e.clientX,y:e.clientY,a:st.angle,p:st.pitch,moved:false,key:hitAt(e.clientX,e.clientY,true)};
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<5)return;
      if(!drag.moved){releaseKeys();inspection?.reset()}
      drag.moved=true;
      st.angle=wrapped(drag.a+dx*260/canvas.clientWidth);
      st.pitch=limit(drag.p-dy*140/canvas.clientWidth,-65,65);
      update();
    });
    canvas.addEventListener('pointerup',e=>{
      if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
      if(!drag.moved)action(drag.key);
      drag=null;
    });
    canvas.addEventListener('lostpointercapture',()=>{drag=null;releaseKeys()});
    canvas.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;
      e.preventDefault();
      if(e.key==='Home')return action('reset');
      inspection?.reset();
      if(['ArrowLeft','ArrowRight'].includes(e.key))st.angle=wrapped(st.angle+(e.key==='ArrowRight'?10:-10));
      else st.pitch=limit(st.pitch+(e.key==='ArrowUp'?10:-10),-65,65);
      update();
    });
    try{if(window.DecompressionStream)world=studio(canvas,panel,schedule);}catch{}
    if(world)load();
    else{
      status.textContent='Не удалось запустить 3D. Доступен экран КПК.';
      // Сообщение не должно закрывать интерактивный экран запасного режима.
      $('.vm-stage').after(status);
      canvas.replaceWith(panel);panel.className='vm-flat';
      panel.addEventListener('click',e=>action(hitAt(e.clientX,e.clientY)));
      $('.vm-angle').parentElement.hidden=true;
      if(shells)$('.vm-console').hidden=true;
    }
    const view=world?canvas:panel;
    view.hitHint=(x,y)=>{
      if(killed||drag)return;
      const key=hitAt(x,y);
      if(key==='power'||(key==='home'&&!st.power))return st.power?'Выключить':'Включить';
      if(st.power&&!st.boot)return hints[key];
    };
    const inspection=inspectModel?.($('.vm-stage'),[
      ['Дисплей','На экране КПК работают карта и журнал. Нажми на вкладку внизу дисплея.'],
      [world?'Клавиши':'Меню',world?'Центральная клавиша возвращает на главный экран.':'Нижняя строка экрана переключает страницы.']
    ],(s,k)=>{
      st.screenFocus=s;st.keyFocus=k;
      // Три плана камеры. Размытие максимально в середине перехода и
      // исчезает на каждом из трёх конечных ракурсов, включая быстрый сброс.
      const defocus=limit(4*(s*k+(s+k)*(1-s-k)),0,1);
      view.style.filter=defocus>.03?'blur('+(defocus*.95).toFixed(2)+'px)':'';
      if(!world){
        panel.style.transform='translateY('+(-77*k)+'%) scale('+(1+.55*s+1.25*k)+')';
        const pin=$('.detail-pin');
        if(pin)pin.style.top='calc('+(34+34*k)+'% - 50px)';
      }
      schedule();
    });
    const size=new ResizeObserver(schedule);
    size.observe(node);
    window.addEventListener('vm-quality',schedule,{signal:events.signal});
    const clock=setInterval(schedule,30000);
    update();
    return ()=>{
      const {page,shell,theme,angle,pitch,dual}=st;
      views.set(id,{page,shell,theme,angle,pitch,dual});
      if(mounted?.st===st)mounted=null;
      events.abort();inspection?.dispose();
      killed=true;
      delete view.hitHint;
      cancelAnimationFrame(frame);clearTimeout(timer);clearTimeout(signalTimer);clearInterval(clock);size.disconnect();
      document.removeEventListener('visibilitychange',onVisibility);
      window.removeEventListener('pagehide',silence);
      if(mediaTail)mediaTail.leave(null,voices.values());
      else silence();
      voices.clear();world?.dispose();node.remove();
    };
  };
})();
