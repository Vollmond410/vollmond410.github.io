(() => {
  'use strict';
  const PI = Math.PI, TAU = 2*PI;
  const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));
  const deltaAngle = a => Math.atan2(Math.sin(a),Math.cos(a));
  const tracks = {
    start:'assets/audio/mech/mechstarta.ogg', stop:'assets/audio/mech/mechstopa.ogg',
    motor:'assets/audio/mech/fx_reactor.ogg', servo:'assets/audio/mech/fx_servo.ogg',
    a:'assets/audio/mech/mechstepa.ogg', b:'assets/audio/mech/mechstepb.ogg', c:'assets/audio/mech/mechstepc.ogg'
  };
  const photos = {kain:'assets/img/kain.webp', dread:'assets/img/dread-prototype.webp?v=2'};
  const icon = path => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
  const arrow = icon('M4 12h16m-7-7 7 7-7 7');
  const speaker = icon('M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8m3-11q7 7 0 14');
  const silent = icon('M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6');
  const square = icon('M12 2 21 7v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10');
  const point = icon('M4 12h16M12 4v16');
  const up = icon('M12 20V4m-7 7 7-7 7 7');
  const ui = `
    <canvas aria-label="Осмотр меха. Перетащи мышью или пальцем для поворота камеры."></canvas>
    <img class="mx-poster" hidden alt="">
    <div class="mx-shade"></div>
    <div class="mx-panel mx-switch" role="group" aria-label="Шасси">
      <button data-model="kain" aria-pressed="false">KAIN</button>
      <button data-model="dread" aria-pressed="true">DREAD</button>
    </div>
    <div class="mx-label"></div>
    <div class="mx-panel mx-controls">
      <button class="mx-home mx-icon" title="На старт" aria-label="Вернуться на старт">${icon('M4 4v6h6M4 10a8.3 8.3 0 1 1 1.6 7')}</button>
      <button class="mx-sound mx-icon" aria-label="Звуки меха" aria-pressed="false" title="Включить звук">${silent}</button>
    </div>
    <div class="mx-panel mx-zoom" role="group" aria-label="Масштаб">
      <button class="mx-icon" data-zoom="1" aria-label="Приблизить">${point}</button>
      <button class="mx-icon" data-zoom="-1" aria-label="Отдалить">${icon('M4 12h16')}</button>
    </div>
    <div class="mx-panel mx-data" hidden><output aria-live="off"></output><span></span><small class="mx-state"></small></div>
    <div class="mx-panel mx-cameras" hidden role="group" aria-label="Камера в движении">
      <button data-camera="chase" aria-pressed="true" title="Камера сзади · C">Сзади</button>
      <button data-camera="pilot" aria-pressed="false" title="Вид пилота · C">Пилот</button>
      <button data-camera="map" aria-pressed="false" title="Камера сверху · C">Сверху</button>
    </div>
    <div class="mx-cockpit" hidden aria-hidden="true">
      <span class="mx-bearing"></span>
      <i></i>
      <span class="mx-distance"></span>
    </div>
    <div class="mx-hint"></div>
    <div class="mx-panel mx-bottom" role="group" aria-label="Ракурс">
      <button data-pose="all" aria-pressed="true">Общий вид</button>
      <button data-pose="cab" aria-pressed="false">Кабина</button>
      <button data-pose="legs" aria-pressed="false">Ходовая</button>
    </div>
    <div class="mx-panel mx-pad" role="group" aria-label="Движение" hidden>
      <button data-key="KeyW" aria-label="Вперёд" title="Вперёд · W">${up}</button>
      <button data-key="KeyA" aria-label="Поворот влево" title="Влево · A">${icon('M20 12H4m7-7-7 7 7 7')}</button>
      <button data-key="KeyS" aria-label="Назад" title="Назад · S">${icon('M12 4v16m7-7-7 7-7-7')}</button>
      <button data-key="KeyD" aria-label="Поворот вправо" title="Вправо · D">${arrow}</button>
    </div>
    <div class="mx-panel mx-actions" hidden role="group" aria-label="Манёвры">
      <button class="mx-follow" aria-pressed="false" title="Поворачивать корпус за камерой · F">За камерой</button>
      <button class="mx-sprint" aria-pressed="false" title="Переключить спринт или удерживать Shift">Спринт</button>
      <button class="mx-jump" title="Пробел · удерживай для тяги, Q для быстрой посадки">Прыжок</button>
    </div>
    <div class="mx-drive-hint" hidden>WASD · Ход　 C · Вид　 F · За камерой　 Shift · Спринт　 Пробел · Прыжок</div>
    <div class="mx-panel mx-go"><button>Ходьба ${arrow}</button></div>
    <div class="mx-notice" role="status" hidden></div>
    <div class="mx-load" role="status"><span>Загружаю шасси</span><progress aria-label="Загрузка"></progress></div>
    <div class="mx-failure" role="status" hidden></div>`;

  // Храним виртуальный макет полигона в метрах. Статические объекты сводим в несколько групп инстансов.
  function yard(T, scene, low) {
    let seed=78409;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    function texture(w,h,draw) {
      const c=document.createElement('canvas');c.width=w;c.height=h;
      draw(c.getContext('2d'),w,h);
      const map=new T.CanvasTexture(c);
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=4;
      return map;
    }
    function grit(c,w,h,amount) {
      const pixels=c.getImageData(0,0,w,h), data=pixels.data;
      for(let i=0;i<data.length;i+=4) {
        const d=(random()+random()-1)*amount;
        data[i]+=d;data[i+1]+=d;data[i+2]+=d;
      }
      c.putImageData(pixels,0,0);
    }
    function clouds(c,w,h,color) {
      // Бесшовное на краях низкочастотное зерно.
      for(let s=5;s<200;s*=3) {
        const cloud=document.createElement('canvas');cloud.width=cloud.height=s+2;
        const g=cloud.getContext('2d');
        for(let x=0;x<s;x++)for(let y=0;y<s;y++){
          g.fillStyle=color;g.globalAlpha=random()*.25;g.fillRect(x+1,y+1,1,1);
        }
        g.drawImage(cloud,1,1,s,1,1,s+1,s,1);g.drawImage(cloud,1,s,s,1,1,0,s,1);
        g.drawImage(cloud,1,0,1,s+2,s+1,0,1,s+2);g.drawImage(cloud,s,0,1,s+2,0,0,1,s+2);
        c.drawImage(cloud,1,1,s,s,0,0,w,h);
      }
    }
    function plane(map,w,h,x,y,z,vertical=false,heading=0,unlit=false) {
      const opt={map,transparent:true,depthWrite:false};
      const mesh=new T.Mesh(new T.PlaneGeometry(w,h),unlit?new T.MeshBasicMaterial(opt):new T.MeshLambertMaterial(opt));
      mesh.rotation.set(vertical?0:-PI/2,heading,0,'YXZ');
      mesh.position.set(x,y,z);mesh.receiveShadow=!unlit;scene.add(mesh);return mesh;
    }
    const sky=texture(1024,512,(c,w,h)=>{
      const grad=c.createLinearGradient(0,50,0,h*.53);
      grad.addColorStop(0,'#2c3c4a');grad.addColorStop(.58,'#607589');
      grad.addColorStop(.87,'#a8b7b9');grad.addColorStop(1,'#eed0a6');
      c.fillStyle=grad;c.fillRect(0,0,w,h);
      clouds(c,w,h*.65,'#212b35');clouds(c,w,h*.57,'#fff7dd');
      const halo=c.createRadialGradient(w*.65,h*.44,2,w*.65,h*.44,140);
      halo.addColorStop(0,'#fffae5');halo.addColorStop(.22,'#fdecd6cd');halo.addColorStop(1,'#ffefdf00');
      c.fillStyle=halo;c.fillRect(0,0,w,h);
      c.fillStyle='#41474c';c.fillRect(0,h*.53,w,h*.5);
    });
    sky.mapping=T.EquirectangularReflectionMapping;
    scene.background=sky;
    scene.environment=sky;
    scene.fog=new T.Fog(0x9ca7a9,10,140);
    const floor=texture(1024,1024,(c,w,h)=>{
      c.fillStyle='#65676a';c.fillRect(0,0,w,h);
      for(let x=0;x<4;x++)for(let y=0;y<4;y++){
        c.fillStyle='rgba(15,18,23,'+random()*.2+')';c.fillRect(x*256,y*256,256,256);
        c.strokeStyle='#272e34';c.strokeRect(x*256+.5,y*256+.5,256,256);
        c.strokeStyle='#808084';c.strokeRect(x*256+2,y*256+2,252,252);
      }
      clouds(c,w,h,'#10151b');
      for(let i=0;i<2400;i++){
        c.fillStyle='rgba(15,20,24,'+random()*.25+')';
        c.fillRect(random()*w,random()*h,random()*7,random()*2);
      }
      for(let i=0;i<8;i++){
        let x=random()*w,y=random()*h;
        c.strokeStyle='#1f262e65';c.lineWidth=random()+.5;c.beginPath();c.moveTo(x,y);
        for(let n=0;n<28;n++)c.lineTo(x+=random()*12-4,y+=random()*14-4);
        c.stroke();
      }
      grit(c,w,h,50);
    });
    floor.wrapS=floor.wrapT=T.RepeatWrapping;floor.repeat.set(10,10);
    const ground=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({map:floor,bumpMap:floor,bumpScale:.06,roughness:.7,metalness:.16}));
    ground.rotation.x=-PI/2;ground.receiveShadow=true;scene.add(ground);
    const pad=texture(1024,1024,c=>{
      c.translate(512,512);
      c.strokeStyle='#bebdb2';c.lineWidth=4;c.beginPath();c.arc(0,0,425,0,TAU);c.stroke();
      c.setLineDash([66,16]);c.strokeStyle='#de8635';c.lineWidth=14;c.beginPath();c.arc(0,0,457,0,TAU);c.stroke();
      c.setLineDash([]);c.fillStyle='#eee6d4';
      for(let i=0;i<120;i++){c.fillRect(-1,401,2,i%5?7:16);c.rotate(PI/60)}
      for(let i=0;i<4;i++){c.fillRect(-6,330,12,100);c.fillRect(-28,336,56,4);c.rotate(PI/2)}
      c.font='bold 92px monospace';c.textAlign='center';c.fillText('03',0,315);
      c.globalCompositeOperation='destination-out';
      c.fillStyle='#0009';for(let i=0;i<40000;i++)c.fillRect(random()*1024-512,random()*1024-512,random()*5,random()*3);
    });
    plane(pad,19,19,0,.009,0);
    const facade=texture(512,256,(c,w,h)=>{
      c.fillStyle='#495259';c.fillRect(0,0,w,h);
      for(let x=0;x<w;x+=5){c.fillStyle='#232b33';c.fillRect(x,0,2,h);c.fillStyle='#6b777d';c.fillRect(x+2,0,1,h)}
      c.fillStyle='#20262e';c.fillRect(0,38,w,56);
      for(let x=4;x<w;x+=17)for(let y=42;y<=76;y+=17){
        c.fillStyle=random()>.93?'#ffcd85':random()>.5?'#414951':'#343b42';c.fillRect(x,y,15,14);
      }
      c.fillStyle='#1b2125';c.fillRect(115,106,282,150);c.fillStyle='#282f36';c.fillRect(122,112,268,146);
      c.fillStyle='#11191d';for(let y=116;y<h;y+=7)c.fillRect(122,y,267,2);
      c.fillStyle='#c1925b';c.fillRect(56,112,5,73);c.fillRect(70,112,5,73);
      c.fillStyle='#d7752b';c.fillRect(0,200,115,8);c.fillRect(396,200,116,8);
      clouds(c,w,h,'#151616');grit(c,w,h,26);
    });
    const lineMap=texture(128,128,c=>{
      c.fillStyle='#dedaca';c.fillRect(0,0,128,128);
      c.globalCompositeOperation='destination-out';c.fillStyle='#000b';
      for(let i=0;i<680;i++)c.fillRect(random()*128,random()*128,random()*3,random()*4);
    });
    const batches=[];
    function group(geometry,material) {
      const list=[];batches.push({geometry,material,list});
      return (x,y,z,sx,sy,sz,color=0xffffff,rotation=0,tilt=0)=>{
        const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,rotation,tilt,'YXZ'));
        m.scale(new T.Vector3(sx,sy,sz));m.setPosition(x,y,z);list.push([m,color]);
      };
    }
    const block=group(new T.BoxGeometry(),new T.MeshLambertMaterial());
    const tube=group(new T.CylinderGeometry(.5,.5,1,12),new T.MeshLambertMaterial());
    const paint=group(new T.BoxGeometry(),new T.MeshLambertMaterial({map:lineMap,alphaTest:.37}));
    const lamp=group(new T.BoxGeometry(),new T.MeshBasicMaterial());
    const glow=texture(64,64,c=>{
      const g=c.createRadialGradient(32,32,1,32,32,32);
      for(const [x,col] of [[0,'#fff'],[.25,'#ffffff44'],[1,'#ffffff00']])g.addColorStop(x,col);
      c.fillStyle=g;c.fillRect(0,0,64,64);
    });
    const glint=(x,y,z,color,size)=>{
      const s=new T.Sprite(new T.SpriteMaterial({map:glow,color,blending:T.AdditiveBlending,opacity:.75,depthWrite:false}));
      s.position.set(x,y,z);s.scale.setScalar(size);scene.add(s);
    };
    for(let i=-5;i<=5;i++)for(const side of [-1,1]){
      const x=side*16;
      paint(x,.004,9*i,.16,.01,6.6,0xe39c4f);
      paint(9*i,.004,x,6.6,.01,.16,0xe39c4f);
      paint(9*i,.004,side*46,7.8,.01,.38,0xc17b35);
      paint(side*46,.004,9*i,.38,.01,7.8,0xc17b35);
      if(Math.abs(i)>1)paint(side*.91,.006,i*8,2.16,.009,.29,0xc6c7bb,side*.51*Math.sign(i));
    }
    for(let k=0;k<4;k++){
      const r=PI*k/2,s=Math.sin(r),c=Math.cos(r);
      const spot=(x,z)=>[x*c+z*s,z*c-x*s];
      const put=(fn,x,y,z,w,h,d,col,theta=0)=>{
        const [px,pz]=spot(x,z);fn(px,y,pz,w,h,d,col,r,theta);
      };
      for(let i=-5;i<=5;i++){
        put(block,i*11,.51,-54,10.6,1.02,1.2,0x64645f);
        put(block,i*11,.42,-53.37,10.6,.35,.06,0x353330);
        for(let j=0;j<7;j++)put(block,i*11+j*1.5-4.5,.42,-53.31,.48,.4,.06,0xd58432,.47);
      }
      for(let i=-2;i<=2;i++){
        const x=i*27;
        if((i+k)%3){
          const h=10+random()*8,[px,pz]=spot(x,-71);
          put(block,x,h/2,-80,26,h,18,0x3e464c);
          put(block,x,h+.15,-80,27,.56,19.5,0x222932);
          put(block,x-6,h+1,-75,6,2,4,0x596168);
          plane(facade,26,h,px+s*.02,h/2,pz+c*.02,true,r,true);
          for(let j=0;j<2;j++)put(block,x-12+j*24,h/2,-70.8,.44,h,.55,0x312d2f);
          put(lamp,x,h*.6,-70.6,4,.2,.3,0xffdca1);
          const [a,b]=spot(x,-70.15);glint(a,h*.6,b,0xffcc88,5.6);
        } else {
          for(let j=0;j<2;j++){
            put(tube,x-6+j*12,6,-75,10,12,10,0x747578);
            for(let y=1;y<=12;y+=3.6)put(tube,x-6+j*12,y,-75,10.1,.19,10.1,0x232e32);
          }
        }
      }
      for(let side of [-1,1]){
        const x=side*39;
        put(tube,x,11,-56,.36,22,.36,0x252d31);
        put(block,x,21,-56,4.5,2,.5,0x242930);
        for(let l=-2;l<=2;l++)for(let h=0;h<2;h++)put(lamp,x+l*.84,20.55+h*.88,-55.65,.72,.69,.15,0xd7e9fa);
        const [a,b]=spot(x,-55.3);glint(a,21,b,0xc6e8ff,11);
      }
      for(let i=0;i<3;i++){
        const x=-45+k*8+i*8,h=30+random()*28;
        put(tube,x,h*.5,-96,3,h,3,0x434a4d);
        for(let j=0;j<3;j++)put(tube,x,h-1-j*4,-96,3.1,1.7,3.1,0x913e2e);
        put(lamp,x,h+.3,-96,.62,.6,.62,0xff5420);
        const [a,b]=spot(x,-96);glint(a,h+.6,b,0xff562f,5);
      }
      // Трубопровод и фермы над проездами.
      for(let i=0;i<2;i++){
        put(tube,0,8.5+i*1.1,-61,.85,135,.85,0x4e5154,PI/2);
        put(block,0,7-i*2.7,-61,136,.24,.31,0x252a31);
      }
      for(let x=-66;x<=66;x+=6){
        put(block,x,5.6,-61,.24,3.8,.27,0x252a31,.78);
        put(block,x+2.7,5.6,-61,.24,3.8,.27,0x252a31,-.78);
        if(x%18===0)put(block,x,3.6,-61,.6,7.2,.7,0x343b40);
      }
    }
    for(const {geometry,material,list} of batches){
      const m=new T.InstancedMesh(geometry,material,list.length);
      list.forEach(([matrix,col],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,new T.Color(col))});
      m.receiveShadow=material.map===lineMap;scene.add(m);
    }
    const sun=new T.DirectionalLight(0xffdfb8,2.4);
    sun.castShadow=true;sun.shadow.mapSize.setScalar(low?512:1024);
    Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:65});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.018;sun.shadow.bias=-.0002;
    const rim=new T.DirectionalLight(0xbbd8ff,1.7);rim.position.set(1,1,-1.7);
    scene.add(sun,sun.target,rim,new T.HemisphereLight(0xdce9ff,0xa08263,1.25));
    const blob=texture(128,128,c=>{
      const g=c.createRadialGradient(64,64,3,64,64,64);
      g.addColorStop(0,'#000e');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,128,128);
    });
    function shade(){const s=plane(blob,1,1,0,.018,0,false,0,true);s.renderOrder=2;return s}
    // Убирать только перекрывающие камеру здания. Бетон остаётся под камерой даже на широком угле.
    const clip=new T.Plane();
    scene.traverse(node=>{
      if(node.material&&node!==ground&&node.material.map!==pad&&node.material.map!==lineMap)
        node.material.clippingPlanes=[clip];
    });
    const contact=shade();
    const dustMap=texture(96,96,(ctx,w,h)=>{
      const g=ctx.createRadialGradient(48,48,1,48,48,48);
      g.addColorStop(0,'#fff9');g.addColorStop(.52,'#fff5');g.addColorStop(1,'#fff0');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      ctx.globalCompositeOperation='destination-out';
      for(let i=0;i<180;i++){
        ctx.beginPath();ctx.fillStyle='#0001';ctx.arc(random()*w,random()*h,random()*7,0,TAU);ctx.fill();
      }
    });
    const dust=new T.Group();
    scene.add(dust);
    const haze=new T.SpriteMaterial({map:dustMap,transparent:true,color:0xccbfad,depthWrite:false});
    for(let i=0;i<(low?12:20);i++)dust.add(new T.Sprite(haze));
    function landing(model,t,dread){
      dust.visible=t>0&&model.visible;
      if(!dust.visible)return;
      if(t<.25)dust.position.set(model.position.x,0,model.position.z);
      haze.opacity=.61*(1-t);
      dust.children.forEach((s,i)=>{
        const a=i*TAU/dust.children.length;
        const r=(dread?5.3:1.55)+Math.sqrt(t)*(2.2+i%3*.45);
        s.position.set(Math.sin(a)*r,.12+t*(.4+i%4*.15),Math.cos(a)*r);
        s.scale.set(2.2+2*t,.8+1.35*t,1);
      });
    }
    return {sun,shade,contact,sky,clip,glow,landing};
  }

  // Шаг, спринт, поворот и баллистика по s_mech. Полигон ограничен разметкой.
  // Режим камеры задаёт азимут в мире, в классическом режиме вращается весь экипаж.
  function drive(unit,model,play) {
    const dread=unit==='dread', pos=model.position;
    const max=dread?18:15, accel=max/(dread?4:3), brake=1.5*accel;
    const jumpSpeed=dread?18:23, gravity=dread?18:15;
    const approach=(x,y,n)=>x+clamp(y-x,-n,n);
    let forward=0,side=0,vertical=0,turn=0,range=0;
    let prep=0,flying=0,settle=0,slam=false;
    const state={};
    function rest(){
      vertical=forward=side=turn=prep=flying=settle=pos.y=0;
      slam=false;
    }
    function reset(){
      rest();range=0;pos.set(0,0,0);model.rotation.y=0;
    }
    function jump(){
      if(prep||flying||settle>.15)return;
      prep=.14;play('servo',.26);
    }
    function land(){
      if(flying){slam=true;vertical=Math.min(vertical,-jumpSpeed)}
    }
    function update(dt,input){
      const {follow,strafe,thrust,run}=input;
      const yawRate=(follow?(dread?85:105):(dread?25:30))*PI/180;
      const error=deltaAngle(input.angle);
      const stopTurn=yawRate/(dread?.72:.56);
      const limit=Math.min(yawRate,Math.sqrt(2*stopTurn*Math.abs(error)));
      const want=follow?(Math.abs(error)<.035?0:clamp(error*3,-limit,limit)):strafe*yawRate;
      const angular=turn*want<0||Math.abs(turn)>Math.abs(want)?stopTurn:yawRate/(dread?1.04:.8);
      turn=approach(turn,want,dt*angular);
      let rotation=turn*dt;
      if(follow&&rotation*error>=0&&Math.abs(rotation)>=Math.abs(error)){
        rotation=error;turn=0;
      }
      const yaw=model.rotation.y+=rotation;
      const left=follow?strafe:0;
      const rate=(run?max:5)/Math.max(1,Math.hypot(input.forward,left));
      const df=input.forward*rate-forward,ds=left*rate-side;
      const gain=df*forward+ds*side<0?brake:accel;
      const factor=Math.min(1,gain*dt*(flying?.56:1)/(Math.hypot(df,ds)||1));
      forward+=df*factor;side+=ds*factor;
      const vx=Math.sin(yaw)*forward+Math.cos(yaw)*side;
      const vz=Math.cos(yaw)*forward-Math.sin(yaw)*side;
      const x=pos.x+vx*dt,z=pos.z+vz*dt;
      const dx=clamp(x,-44,44)-pos.x,dz=clamp(z,-44,44)-pos.z;
      pos.x+=dx;pos.z+=dz;
      const edge=Math.abs(pos.x-x)>.00001||Math.abs(pos.z-z)>.00001;
      if(edge){
        // Упираясь в ограждение, шасси может скользить вдоль него, но не копит скорость.
        forward=(Math.sin(yaw)*dx+Math.cos(yaw)*dz)/dt;
        side=(Math.cos(yaw)*dx-Math.sin(yaw)*dz)/dt;
      }
      const distance=Math.hypot(dx,dz);
      range+=distance;
      let landed=false;
      settle=Math.max(0,settle-dt);
      if(prep>0){
        prep=Math.max(0,prep-dt);
        if(!prep){vertical=jumpSpeed;play('a',.24)}
      }
      const jets=!slam&&thrust&&flying>(dread?.26:.22)&&flying<.88;
      if(vertical!==0||flying>0){
        flying+=dt;
        const g=gravity*(jets?.18:1);
        pos.y+=vertical*dt-.5*g*dt*dt;
        vertical-=g*dt;
        if(pos.y<=0){
          pos.y=vertical=flying=0;settle=.36;landed=true;
          play('c',slam?.52:.4);slam=false;
        }
      }
      const compression=prep?.22*Math.sin(PI*prep/.14):settle?.32*Math.sin(PI*Math.pow(1-settle/.36,.56)):0;
      return Object.assign(state,{speed:distance/dt,range,edge,turn,yaw,yawRate,forward,side,rotation,
        prep,flightTime:flying,air:pos.y>0,altitude:pos.y,jets,slam,landed,compression,settle,run,
        aligning:follow&&Math.abs(error)>.035});
    }
    return {reset,rest,update,jump,land};
  }

  // На шаге точка опоры зафиксирована на земле, углы звеньев считаются по положению стопы.
  function rig(T, unit, machine, yard, play) {
    const dread=unit==='dread', {model,body}=machine, startBody=body.position.clone();
    const V=()=>new T.Vector3(), Q=()=>new T.Quaternion(), up=V().set(0,1,0);
    model.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(model), size=box.getSize(V()), centre=box.getCenter(V());
    const legs=machine.legs.map(({hip,knee,foot},i)=>{
      const home=foot.getWorldPosition(V()), old=knee.position.clone(), tip=foot.position.clone();
      const direction=old.clone().normalize(), lower=tip.clone().normalize();
      const shade=yard.shade();
      shade.scale.set(dread?1.8:2.4,dread?1.8:3.3,1);
      return {hip,knee,foot,home,phase:[0,1,1,0,0,1][i],anchor:home.clone(),toe:home.clone(),next:home.clone(),
        heading:0,endHeading:0,angle:0,step:1,shade,
        a:old.length(),b:tip.length(),direction,lower};
    });
    // Ускорители и пыль нужны только в сцене с рендерером.
    const plumes=[];
    if(yard.glow){
      for(const side of [-1,1]){
        const flame=new T.Sprite(new T.SpriteMaterial({
          map:yard.glow,color:0xffae63,blending:T.AdditiveBlending,depthWrite:false
        }));
        flame.position.set(side*(dread?1.52:.59),dread?-1.31:-.86,dread?-4.32:-.97);
        flame.visible=false;
        body.add(flame);plumes.push(flame);
      }
    }
    let nextGroup=0,clock=0,duration=.5,index=0,motion=0;
    const goal=V(),dir=V(),normal=V(),bend=V(),toeRot=Q(),inverse=Q();
    const pos=model.position;
    function positionFoot(leg) {
      const {hip,knee,foot,a,b}=leg;
      hip.parent.worldToLocal(goal.copy(leg.toe));
      dir.subVectors(goal,hip.position);
      const reach=clamp(dir.length(),Math.abs(a-b)+.0001,a+b-.0001);
      dir.normalize();
      normal.set(0,dread?1:0,dread?0:1);
      normal.addScaledVector(dir,-normal.dot(dir)).normalize();
      const x=(a*a-b*b+reach*reach)/(2*reach);
      bend.copy(dir).multiplyScalar(x).addScaledVector(normal,Math.sqrt(Math.max(0,a*a-x*x)));
      dir.multiplyScalar(reach).sub(bend).normalize();
      hip.quaternion.setFromUnitVectors(leg.direction,bend.normalize());
      dir.applyQuaternion(inverse.copy(hip.quaternion).invert());
      knee.quaternion.setFromUnitVectors(leg.lower,dir);
      knee.getWorldQuaternion(inverse);
      foot.quaternion.copy(inverse.invert()).multiply(toeRot.setFromAxisAngle(up,leg.angle));
      leg.shade.position.x=leg.toe.x;leg.shade.position.z=leg.toe.z;
      leg.shade.rotation.order='YXZ';leg.shade.rotation.y=leg.angle;
      leg.shade.material.opacity=clamp(.85-(leg.toe.y-leg.home.y),0,.85);
    }
    const motor=drive(unit,model,play);
    function stand() {
      clock=motion=nextGroup=index=0;
      for(const leg of legs){
        leg.toe.copy(leg.home).applyAxisAngle(up,model.rotation.y).add(pos);
        leg.step=1;leg.angle=model.rotation.y;leg.flying=false;
      }
    }
    function reset(){motor.reset();stand()}
    function rest(){motor.rest();stand()}
    function update(dt,input) {
      const state=motor.update(dt,input);
      const {speed,side,forward,yaw,yawRate,turn,air,landed,compression,settle}=state;
      for(const flame of plumes){
        flame.visible=air&&!state.slam&&(state.jets||state.flightTime<.26);
        if(flame.visible){
          const power=Math.min(1,state.altitude*.72);
          flame.scale.set(1.95*power,5.75*power,1);
          flame.material.opacity=power;
        }
      }
      const rate=Math.max(Math.abs(turn/yawRate),speed/5);
      motion+=(Math.min(rate,1)-motion)*(1-Math.exp(-dt*9));
      if(motion<.002)motion=0;
      const active=rate>.001;
      clock-=dt;
      if(landed)stand();
      if(clock<=0&&!air) {
        const outdated=leg=>leg.toe.distanceTo(goal.copy(leg.home).applyAxisAngle(up,yaw).add(pos))>.012||Math.abs(leg.angle-yaw)>.012;
        if(active||legs.some(outdated)){
          // Длина шага ограничена вылетом внешней опоры на повороте.
          const outerSpeed=speed+Math.abs(turn)*(dread?6:1.3);
          duration=active?clamp((dread?1.87:1.76)/outerSpeed,.08,dread?.39:.43):.28;
          if(!active&&!legs.some(l=>l.phase===nextGroup&&outdated(l)))nextGroup=1-nextGroup;
          for(const leg of legs)if(leg.phase===nextGroup){
            leg.anchor.copy(leg.toe);leg.heading=leg.angle;
            leg.step=0;
          }
          nextGroup=1-nextGroup;clock=duration;
        }
      }
      const phase=1-clamp(clock/duration,0,1);
      const footfall=Math.cos(phase*TAU),sign=nextGroup===0?1:-1;
      const blend=air?0:motion;
      body.position.copy(startBody);
      body.position.y-=blend*((dread?.08:.13)+footfall*.07)+compression;
      body.position.x+=sign*Math.sin(phase*PI)*blend*(dread?.04:.13);
      body.rotation.x=forward*.005+.014*footfall*blend;
      body.rotation.z=-Math.sin(phase*PI)*sign*blend*(dread?.017:.04)-side*.004;
      for(const [i,arm] of (machine.arms||[]).entries()){
        if(arm.shoulder)arm.shoulder.rotation.x=(i===0?1:-1)*sign*Math.cos(phase*PI)*.069*blend;
      }
      body.updateWorldMatrix(true,false);
      let strike=false,moving=false;
      for(const leg of legs) {
        if(air){
          if(!leg.flying){
            leg.anchor.copy(leg.toe).sub(pos).applyAxisAngle(up,-yaw);
            leg.anchor.y=leg.home.y;
            leg.flying=true;
          }
          const tuck=clamp(pos.y/2.5,0,1);
          leg.toe.copy(leg.home);
          leg.toe.x-=leg.hip.position.x*.15*tuck;
          leg.toe.z-=dread?(leg.home.z-leg.hip.position.z)*.22*tuck:.28*tuck;
          leg.toe.y+=tuck*(dread?.28:.52);
          leg.toe.lerp(leg.anchor,1-clamp(state.flightTime*6,0,1));
          leg.toe.applyAxisAngle(up,yaw).add(pos);
          leg.angle=yaw;leg.step=1;
        }else if(leg.step<1){
          leg.step=Math.min(1,leg.step+dt/(duration*.93));
          const t=leg.step,s=t*t*(3-2*t);
          const prediction=duration*(1.46-t),futureYaw=yaw+turn*prediction;
          const sine=Math.sin((futureYaw+yaw)/2),cosine=Math.cos((futureYaw+yaw)/2);
          leg.next.copy(leg.home).applyAxisAngle(up,futureYaw);
          leg.next.x+=clamp(pos.x+(sine*forward+cosine*side)*prediction,-44,44);
          leg.next.z+=clamp(pos.z+(cosine*forward-sine*side)*prediction,-44,44);
          leg.endHeading=futureYaw;
          leg.toe.lerpVectors(leg.anchor,leg.next,s);
          const height=clamp(leg.anchor.distanceTo(leg.next)*.23,.09,dread?.75:.85);
          leg.toe.y+=height*16*t*t*(1-t)*(1-t);
          leg.angle=leg.heading+(leg.endHeading-leg.heading)*s;
          if(t===1)strike=true;
          moving=true;
        }
        positionFoot(leg);
      }
      if(strike&&!settle)play(['a','b','c'][index++%3],.29);
      yard.contact.scale.set(dread?12:6,dread?13:5,1);
      yard.contact.position.x=pos.x;yard.contact.position.z=pos.z;
      yard.contact.material.opacity=(dread?.56:.71)/(1+pos.y*.8);
      yard.sun.target.position.set(pos.x,pos.y*.5,pos.z);
      yard.sun.position.set(pos.x-12,19+pos.y*.5,pos.z+13);
      state.active=!!(moving||active||motion||state.prep||air||settle||state.aligning);
      return state;
    }
    const show=visible=>{model.visible=visible;for(const leg of legs)leg.shade.visible=visible};
    return {model,box,size,centre,reset,rest,update,show,jump:motor.jump,land:motor.land,syncDrives:machine.syncDrives};
  }

  window.mountMech = function(host,id,mediaTail,inspectModel,loadAsset,loadingSketch) {
    const T=window.THREE;
    const root=document.createElement('section');root.className='mx03';root.setAttribute('aria-label','Осмотр и ходьба меха');
    root.innerHTML=ui;
    host.replaceChildren(root);
    const find=q=>root.querySelector(q), all=q=>[...root.querySelectorAll(q)];
    const canvas=find('canvas'), progress=find('.mx-load'), poster=find('.mx-poster');
    progress.prepend(loadingSketch('systems'));
    const followButton=find('.mx-follow'),sprintButton=find('.mx-sprint'),jumpButton=find('.mx-jump');
    let follow=false,sprint=false,jumpFinger=null;
    const abort=new AbortController();
    const on=(obj,name,fn,opts={})=>obj.addEventListener(name,fn,{...opts,signal:abort.signal});
    const sounds={}, models={},keys=new Set(),holds=new Map(),pointers=new Map();
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const touch=matchMedia('(pointer:coarse)').matches;
    let renderer,scene,camera,world,current,dead=false,sound=false,loading=false;
    let unit='dread',walk=false,pose='all',width=0,height=0,baseZoom=1,view='chase',lens=1,baseFov=42;
    let fallback=false,frame=0,last=0,sequence=0,tip=0,resize;
    function play(name,volume=.2) {
      if(!sound||dead||document.hidden)return;
      const a=sounds[name]||(sounds[name]=new Audio(tracks[name]));
      a.volume=volume;
      if(name==='motor')a.loop=true;
      else a.currentTime=0;
      a.play().catch(()=>{});
    }
    function stopAudio(){for(const a of Object.values(sounds))a.pause()}
    function unkey(){
      keys.clear();holds.clear();pointers.clear();jumpFinger=null;
      for(const b of all('[data-key]'))b.classList.remove('on');
    }
    const message=find('.mx-notice');
    function inform(text,ms=2000){
      clearTimeout(tip);message.hidden=false;message.textContent=text;
      tip=setTimeout(()=>{message.hidden=true},ms);
    }
    function showFallback(missing=false) {
      loading=false;
      fallback=true;unkey();stopAudio();
      poster.src=photos[unit];poster.alt='Проекция '+unit.toUpperCase();poster.hidden=false;
      for(const el of all('canvas,.mx-panel:not(.mx-switch),.mx-hint,.mx-drive-hint,.mx-load,.mx-notice,.mx-cockpit'))el.hidden=true;
      const label=find('.mx-failure');label.hidden=false;
      label.textContent=missing?'Не удалось загрузить модель. Нажми '+unit.toUpperCase()+' ещё раз, чтобы повторить.':'Статический вид. Для осмотра и ходьбы нужен WebGL.';
    }
    function dispose(group){
      const bag=new Set();
      group?.traverse(object=>{
        if(object.isInstancedMesh)bag.add(object);
        if(object.geometry)bag.add(object.geometry);
        if(object.shadow)bag.add(object.shadow);
        if(object.material)for(const m of [].concat(object.material)){
          bag.add(m);
          for(const v of Object.values(m))if(v?.isTexture)bag.add(v);
        }
      });
      bag.forEach(res=>res.dispose());
    }
    function cleanup(){
      if(dead)return;dead=true;
      abort.abort();resize?.disconnect();clearTimeout(tip);
      unkey();
      if(mediaTail)mediaTail.leave(sounds.motor,Object.values(sounds).filter(a=>a!==sounds.motor));
      else{
        stopAudio();
        for(const a of Object.values(sounds)){a.removeAttribute('src');a.load()}
      }
      if(frame)cancelAnimationFrame(frame);
      dispose(scene);world?.sky.dispose();renderer?.dispose();renderer?.forceContextLoss();
      root.remove();
    }
    async function load(unitName){
      unit=unitName;
      const token=++sequence;
      for(const b of all('[data-model]'))b.setAttribute('aria-pressed',String(b.dataset.model===unit));
      find('.mx-label').textContent=unit==='dread'?'DREAD HEXAPOD  /  6 ОПОР':'KAIN  /  2 ОПОРЫ';
      if(!world||renderer.getContext().isContextLost())return showFallback();
      unkey();stopAudio();message.hidden=true;
      loading=true;progress.hidden=false;
      progress.querySelector('span').textContent='Загрузка шасси '+unit.toUpperCase()+'…';
      try{
        // На сайте тяжёлый пакет нужен только при выборе KAIN. Автономный HTML уже содержит обе модели.
        if(unitName==='kain'&&!window.VMMechAssets?.kain&&loadAsset)await loadAsset('mech-kain.js');
        if(dead||token!==sequence)return;
        if(!models[unitName]){
          progress.querySelector('span').textContent='Сборка шасси '+unit.toUpperCase()+'…';
          const machine=await window.VMMechAssets[unitName](T);
          if(dead||token!==sequence){dispose(machine.model);return}
          scene.add(machine.model);
          models[unitName]=rig(T,unitName,machine,world,play);
          models[unitName].show(false);
        }
        current?.show(false);current=models[unitName];current.show(true);
        canvas.hidden=false;poster.hidden=true;progress.hidden=true;find('.mx-failure').hidden=true;
        for(const el of all('.mx-controls,.mx-zoom,.mx-go'))el.hidden=false;
        fallback=false;loading=false;
        reset();
        play('servo');
      }catch(error){if(token===sequence&&!dead){console.error(error);showFallback(true)}}
    }
    for(const b of all('[data-model]'))on(b,'click',()=>{if(b.dataset.model!==unit||fallback)load(b.dataset.model)});
    if(!T||(!canvas.getContext('webgl2',{alpha:false,antialias:true})&&!canvas.getContext('webgl',{alpha:false,antialias:true}))){
      load(unit);return cleanup;
    }
    const desired={yaw:0,pitch:0,radius:0,y:0,x:0,z:0}, eyes={...desired};
    let aim,followTime=0;
    function request(){
      if(!frame&&!dead&&!document.hidden&&!fallback&&!loading)frame=requestAnimationFrame(tick);
    }
    function setupLens() {
      camera.fov=view==='pilot'?clamp(baseFov*1.52,68,85)*lens:baseFov;
      camera.updateProjectionMatrix();
    }
    function zoom(factor){
      if(!current)return;
      if(view==='pilot'){
        lens=clamp(lens*factor,.48,1.14);setupLens();
      }else desired.radius=clamp(desired.radius*factor,unit==='dread'?3.45:2.1,baseZoom*1.8);
      request();
    }
    const legYaw=1.88;
    function fit(){
      const {size,centre}=current;
      const dread=unit==='dread';
      const span=Math.max(size.x,size.z),aspect=width/height;
      const tangent=Math.tan(baseFov*PI/360);
      baseZoom=Math.max(dread?span*.41+size.y*.34:size.y*.72,span/(aspect*1.58))/tangent+span*.27;
      Object.assign(desired,{x:centre.x,y:centre.y,z:centre.z,yaw:dread?.68:-.64,pitch:dread?.37:.16,radius:baseZoom});
      if(walk)Object.assign(desired,{yaw:PI,pitch:view==='pilot'?.14:view==='map'?1.48:.31,radius:baseZoom*(view==='map'?1.50:1.14)});
      else if(pose==='cab')Object.assign(desired,dread
        ? {yaw:-.51,pitch:.34,y:size.y*.676,z:.72,radius:baseZoom*.45}
        : {yaw:-.3,pitch:.11,y:size.y*.71,z:.54,radius:baseZoom*.54});
      else if(pose==='legs')Object.assign(desired,dread
        ? {yaw:legYaw,pitch:.19,y:1.76,radius:baseZoom*.318}
        : {yaw:.94,pitch:.17,y:size.y*.24,radius:baseZoom*.7});
      for(const b of all('[data-pose]'))b.setAttribute('aria-pressed',String(pose===b.dataset.pose));
      request();
    }
    function setCamera(mode) {
      const cut=mode==='pilot'||view==='pilot';
      const bearing=desired.yaw;
      view=mode;lens=1;followTime=0;
      find('.mx-cockpit').hidden=mode!=='pilot';
      current.show(mode!=='pilot');world.contact.visible=mode!=='pilot';
      for(const b of all('[data-camera]'))b.setAttribute('aria-pressed',String(b.dataset.camera===mode));
      setupLens();fit();
      if(walk&&follow)desired.yaw=bearing;
      if(cut)Object.assign(eyes,desired);
    }
    function changeMode(value) {
      walk=value;pose='all';unkey();followTime=0;
      if(!walk)current.rest();
      sprint=false;jumpButton.textContent='Прыжок';
      sprintButton.setAttribute('aria-pressed','false');
      jumpButton.classList.remove('on');
      message.hidden=true;desired.yaw=PI;
      root.classList.toggle('is-walking',walk);
      for(const el of all('.mx-pad,.mx-data,.mx-drive-hint,.mx-cameras,.mx-actions'))el.hidden=!walk;
      find('.mx-bottom').hidden=find('.mx-hint').hidden=walk;
      find('.mx-hint').textContent=touch?'Поворот пальцем · Масштаб двумя пальцами':'Мышь · Поворот     Колесо · Масштаб';
      find('.mx-go button').innerHTML=walk?square+' Осмотр':'Ходьба '+arrow;
      setCamera('chase');
    }
    function reset(){
      if(!current||loading||fallback)return;
      current.reset();message.hidden=true;
      find('.mx-data output').textContent='0,0 км/ч';
      find('.mx-data span').textContent='Путь 0 м';
      find('.mx-state').textContent='Стоянка';
      changeMode(false);Object.assign(eyes,desired);request();
    }
    function tick(now){
      frame=0;if(!current||loading||dead||fallback||document.hidden)return;
      // Короткие подшаги не дают опорам проскочить касание на слабом GPU.
      const dt=clamp((now-last)*.001,.001,.085);last=now;
      const pressed=k=>keys.has(k)||[...holds.values()].includes(k);
      const forward=walk?(+pressed('KeyW')-pressed('KeyS')):0;
      const strafe=walk?(+pressed('KeyA')-pressed('KeyD')):0;
      const run=walk&&(sprint||pressed('ShiftLeft')||pressed('ShiftRight'));
      const thrust=walk&&(pressed('Space')||jumpFinger!==null);
      const guided=walk&&follow;
      const input={forward,strafe,follow:guided,angle:desired.yaw-PI,run,thrust};
      const count=Math.ceil(dt*90);
      let state;
      for(let i=0;i<count;i++){
        state=current.update(dt/count,input);
        if(guided){
          // Вращение шасси не тянет за собой направление взгляда.
          input.angle-=state.rotation;
          eyes.yaw-=state.rotation;
          desired.yaw-=state.rotation;
        }
      }
      current.syncDrives?.();
      const {speed,range,active,edge,air,altitude}=state;
      const {model}=current;
      if(walk){
        if(!guided&&!pointers.size&&now>followTime&&(strafe||forward))desired.yaw+=deltaAngle(PI-desired.yaw)*(1-Math.exp(-dt*3.1));
        find('.mx-data output').textContent=(speed*3.6).toFixed(1).replace('.',',')+' км/ч';
        find('.mx-data span').textContent='Путь '+Math.floor(range)+' м';
        const pace=speed>.02?(run?'Спринт':'Ход'):Math.abs(state.turn)>.01?'Поворот':'Стоянка';
        const stage=state.slam?'Снижение':state.jets?'Тяга':air?'Полёт':state.prep?'Прыжок':state.settle?'Посадка':pace;
        find('.mx-state').textContent=stage+(air?' '+altitude.toFixed(1).replace('.',',')+' м':'');
        if(sprintButton.getAttribute('aria-pressed')!==String(run))sprintButton.setAttribute('aria-pressed',String(run));
        jumpButton.classList.toggle('on',air||!!state.prep);
        const caption=air?'Посадка':'Прыжок';
        if(jumpButton.textContent!==caption)jumpButton.textContent=caption;
        if(sounds.motor&&!sounds.motor.paused){
          sounds.motor.playbackRate=.92+Math.min(.55,speed/32)+(state.jets?.16:0);
          sounds.motor.volume=state.jets?.19:.095;
        }
        if(edge&&message.hidden)inform('Край полигона',1200);
      }
      // При обходе крупным планом ведём цель по периметру опор.
      // Фиксированная точка на одной ноге уводит камеру внутрь корпуса.
      if(unit==='dread'&&!walk&&pose==='legs'){
        const a=desired.yaw-legYaw, c=Math.cos(a),s=Math.sin(a);
        desired.x=3.64*c+4.64*s;
        desired.z=current.centre.z+4.64*c-3.64*s;
      }
      let shift=0;
      for(const key of Object.keys(eyes)){
        const d=key==='yaw'?deltaAngle(desired[key]-eyes[key]):desired[key]-eyes[key];
        const move=reduced.matches||Math.abs(d)<.00025?d:d*(1-Math.exp(-dt*10.4));
        eyes[key]+=move;shift+=Math.abs(d-move);
      }
      const rise=air&&!reduced.matches&&view==='chase'?Math.min(.43,altitude*.04):0;
      world.landing(model,walk&&!reduced.matches&&state.settle>0?1-state.settle/.36:0,unit==='dread');
      const pitch=Math.min(1.51,eyes.pitch+rise),yaw=eyes.yaw+model.rotation.y;
      aim.set(eyes.x,eyes.y,eyes.z).applyQuaternion(model.quaternion).add(model.position);
      if(view==='pilot'){
        camera.position.set(0,current.size.y*.76,unit==='kain'?1.1:1.65).applyQuaternion(model.quaternion).add(model.position);
        aim.set(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)).add(camera.position);
        const bearing=(Math.round(-model.rotation.y*180/PI)%360+360)%360;
        const toPad=Math.hypot(model.position.x,model.position.z);
        find('.mx-bearing').textContent='КУРС  '+String(bearing).padStart(3,'0')+'°';
        find('.mx-distance').textContent='ДО ПЛОЩАДКИ  '+toPad.toFixed(1).replace('.',',')+' м';
      }else{
        camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(eyes.radius).add(aim);
        camera.position.y=Math.max(.35,camera.position.y);
      }
      // На дальних ракурсах отсечь проходящие перед камерой стены и опоры.
      const radius=camera.position.distanceTo(aim);
      world.clip.normal.subVectors(aim,camera.position).normalize();
      world.clip.constant=(unit==='dread'?10.5:5.5)-world.clip.normal.dot(aim);
      scene.fog.near=radius+1;scene.fog.far=radius+126;
      camera.lookAt(aim);
      window.vmRenderModel(renderer,scene,camera,request,current);
      if(shift||active||forward||strafe)request();
    }
    function measure(){
      width=Math.max(1,root.clientWidth);height=Math.max(1,root.clientHeight);
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,Math.sqrt(2350000/(width*height))));
      renderer.setSize(width,height,false);
      camera.aspect=width/height;
      baseFov=2*Math.atan(Math.tan(21*PI/180)*clamp(1.05/camera.aspect,1,2.22))*180/PI;
      setupLens();
      if(current){
        const {yaw,pitch}=desired;
        fit();
        if(walk)Object.assign(desired,{yaw,pitch});
      }
    }
    try {
      renderer=new T.WebGLRenderer({canvas,antialias:true});
      renderer.localClippingEnabled=true;
      renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
      renderer.outputColorSpace=T.SRGBColorSpace;
      scene=new T.Scene();camera=new T.PerspectiveCamera(42,1,.08,320);aim=new T.Vector3();
      world=yard(T,scene,touch);
      resize=new ResizeObserver(measure);resize.observe(root);measure();
    }catch(error){console.error(error);showFallback();return cleanup}
    on(canvas,'webglcontextlost',e=>{e.preventDefault();showFallback()});
    on(canvas,'webglcontextrestored',()=>load(unit));
    on(find('.mx-go button'),'click',()=>{
      if(!current||loading)return;
      changeMode(!walk);
      if(walk){play('start',.26);play('motor',.095)}
      else{stopAudio();play('stop',.2)}
    });
    on(find('.mx-home'),'click',()=>{stopAudio();reset()});
    const speakerButton=find('.mx-sound');
    on(speakerButton,'click',()=>{
      sound=!sound;
      speakerButton.setAttribute('aria-pressed',String(sound));speakerButton.innerHTML=sound?speaker:silent;
      speakerButton.title=sound?'Выключить звук':'Включить звук';
      if(sound){play('servo');if(walk)play('motor',.095)}else stopAudio();
    });
    for(const b of all('[data-pose]'))on(b,'click',()=>{if(!current||loading)return;pose=b.dataset.pose;fit()});
    for(const b of all('[data-camera]'))on(b,'click',()=>{if(walk&&!loading&&!fallback)setCamera(b.dataset.camera)});
    for(const b of all('[data-zoom]'))on(b,'click',()=>zoom(Math.pow(.8,+b.dataset.zoom)));
    const pinch=()=>{const [a,b]=pointers.values();return Math.max(12,Math.hypot(a.x-b.x,a.y-b.y))};
    const pointer=e=>({x:e.clientX,y:e.clientY});
    on(canvas,'pointerdown',e=>{
      if(e.button!==0||!current||loading)return;
      canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,pointer(e));
    });
    on(canvas,'pointermove',e=>{
      const prev=pointers.get(e.pointerId);
      if(!prev)return;
      const before=pointers.size===2?pinch():0;
      pointers.set(e.pointerId,pointer(e));followTime=performance.now()+1400;
      if(before)zoom(before/pinch());
      else if(pointers.size===1){
        desired.yaw-=(e.clientX-prev.x)*TAU/Math.max(500,width);
        const sign=view==='pilot'?-1:1;
        desired.pitch=clamp(desired.pitch+sign*(e.clientY-prev.y)*PI/Math.max(450,height),-.57,1.49);
        if(view==='pilot'&&!follow)desired.yaw=clamp(desired.yaw,PI-1.42,PI+1.42);
        request();
      }
    });
    on(canvas,'lostpointercapture',e=>pointers.delete(e.pointerId));
    on(canvas,'wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*.0011,-.35,.35)))},{passive:false});
    const direction={ArrowUp:'KeyW',ArrowLeft:'KeyA',ArrowDown:'KeyS',ArrowRight:'KeyD'};
    function controls(){
      for(const b of all('[data-key]'))b.classList.toggle('on',keys.has(b.dataset.key)||[...holds.values()].includes(b.dataset.key));
      request();
    }
    function toggleFollow(){
      follow=!follow;
      followButton.setAttribute('aria-pressed',String(follow));
      for(const b of all('[data-key="KeyA"],[data-key="KeyD"]')){
        const left=b.dataset.key==='KeyA';
        const text=(follow?'Шаг':'Поворот')+(left?' влево':' вправо');
        b.title=text+(left?' · A':' · D');
        b.setAttribute('aria-label',text);
      }
      inform(follow?'За камерой · A и D двигают вбок':'Классика · A и D поворачивают',2200);
      play('servo',.15);request();
    }
    on(followButton,'click',toggleFollow);
    on(sprintButton,'click',()=>{sprint=!sprint;request()});
    // После клика мышью пробел должен управлять прыжком. При навигации Tab
    // пробел и Enter продолжают работать как активация выбранной кнопки.
    on(root,'click',e=>{
      if(e.detail&&e.target.closest('button'))e.target.closest('button').blur();
    });
    function jumpOrLand(){
      if(current.model.position.y>0)current.land();
      else current.jump();
      request();
    }
    on(jumpButton,'pointerdown',e=>{
      if(!walk||loading||e.button!==0||jumpFinger!==null)return;
      jumpButton.setPointerCapture(e.pointerId);
      jumpFinger=e.pointerId;jumpOrLand();
    });
    const releaseJump=e=>{if(e.pointerId===jumpFinger){jumpFinger=null;request()}};
    for(const name of ['pointerup','pointercancel','lostpointercapture'])on(jumpButton,name,releaseJump);
    on(jumpButton,'contextmenu',e=>e.preventDefault());
    on(jumpButton,'click',e=>{if(!e.detail&&walk&&!loading)jumpOrLand()});
    on(window,'keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||!walk||loading||fallback)return;
      if(e.code==='Escape'){e.preventDefault();stopAudio();changeMode(false);return}
      if(e.code==='KeyC'&&!e.repeat){setCamera({chase:'pilot',pilot:'map',map:'chase'}[view]);return}
      if(e.code==='KeyF'&&!e.repeat){toggleFollow();return}
      if(e.code==='KeyQ'&&!e.repeat){current.land();request();return}
      const code=direction[e.code]||e.code;
      if(code==='Space'){
        if(e.target.closest?.('button')&&e.target.matches(':focus-visible'))return;
        e.preventDefault();
        if(!e.repeat&&!keys.has(code)){keys.add(code);current.jump();request()}
        return;
      }
      if(['KeyW','KeyS','KeyA','KeyD','ShiftLeft','ShiftRight'].includes(code)){
        e.preventDefault();keys.add(code);controls();
      }
    });
    on(window,'keyup',e=>{if(keys.delete(direction[e.code]||e.code))controls()});
    for(const b of all('[data-key]')){
      on(b,'pointerdown',e=>{
        if(!walk||e.button!==0)return;
        b.setPointerCapture(e.pointerId);holds.set(e.pointerId,b.dataset.key);controls();
      });
      const release=e=>{if(holds.delete(e.pointerId))controls()};
      for(const name of ['pointerup','pointercancel','lostpointercapture'])on(b,name,release);
      on(b,'contextmenu',e=>e.preventDefault());
      on(b,'keydown',e=>{if(['Space','Enter'].includes(e.code)){e.preventDefault();keys.add(b.dataset.key);controls()}});
      for(const name of ['keyup','blur'])on(b,name,()=>{keys.delete(b.dataset.key);controls()});
    }
    on(window,'blur',unkey);
    on(document,'visibilitychange',()=>{
      if(document.hidden){unkey();stopAudio()}else{if(walk)play('motor',.095);request()}
    });
    load(unit);
    return cleanup;
  };
})();
