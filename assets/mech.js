(() => {
  'use strict';
  const PI = Math.PI, TAU = 2*PI;
  const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));
  const ramp=(x,a,b)=>{
    const t=clamp((x-a)/(b-a),0,1);
    return t*t*(3-2*t);
  };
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
    <div class="mx-panel mx-power" role="status" hidden><i></i><span>Обесточен</span></div>
    <div class="mx-panel mx-controls">
      <button class="mx-tour" aria-pressed="false" title="Облёт с остановками у узлов">Облёт</button>
      <button class="mx-home mx-icon" title="На старт и отключить питание" aria-label="Вернуться на старт и отключить питание">${icon('M4 4v6h6M4 10a8.3 8.3 0 1 1 1.6 7')}</button>
      <button class="mx-sound mx-icon" aria-label="Звуки меха" aria-pressed="false" title="Включить звук">${silent}</button>
    </div>
    <div class="mx-panel mx-zoom" role="group" aria-label="Масштаб">
      <button class="mx-icon mx-night" aria-pressed="false" aria-label="Ночная площадка и фары" title="Ночная площадка и фары">${icon('M20.5 14.5A9 9 0 0 1 9.5 3.4a9 9 0 1 0 11 11.1Z')}</button>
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
    <div class="mx-panel mx-go" hidden>
      <button class="mx-start">Запуск ${arrow}</button>
      <button class="mx-demo" aria-pressed="false" title="Проверка приводов на месте">Механизмы</button>
      <button class="mx-route" title="Сравнить DREAD и KAIN на одном маршруте">Маршрут</button>
    </div>
    <div class="mx-run" hidden>
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <path class="mx-course-line"/>
        <circle class="mx-gate" r="5"/><circle class="mx-gate" r="5"/>
        <path class="mx-replay-line"/><circle class="mx-replay" r="3.5"/>
        <path class="mx-location" d="M0 -7L5 5 0 3 -5 5Z"/>
      </svg>
      <div>
        <div class="mx-run-name"></div>
        <div class="mx-run-goal" role="status"></div>
        <div class="mx-run-time"></div>
        <div class="mx-run-record"></div>
      </div>
    </div>
    <div class="mx-result" hidden>
      <div role="group" aria-labelledby="mx-score-heading">
        <h3 id="mx-score-heading" tabindex="-1"></h3>
        <table aria-labelledby="mx-score-heading"></table>
        <p></p>
        <div class="mx-run-buttons">
          <button class="mx-next-run"></button>
          <button class="mx-retry-run">Повторить</button>
          <button class="mx-exit-run">В ангар</button>
        </div>
      </div>
    </div>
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
    // Поперечные волны между полосами разметки. Центральный круг и границы плоские.
    // Растеризуем один раз, для ног и отпечатков читаем те же треугольники покрытия.
    const segments=low?160:208, step=104/(segments-2);
    const slab=new T.PlaneGeometry(104,104,segments,segments);
    const {position,uv}=slab.attributes;
    const at=k=>k===0?-100:k===segments?100:(k-segments/2)*step;
    for(let i=0;i<position.count;i++){
      const col=i%(segments+1),row=Math.floor(i/(segments+1));
      const x=at(col),z=at(row),along=Math.max(Math.abs(x),Math.abs(z));
      const cross=along===Math.abs(x)?z:x;
      const ridge=along>9&&along<41?ramp(along%8,1.3,4)*ramp(along%8,6.7,4):0;
      const height=ridge*ramp(Math.abs(cross),15,10)*(.31+.21*Math.sin(cross*.42+Math.floor(along/8)*2));
      position.setXYZ(i,x,-z,height);
      uv.setXY(i,.5+x/200,.5-z/200);
    }
    slab.computeVertexNormals();
    function elevation(x,z){
      if(Math.max(Math.abs(x),Math.abs(z))>43)return 0;
      const u=x/step+segments/2,v=z/step+segments/2;
      const j=Math.floor(u),k=Math.floor(v),a=u-j,b=v-k,n=k*(segments+1)+j;
      const p=position.getZ(n+1),q=position.getZ(n+segments+1);
      return a+b<=1 ? (1-a-b)*position.getZ(n)+a*p+b*q
        : (a+b-1)*position.getZ(n+segments+2)+(1-b)*p+(1-a)*q;
    }
    const ground=new T.Mesh(slab,new T.MeshStandardMaterial({map:floor,bumpMap:floor,bumpScale:.06,roughness:.7,metalness:.16}));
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
    const padMesh=plane(pad,19,19,0,.009,0);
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
    const skyLight=new T.HemisphereLight(0xdce9ff,0xa08263,1.25);
    scene.add(sun,sun.target,rim,skyLight);
    const blob=texture(128,128,c=>{
      const g=c.createRadialGradient(64,64,3,64,64,64);
      g.addColorStop(0,'#000e');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,128,128);
    });
    function shade(divisions=5){
      const s=new T.Mesh(new T.PlaneGeometry(1,1,divisions,divisions),
        new T.MeshBasicMaterial({map:blob,transparent:true,depthWrite:false}));
      s.rotation.x=-PI/2;s.renderOrder=2;scene.add(s);return s;
    }
    // Укладываем контактные тени по рельефу после последнего подшага физики.
    function drape(s){
      const {x,z}=s.position,{position:p}=s.geometry.attributes;
      const a=s.rotation.y,c=Math.cos(a),r=Math.sin(a);
      if(s.userData.x===x&&s.userData.z===z&&s.userData.a===a)return;
      Object.assign(s.userData,{x,z,a});
      for(let i=0;i<p.count;i++){
        const u=p.getX(i)*s.scale.x,v=-p.getY(i)*s.scale.y;
        p.setZ(i,elevation(x+c*u+r*v,z-r*u+c*v)+.023);
      }
      p.needsUpdate=true;
    }
    // Убирать только перекрывающие камеру здания. Бетон остаётся под камерой даже на широком угле.
    const clip=new T.Plane();
    scene.traverse(node=>{
      if(node.material&&node!==ground&&node.material.map!==pad&&node.material.map!==lineMap)
        node.material.clippingPlanes=[clip];
    });
    const contact=shade(20);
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
      if(t<.25)dust.position.copy(model.position);
      haze.opacity=.61*(1-t);
      dust.children.forEach((s,i)=>{
        const a=i*TAU/dust.children.length;
        const r=(dread?5.3:1.55)+Math.sqrt(t)*(2.2+i%3*.45);
        s.position.set(Math.sin(a)*r,.12+t*(.4+i%4*.15),Math.cos(a)*r);
        s.scale.set(2.2+2*t,.8+1.35*t,1);
      });
    }
    // Один кольцевой буфер на оба шасси. Новый след заменяет самый старый.
    const tread=texture(256,128,c=>{
      for(let k=0;k<2;k++){
        c.save();c.translate(64+k*128,64);c.fillStyle='#fff';
        c.beginPath();
        if(!k)c.arc(0,0,52,0,TAU);
        else c.rect(-46,-55,92,110);
        c.fill();
        if(!k)for(const d of [-1,1])c.fillRect(25*d-13,30,26,29);
        c.globalCompositeOperation='destination-out';
        c.lineWidth=5;c.strokeStyle='#000';
        for(let z=-49;z<60;z+=19){
          c.beginPath();c.moveTo(-44,z);c.lineTo(0,z+12);c.lineTo(44,z);c.stroke();
        }
        for(let i=0;i<960;i++)c.fillRect(random()*116-58,random()*116-58,random()*4,random()*3);
        c.restore();
      }
    });
    const capacity=low?42:90, grid=6, stride=(grid+1)**2, count=grid*grid*6;
    const prints=new T.BufferGeometry(),indices=[];
    const xyz=new T.BufferAttribute(new Float32Array(capacity*stride*3),3);
    const coords=new T.BufferAttribute(new Float32Array(capacity*stride*2),2);
    for(let i=0;i<capacity;i++)for(let r=0;r<grid;r++)for(let j=0;j<grid;j++){
      const n=i*stride+r*(grid+1)+j;
      indices.push(n,n+grid+1,n+1,n+1,n+grid+1,n+grid+2);
    }
    prints.setAttribute('position',xyz);prints.setAttribute('uv',coords);
    prints.setIndex(indices);prints.setDrawRange(0,0);
    const imprint=new T.MeshBasicMaterial({map:tread,color:0x101419,opacity:.38,transparent:true,depthWrite:false});
    const trail=new T.Mesh(prints,imprint);
    trail.frustumCulled=false;trail.renderOrder=1;scene.add(trail);
    // У каждого касания своя точка рождения. Шлейф остаётся на грунте,
    // пока опора уже поднимается. Капли вылетают по баллистической дуге.
    const splashes=new T.Group();scene.add(splashes);
    const spray=Array.from({length:low?30:64},()=>{
      const sprite=new T.Sprite(new T.SpriteMaterial({map:dustMap,transparent:true,depthWrite:false}));
      sprite.visible=false;splashes.add(sprite);
      return {sprite,velocity:new T.Vector3(),life:0};
    });
    let stamps=0,index=0,wetness=0,ice=0;
    function burst(toe,dread){
      const water=wetness>.21&&ice<.2;
      for(let i=0;i<(water?6:3);i++){
        const p=spray[index++%spray.length],a=TAU*(i+random())/(water?6:3);
        const radius=dread?.78:.91,speed=water?2.5+random()*1.3:1.45+random();
        const x=toe.x+Math.cos(a)*radius,z=toe.z+Math.sin(a)*radius;
        p.sprite.position.set(x,elevation(x,z)+.08,z);
        p.sprite.visible=true;
        p.sprite.material.color.setHex(water?0xc0e2ff:ice>.18?0xe5f2ff:0xbba98e);
        p.velocity.set(Math.cos(a)*speed,water?2.6+random()*1.6:.58+random()*.44,Math.sin(a)*speed);
        p.water=water;p.life=p.duration=water?.43:.76;
      }
    }
    function stepFX(dt,animate){
      let active=false;
      for(const p of spray){
        if(!p.sprite.visible)continue;
        p.life-=dt;
        if(!animate||p.life<=0){p.sprite.visible=false;continue}
        active=true;
        if(p.water)p.velocity.y-=17*dt;
        p.sprite.position.addScaledVector(p.velocity,dt);
        const f=p.life/p.duration,r=p.water?.26:.48+1.23*(1-f);
        p.sprite.material.opacity=f*(p.water?.93:.67);
        p.sprite.scale.set(r,p.water?.38:r*.65,1);
      }
      return active;
    }
    function stamp({toe,angle},dread,moving=true){
      if(moving)burst(toe,dread);
      const off=(stamps++%capacity)*stride,c=Math.cos(angle),s=Math.sin(angle);
      for(let i=0;i<stride;i++){
        const u=i%(grid+1)/grid,v=Math.floor(i/(grid+1))/grid;
        const dx=(u-.5)*(dread?2.05:2.33),dz=(v-.5)*(dread?2.05:2.58);
        const x=toe.x+c*dx+s*dz,z=toe.z-s*dx+c*dz;
        xyz.setXYZ(off+i,x,elevation(x,z)+.026,z);
        coords.setXY(off+i,(u+(dread?0:1))*.5,1-v);
      }
      coords.needsUpdate=xyz.needsUpdate=true;
      prints.setDrawRange(0,Math.min(capacity,stamps)*count);
    }
    function clearTracks(){stamps=0;prints.setDrawRange(0,0);stepFX(0,false)}
    // Пар остаётся позади сопел в мировых координатах, в том числе при поворотах.
    const vapor=Array.from({length:low?8:16},()=>{
      const puff=new T.Sprite(new T.SpriteMaterial({map:dustMap,depthWrite:false,color:0xd9ecfa}));
      puff.visible=false;scene.add(puff);return puff;
    });
    let timer=0,vent=0;
    function steam(dt,body,dread,sprinting){
      timer-=dt;
      if(sprinting&&timer<=0){
        const puff=vapor[vent++%vapor.length],side=vent%2?1:-1;
        puff.position.set(side*(dread?1.52:.59),dread?.06:.22,dread?-5.1:-1.12);
        body.localToWorld(puff.position);
        puff.userData.age=0;puff.visible=true;timer=low?.12:.068;
      }
      let active=false;
      for(const puff of vapor)if(puff.visible){
        const t=puff.userData.age+=dt;
        puff.visible=t<.95&&!!body;
        puff.position.y+=dt*1.52;
        puff.scale.setScalar(.52+2.1*t);
        puff.material.opacity=.85*(1-t);
        active=active||puff.visible;
      }
      return active;
    }
    const snowCover={value:0};
    // Сохраняем зерно покрытия и швы плит под снегом без второго прохода по полигону.
    ground.material.onBeforeCompile=shader=>{
      shader.uniforms.snowCover=snowCover;
      shader.fragmentShader='uniform float snowCover;\n'+shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.71,.79)+diffuseColor.rgb*1.65,snowCover);');
    };
    function climate({night,snow,wet,weather}){
      wetness=wet;ice=snow;
      const overcast=weather==='clear'?0:weather==='storm'||weather==='blizzard'?1:.58;
      sun.intensity=2.4*(1-.65*night)*(1-.52*overcast);
      sun.color.setHex(0xffddb5).lerp(new T.Color(0x91bffc),night);
      rim.intensity=1.5-.59*night;
      skyLight.intensity=1.08-.6*night;
      scene.backgroundIntensity=1-.78*night-.14*overcast;
      snowCover.value=snow;
      ground.material.roughness=.74-.56*wet+.22*snow;
      ground.material.metalness=.13+.12*wet-.12*snow;
      ground.material.color.setScalar(1-.42*wet);
      ground.material.envMapIntensity=.84-.58*night;
      padMesh.material.opacity=1-.69*snow;
      haze.color.setHex(snow>.18?0xdfedff:wet>.2?0x9eaab6:0xccbfad);
      imprint.opacity=.38+.2*wet+.29*snow;
      imprint.color.setHex(0x101419).lerp(new T.Color(0x557183),snow);
    }
    return {sun,shade,contact,sky,clip,glow,landing,climate,stamp,stepFX,clearTracks,steam,drape,elevation};
  }

  // Шаг, спринт, поворот и баллистика по s_mech. Полигон ограничен разметкой.
  // Режим камеры задаёт азимут в мире, в классическом режиме вращается весь экипаж.
  function drive(unit,model,play,elevation) {
    const dread=unit==='dread', pos=model.position;
    const max=dread?18:15, accel=max/(dread?4:3), brake=1.5*accel;
    const jumpSpeed=dread?18:23, gravity=dread?18:15;
    const approach=(x,y,n)=>x+clamp(y-x,-n,n);
    let forward=0,side=0,vertical=0,turn=0,range=0;
    let prep=0,flying=0,settle=0,altitude=0,slam=false;
    const state={};
    function rest(){
      vertical=forward=side=turn=prep=flying=settle=altitude=0;
      pos.y=elevation(pos.x,pos.z);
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
        altitude+=vertical*dt-.5*g*dt*dt;
        vertical-=g*dt;
        if(altitude<=0){
          altitude=vertical=flying=0;settle=.36;landed=true;
          play('c',slam?.52:.4);slam=false;
        }
      }
      pos.y=elevation(pos.x,pos.z)+altitude;
      const compression=prep?.22*Math.sin(PI*prep/.14):settle?.32*Math.sin(PI*Math.pow(1-settle/.36,.56)):0;
      return Object.assign(state,{speed:distance/dt,range,edge,turn,yaw,yawRate,forward,side,rotation,
        prep,flightTime:flying,air:altitude>0,altitude,jets,slam,landed,compression,settle,run,
        aligning:follow&&Math.abs(error)>.035});
    }
    return {reset,rest,update,jump,land,airborne:()=>flying>0};
  }

  // Наружный цилиндр KAIN крепится на двух разных звеньях. Шток выходит из
  // неподвижной по длине гильзы, цапфа всегда совпадает с пальцем голени.
  function kainDrives(T,legs){
    const shape=new T.CylinderGeometry(1,1,1,12),up=new T.Vector3(0,1,0),end=up.clone();
    const steel=new T.MeshStandardMaterial({color:0x48515a,metalness:.63,roughness:.43});
    const chrome=new T.MeshStandardMaterial({color:0xe1e7eb,metalness:.82,roughness:.23});
    const collar=new T.MeshStandardMaterial({color:0xd68132,metalness:.38});
    function cylinder(parent,material,r,h,y=0){
      const part=new T.Mesh(shape,material);
      part.scale.set(r,h,r);part.position.y=y;part.castShadow=true;parent.add(part);return part;
    }
    const drives=legs.map(({hip,knee})=>{
      const side=Math.sign(hip.position.x),carrier=new T.Group();
      const point=new T.Vector3(.49*side,-.27,-.84);
      carrier.position.set(.49*side,-.53,.61);
      hip.add(carrier);
      for(const [joint,anchor] of [[hip,carrier.position],[knee,point]]){
        const pin=cylinder(joint,steel,.131,.4);
        pin.position.copy(anchor);pin.position.x-=side*.09;pin.rotation.z=PI/2;
      }
      cylinder(carrier,steel,.103,.75,.375);
      cylinder(carrier,collar,.118,.077,.68);
      const rod=cylinder(carrier,chrome,.067,1);
      return {knee,carrier,point,rod};
    });
    return ()=>{
      for(const {knee,carrier,point,rod} of drives){
        end.copy(point).applyQuaternion(knee.quaternion).add(knee.position).sub(carrier.position);
        const extension=Math.max(.001,end.length()-.73);
        rod.scale.y=extension;rod.position.y=.73+extension*.5;
        carrier.quaternion.setFromUnitVectors(up,end.normalize());
      }
    };
  }

  // На шаге точка опоры зафиксирована на земле, углы звеньев считаются по положению стопы.
  function rig(T, unit, machine, yard, play) {
    const dread=unit==='dread', {model,body}=machine, startBody=body.position.clone();
    const V=()=>new T.Vector3(), Q=()=>new T.Quaternion(), up=V().set(0,1,0);
    model.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(model), size=box.getSize(V()), centre=box.getCenter(V());
    const circuits=new Set();
    model.traverse(({material:m})=>{
      if(m&&(m.emissiveMap||m.name==='marker'||m.name==='optic'))circuits.add(m);
    });
    const hydraulics=machine.syncDrives||kainDrives(T,machine.legs);
    // Гибкая магистраль проходит от бедра к подвижному штуцеру на колене.
    // Обновляются только вершины шлангов, сетки не пересоздаются.
    const hoseMaterial=new T.MeshStandardMaterial({color:0x1c2024,roughness:.48,metalness:.22});
    const hoses=machine.legs.map(({hip,knee})=>{
      const side=Math.sign(hip.position.x)||1;
      const along=dread?V().set(knee.position.x,0,knee.position.z).normalize():V().set(0,0,1);
      const across=V().set(along.z*side,0,-along.x*side);
      const from=across.clone().multiplyScalar(dread?.72:.51).addScaledVector(along,dread?.25:.62);
      from.y=dread?.12:-.49;
      const to=across.clone().multiplyScalar(dread?.72:.51).addScaledVector(along,dread?.29:-.85);
      to.y=dread?-1.03:-.27;
      const tube=new T.CylinderGeometry(.046,.046,1,6,12,true);
      const hose=new T.Mesh(tube,hoseMaterial);hose.frustumCulled=false;hip.add(hose);
      return {tube,knee,from,to,across};
    });
    const end=V(),bendHose=V(),p=V(),uAxis=V(),vAxis=V(),tangent=V();
    function syncDrives(){
      hydraulics();
      for(const {tube,knee,from,to,across} of hoses){
        end.copy(to).applyQuaternion(knee.quaternion).add(knee.position);
        const span=from.distanceTo(end);
        bendHose.lerpVectors(from,end,.5).addScaledVector(across,clamp(1.42-.35*span,.35,.93));
        bendHose.y-=dread?.66:.43;
        const {position,normal}=tube.attributes;
        for(let i=0;i<=12;i++){
          const t=i/12,k=1-t;
          p.copy(from).multiplyScalar(k*k).addScaledVector(bendHose,2*t*k).addScaledVector(end,t*t);
          tangent.copy(from).multiplyScalar(-k).addScaledVector(bendHose,k-t).addScaledVector(end,t).normalize();
          uAxis.crossVectors(tangent,across).normalize();vAxis.crossVectors(uAxis,tangent);
          for(let j=0;j<=6;j++){
            const a=j*TAU/6,cos=Math.cos(a),sin=Math.sin(a),idx=i*7+j;
            const x=cos*uAxis.x+sin*vAxis.x,y=cos*uAxis.y+sin*vAxis.y,z=cos*uAxis.z+sin*vAxis.z;
            position.setXYZ(idx,p.x+x*.046,p.y+y*.046,p.z+z*.046);normal.setXYZ(idx,x,y,z);
          }
        }
        position.needsUpdate=normal.needsUpdate=true;
      }
    }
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
    let nextGroup=0,clock=0,duration=.5,index=0,motion=0,stopping=0,braking=false;
    let previousForward=0,previousSide=0,pitchRate=0,rollRate=0,bank=0,nod=0;
    const goal=V(),dir=V(),normal=V(),bend=V(),toeRot=Q(),inverse=Q();
    const pos=model.position, {elevation}=yard;
    const groundNormal=V(),tilt=Q();
    function planted(p,leg){
      p.y=leg.home.y+elevation(p.x,p.z);
      return p;
    }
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
      const {x:tx,z:tz}=leg.toe;
      const dx=elevation(tx-.8,tz)-elevation(tx+.8,tz),dz=elevation(tx,tz-.8)-elevation(tx,tz+.8);
      if(!leg.flying&&(dx||dz)){
        tilt.setFromUnitVectors(up,groundNormal.set(dx,1.6,dz).normalize());
        foot.quaternion.copy(inverse).multiply(tilt).multiply(toeRot);
      }
      leg.shade.position.x=leg.toe.x;leg.shade.position.z=leg.toe.z;
      leg.shade.rotation.order='YXZ';leg.shade.rotation.y=leg.angle;
      leg.shade.material.opacity=clamp(.85-(leg.toe.y-leg.home.y-elevation(tx,tz)),0,.85);
    }
    const motor=drive(unit,model,play,elevation);
    function stand() {
      clock=motion=nextGroup=index=stopping=0;braking=false;
      previousForward=previousSide=pitchRate=rollRate=bank=nod=0;
      for(const leg of legs){
        planted(leg.toe.copy(leg.home).applyAxisAngle(up,model.rotation.y).add(pos),leg);
        leg.step=1;leg.angle=model.rotation.y;leg.flying=false;
      }
    }
    function reset(){motor.reset();stand()}
    function rest(){motor.rest();stand()}
    function update(dt,input) {
      const state=motor.update(dt,input);
      const {speed,side,forward,yaw,yawRate,turn,air,landed,compression,settle}=state;
      const {lift,trial,reduced}=input;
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
      if(speed>1.3&&!air)braking=true;
      if(braking&&speed<.16){stopping=.66;braking=false}
      stopping=Math.max(0,stopping-dt);
      clock-=dt;
      if(landed)stand();
      if(clock<=0&&!air&&!trial) {
        const outdated=leg=>leg.toe.distanceTo(planted(goal.copy(leg.home).applyAxisAngle(up,yaw).add(pos),leg))>.012||Math.abs(leg.angle-yaw)>.012;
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
      const blend=air?0:motion*(reduced?.36:1);
      const squat=trial<3?Math.sin(PI*trial/3)**2:0;
      const sway=trial>3&&trial<6?Math.sin(TAU*(trial-3)/3):0;
      const load=sign*Math.sin(PI*phase)*blend+sway;
      const dip=stopping&&!reduced?.13*Math.sin(PI*Math.sqrt(1-stopping/.66)):0;
      // Подрессоренный корпус запаздывает при разгоне и делает короткий
      // кивок при остановке. На координаты шасси и обратную кинематику это не влияет.
      const inertial=!air&&!reduced&&dt>0;
      const a=inertial?clamp((forward-previousForward)/dt,-10,10):0;
      const b=inertial?clamp((side-previousSide)/dt+turn*forward,-10,10):0;
      previousForward=forward;previousSide=side;
      const stiffness=dread?94:126;
      pitchRate+=dt*(stiffness*(-a*.006-nod)-9*pitchRate);
      rollRate+=dt*(stiffness*(b*.005-bank)-10*rollRate);
      nod+=dt*pitchRate;bank+=dt*rollRate;
      // Определяем плоскость под опорами, компенсируем большую часть её наклона
      // независимым ходом ног. В полёте стабилизация плавно отключается.
      let level=0,roll=0,pitch=0;
      for(const leg of legs){
        goal.copy(leg.home).applyAxisAngle(up,yaw).add(pos);
        const contact=leg.step===1&&!leg.flying?leg.toe:goal;
        const y=elevation(contact.x,contact.z);
        level+=y;roll+=y*leg.home.x;pitch+=y*(leg.home.z+.5);
      }
      const support=1-ramp(state.altitude,0,1.2);
      body.position.copy(startBody);
      body.position.y+=(level/legs.length-elevation(pos.x,pos.z))*support;
      body.position.y-=blend*((dread?.08:.13)+footfall*.07)+compression+dip+(1-lift+squat)*(dread?.57:.66);
      body.position.x+=load*(dread?.13:.24);
      body.rotation.x=forward*.005+.014*footfall*blend+dip*.24-pitch*.003*support;
      body.rotation.z=-load*(dread?.031:.055)-side*.004+roll*(dread?.002:.066)*support;
      body.rotation.x+=nod*support;body.rotation.z+=bank*support;
      body.position.z+=nod*support*(dread?1.1:.7);
      machine.head.rotation.x=(1-lift)*(dread?.028:.105);
      machine.head.rotation.y=sway*.19;
      if(input.testOptics&&!reduced)machine.head.rotation.y+=input.testOptics;
      for(const [i,arm] of (machine.arms||[]).entries()){
        if(arm.shoulder)arm.shoulder.rotation.x=(i===0?1:-1)*(sign*Math.cos(phase*PI)*.069*blend+sway*.21)+(1-lift)*.31;
      }
      body.updateWorldMatrix(true,false);
      let strike=false,moving=false;
      for(const leg of legs) {
        if(trial){
          planted(leg.toe.copy(leg.home).applyAxisAngle(up,yaw).add(pos),leg);
          const t=clamp((trial-6-leg.phase*1.5)/1.5,0,1);
          leg.toe.y+=.62*Math.sin(PI*t)**2;
        }else if(air){
          if(!leg.flying){
            leg.anchor.copy(leg.toe).sub(pos).applyAxisAngle(up,-yaw);
            leg.anchor.y=leg.home.y;
            leg.flying=true;
          }
          const tuck=clamp(state.altitude/2.5,0,1);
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
          planted(leg.next,leg);leg.endHeading=futureYaw;
          leg.toe.lerpVectors(leg.anchor,leg.next,s);
          const height=clamp(leg.anchor.distanceTo(leg.next)*.23,.09,dread?.75:.85);
          leg.toe.y+=height*16*t*t*(1-t)*(1-t);
          leg.angle=leg.heading+(leg.endHeading-leg.heading)*s;
          if(t===1){strike=true;yard.stamp(leg,dread,!reduced&&speed>.35)}
          moving=true;
        }
        if(landed)yard.stamp(leg,dread,!reduced);
        positionFoot(leg);
      }
      if(strike&&!settle)play(['a','b','c'][index++%3],.29);
      yard.contact.scale.set(dread?12:6,dread?13:5,1);
      yard.contact.position.x=pos.x;yard.contact.position.z=pos.z;
      yard.contact.material.opacity=(dread?.56:.71)/(1+state.altitude*.8);
      yard.sun.target.position.set(pos.x,pos.y*.5,pos.z);
      yard.sun.position.set(pos.x-12,19+pos.y*.5,pos.z+13);
      state.active=!!(moving||active||motion||stopping||state.prep||air||settle||state.aligning||
        Math.abs(nod)+Math.abs(bank)+Math.abs(rollRate)+Math.abs(pitchRate)>.001);
      return state;
    }
    const show=visible=>{model.visible=visible;for(const leg of legs)leg.shade.visible=visible};
    function sync(electronics,actuators){
      for(const m of circuits){
        const power=m.name==='arms'||m.name==='optic'?actuators:electronics;
        if(m.emissiveMap)m.emissiveIntensity=power*1.2;
        else m.color.setScalar(.032+power*1.18);
      }
      syncDrives();
      for(const leg of legs)yard.drape(leg.shade);
      yard.drape(yard.contact);
    }
    const joints=[model,body,machine.head,...legs.flatMap(l=>[l.hip,l.knee,l.foot]),
      ...(machine.arms||[]).map(arm=>arm.shoulder).filter(Boolean)];
    return {model,body,box,size,centre,reset,rest,update,show,jump:motor.jump,land:motor.land,airborne:motor.airborne,sync,joints,syncDrives};
  }

  // Одинаковая дистанция для обоих шасси. Время и отсечки считаем
  // подшагами физики, чтобы прогрузка KAIN и пауза вкладки не влияли на заезд.
  const gates=[[0,18],[-18,18]],gateRadius=5;
  const seconds=t=>t.toFixed(2).replace('.',',')+' с';
  const metres=m=>m.toFixed(1).replace('.',',')+' м';
  const mapPath=points=>points.map(([x,z],i)=>(i?'L':'M')+(-x).toFixed(2)+' '+(-z).toFixed(2)).join('');
  function courseMarkers(T,world){
    const group=new T.Group();
    let from=[0,0];
    for(const [x,z] of gates){
      const paint=new T.MeshBasicMaterial({color:0xff9d42,fog:false,side:T.DoubleSide});
      const ring=new T.RingGeometry(gateRadius-.38,gateRadius,64).rotateX(-PI/2).translate(x,0,z);
      const points=ring.attributes.position;
      for(let i=0;i<points.count;i++)points.setY(i,world.elevation(points.getX(i),points.getZ(i))+.08);
      const target=new T.Mesh(ring,paint);
      // Линия и маяк находятся на поверхности полигона, включая наклонные участки.
      const path=[];
      for(let i=0;i<=36;i++){
        const a=from[0]+(x-from[0])*i/36,b=from[1]+(z-from[1])*i/36;
        path.push(new T.Vector3(a,world.elevation(a,b)+.09,b));
      }
      const stripe=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),36,.085,4,false),paint);
      const beacon=new T.Mesh(new T.CylinderGeometry(.13,.13,7,6),paint);
      beacon.position.set(x,world.elevation(x,z)+3.5,z);
      target.add(stripe,beacon);group.add(target);
      from=[x,z];
    }
    return group;
  }

  // Достаточно хранить две позиции и локальные повороты узлов. После смены
  // шасси первый экземпляр уже есть в сцене, его сетки и текстуры не дублируем.
  function recorder(T,rig){
    const {model,body,joints}=rig,frames=[];
    const materials=new Map(),tmp=new T.Quaternion(),offset=new T.Vector3();
    let interval=.05,index=0,tint;
    function save(time,finish=false){
      if(!finish&&frames.length&&time-frames.at(-1).time<interval)return;
      if(frames.length>=2400){
        // На длинных заездах снижаем частоту записи, сохраняя весь маршрут.
        for(let i=0;i<1200;i++)frames[i]=frames[i*2];
        frames.length=1200;interval*=2;
      }
      const pose=new Float32Array(6+4*joints.length);
      model.position.toArray(pose);body.position.toArray(pose,3);
      joints.forEach((joint,i)=>joint.quaternion.toArray(pose,6+i*4));
      frames.push({time,pose});
    }
    function begin(){
      index=0;
      tint=new T.MeshBasicMaterial({color:0x79e8ff,transparent:true,opacity:.22,fog:false});
      model.traverse(part=>{
        if(!part.isMesh)return;
        materials.set(part,[part.material,part.castShadow]);
        part.material=tint;part.castShadow=false;
      });
      model.visible=true;
      return mapPath(frames.map(({pose})=>[pose[0],pose[2]]));
    }
    function seek(time,player){
      while(index<frames.length-2&&frames[index+1].time<=time)index++;
      const a=frames[index],b=frames[index+1],f=clamp((time-a.time)/(b.time-a.time),0,1);
      model.position.fromArray(a.pose).lerp(offset.fromArray(b.pose),f);
      tint.opacity=.095+.2*ramp(model.position.distanceTo(player),1.5,8);
      body.position.fromArray(a.pose,3).lerp(offset.fromArray(b.pose,3),f);
      joints.forEach((joint,i)=>joint.quaternion.fromArray(a.pose,6+i*4).slerp(tmp.fromArray(b.pose,6+i*4),f));
      rig.syncDrives();
      return model.position;
    }
    function end(){
      if(!tint)return;
      model.visible=false;
      for(const [part,[material,shadow]] of materials){part.material=material;part.castShadow=shadow}
      materials.clear();tint.dispose();tint=null;
    }
    return {save,begin,seek,end};
  }

  window.mountMech = function(host,id,mediaTail,inspectModel,loadAsset,loadingSketch) {
    const T=window.THREE;
    const root=document.createElement('section');root.className='mx03';root.setAttribute('aria-label','Осмотр и ходьба меха');
    root.innerHTML=ui;
    host.replaceChildren(root);
    const find=q=>root.querySelector(q), all=q=>[...root.querySelectorAll(q)];
    const canvas=find('canvas'), progress=find('.mx-load'), poster=find('.mx-poster');
    if(loadingSketch)progress.prepend(loadingSketch('systems'));
    const followButton=find('.mx-follow'),sprintButton=find('.mx-sprint'),jumpButton=find('.mx-jump');
    let follow=false,sprint=false,jumpFinger=null;
    let runData,previous,course,oldFollow=false;
    const abort=new AbortController();
    const on=(obj,name,fn,opts={})=>obj.addEventListener(name,fn,{...opts,signal:abort.signal});
    const sounds={}, models={},keys=new Set(),holds=new Map(),pointers=new Map();
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const touch=matchMedia('(pointer:coarse)').matches;
    let renderer,scene,camera,world,current,weather,dead=false,sound=false,loading=false;
    const startButton=find('.mx-start'),demoButton=find('.mx-demo'),status=find('.mx-power span');
    const tourButton=find('.mx-tour');
    let tour,service,serviceTime=0;
    const nightButton=find('.mx-night'),headlamps=[];
    let darkness=0,lag=0,lagSpeed=0,rollLag=0;
    let boot=0,demo=false,trial=0;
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
      leaveCourse();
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
      leaveCourse();
      abort.abort();resize?.disconnect();clearTimeout(tip);
      unkey();
      if(mediaTail)mediaTail.leave(sounds.motor,Object.values(sounds).filter(a=>a!==sounds.motor));
      else{
        stopAudio();
        for(const a of Object.values(sounds)){a.removeAttribute('src');a.load()}
      }
      if(frame)cancelAnimationFrame(frame);
      weather?.dispose();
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
      stopTour();
      if(view==='pilot'){
        lens=clamp(lens*factor,.48,1.14);setupLens();
      }else desired.radius=clamp(desired.radius*factor,unit==='dread'?3.45:2.1,baseZoom*1.8);
      request();
    }
    const legYaw=1.88;
    function stopTour(){
      if(!tour)return;
      tour=null;
      tourButton.textContent='Облёт';tourButton.setAttribute('aria-pressed','false');
      find('.mx-label').textContent=unit==='dread'?'DREAD HEXAPOD  /  6 ОПОР':'KAIN  /  2 ОПОРЫ';
    }
    // Маршрут задаётся в локальных координатах шасси. Заезд и остановка
    // у каждого узла остаются привязаны к меху после прогулки по полигону.
    function nextView(){
      const next=tour.stops.shift();
      if(!next){stopTour();return}
      const from={...eyes};
      pose=next.pose;fit();
      const to={...desired,...next.view};
      if(unit==='dread'&&pose==='legs'){to.x=3.64;to.z=current.centre.z+4.64}
      to.yaw=from.yaw+deltaAngle(to.yaw-from.yaw);
      Object.assign(tour,{from,to,t:0});
      find('.mx-label').textContent=unit.toUpperCase()+'  ·  '+next.title;
    }
    function advanceTour(dt){
      tour.t+=dt;
      const p=reduced.matches?1:clamp(tour.t/2.1,0,1);
      const u=p*p*(3-2*p);
      for(const k of Object.keys(eyes))desired[k]=tour.from[k]+u*(tour.to[k]-tour.from[k]);
      if(!reduced.matches){
        const arc=Math.sin(PI*u);
        desired.radius+=arc*baseZoom*.36;desired.pitch+=arc*.16;
      }
      if(tour.t>(reduced.matches?2.4:3.85))nextView();
    }
    on(tourButton,'click',()=>{
      if(walk||loading||!current)return;
      if(tour){stopTour();return}
      if(demo)showDemo(false);
      tour={stops:[
        {pose:'cab',title:'КАБИНА'},
        {pose:'legs',title:'ПРИВОДЫ ОПОР'},
        {pose:'all',title:'УСКОРИТЕЛИ',view:{yaw:PI+.38,pitch:.16,y:current.size.y*.51,radius:baseZoom*.72}},
        {pose:'all',title:'ШАССИ',view:{yaw:4.97,pitch:.54,radius:baseZoom*.91}},
        {pose:'all',title:'ОБЩИЙ ВИД'}
      ]};
      tourButton.textContent='Стоп';tourButton.setAttribute('aria-pressed','true');
      last=performance.now();nextView();request();
    });
    function illuminate(dt){
      const focus=!walk&&(pose!=='all'||demo||tour);
      service.visible=!!focus;
      if(!focus)return false;
      const moving=!reduced.matches&&!document.documentElement.classList.contains('paused');
      if(moving)serviceTime+=dt;
      const sweep=moving?Math.sin(serviceTime*.76):0;
      service.target.position.copy(aim);
      service.position.set(Math.sin(eyes.yaw+sweep*.92)*11,7+2*sweep,Math.cos(eyes.yaw+sweep*.92)*11)
        .applyQuaternion(current.model.quaternion).add(aim);
      service.angle=pose==='legs'?.31:.43;
      service.intensity=pose==='legs'?740:630;
      return moving;
    }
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
    let panelKey='';
    function powerStatus(){
      const stage=boot===0?'Обесточен':boot<.16?'1/5 · Питание':boot<.36?'2/5 · Оптика':
        boot<.55?'3/5 · Давление':boot<.88?'4/5 · Подъём':boot<1?'5/5 · Фары':
        !demo?'К движению готов':trial<3?'Ход цилиндров':trial<6?'Перенос веса':'Подъём опор';
      root.style.setProperty('--mx-charge',(boot*100).toFixed(1)+'%');
      const key=stage+Number(demo)+Number(walk);
      if(panelKey===key)return;
      panelKey=key;
      if(status.textContent!==stage){
        status.textContent=stage;
        if(boot>0&&boot<1)play('servo',.15);
      }
      root.dataset.power=boot===0?'off':boot<1?'starting':'ready';
      startButton.disabled=boot>0&&boot<1;
      startButton.innerHTML=walk?square+' Осмотр':boot===0?'Запуск '+arrow:boot<1?'Запуск…':'Ходьба '+arrow;
      demoButton.hidden=find('.mx-power').hidden=walk;
      routeButton.hidden=walk;
      demoButton.setAttribute('aria-pressed',String(demo));
      demoButton.textContent=demo?'Завершить':'Механизмы';
    }
    function start(){
      boot=.001;last=performance.now();
      play('start',.26);powerStatus();request();
    }
    function showDemo(value){
      stopTour();
      demo=value;trial=0;
      current.rest();
      if(demo){
        if(boot===0)start();
        else play('servo',.23);
        pose='legs';fit();
      }
      powerStatus();request();
    }
    function changeMode(value) {
      stopTour();
      lag=lagSpeed=rollLag=0;
      if(demo)showDemo(false);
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
      powerStatus();
      setCamera('chase');
    }
    function reset(){
      if(!current||loading||fallback)return;
      boot=0;demo=false;trial=0;panelKey='';
      current.reset();message.hidden=true;world.clearTracks();world.steam(0,null,false,false);
      find('.mx-data output').textContent='0,0 км/ч';
      find('.mx-data span').textContent='Путь 0 м';
      find('.mx-state').textContent='Стоянка';
      changeMode(false);Object.assign(eyes,desired);request();
    }
    const routeButton=find('.mx-route'),hud=find('.mx-run'),result=find('.mx-result');
    const indicator=find('.mx-location'),replay=find('.mx-replay'),markers=all('.mx-gate');
    const home=find('.mx-home'),homeLabel=home.getAttribute('aria-label'),homeTitle=home.title;
    function leaveCourse(){
      if(!course)return;
      previous?.track.end();
      runData=previous=null;
      course.removeFromParent();dispose(course);course=null;
      root.classList.remove('mx-racing','mx-finished');
      home.setAttribute('aria-label',homeLabel);home.title=homeTitle;
      hud.hidden=result.hidden=true;
      follow=oldFollow;syncFollow();
    }
    function exitCourse(){
      leaveCourse();stopAudio();reset();
      routeButton.focus({preventScroll:true});
    }
    function showStage(){
      const {stage}=runData;
      hud.dataset.stage=String(stage+1);
      find('.mx-run-goal').textContent=['1. Разгон','2. Манёвр','3. Прыжок'][stage];
      course.children.forEach((target,i)=>{
        target.visible=i>=stage;
        target.material.color.setHex(i===stage?0xff9d42:0x9ca8aa);
        markers[i].classList.toggle('is-goal',i===stage);
        markers[i].classList.toggle('is-passed',i<stage);
      });
    }
    function updateRoute(){
      const {time,stage,height,track,done}=runData;
      const {x,z}=current.model.position;
      indicator.setAttribute('transform',`translate(${-x} ${-z}) rotate(${-current.model.rotation.y*180/PI})`);
      if(previous){
        const ghost=previous.track.seek(time,current.model.position);
        replay.setAttribute('cx',-ghost.x);replay.setAttribute('cy',-ghost.z);
      }else track.save(time,done);
      let hint;
      if(stage<2){
        const dx=gates[stage][0]-x,dz=gates[stage][1]-z;
        const angle=deltaAngle(Math.atan2(dx,dz)-current.model.rotation.y);
        const direction=Math.abs(angle)<.45?'↑':Math.abs(angle)>2.7?'↓':angle>0?'←':'→';
        hint=direction+' '+Math.round(Math.hypot(dx,dz))+' м';
      }else hint=height?metres(height):touch?'Прыжок':'Пробел';
      find('.mx-run-time').textContent=seconds(time)+' · '+hint;
      if(done)showScore();
    }
    function advanceRoute(dt,state){
      const data=runData;
      if(data.done)return;
      if(!data.time&&!state.speed&&!state.turn&&!state.prep&&!state.air)return;
      data.time+=dt;
      if(!data.accel&&state.speed>=4.999)data.accel=data.time;
      if(data.stage<2){
        const [gx,gz]=gates[data.stage],{x,z}=current.model.position;
        if(!state.air&&Math.hypot(gx-x,gz-z)<=gateRadius){
          if(!data.stage)data.split=data.time;
          else data.turn=data.time-data.split;
          data.stage++;showStage();play('servo',.16);
        }
      }else{
        data.height=Math.max(data.height,state.altitude);
        if(state.landed&&data.height>0)data.done=true;
      }
    }
    function showScore(){
      unkey();stopAudio();message.hidden=true;hud.hidden=true;
      root.classList.add('mx-finished');
      const list=previous?[previous,runData]:[runData];
      const heading=result.querySelector('h3');
      heading.textContent=previous?'Сравнение шасси':'Первый заезд';
      const rows=[['Время','time'],['0 → 18 км/ч','accel'],['Манёвр 1 → 2','turn'],['Высота прыжка','height']];
      result.querySelector('table').innerHTML='<thead><tr><th>Маршрут</th>'+list.map(d=>'<th scope="col">'+d.name.toUpperCase()+'</th>').join('')+
        '</tr></thead><tbody>'+rows.map(([label,field])=>'<tr><th scope="row">'+label+'</th>'+
          list.map(d=>'<td>'+(d[field]?(field==='height'?metres:seconds)(d[field]):'—')+'</td>').join('')+'</tr>').join('')+'</tbody>';
      const gap=previous?runData.time-previous.time:0;
      const next=unit==='dread'?'KAIN':'DREAD';
      result.querySelector('p').textContent=previous?(Math.abs(gap)<.005?'Одинаковое время':
        (gap>0?previous:runData).name.toUpperCase()+' быстрее на '+seconds(Math.abs(gap))):
        'Во втором заезде голубой силуэт повторит твой маршрут.';
      find('.mx-next-run').textContent=previous?'Новая пара':'Старт '+next;
      result.hidden=false;heading.focus({preventScroll:true});
    }
    function beginCourse(){
      if(!current||loading||dead||fallback)return;
      if(!course){
        oldFollow=follow;
        course=courseMarkers(T,world);scene.add(course);
        find('.mx-course-line').setAttribute('d',mapPath([[0,0],...gates]));
        markers.forEach((marker,i)=>{
          marker.setAttribute('cx',-gates[i][0]);marker.setAttribute('cy',-gates[i][1]);
        });
      }
      previous?.track.end();stopAudio();reset();
      follow=true;syncFollow();
      boot=1;changeMode(true);Object.assign(eyes,desired);
      root.classList.add('mx-racing');root.classList.remove('mx-finished');
      home.setAttribute('aria-label','Повторить заезд');home.title='Повторить заезд';
      runData={name:unit,time:0,stage:0,height:0,done:false,track:previous?null:recorder(T,current)};
      result.hidden=true;hud.hidden=false;
      find('.mx-run-name').textContent=unit.toUpperCase()+(previous?' · 2/2':' · 1/2');
      find('.mx-run-record').textContent=previous?'↻ '+previous.name.toUpperCase()+' '+seconds(previous.time):'2 метки и прыжок';
      find('.mx-replay-line').setAttribute('d',previous?previous.track.begin():'');
      replay.style.display=previous?'':'none';
      showStage();last=performance.now();play('motor',.095);request();
    }
    on(routeButton,'click',beginCourse);
    on(find('.mx-retry-run'),'click',beginCourse);
    on(find('.mx-exit-run'),'click',exitCourse);
    on(find('.mx-next-run'),'click',async()=>{
      if(loading||!runData?.done)return;
      if(previous){
        previous.track.end();previous=null;
      }else{
        previous=runData;
        result.hidden=true;
        await load(unit==='dread'?'kain':'dread');
        if(!course)return;
      }
      beginCourse();
    });
    const allowFrame=window.vmQuality?.gate(canvas)??(()=>true);
    function tick(now){
      frame=0;if(!current||loading||dead||fallback||document.hidden)return;
      if(!allowFrame(now)){request();return}
      // Короткие подшаги не дают опорам проскочить касание на слабом GPU.
      const elapsed=clamp((now-last)*.001,.001,.25);
      const dt=Math.min(.085,elapsed);last=now;
      if(boot>0&&boot<1){
        boot=Math.min(1,boot+elapsed/(reduced.matches?1.05:3.3));
        if(boot===1)play('motor',.046);
        powerStatus();
      }else if(demo){
        trial+=elapsed;
        if(trial>=9)showDemo(false);
        else powerStatus();
      }
      const pressed=k=>keys.has(k)||[...holds.values()].includes(k);
      const forward=walk?(+pressed('KeyW')-pressed('KeyS')):0;
      const strafe=walk?(+pressed('KeyA')-pressed('KeyD')):0;
      const run=walk&&(sprint||pressed('ShiftLeft')||pressed('ShiftRight'));
      const thrust=walk&&(pressed('Space')||jumpFinger!==null);
      const guided=walk&&follow;
      const lift=ramp(boot,.53,.9);
      const testOptics=.12*Math.sin(TAU*clamp((boot-.16)/.27,0,1));
      const input={forward,strafe,follow:guided,angle:desired.yaw-PI,run,thrust,lift,trial,reduced:reduced.matches,testOptics};
      const count=Math.ceil(dt*90);
      let state;
      for(let i=0;i<count;i++){
        state=current.update(dt/count,input);
        if(runData&&!runData.done)advanceRoute(dt/count,state);
        if(guided){
          // Вращение шасси не тянет за собой направление взгляда.
          input.angle-=state.rotation;
          eyes.yaw-=state.rotation;
          desired.yaw-=state.rotation;
        }
      }
      current.sync(ramp(boot,.02,.16),ramp(boot,.17,.35));
      headlights();
      if(runData&&!hud.hidden)updateRoute();
      const {speed,range,active,edge,air,altitude}=state;
      const {model}=current;
      const vapor=world.steam(dt,reduced.matches||view==='pilot'?null:current.body,unit==='dread',
        run&&speed>5&&!air&&!reduced.matches&&view!=='pilot');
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
      if(tour)advanceTour(elapsed);
      if(unit==='dread'&&!walk&&pose==='legs'&&!tour){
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
      // Пружина только для внешней камеры. В кабине и на карте позиция
      // остаётся жёстко привязана к шасси. В конце торможения есть короткий отскок.
      if(walk&&view==='chase'&&!reduced.matches){
        const target=Math.min(speed*.103,baseZoom*.115);
        for(let i=0;i<count;i++){
          lagSpeed+=((target-lag)*34-lagSpeed*7.9)*dt/count;
          lag+=lagSpeed*dt/count;
        }
        rollLag+=(state.side*.046-state.turn*.23-rollLag)*(1-Math.exp(-dt*4));
      }else lag=lagSpeed=rollLag=0;
      const coasting=Math.abs(lag)+Math.abs(lagSpeed)+Math.abs(rollLag)>.003;
      const impact=world.stepFX(dt,!reduced.matches&&view!=='pilot');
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
        camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(eyes.radius+lag).add(aim);
        camera.position.x-=rollLag*Math.cos(yaw);camera.position.z+=rollLag*Math.sin(yaw);
        camera.position.y+=lag*.22+lagSpeed*.046;
        camera.position.y=Math.max(.35,camera.position.y);
      }
      // На дальних ракурсах отсечь проходящие перед камерой стены и опоры.
      const radius=camera.position.distanceTo(aim);
      world.clip.normal.subVectors(aim,camera.position).normalize();
      world.clip.constant=(unit==='dread'?10.5:5.5)-world.clip.normal.dot(aim);
      if(!weather){scene.fog.near=radius+1;scene.fog.far=radius+126}
      camera.lookAt(aim);
      const serviceActive=illuminate(dt);
      const animateWeather=weather?.update(dt,radius);
      if(window.vmRenderModel)window.vmRenderModel(renderer,scene,camera,request,current);
      else renderer.render(scene,camera);
      if(!runData?.done&&(shift||active||forward||strafe||vapor||demo||tour||coasting||impact||serviceActive||(boot>0&&boot<1)||animateWeather||runData?.time))request();
    }
    function lighting(detail){
      darkness=detail.night;
      nightButton.setAttribute('aria-pressed',String(darkness>.5));
      nightButton.title=darkness>.5?'Дневной свет':'Ночная площадка и фары';
      world.climate(detail);
      request();
    }
    function headlights(){
      const dread=unit==='dread',{body,model}=current;
      for(const {beam,flare,side} of headlamps){
        const power=ramp(boot,side<0?.85:.91,side<0?.92:1);
        beam.position.set(side*(dread?.425:.56),dread?-.14:.1,dread?5.43:1.55)
          .applyQuaternion(body.quaternion).add(body.position).applyQuaternion(model.quaternion).add(model.position);
        beam.target.position.set(side*2.7,.1,dread?17:14).applyQuaternion(model.quaternion).add(model.position);
        beam.intensity=(12+darkness*780)*power;
        flare.position.copy(beam.position);flare.visible=power>.01&&view!=='pilot';
        flare.scale.setScalar((.4+.68*darkness)*power);
        flare.material.opacity=.68*power;
      }
    }
    function scaleBuffer(){
      const scale=window.vmQuality?.resolution(canvas,1.8)??Math.min(devicePixelRatio||1,1.8);
      renderer.setPixelRatio(Math.min(scale,Math.sqrt(2350000/(width*height))));
      renderer.setSize(width,height,false);
    }
    function measure(){
      width=Math.max(1,root.clientWidth);height=Math.max(1,root.clientHeight);
      scaleBuffer();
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
      service=new T.SpotLight(0xffe6c6,0,36,.4,.72,2);
      service.visible=false;scene.add(service,service.target);
      for(const side of [-1,1]){
        const beam=new T.SpotLight(0xffebcc,0,33,.37,.63,2);
        const flare=new T.Sprite(new T.SpriteMaterial({map:world.glow,color:0xffe6c6,blending:T.AdditiveBlending,depthWrite:false}));
        scene.add(beam,beam.target,flare);headlamps.push({beam,flare,side});
      }
      weather=window.mountSceneWeather?.({T,scene,camera,renderer,ground:0,scale:1,redraw:request,onChange:lighting});
      on(nightButton,'click',()=>{
        if(window.setSiteNight&&weather)window.setSiteNight(darkness<=.5);
        else lighting({night:darkness<=.5?1:0,snow:0,wet:0,weather:'clear'});
      });
      resize=new ResizeObserver(measure);resize.observe(root);measure();
      on(window,'vm-quality',()=>{if(!dead&&!fallback){scaleBuffer();request()}});
    }catch(error){console.error(error);showFallback();return cleanup}
    on(canvas,'webglcontextlost',e=>{e.preventDefault();showFallback()});
    on(canvas,'webglcontextrestored',()=>load(unit));
    on(startButton,'click',()=>{
      if(!current||loading)return;
      if(course)return exitCourse();
      if(boot===0)return start();
      if(boot<1)return;
      changeMode(!walk);
      if(walk){play('servo',.18);play('motor',.095)}
      else play('motor',.046);
    });
    on(demoButton,'click',()=>{if(current&&!loading&&!walk)showDemo(!demo)});
    on(home,'click',()=>{if(course)return beginCourse();stopAudio();if(boot>0)play('stop');reset()});
    const speakerButton=find('.mx-sound');
    on(speakerButton,'click',()=>{
      sound=!sound;
      speakerButton.setAttribute('aria-pressed',String(sound));speakerButton.innerHTML=sound?speaker:silent;
      speakerButton.title=sound?'Выключить звук':'Включить звук';
      if(sound){if(boot>0)play('servo');if(boot===1)play('motor',walk?.095:.046)}else stopAudio();
    });
    for(const b of all('[data-pose]'))on(b,'click',()=>{if(!current||loading)return;stopTour();pose=b.dataset.pose;fit()});
    for(const b of all('[data-camera]'))on(b,'click',()=>{if(walk&&!loading&&!fallback)setCamera(b.dataset.camera)});
    for(const b of all('[data-zoom]'))on(b,'click',()=>zoom(Math.pow(.8,+b.dataset.zoom)));
    const pinch=()=>{const [a,b]=pointers.values();return Math.max(12,Math.hypot(a.x-b.x,a.y-b.y))};
    const pointer=e=>({x:e.clientX,y:e.clientY});
    on(canvas,'pointerdown',e=>{
      if(e.button!==0||!current||loading)return;
      stopTour();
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
    function syncFollow(){
      followButton.setAttribute('aria-pressed',String(follow));
      for(const b of all('[data-key="KeyA"],[data-key="KeyD"]')){
        const left=b.dataset.key==='KeyA';
        const text=(follow?'Шаг':'Поворот')+(left?' влево':' вправо');
        b.title=text+(left?' · A':' · D');
        b.setAttribute('aria-label',text);
      }
    }
    function toggleFollow(){
      follow=!follow;syncFollow();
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
      if(current.airborne())current.land();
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
      if(e.altKey||e.ctrlKey||e.metaKey||loading||fallback)return;
      if(e.code==='Escape'&&demo){e.preventDefault();showDemo(false);return}
      if(!walk)return;
      if(course&&e.code==='Escape'){e.preventDefault();exitCourse();return}
      if(runData?.done)return;
      if(e.code==='Escape'){e.preventDefault();play('motor',.046);changeMode(false);return}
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
      if(document.hidden){unkey();stopAudio()}else{last=performance.now();if(boot===1&&!runData?.done)play('motor',walk?.095:.046);request()}
    });
    load(unit);
    return cleanup;
  };
})();
