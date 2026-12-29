'use strict';
// Одна сцена для осмотра корпусов. Логика работающих приборов остаётся в их примерах.
window.createVollmondBench=({T,dialog,names,motion,open})=>{
  const stage=document.createElement('div');
  stage.className='vi-space';
  stage.innerHTML=`
    <div class="vi-viewport">
      <canvas tabindex="0" aria-label="Стол в 3D. Нажми на прибор для осмотра, потяни его для толчка. Потяни за коврик или нажми стрелку для поворота. Перетащи штекер на прибор или выбери подключение кнопкой. Масштаб прибора — плюс и минус, прямой вид — Home."></canvas>
      <span class="vi-tip" role="status">Загрузка моделей…</span>
      <span class="vi-dock" hidden aria-hidden="true"></span>
      <div class="vi-zoom" hidden>
        <button type="button" data-zoom="-1" aria-label="Отдалить">−</button>
        <button type="button" data-zoom="1" aria-label="Приблизить">+</button>
      </div>
    </div>
    <div class="vi-take" role="group" aria-label="Осмотреть прибор">
      ${Object.entries(names).map(([id,name])=>'<button type="button" aria-pressed="false" data-lift="'+id+'">'+name+'</button>').join('')}
      <button type="button" class="vi-return" hidden>Вернуть</button>
      <button type="button" class="vi-open" hidden>Открыть →</button>
      <div class="vi-links" role="group" aria-label="Подключение кабелей">
        <button type="button" data-plug="cassette" aria-pressed="false" disabled>Аудио · Плеер</button>
        <button type="button" data-plug="radio" aria-pressed="false" disabled>9 В · Рация</button>
      </div>
    </div>
    <div class="vi-gear">
      <label>Лампа<input type="range" min="-12" max="12" value="-8" aria-label="Положение лампы"></label>
      <label>Свет<input type="range" min="0" max="100" value="74" aria-label="Яркость лампы"></label>
      <button type="button" data-prop="tools" aria-pressed="true">Инструменты</button>
      <button type="button" data-prop="cables" aria-pressed="true">Провода</button>
      <button type="button" data-prop="note" aria-pressed="true">Записи</button>
    </div>`;
  const q=s=>stage.querySelector(s),canvas=q('canvas');
  let renderer;
  try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})}catch{return}
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,140);
  scene.background=new T.Color(0x151a1b);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const modern=!!T.SRGBColorSpace;
  if(modern)renderer.outputColorSpace=T.SRGBColorSpace;
  else renderer.outputEncoding=T.sRGBEncoding;
  let frame=0,last=0,dead=false,selected=null,yaw=.075,pitch=.65,dist=56,drag;
  const assets=new Set(),rays=new T.Raycaster(),pointer=new T.Vector2(),pi=Math.PI;
  const texture=map=>{
    assets.add(map);
    if(modern)map.colorSpace=T.SRGBColorSpace;
    else map.encoding=T.sRGBEncoding;
    map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    return map;
  };
  function painted(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);return texture(new T.CanvasTexture(c));
  }
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  const plastic=(color,metalness=.15,roughness=.53,map=null)=>new T.MeshStandardMaterial({color,metalness,roughness,map});
  const black=plastic(0x202428),rubber=plastic(0x16181a,0,.79);
  const dark=plastic(0x33373a,.42),bronze=plastic(0x856144,.5);
  function mesh(parent,g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m);
    assets.add(g);assets.add(m);o.castShadow=o.receiveShadow=true;
    o.position.set(x,y,z);parent.add(o);return o;
  }
  const box=(p,x,y,z,w,h,d,m)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);

  function wheel(p,x,y,z,r,h,m,horizontal=false){
    const o=mesh(p,new T.CylinderGeometry(r,r,h,22),m,x,y,z);
    if(!horizontal)o.rotation.x=pi/2;
    return o;
  }

  function sheet(p,x,y,z,w,h,m){
    const o=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);o.castShadow=false;return o;
  }
  let grainSeed=740;
  const noise=()=>((grainSeed=Math.imul(grainSeed,1664525)+1013904223>>>0)/4294967296);
  const mat=painted(1536,1024,(c,w,h)=>{
    c.fillStyle='#303d39';c.fillRect(0,0,w,h);
    for(let i=0;i<80;i++){
      c.fillStyle=i%5?'#b9bfaa22':'#bbc4b34a';
      c.fillRect(i*24,0,i%5?1:2,h);c.fillRect(0,i*24,w,i%5?1:2);
      c.fillRect(i*24,18,2,i%5?9:23);
    }
    for(let i=0;i<28000;i++){
      c.fillStyle=i%3?'#fbdfbf13':'#0c0d0e35';c.fillRect(noise()*w,noise()*h,noise()*3,1);
    }
    c.strokeStyle='#e2d9be20';
    for(let i=0;i<280;i++){
      const x=noise()*w,y=noise()*h;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+noise()**3*105,y+noise()*18-8);c.stroke();
    }
    c.font='bold 33px monospace';c.fillStyle='#c5cbaf70';c.fillText('A–03   /   SERVICE',148,189);
    c.strokeStyle='#b9bfaa55';c.lineWidth=2;
    for(const r of [78,98,132,174]){c.beginPath();c.arc(1190,752,r,0,2*pi);c.stroke()}
  });
  const grain=painted(1024,512,(c,w,h)=>{
    c.fillStyle='#422f24';c.fillRect(0,0,w,h);
    for(let i=0;i<6400;i++){
      c.fillStyle=i%2?'#bc846013':'#0f0b0d1b';
      c.fillRect(noise()*w-155,noise()*h,noise()*380,noise()*1.8);
    }
    for(let y=0;y<h;y+=128){
      c.fillStyle='#120e0c';c.fillRect(0,y,w,2);
      c.fillStyle='#93684d';c.fillRect(0,y+2,w,1);
    }
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(6,12);
  box(scene,0,0,-.8,300,300,1.3,plastic(0xffffff,.01,.79,grain));
  sheet(scene,0,0,0,66,44,plastic(0xffffff,.07,.87,mat));
  const tools=group(scene),cables=group(scene),note=group(scene,-8.5,9.3,.03);
  const props={tools,cables,note};
  const links={};
  note.rotation.z=-.115;
  const paper=painted(530,378,(c,w,h)=>{
    c.fillStyle='#ccbb96';c.fillRect(0,0,w,h);c.fillStyle='#7d8f8e55';
    for(let i=22;i<550;i+=22){c.fillRect(i,0,1,h);c.fillRect(0,i,w,1)}
    c.fillStyle='#813e29';c.fillRect(31,0,2,h);c.font='bold 34px monospace';c.fillText('РС–07С',56,55);
    c.fillStyle='#374254';c.font='27px monospace';c.fillText('М1   156,80   Север',55,120);
    c.fillText('М2   143,25   Караван',55,170);c.fillText('М3    89,40   Укрытие',55,220);
    c.fillText('М4   173,60   Резерв',55,270);
    c.strokeStyle='#44506b';c.lineWidth=3;c.strokeRect(48,237,392,44);
  });
  sheet(note,0,0,0,13,9,plastic(0xffffff,0,.9,paper));
  // Инструменты в сантиметровой сетке коврика. Ось профилей — локальная Y.
  {
    const chrome=plastic(0xc8cdcf,.78,.26),forged=plastic(0x899299,.66,.41);
    const oxide=plastic(0x40464b,.57,.45),grip=plastic(0x272d31,.046,.68);
    const resin=plastic(0xc9571d,.065,.51),contact=plastic(0xd2a05c,.72,.28);
    // Микрориски на стали и мелкое зерно мягких накладок.
    const wear=painted(256,256,(c,w,h)=>{
      let seed=903;
      const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      c.fillStyle='#eeeeee';c.fillRect(0,0,w,h);
      for(let i=0;i<2200;i++){
        c.fillStyle=i%3?'#68615a26':'#ffffff77';
        c.fillRect(random()*w,random()*h,.5+random(),1+random()**3*29);
      }
    });
    wear.wrapS=wear.wrapT=T.RepeatWrapping;
    for(const material of [chrome,forged,oxide,grip,resin]){
      material.map=wear;
      material.roughnessMap=wear;
    }
    function part(parent,geometry,material,x=0,y=0,z=0){
      const o=new T.Mesh(geometry,material);
      parent.add(o);o.position.set(x,y,z);return o;
    }
    // Сечения задают положение, два радиуса и смещение осевой линии.
    function profile(p,m,rows,segments=20,offset=0,span=pi*2){
      const g=new T.LatheGeometry(rows.map(([y,r])=>new T.Vector2(r,y)),segments,offset,span);
      const points=g.attributes.position;
      for(let i=0;i<=segments;i++){
        const a=offset+i*span/segments;
        rows.forEach(([y,r,x=0,rz=r],j)=>points.setXYZ(i*rows.length+j,x+r*Math.sin(a),y,rz*Math.cos(a)));
      }
      g.computeVertexNormals();
      if(span===pi*2){
        const normal=g.attributes.normal;
        for(let i=0;i<rows.length;i++){
          const j=i+segments*rows.length;
          const n=new T.Vector3().fromBufferAttribute(normal,i).add(new T.Vector3().fromBufferAttribute(normal,j)).normalize();
          normal.setXYZ(i,n.x,n.y,n.z);normal.setXYZ(j,n.x,n.y,n.z);
        }
      }
      return part(p,g,m);
    }
    const spindle=(p,m,a,b,r,ch=.025,n=20)=>profile(p,m,[
      [a,0],[a,r-ch],[a+ch,r],[b-ch,r],[b,r-ch],[b,0]
    ],n);
    function forging(p,m,outline,d,edge){
      const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));
      const g=new T.ExtrudeGeometry(shape,{depth:d-2*edge,bevelSize:edge,bevelThickness:edge,bevelSegments:2});
      g.translate(0,0,edge-d/2);
      return part(p,g,m);
    }

    // Отвёртка лежит на утолщении рукоятки и плоском шлице.
    const driver=group(tools,-16.99,-2.36,.779);
    driver.rotation.set(-.073,0,-.16,'ZXY');
    const handle=[[-3.44,0],[-3.44,.45],[-3.32,.68],[-3.06,.782],[-2.8,.8],[-1.88,.84],
      [-1,.829],[.18,.719],[1.19,.55],[1.83,.48],[2.12,.52],[2.38,.568],[2.61,.534],[2.68,.388],[2.68,0]];
    profile(driver,grip,handle,36);
    // Объёмные продольные вставки следуют за изгибом резиновой оболочки.
    for(let i=0;i<6;i++) {
      const strip=profile(driver,resin,[[-3.23,.687],[-3.03,.79],[-2.78,.818],[-1.88,.864],
        [-1,.85],[.18,.741],[1.19,.571],[1.63,.515],[1.78,.466]],5,i*pi/3-.16,.32);
      strip.rotation.y=.47;
    }
    spindle(driver,resin,-3.12,-2.96,.81,.033,28);
    spindle(driver,oxide,-3.473,-3.412,.427,.02);
    spindle(driver,resin,2.14,2.49,.602,.044,28);
    for(const [y,r] of [[-2.85,.827],[-2.73,.833],[1.16,.592],[1.34,.565],[1.51,.545],[1.68,.528],[1.85,.519]])
      spindle(driver,rubber,y,y+.074,r,.028,24);
    spindle(driver,chrome,2.62,3.04,.34,.036,10);
    spindle(driver,oxide,2.95,3.16,.269,.03);
    spindle(driver,chrome,3.02,8.48,.15,.022,14);
    profile(driver,oxide,[[8.35,.143],[8.46,.157],[8.72,.167,0,.116],[9.03,.205,0,.087],
      [9.58,.205,0,.067],[9.72,.195,0,.046],[9.72,0]],14);
    forging(driver,chrome,[[-.19,9.69],[.19,9.69],[.19,9.75],[-.19,9.75]],.079,.009);

    // Стальные длинногубцы. Зубья входят в профиль губок, к носку уменьшается толщина поковки.
    const pliers=group(tools,4.52,8.14,.466);
    pliers.rotation.z=1.48;
    for(const side of [-1,1]){
      const mirror=path=>path.map(([x,y])=>[x*side,y]);
      const edge=[[.07,.02],[.39,-.08],[.721,.27],[.69,.75],[.56,1.27],[.393,2.47],
        [.242,3.85],[.127,3.88]];
      for(let i=0;i<13;i++)edge.push([.114,3.77-.135*i],[.165,3.70-.135*i]);
      edge.push([.09,2.03],[.071,1.79],[.177,1.55],[.23,1.33],[.205,1.21],[.081,1.04],[.06,.55]);
      const jaw=forging(pliers,forged,mirror(edge),.684,.021).geometry;
      const v=jaw.attributes.position;
      for(let i=0;i<v.count;i++)v.setZ(i,v.getZ(i)*(1-.166*Math.max(0,v.getY(i)-.83)));
      jaw.computeVertexNormals();
      forging(pliers,chrome,mirror([[.087,.61],[.097,1.04],[.213,1.2],[.283,.986],[.286,.63]]),.691,.01);
      forging(pliers,forged,mirror([[.06,-.3],[.58,-.12],[.73,-.51],[1.02,-1.39],[.659,-1.45],[.524,-1.15]]),.55,.058);
      const bend=rows=>rows.map(([y,x,r,rz])=>[y,r,x*side,rz]);
      profile(pliers,resin,bend([[-6.14,1.04,0,0],[-6.11,1.04,.246,.252],[-6.02,1.058,.383,.418],
        [-5.81,1.074,.44,.46],[-5.48,1.124,.45,.465],[-4.45,1.174,.444,.452],[-3.41,1.147,.419,.43],
        [-2.32,1.02,.377,.383],[-1.72,.916,.36,.359],[-1.48,.863,.502,.45],[-1.36,.822,.511,.465],
        [-1.22,.81,.461,.429],[-1.15,.783,.32,.321],[-1.15,.783,0,0]]));
      profile(pliers,grip,bend([[-6.13,1.04,0,0],[-6.121,1.04,.272,.253],[-6.02,1.058,.39,.425],
        [-5.81,1.074,.458,.466],[-5.61,1.104,.469,.466],[-5.6,1.104,.43,.423]]));
      // Тот же угловой шаг, что у рукоятки. Кромки накладок сходятся заподлицо.
      profile(pliers,grip,bend([[-5.37,1.13,.436,.446],[-5.34,1.131,.467,.48],
        [-4.45,1.174,.47,.466],[-3.41,1.147,.436,.455],[-2.32,1.02,.397,.407],
        [-1.94,.954,.39,.39],[-1.91,.949,.356,.357]]),11,side>0?-.2*pi:-.9*pi,1.1*pi);
      for(let i=0;i<5;i++){
        const y=-2.24-.235*i,x=side*(1.015+.025*i);
        const r=.398+.011*i;
        profile(pliers,oxide,[[y-.048,r-.016,x],[y,r+.038,x],[y+.048,r-.016,x]],4,-.2*pi,.4*pi);
      }
    }
    const joint=group(pliers);
    joint.rotation.x=pi/2;
    spindle(joint,oxide,-.386,.386,.764,.06,32);
    spindle(joint,chrome,.35,.416,.668,.032,32);
    spindle(joint,forged,.383,.433,.543,.018,32);
    spindle(joint,oxide,.433,.45,.355,.006,24);
    spindle(joint,chrome,.445,.501,.265,.022,22);
    spindle(joint,black,.501,.505,.124,.001,6);

    // Шайбы со сквозным отверстием и два винта с витой резьбой.
    for(const [x,y,r,m] of [[16.46,3.54,.385,chrome],[17.71,2.73,.433,contact],[16.66,1.99,.53,forged],[17.88,.32,.372,chrome]]){
      const ring=group(tools,x,y,0);
      ring.rotation.x=pi/2;
      profile(ring,m,[[.024,r*.48],[0,r*.54],[0,r-.028],[.028,r],[.108,r],[.128,r-.024],
        [.128,r*.54],[.106,r*.48],[.024,r*.48]],24);
    }
    for(const [x,y,a] of [[16.52,-.72,.08],[17.64,-2.4,-.342]]){
      const fastener=group(tools,x,y,.231);
      fastener.rotation.set(-.103,0,a,'ZXY');
      spindle(fastener,chrome,-.944,-.645,.303,.055);
      spindle(fastener,black,-.95,-.941,.16,.003,6);
      spindle(fastener,forged,-.662,.91,.108,.023,12);
      const turns=Array.from({length:85},(_,i)=>new T.Vector3(.112*Math.sin(i*pi/4),-.562+i*.0171,.112*Math.cos(i*pi/4)));
      part(fastener,new T.TubeGeometry(new T.CatmullRomCurve3(turns),84,.028,4,false),chrome);
    }
    // До изгиба на коврике участок неподвижен. Далее строим гибкую часть до штекера.
    function cord(points,r,m){
      const curve=new T.CatmullRomCurve3(points.map(([x,y,z=r+.006])=>new T.Vector3(x,y,z)));
      part(cables,new T.TubeGeometry(curve,Math.ceil(curve.getLength()*3),r,9,false),m);
    }
    cord([[-116,-7,-.02],[-66,0,-.02],[-39,-3,-.02],[-35,-6,-.019],[-33,-6.5],[-23,-6.5],[-18,-9.6],[-14,-9.89]],.124,grip);
    const jack=new T.Group();
    profile(jack,black,[[-.16,.132],[.08,.181],[.85,.27],[.93,.28],[1,.253],[1,0]]);
    for(let i=0;i<5;i++)spindle(jack,rubber,.065+i*.154,.145+i*.154,.214+i*.016,.021,16);
    spindle(jack,oxide,.91,2.49,.36,.082,28);
    spindle(jack,chrome,.981,1.086,.366,.022,24);
    spindle(jack,chrome,2.167,2.453,.363,.04,24);
    spindle(jack,rubber,2.462,2.641,.282,.024,18);
    spindle(jack,black,2.608,3.801,.157,.028,14);
    spindle(jack,contact,2.63,3.278,.172,.017,16);
    spindle(jack,contact,3.337,3.727,.172,.017,16);
    profile(jack,contact,[[3.779,.171],[3.885,.144],[4.048,.186],[4.174,.043],[4.175,0]],18);
    cord([[116,19,-.035],[62,25,-.035],[50,37,-.035],[35,33,-.035],[21,26,-.035],[20.35,22.1],[19.9,12],[19.75,2],[20.33,-5],[18,-9.9]],.105,resin);
    const plug=new T.Group();
    spindle(plug,grip,-.06,.9,.186,.039,18);
    for(let i=0;i<4;i++)spindle(plug,rubber,.185*i,.185*i+.103,.223,.037,16);
    spindle(plug,grip,.737,2.172,.29,.079,18);
    spindle(plug,resin,1.78,1.89,.297,.017,18);
    spindle(plug,chrome,2.161,2.857,.172,.019,18);
    spindle(plug,black,2.849,2.867,.127,.006,16);

    batchParts(tools);
    batchParts(cables);
    makeLead('cassette',jack,grip,.124,2.64,[-14,-9.89],[-4.31,-8.46,.366],-pi/2+.033);
    makeLead('radio',plug,resin,.105,2.17,[18,-9.9],[7.54,-8.92,.297],1.29);
  }

  // РС-07С. Статическая сборка из spectr.js в миллиметрах.
  // Только внешние детали. Код приёмника и отдельный WebGL-контекст здесь не нужны.
  function radioModel(){
    const root=new T.Group(),turn=pi*2, clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
    const strobes=[],panel={sws:[],lights:[]},swNames=['НОЧЬ','ЗВУК','БЛОК'];
    function finishRandom(seed) {
        return () => (seed = seed * 16807 % 2147483647) / 2147483647;
    }
    function finishTexture(canvas, colour = false) {
        const map = new T.CanvasTexture(canvas);
        if (colour) map.colorSpace = T.SRGBColorSpace;
        map.anisotropy = 4;
        return map;
    }
    let stockGrain;
    function printGrain(ctx, width, height, opacity, offset) {
        if (!stockGrain) {
            stockGrain = document.createElement('canvas');
            stockGrain.width = stockGrain.height = 384;
            const c = stockGrain.getContext('2d');
            const random = finishRandom(1985);
            const pixels = c.createImageData(384, 384);
            for (let i = 0; i < pixels.data.length; i += 4) {
                const v = (random() + random()) * 128;
                pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
                pixels.data[i + 3] = 255;
            }
            c.putImageData(pixels, 0, 0);
            for (let i = 0; i < 1550; i++) {
                const x = random() * 384, y = random() * 384;
                c.strokeStyle = i % 2 ? '#fefcf495' : '#1f130d99';
                c.lineWidth = random() * 2;
                c.beginPath();
                c.moveTo(x, y);
                c.lineTo(x + 11 * random() - 3, y + 9 * random() - 4.5);
                c.stroke();
            }
        }
        ctx.save();
        ctx.fillStyle = ctx.createPattern(stockGrain, 'repeat');
        ctx.translate(-offset, -offset);
        ctx.globalCompositeOperation = 'overlay';
        for (const scale of [1, 3.75, 18]) {
            ctx.save();
            ctx.scale(scale, scale);
            ctx.globalAlpha = opacity / Math.sqrt(scale);
            ctx.fillRect(0, 0, (width + offset) / scale, (height + offset) / scale);
            ctx.restore();
        }
        ctx.restore();
    }
    const rng=finishRandom(45800);
    let volKnob,pwrKnob;
    const mat=(color,metalness=.2,roughness=.65,more={})=>new T.MeshStandardMaterial({color:new T.Color(color),roughness,metalness,...more});
    const plain=(color,more={})=>new T.MeshBasicMaterial({color:new T.Color(color),...more});
    const black=mat(0x171613,.24,.68),rubber=mat(0x262522,.07,.87),steel=mat(0xa6a39c,.54,.42),rim=mat(0x544d42,.48,.5),copper=mat(0xbc7741,.5,.5),ivory=mat(0xede3c5,.13,.5),inside=mat(0x090908,.1,.76),red=mat(0xda6123,.29,.45);
    const mesh=(geom,material,x,t,z,parent=root)=>{const a=new T.Mesh(geom,material);a.position.set(x,70-t,z);parent.add(a);return a};
    const geo=new Map();
    function rounded(w,h,d,r){
        r=Math.min(w/2-.001,h/2-.001,d/2-.001,r);
        const key=[w,h,d,r].join();
        if(geo.has(key))return geo.get(key);
        const nSeg=Math.min(w,h,d)<5?3:5;
        const g=new T.BoxGeometry(w,h,d,nSeg,nSeg,nSeg);
        if(r>0){
            const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
            for(let i=0;i<p.count;i++){
                const start=new T.Vector3().fromBufferAttribute(p,i),axis=new T.Vector3().fromBufferAttribute(n,i);
                const half=new T.Vector3(w/2,h/2,d/2);
                const s=start.clone().divide(half);
                const inner=half.clone().addScalar(-r);
                const v=new T.Vector3(Math.sign(s.x),Math.sign(s.y),Math.sign(s.z)).multiply(inner);
                const normal=s.clone();
                for(const ax of ['x','y','z']) normal[ax]=Math.sign(normal[ax])*Math.max(0,Math.abs(normal[ax])-1/nSeg);
                normal.normalize();
                v.addScaledVector(normal,r);
                p.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,normal.x,normal.y,normal.z);
                if(axis.z)uv.setXY(i,.5+axis.z*v.x/w,.5+v.y/h);
                else if(axis.y)uv.setXY(i,.5+v.x/w,.5-axis.y*v.z/d);
                else uv.setXY(i,.5-axis.x*v.z/d,.5+v.y/h);
            }
        }
        geo.set(key,g);return g;
    }
    function keycap(w,h,d,r,textureHeight){
        const id='cap-'+[w,h,d,r,textureHeight].join();
        if(geo.has(id))return geo.get(id);
        const g=rounded(w,h,d,r).clone();
        const {position,uv}=g.attributes;
        const painted=textureHeight-40;
        const front=g.groups.find(f=>f.materialIndex===4);
        const face=new Set(g.index.array.subarray(front.start,front.start+front.count));
        for(let i=0;i<uv.count;i++){
            const x=position.getX(i)/w+.5,y=position.getY(i)/h+.5,z=position.getZ(i)/d+.5;
            if(face.has(i))uv.setXY(i,x,(40+y*painted)/textureHeight);
            else uv.setXY(i,.025+.95*(.6*x+.4*y),(5+28*z)/textureHeight);
        }
        geo.set(id,g);
        return g
    }
    function box(x,t,z,w,h,d,r,m){return mesh(rounded(w,h,d,r),m,x,t,z)}
    function cyl(x,t,z,r,len,m,front=false,r2=r,n=r<4?12:24){
        const c=mesh(new T.CylinderGeometry(r,r2,len,n),m,x,t,z);
        if(front)c.rotation.x=pi/2;
        return c;
    }
    function ring(x,t,z,r,b,m){return mesh(new T.TorusGeometry(r,b,5,r<4?16:24),m,x,t,z)}
    function plate(x,t,z,w,h,m){return mesh(new T.PlaneGeometry(w,h),m,x,t,z)}
    function paint(w,h,draw){
        const cv=document.createElement('canvas');cv.width=w;cv.height=h;
        const c=cv.getContext('2d');draw(c,w,h);
        return finishTexture(cv,true)
    }
    function txt(c,s,x,y,size,color,weight='bold',family='Arial',align='center',max=2000){
        c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.font=weight+' '+size+'px '+family;c.fillText(s,x,y,max)
    }
    const faceMaterials=new Map();
    function face(x,t,z,w,h,texture){
        if(!faceMaterials.has(texture))faceMaterials.set(texture,plain(0xffffff,{map:texture,transparent:true,depthWrite:false}));
        return plate(x,t,z,w,h,faceMaterials.get(texture))
    }
    const shadeMap=paint(192,192,c=>{
        let g=c.createRadialGradient(96,96,39,96,96,95);g.addColorStop(0,'#000e');g.addColorStop(.52,'#0804007f');g.addColorStop(1,'#0e060000');c.fillStyle=g;c.fillRect(0,0,192,192)
    });
    function screw(x,t,z,r=1.65,back=false){
        const dir=back?-1:1;
        const a=face(x,t,z+.04*dir,r*5,r*5,shadeMap);if(back)a.rotation.y=pi;
        cyl(x,t,z+.14*dir,r+.3,.24,inside,true);
        ring(x,t,z+.26*dir,r-.06,.24,rim);
        cyl(x,t,z+.33*dir,r-.24,.39,steel,true);
        box(x,t,z+.57*dir,r*1.52,.46,.12,.04,black).rotation.z=rng()*pi
    }
    function scratches(c,w,h,seed,density=1){
        const rnd=finishRandom(seed);
        c.save();
        printGrain(c,w,h,.58,seed%200);
        for(let i=0;i<density*(w*h)/570;i++){
            const x=rnd()*w,y=rnd()*h,a=rnd()*5,len=1+rnd()**6*58;
            c.strokeStyle=i%2?'#f4e3c9':'#180c04';c.lineWidth=.36+rnd()*1.7;c.globalAlpha=.08+rnd()**2*.72;
            c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len);c.stroke()
        }
        c.restore()
    }
    // Единая карта фактуры формованного пластика и крашеного металла.
    const grain=paint(384,384,(c,w,h)=>{
        c.fillStyle='#888';c.fillRect(0,0,w,h);printGrain(c,w,h,.84,0);
    });
    grain.colorSpace=T.NoColorSpace;
    const grip=mat(0x2d2926,.10,.78,{bumpMap:grain,bumpScale:.19});
    function patina(w,h,base,seed,mark){
        const k=mark?10:4;
        const texture=paint(w*k,h*k,(c,W,H)=>{
            c.fillStyle=base;c.fillRect(0,0,W,H);
            const g=c.createLinearGradient(0,0,W,H);
            g.addColorStop(0,'#e5c49830');g.addColorStop(.38,'#52321d33');g.addColorStop(.65,'#120a0512');g.addColorStop(1,'#bd884b30');
            c.fillStyle=g;c.fillRect(0,0,W,H);
            c.strokeStyle='#c19e7538';c.lineWidth=2*k;c.strokeRect(0,0,W,H);
            if(mark)mark(c,W,H);
            scratches(c,W,H,seed,.68);
        });
        return mat(0xffffff,.16,.71,{map:texture,bumpMap:grain,bumpScale:.105});
    }
    const shell=patina(98,173,'#54524e',2709),brown=patina(93,100,'#373332',668),dark=patina(80,54,'#393733',9992);
    function paintKey(c,s){
        const red=s==='ВВОД';
        const w=144,h=126;
        c.fillStyle=red?'#642e17':'#1c1b19';c.fillRect(0,0,w,h);
        c.fillStyle=red?'#aa5729':'#35322b';c.fillRect(0,0,w,86);
        c.strokeStyle='#d5c9ad66';c.lineWidth=2;c.strokeRect(4,4,w-8,78);
        c.strokeStyle='#191715bb';c.strokeRect(8,8,w-16,70);
        txt(c,s,72,46,s.length>1?34:55,red?'#291706':'#e6d9bb','bold','Arial','center',114);
        if(/^[1-4]$/.test(s))txt(c,'M'+s,115,22,17,'#c7b598');
        scratches(c,w,h,s.charCodeAt(0)*281,.8);

    }
    const tape=paint(512,244,(c,w,h)=>{
        c.fillStyle='#ad9b7a';c.fillRect(0,0,w,h);
        c.fillStyle='#d5c6a4';c.fillRect(6,5,w-12,h-10);
        c.fillStyle='#73543224';
        for(let i=0;i<5;i++)c.fillRect(18,45+i*40,w-36,2);
        c.fillStyle='#91331c';c.fillRect(18,h-26,32,8);scratches(c,w,h,5231)
    });
    const readout=paint(1080,472,(c,w,h)=>{
        const ink='#87cdff',hot='#e1f4ff',base='#061222',glow='#3995ff';
        c.fillStyle=base;c.fillRect(0,0,w,h);
        function line(x,y,a,b,stroke=ink,thick=3){
            c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=stroke;c.lineWidth=thick;c.stroke()
        }
        function word(s,x,y,size,color=ink,align='left',mw=1012){
            txt(c,s,x,y,size,color,'bold','Terminus, monospace',align,mw)
        }
        function badge(s,x=167,y=19,width=200){
            c.fillStyle=ink;c.fillRect(x,y,width,65);word(s,x+width/2,y+32,63,base,'center',width-18)
        }
        function number(d,x,y){
            let mask=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'][d]||(d==='-'?'g':'');
            c.save();c.translate(x,y);
            for(const [letter,px,py,a,len] of [['a',13,0,0,101],['g',13,104,0,101],['d',13,208,0,101],['b',117,4,1,95],['c',117,109,1,95],['e',9,109,1,95],['f',9,4,1,95]]){
                c.save();c.translate(px,py);c.rotate(Math.PI*a/2);
                const lit=mask.includes(letter);
                c.fillStyle=lit?hot:ink+'12';
                c.shadowColor=glow;c.shadowBlur=lit?18:0;
                c.beginPath();c.moveTo(0,0);c.lineTo(13,-12);c.lineTo(len-13,-12);c.lineTo(len,0);c.lineTo(len-13,12);c.lineTo(13,12);c.closePath();c.fill();c.restore()
            }
            c.restore()
        }
        const s=3,num='17360';
        let gr=c.createRadialGradient(528,207,0,525,215,580);
        gr.addColorStop(0,glow+'24');gr.addColorStop(1,glow+'04');c.fillStyle=gr;c.fillRect(0,0,w,h);
        c.shadowColor=glow;c.shadowBlur=8;
        line(47,25,47,83,ink,8);line(22,25,47,56,ink,8);line(47,56,72,25,ink,8);
        for(let j=0;j<4;j++){c.fillStyle=j*2<s?hot:ink+'32';c.fillRect(72+j*20,69-j*15,12,14+j*15)}
        badge('ПАУЗА');word('М4  РЕЗЕРВ',401,51,65,hot,'left',482);
        c.lineWidth=7;c.strokeStyle=ink;c.strokeRect(911,26,122,52);c.fillStyle=ink;c.fillRect(1037,39,11,26);
        for(let b=0;b<4;b++)c.fillRect(921+b*28,35,21,34);
        line(23,101,1057,101,ink+'a0',3);c.shadowBlur=0;
        for(let j=0;j<5;j++)number(num[j],46+156*j+(j>=3?49:0),139);
        c.fillStyle=hot;c.shadowColor=glow;c.shadowBlur=14;c.fillRect(505,330,31,31);
        word('МГц',950,186,87,ink,'center',165);
        c.shadowBlur=0;word('ГР 100',951,300,53,ink,'center',165);
        line(23,389,1057,389,ink+'55',3);
        for(let j=0;j<20;j++){c.fillStyle=j<8?ink:ink+'23';c.fillRect(35+j*51,409,40,26)}
        c.fillStyle='#00000021';for(let j=1;j<h;j+=5)c.fillRect(0,j,w,1.3);
    });
    const spectrum=paint(540,110,(c,w,h)=>{
        c.fillStyle='#071320';c.fillRect(0,0,w,h);
        c.fillStyle='#254260';c.fillRect(0,2,w,2);
        txt(c,'ЭФИР',54,49,32,'#c7def2','bold','Terminus, monospace');
        c.fillStyle='#152a40';c.fillRect(96,10,430,89);
        for(let x=102;x<524;x+=7){
            const y=8+8*rng()+58*Math.exp(-((x-311)**2)/72);
            c.fillStyle='#679dc6';c.fillRect(x,88-y,4,y)
        }
    });
    function assemble(){
        caseBack();
        box(0,111,.3,107.6,222,4,1.8,inside);
        box(0,111,11.5,108,222,20.5,5.5,shell);
        box(0,1.6,0,108,6,43,2.9,grip);
        box(0,4.2,0,108,2.6,43,1.27,black);
        box(0,222,0,109,4,44,1.8,black);
        box(0,245,0,108,45.6,43,4.4,brown);
        box(0,267,0,109,6,44,2.8,grip);
        for(const x of [-49,49]){
            box(x,184.8,20.4,7.6,66,5.1,2.2,rim);
            for(let j=0;j<9;j++)box(x,179+j*4,23.1,6.1,1.45,.95,.45,black);
            for(const y of [10.5,158.5,214])screw(x*.977,y,23+(y>148?.1:-1.19),1.65);
            for(const y of [229,261])screw(x,y,21.58,1.59);
        }
        createSpectr();
        box(0,185.3,22.3,90,72.0,3.4,1.5,brown);
        box(0,185.3,24,87.6,70.2,1.8,.88,inside);
        const shortcuts=['ПАМ','МЕНЮ','СКАН'];
        const keys=['1','2','3','СБР','4','5','6','ВВОД','7','8','9','+','◀','0','▶','−'];
        // По 8 пикселей с каждого края ячейки защищают надписи на дальних планах.
        const atlas=paint(640,710,(c)=>{
            [...keys,...shortcuts].forEach((s,i)=>{
                c.save();c.translate(8+160*(i%4),8+142*Math.floor(i/4));paintKey(c,s);c.restore();
            });
        });
        const standard=mat(0xffffff,.2,.6,{map:atlas,bumpMap:grain,bumpScale:.075});
        const mode=standard.clone();mode.color.setRGB(.63,.86,.83);mode.metalness=.42;
        function key(i,x,y,w,h){
            const geometry=keycap(w,h,5.1,1.32,126).clone(),uv=geometry.attributes.uv;
            for(let n=0;n<uv.count;n++)uv.setXY(n,
                (8+160*(i%4)+144*uv.getX(n))/640,
                1-(8+142*Math.floor(i/4)+126*(1-uv.getY(n)))/710);
            mesh(geometry,i<16?standard:mode,x,y,26.5);
        }
        for(let i=0;i<16;i++)key(i,(i%4-1.5)*21.42,171.37+Math.floor(i/4)*13.61,20.03,12.05);
        for(let i=0;i<3;i++)key(i+16,(i-1)*28.57,157.45,27.08,10.64);
        box(0,244.15,21.5,94,42.55,1.75,.84,rim);
        box(0,244.15,22.24,93,42.36,1.31,.64,black);
        const strip=face(0,244.05,23.26,90.5,43.1,tape);strip.rotation.z=.014;
        for(const x of [-54,54]){
            const sign=x<0?-1:1;
            box(x,135,-4,3.1,171,25,1.5,grip);
            for(let j=0;j<30;j++)box(x+sign*1.4,64+j*5.1,-4,1.72,2.8,24,.75,rubber);
            box(x,36,6,4.8,39,18,1.6,black);
            box(x+sign*2,36,6,5.9,34,14,2,x<0?red:black);
            for(let j=0;j<9;j++){
                box(x+sign*4.77,24+j*3,6,1.42,1.35,11,.66,x<0?red:rim);
            }
        }
        for(const [x,r,fn] of [[-34,12.2,'power'],[-1.4,11.4,'vol']]){
            const group=new T.Group();root.add(group);group.position.set(x,0,0);
            if(fn==='power')pwrKnob=group;else volKnob=group;
            const knob=o=>{o.position.x-=x;group.add(o);return o};
            knob(cyl(x,0,0,r+1.6,4,steel));
            knob(cyl(x,-2,0,r+.5,1.3,black));
            knob(cyl(x,-3.3,0,r,2,rim));
            knob(cyl(x,-9.6,0,r-.5,11,grip));
            for(let j=0;j<32;j++){
                let a=turn*j/32;
                knob(box(x+(r-.5)*Math.cos(a),-9.7,(r-.5)*Math.sin(a),1.25,9.78,1.23,.54,black)).rotation.y=-a
            }
            knob(cyl(x,-15.34,0,r-.98,1.2,black));
            knob(cyl(x,-16.13,0,r-2.9,.45,rim));
            knob(box(x,-16.55,r-3,1.9,.48,5,.2,fn==='power'?red:ivory));
            knob(box(x,-10.3,r+.22,2.38,9.3,.96,.44,fn==='power'?red:ivory));
            knob(cyl(x,-4.58,0,r+.66,1.45,fn==='power'?copper:steel));
        }
        const ax=34;
        for(const [t,r,h,m] of [[0,10.8,4,black],[-2.8,10.5,2,steel],[-5,9,3,copper],[-8.3,9.75,4.2,rim],[-11.2,9,2,black]])cyl(ax,t,0,r,h,m);
        cyl(ax,-22,0,5.6,21,grip,false,8.65);
        for(let i=0;i<6;i++)cyl(ax,-13-i*3.1,0,8.85-i*.48,1.55,black);
        cyl(ax,-44,0,3.75,28,grip,false,5.7);
        cyl(ax,-35.6,0,5.57,2.53,brown);
        cyl(ax,-57,0,4.05,2.5,rim);
        cyl(ax,-39,0,1.99,51,steel),cyl(ax,-63,0,3.54,10,rubber),cyl(ax,-59,0,3.62,1.74,copper),mesh(new T.SphereGeometry(3.54,20,12),rubber,ax,-67,0);
        makeClip();makeCover();makePort(34,'headset');makePort(-34,'charger')
    }
    function caseBack(){
        const frame=new T.Shape(),well=new T.Path();
        function roundPath(p,x,y,w,h,r){
            const right=x+w,top=y+h;
            p.moveTo(x+r,y);p.lineTo(right-r,y);p.quadraticCurveTo(right,y,right,y+r);
            p.lineTo(right,top-r);p.quadraticCurveTo(right,top,right-r,top);
            p.lineTo(x+r,top);p.quadraticCurveTo(x,top,x,top-r);
            p.lineTo(x,y+r);p.quadraticCurveTo(x,y,x+r,y)
        }
        roundPath(frame,-52,-109,104,218,5);
        roundPath(well,-39,-92,78,100,6);
        frame.holes.push(well);
        const shape=new T.ExtrudeGeometry(frame,{depth:19,bevelThickness:2,bevelSize:2,bevelSegments:4,curveSegments:4});
        const {position:p,uv,normal:n}=shape.attributes;
        for(let i=0;i<p.count;i++){
            const side=Math.abs(n.getX(i))>.75,cap=Math.abs(n.getY(i))>.75;
            uv.setXY(i,side?(p.getZ(i)+2)/23:.5-p.getX(i)/108,cap?(p.getZ(i)+2)/23:.5+p.getY(i)/222);
        }
        mesh(shape,dark,0,111,-19.5);
    }
        function rear(x,t,z,w,h,texture){
        const q=face(x,t,z,w,h,texture);q.rotation.y=pi;return q
    }
    function label(text,size=49,fill='#d5ccab'){
        return paint(520,84,c=>txt(c,text,260,44,size,fill,'bold','Terminus, monospace','center',499))
    }
    function makeClip(){
        box(0,51,-22.38,36,82,3.8,1.88,shell);
        box(0,23,-25.1,34,13,5,1.9,black);
        const axle=cyl(0,22,-29,4.4,39,steel);axle.rotation.z=pi/2;
        for(const x of [-14,14])cyl(x,22,-29,5.1,6.1,rim).rotation.z=pi/2;
        const wire=[];
        for(let i=0;i<=128;i++){
            const angle=i*turn/16;
            wire.push(new T.Vector3((i/128-.5)*18,5*Math.cos(angle),-5*Math.sin(angle)));
        }
        mesh(new T.TubeGeometry(new T.CatmullRomCurve3(wire),110,.85,6,false),steel,0,22,-29);
        const metal=box(0,56,-31,30,63,3.5,1.55,dark);metal.rotation.x=.033;
        const lip=box(0,86,-29,30,9,5,2,black);lip.rotation.x=-.58;
        for(const x of [-11.5,11.5])box(x,57,-33,2.1,48,1.6,.79,rim).rotation.x=.033;
        const mark=paint(385,150,(c,w,h)=>{
            c.strokeStyle='#b79869';c.lineWidth=7;c.beginPath();c.moveTo(32,40);c.lineTo(114,40);c.lineTo(135,17);c.lineTo(168,72);c.lineTo(200,24);c.lineTo(221,40);c.lineTo(353,40);c.stroke();
            txt(c,'ВОЛНА',192,110,66,'#e1d3ac','bold','Arial','center',352)
        });
        rear(0,51.5,-32.83,18.9,7.35,mark).rotation.x=.033;
        for(let i=0;i<4;i++)box(0,71+i*2.7,-33.5+i*-.087,16,1.3,1.1,.5,black)
    }
    let hatch;
    function makePort(x,k){
        const audio=k==='headset';
        box(x,45,-22,23,29,3.9,1.8,brown);
        const start=root.children.length;
        box(x,44.8,-28,20.2,25,3,1.5,grip);
        box(x,57,-27.9,11.6,4.2,3.2,1.53,rubber);
        cyl(x,32,-26.7,1.74,16.3,rim).rotation.z=pi/2;
        const icon=paint(160,160,c=>{
            c.strokeStyle=c.fillStyle='#b2ab95';c.lineWidth=14;c.lineCap='round';
            if(audio){
                c.beginPath();c.arc(80,82,51,pi,2*pi);c.stroke();
                c.fillRect(22,80,30,45);c.fillRect(108,80,30,45);
            }else{
                c.beginPath();c.moveTo(86,12);c.lineTo(32,93);c.lineTo(73,93);c.lineTo(58,150);c.lineTo(123,63);
                c.lineTo(84,63);c.lineTo(110,12);c.fill()
            }
        });
        rear(x,44,-29.56,12,12,icon);
        box(x,54,-29.58,11,1.22,.7,.33,rim);
        if(!audio){
            hatch=new T.Group();
            hatch.position.set(x,70-32,-26.7);
            for(const part of root.children.slice(start)){
                part.position.sub(hatch.position);hatch.add(part);
            }
        }
        rear(x,65,-21.65,24,4.1,label(audio?'ГАРНИТУРА':'ВХОД  9 В',69));
        for(const y of [16,85])screw(x,y,-21.51,1.9,true)
    }
    function makeCover(){
        for(const x of [-40.1,40.1])box(x,153,-23.6,4.1,101,4.9,1.9,rubber);
        for(const t of [102,204])box(0,t,-23.6,83.8,4.3,4.8,2.1,rubber);
        box(0,153,-28.4,81,104.1,5,2.4,shell);
        box(0,128,-31.05,74,41,1.6,.79,inside);
        box(0,128,-31.88,72,39,.63,.3,rim);
        rear(0,128,-32.24,70,36.4,paint(420,218,(c,w,h)=>{
            c.fillStyle='#242320';c.fillRect(0,0,w,h);
            c.strokeStyle='#c3bb9a';c.lineWidth=3;c.strokeRect(6,6,w-12,h-12);
            txt(c,'ВОЛНА   РС-07С',210,53,41,'#e1d3ac');
            txt(c,'СПЕКТР     •     УВЧ',210,110,27,'#c6b79c');
            txt(c,'ПИТАНИЕ    9 В',210,166,28,'#c6b79c');
            scratches(c,w,h,800)
        }));
        for(let i=0;i<6;i++)box(0,163.7+6.32*i,-31,65,3.8,3.44,1.6,dark);
        box(-36.9,153,-31,3.8,15,2.2,1.08,black);
        for(let i=0;i<3;i++)box(-36.9,149+4*i,-32.12,2.38,.83,.15,.06,steel);
        for(const t of [119,186]){
            cyl(41.3,t,-29.4,1.93,24,steel);
            for(const i of [-1,0,1])cyl(41.3,t+i*7.8,-29.4,3.05,7.3,i?rim:black);
        }
        box(-44.4,153,-24.83,10.4,54,7,2.5,black);
        box(-44.4,153,-28.39,8.7,33,1.2,.56,inside);
        box(-44.4,161,-30.4,10,15.78,4.13,1.2,red);
        box(-40.6,161,-28.1,3.9,3.52,2.07,.62,steel);
        for(let i=0;i<4;i++)box(-44.4,157.4+2.42*i,-32.61,7.8,1.03,1,.48,copper);
        for(const y of [131,175]){
            const icon=paint(128,128,c=>{
                c.fillStyle=c.strokeStyle='#e7d8b8';c.lineWidth=12;
                c.beginPath();c.arc(64,51,28,pi,2*pi);c.lineTo(92,y===131?49:78);c.stroke();
                c.fillRect(29,66,70,51);c.fillRect(30,46,12,25);
                c.fillStyle='#372d1e';c.fillRect(60,79,9,24)
            });
            rear(-44.4,y,-28.43,8,8,icon);
        }
    }
    function placeGroup(x,t,z){
        const g=new T.Group();g.position.set(x,70-t,z);root.add(g);return g
    }
    function moveInto(group,obj){obj.position.sub(group.position);group.add(obj);return obj}
    function createSpectr(){
        const label='РС-07С',h=29,top=20.7;
        box(0,top,22.08,90.8,h+1.4,2.3,1.1,black);
        const platePrint=patina(89,h,'#574337',650,(c,w,h)=>{
            txt(c,'ВОЛНА',92,61,84,'#f3dbb3','900','Arial','left',325);
            c.strokeStyle='#e49a52'; c.lineWidth=7;c.beginPath();c.moveTo(14,62);
            for(const [x,y] of [[29,62],[40,31],[60,91],[70,62],[81,62]]) c.lineTo(x,y);c.stroke();
            c.fillStyle='#bc602b';c.fillRect(32,112,337,9);
            for(let i=0;i<3;i++){c.beginPath();c.moveTo(379+i*16,121);c.lineTo(389+i*16,103);c.lineTo(399+i*16,103);c.lineTo(389+i*16,121);c.fill()}
            txt(c,label,674,47,54,'#ede2c9','bold','Terminus, monospace');
        });
        box(0,top,23.29,89,h,1.38,.67,platePrint);
        const grill=paint(620,256,(c,w,h)=>{
            c.fillStyle='#25231e';c.fillRect(0,0,w,h);c.fillStyle='#030302';
            for(let i=0;i<28;i++)for(let j=0;j<68;j++){c.beginPath();c.arc(j*10+(i%2)*5,i*10,4.2,0,turn);c.fill()}
        });
        const grilla=mat(0xffffff,.05,.85,{map:grill});
        {
            box(0,26.37,24.8,68,14.55,1,.46,grilla);
            for(let j=0;j<17;j++){
                const rib=box(-31.86+3.99*j,26.4,25.9,1.92,13.4,1.85,.85,brown);
                rib.rotation.z=-.22
            }
        }
        function led(x){
            const t=26;
            cyl(x,t,24.16,3.54,1.33,black,true);
            ring(x,t,24.98,2.92,.47,rim);
            const tex=paint(148,148,ctx=>{
                const g=ctx.createRadialGradient(64,58,4,74,74,74);
                for(const [p,c] of [[0,'#ffffff'],[.47,'#efefef'],[.81,'#7f7f7f'],[1,'#282828']])g.addColorStop(p,c);
                ctx.fillStyle=g;ctx.fillRect(0,0,148,148)
            });
            const m=plain(0xffffff,{map:tex});
            mesh(new T.CircleGeometry(2.58,52),m,x,t,24.97);
            cyl(x-.86,t-.96,25.11,.48,.12,plain(0xffefd2,{transparent:true,opacity:.66}),true);
            return m
        }
        strobes.push(led(-39),led(39));
        const cy=70.5,delta=18.4;
        box(0,cy,22.46,103.6,50.5+delta,5.5,2.7,black);
        box(0,cy,24.98,102.6,49.34+delta,3,1.48,dark);
        box(0,cy,26.35,94.1,44.88+delta,1.7,.83,rim);
        box(0,cy,27.19,93.04,43.92+delta,1.8,.85,inside);
        for(const x of [-48.3,48.3])for(const y of [59.1-delta,100.3])screw(x,y,26.53,1.4);
        plate(0,79.7-delta,28.16,89.8,39.25,plain(0xffffff,{map:readout}));
        plate(0,90.13,28.16,89.8,18.3,plain(0xffffff,{map:spectrum}));
        for(let j=0;j<3;j++)box(48.65,cy-3+j*3,26.8,2.55,1.42,.65,.25,j===2?red:rim);
        buildPanel()
    }
    function buildPanel(){
        const p=panel;
        box(0,127.13,22.17,102,43.35,3.44,1.63,black);
        const ks=[-39,-21,-3];
        const m=patina(99,42,'#343738',995,(c,w,h)=>{
            for(const [x,y,a,b] of [...ks.map(x=>[495+x*10,244,99,157]),[764,285,210,103]]){
                c.save();c.translate(x+9,y+8);c.scale(1,b/a);
                const shadow=c.createRadialGradient(0,0,a*.33,0,0,a);shadow.addColorStop(0,'#090400bc');shadow.addColorStop(1,'#08040000');
                c.fillStyle=shadow;c.fillRect(-a,-a,a*2,a*2);c.restore()
            }
            const col='#e3d3b1';c.lineWidth=3.5;c.strokeStyle='#c2b9a770';
            for(const [i,x] of ks.entries()){
                const px=10*x+495;
                txt(c,swNames[i],px,51,48,col,'bold','Terminus, monospace');
                c.fillStyle='#261e17';c.fillRect(px-66,87,132,5)
            }
            c.beginPath();c.moveTo(ks[2]*10+593,31);c.lineTo(ks[2]*10+593,392);c.stroke();
            {
                txt(c,'КАНАЛ',759,51,49,col,'bold','Terminus, monospace');
                for(let i=0;i<4;i++){const x=630+i*87;txt(c,String(i+1),x,139,49,col,'bold','Terminus, monospace');c.fillStyle=col;c.fillRect(x-4,173,8,26)}
            }
        });
        box(0,127.13,24,99.5,42,1.5,.74,m);
        for(const x of [-47.51,47.51])for(const y of [109.4,144.8])screw(x,y,24.77,1.2);
        for(let i=0;i<3;i++){
            const x=ks[i],y=129;
            const led=plain(0xffffff);p.lights.push(led);
            const part=placeGroup(x,y,27.34);p.sws.push(part);
            const handle=o=>moveInto(part,o);
            {
                box(x,y,26.1,15.64,21.32,2.84,1.38,black);
                handle(box(x,y,28.91,13.85,18.11,4.71,1.97,i===2?red:rubber));
                const ink=paint(150,150,(c,w,h)=>{
                    c.strokeStyle=c.fillStyle='#f7e9cc';c.lineWidth=10;c.lineCap='round';c.lineJoin='round';
                    c.beginPath();
                    if(i===0){c.arc(76,75,52,-1.23,1.27,true);c.bezierCurveTo(32,98,36,38,93,26);c.fill()}
                    if(i===1){c.moveTo(13,57);c.lineTo(43,57);c.lineTo(78,26);c.lineTo(78,123);c.lineTo(43,93);c.lineTo(13,93);c.closePath();c.fill();
                        for(const r of [45,68]){c.beginPath();c.arc(68,75,r,-.72,.72);c.stroke()}}
                    if(i===2){c.arc(75,63,29,pi,2*pi);c.lineTo(104,75);c.moveTo(46,63);c.lineTo(46,75);c.stroke();c.strokeRect(29,72,92,55);c.fillRect(70,87,10,22)}
                });
                handle(face(x,y,31.31,10.7,10.7,ink))
            }
            box(x,143,25.1,8.48,2.8,1.17,.54,inside);
            box(x,143,25.7,6.45,1.66,.47,.21,led)
        }
        {
            const y=132.8;
            p.slider=placeGroup(26.55,y,26);
            box(26.55,y,25.77,36.2,11.2,1.9,.92,inside);box(26.55,y,26.8,34.62,2.37,1.25,.62,steel);
            moveInto(p.slider,box(26.55,y,29.42,8,14.3,5.21,1.32,grip));
            for(let j=0;j<4;j++)moveInto(p.slider,box(26.55-2.27+j*1.51,y,32.09,.77,11.4,.84,.35,j===1||j===2?red:rim));
        }
    }
    assemble();
    panel.slider.position.x=39.6;
    panel.sws[1].position.z-=.66;
    panel.lights.forEach((m,i)=>m.color.set(i===1?0xc1eb82:0x372c20));
    strobes.forEach((m,i)=>m.color.set(i?0x576750:0x83341d));
    volKnob.rotation.y=2.2;
    pwrKnob.rotation.y=.22;
    batchParts(root);
    if(hatch){root.add(hatch);hatch.name="power-cover"}
    root.name='РС-07С';
    return root;
  }

  // Группы с началом в нуле. Объединяем детали одного материала,
  // сохраняя UV и нормали. Для проводов и инструментов остаются разные слои.
  function batchParts(root){
    root.updateMatrixWorld(true);
    const batches=new Map();
    root.traverse(o=>{
        if(!o.isMesh)return;
        const m=o.material;
        if(!batches.has(m))batches.set(m,[]);
        batches.get(m).push(o);
    });
    root.clear();
    for(const [material,objects] of batches){
        let vertices=0,count=0;
        for(const {geometry:g} of objects){
            vertices+=g.attributes.position.count;
            count+=g.index?g.index.count:g.attributes.position.count;
        }
        const position=new Float32Array(3*vertices),normal=new Float32Array(3*vertices),uv=new Float32Array(2*vertices);
        const index=vertices>65535?new Uint32Array(count):new Uint16Array(count);
        let offset=0,base=0;
        for(const o of objects){
            const g=o.geometry;
            const normalMatrix=new T.Matrix3().getNormalMatrix(o.matrixWorld);
            const a=g.attributes,n=a.position.count;
            const point=new T.Vector3();
            for(let i=0;i<n;i++){
                point.fromBufferAttribute(a.position,i).applyMatrix4(o.matrixWorld).toArray(position,3*(offset+i));
                point.fromBufferAttribute(a.normal,i).applyNormalMatrix(normalMatrix).toArray(normal,3*(offset+i));
            }
            uv.set(a.uv.array,2*offset);
            const length=g.index?g.index.count:n;
            for(let i=0;i<length;i++)index[base++]=offset+(g.index?g.index.array[i]:i);
            offset+=n;
        }
        const geometry=new T.BufferGeometry();
        geometry.setAttribute('position',new T.BufferAttribute(position,3));
        geometry.setAttribute('normal',new T.BufferAttribute(normal,3));
        geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
        geometry.setIndex(new T.BufferAttribute(index,1));
        mesh(root,geometry,material);
    }
  }

  // Запекаем близость нижней поверхности к коврику. След совпадает с формой
  // каждого предмета, не меняется от положения лампы и гаснет при подъёме.
  function imprint(root){
    const bounds=new T.Box3().setFromObject(root);
    // Вне коврика плоскость столешницы ниже, маска там не нужна.
    bounds.intersect(new T.Box3(new T.Vector3(-33,-22,-1),new T.Vector3(33,22,10)));
    const middle=bounds.getCenter(new T.Vector3());
    const w=bounds.max.x-bounds.min.x+1.6,h=bounds.max.y-bounds.min.y+1.6;
    const px=Math.min(32,768/Math.max(w,h));
    const target=new T.WebGLRenderTarget(Math.ceil(w*px),Math.ceil(h*px));
    const view=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.01,8);
    view.position.set(middle.x,middle.y,-1);view.lookAt(middle.x,middle.y,0);
    const pass=new T.Scene(),parent=root.parent;
    pass.overrideMaterial=new T.ShaderMaterial({
      side:T.DoubleSide,
      vertexShader:`varying float height;
        void main(){
          vec4 world=modelMatrix*vec4(position,1.);
          height=world.z;
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader:`varying float height;
        void main(){gl_FragColor=vec4(vec3(exp(-max(height,0.)*.96)),1.);}`
    });
    pass.add(root);
    try{
      renderer.setRenderTarget(target);renderer.render(pass,view);
    }finally{
      renderer.setRenderTarget(null);parent.add(root);pass.overrideMaterial.dispose();
    }
    assets.add(target);
    const m=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{mask:{value:target.texture},stepUv:{value:new T.Vector2(.11/w,.11/h)},strength:{value:1}},
      vertexShader:`varying vec2 vUV;
        void main(){
          vUV=vec2(1.-uv.x,uv.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying vec2 vUV;uniform sampler2D mask;uniform vec2 stepUv;uniform float strength;
        void main(){
          float shadow=0.;
          for(int i=-2;i<=2;++i)for(int j=-2;j<=2;++j){
            vec2 d=vec2(float(i),float(j));
            shadow+=texture2D(mask,vUV+d*stepUv).r*exp(-dot(d,d)*.38);
          }
          gl_FragColor=vec4(.009,.013,.012,shadow*.101*strength);
        }`
    });
    return sheet(scene,middle.x,middle.y,.006,w,h,m);
  }
  const footprints={tools:imprint(tools),cables:imprint(cables),note:imprint(note)};
  footprints.note.material.uniforms.strength.value=.42;
  const rigs={},selectables=[],failed=new Set();
  const button=id=>q('[data-lift="'+id+'"]');
  // Штекер совмещается с осью гнезда. Провод заканчивается у хвостовика,
  // его радиус постоянен при смене ракурса и переносе прибора.
  function makeLead(id,plug,material,radius,length,anchor,park,angle){
    batchParts(plug);
    const root=group(cables);
    root.add(plug);
    const rest=new T.Vector3(...park),rot=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),angle);
    const points=Array.from({length:7},()=>new T.Vector3());
    points[0].set(...anchor,radius+.006);
    points[1].copy(points[0]).add(new T.Vector3(id==='radio'?-2.2:2,id==='radio'?-1:.05,0));
    const curve=new T.CatmullRomCurve3(points);
    // Обновляем буферы на месте, без пересборки TubeGeometry на каждом кадре.
    const n=60,sides=8,count=(n+1)*sides,g=new T.BufferGeometry(),indices=[];
    const position=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
    const normal=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
    for(let i=0;i<n;i++)for(let j=0;j<sides;j++){
      const a=i*sides+j,b=i*sides+(j+1)%sides;
      indices.push(a,b,a+sides,b,b+sides,a+sides);
    }
    g.setIndex(indices);g.setAttribute('position',position);g.setAttribute('normal',normal);
    const lead=mesh(root,g,material);
    lead.frustumCulled=false;
    const tangent=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),v=new T.Vector3(),p=new T.Vector3();
    function bend(){
      up.set(0,0,1);
      for(let i=0;i<=n;i++){
        curve.getPoint(i/n,p);curve.getTangent(i/n,tangent);
        side.crossVectors(up,tangent);
        if(side.lengthSq()<1e-8)side.set(1,0,0);
        side.normalize();up.crossVectors(tangent,side);
        for(let j=0;j<sides;j++){
          const a=j*2*pi/sides,k=i*sides+j;
          v.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up,Math.sin(a));
          normal.setXYZ(k,v.x,v.y,v.z);
          position.setXYZ(k,p.x+v.x*radius,p.y+v.y*radius,Math.max(radius,p.z)+v.z*radius);
        }
      }
      position.needsUpdate=normal.needsUpdate=true;
    }
    const button=q('[data-plug="'+id+'"]');
    links[id]={id,root,button,plug,length,rest,rot,points,bend,progress:0,on:false,dirty:true,
      grip:new T.Vector3(),direction:new T.Vector3(),turn:new T.Quaternion()};
  }
  function socketFor(id,g,model){
    const link=links[id];
    if(!link)return;
    const radio=id==='radio',socket=group(g);
    // Опорные точки штатного входа 9 В РС-07С и гнезда makeJack из плеера.
    g.updateMatrixWorld(true);
    const housing=radio?model:model.children[0];
    const center=radio?new T.Vector3(-34,25,-24):new T.Vector3(-.74,.03,.694);
    socket.position.copy(g.worldToLocal(housing.localToWorld(center)));
    if(radio){
      socket.rotation.y=pi;
      link.cover=model.getObjectByName('power-cover');
    }
    const alloy=plastic(radio?0xb7af92:0xc2a065,.73,.32);
    wheel(socket,0,0,.012,.399,.06,rubber);
    wheel(socket,0,0,.058,.324,.051,alloy);
    wheel(socket,0,0,.089,.224,.022,plastic(0x080705,.01,.87));
    if(radio)wheel(socket,0,0,.108,.051,.035,alloy);
    mesh(socket,new T.TorusGeometry(.221,.022,6,24),alloy,0,0,.105);
    link.socket=socket;
    link.button.disabled=!cables.visible;
    link.button.title='Подключить штекер';
  }
  const leads=Object.values(links),guide=q('.vi-dock');
  const faceAxis=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-pi/2);
  const step=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
  function flip(t){return step(t,0,.40)}
  function moveLead(l){
    const {id,plug,length,rest,rot,points,progress:t}=l,o=rigs[id],radio=id==='radio';
    const start=l.from?.start??(radio?.43:0);
    const u=step(t,start,.79),insert=step(t,.79,1);
    const source=l.from?.position??rest;
    const hand=drag?.link===l?drag.hand:null;
    if(l.cover)l.cover.rotation.x=2.3*step(t,.32,.55);
    if(hand){
      plug.position.copy(hand);
      plug.quaternion.copy(rot);
    }else if(o&&u>0){
      l.socket.getWorldPosition(l.grip);
      l.socket.getWorldQuaternion(l.turn);
      l.direction.set(0,0,1).applyQuaternion(l.turn);
      l.grip.addScaledVector(l.direction,length+.115+(radio?.85:1.6)*(1-insert));
      plug.position.lerpVectors(source,l.grip,u);
      plug.position.z+=Math.sin(pi*u)*(l.from?1.1:3.1);
      plug.quaternion.copy(rot).slerp(l.turn.multiply(faceAxis),u);
    }else{
      plug.position.copy(source);plug.quaternion.copy(rot);
    }
    if(l.from&&!l.on&&!hand){
      const blend=step(l.from.elapsed,0,.32);
      plug.position.lerp(rest,blend);
      plug.position.z+=.52*Math.sin(blend*pi);
      plug.quaternion.copy(rot);
    }
    const tail=points[6].copy(plug.position);
    const axis=l.direction.set(0,-1,0).applyQuaternion(plug.quaternion);
    points[5].copy(tail).addScaledVector(axis,1.08);
    points[4].copy(tail).addScaledVector(axis,1.94);
    // При подъёме кабель выходит за край корпуса и свободно свисает к коврику.
    if(o&&u>0&&!hand){
      const offset=radio?-3.8:-4.8;
      points[4].lerp(o.g.localToWorld(l.grip.set(
        radio?offset:l.socket.position.x,radio?l.socket.position.y:offset,(radio?-1:1)*(length+o.size.z*.5+1.6)
      )),u);
    }
    points[2].lerpVectors(points[1],points[4],.34);
    points[2].z=Math.max(points[0].z,points[2].z-2.0);
    points[3].lerpVectors(points[2],points[4],.55);
    points[3].z=Math.max(points[0].z,points[3].z-.72);
    if(o&&u>0&&!hand&&o.value<1){
      // Петля над боковой гранью рации либо передней гранью плеера.
      const edge=o.g.localToWorld(l.grip.set(
        radio?-5.45:l.socket.position.x,radio?l.socket.position.y-2:-5.75,0
      ));
      edge.z=Math.max(edge.z,.78);
      const blend=u*(1-step(o.value,.05,.97));
      points[3].lerp(edge,blend);
      if(radio)points[2].x+=Math.max(0,17.4-points[2].x)*blend;
    }
    l.bend();l.dirty=false;
  }
  function syncLink(l,on){
    l.on=on;l.dirty=true;
    l.button.title=on?'Отсоединить штекер':'Подключить штекер';
    l.button.setAttribute('aria-pressed',String(on));
    if(!cables.visible)toggleProp('cables');
    cached=null;tip();request();
  }
  function advanceLeads(dt,animate){
    let active=false;
    for(const l of leads){
      if(l.from){
        l.from.elapsed+=dt;
        if(!animate||(l.on?l.progress>=.79:l.from.elapsed>=.32))l.from=null;
        else active=true;
        l.dirty=true;
      }
      if(l.progress===Number(l.on))continue;
      const t=l.progress;
      l.progress=animate?limit(t+(l.on?1:-1)*dt/(l.id==='radio'?1.09:.63),0,1):Number(l.on);
      if((t<.96&&l.progress>=.96)||(t>=.96&&l.progress<.96))impact('plug',.82);
      if(l.progress!==Number(l.on))active=true;
      l.dirty=true;cached=null;
    }
    return active;
  }
  function toggleProp(key){
    const p=props[key];p.visible=!p.visible;cached=null;
    if(footprints[key])footprints[key].visible=p.visible;
    q('[data-prop="'+key+'"]').setAttribute('aria-pressed',String(p.visible));
    if(key==='cables'){
      for(const link of leads)link.button.disabled=!p.visible||!rigs[link.id];
      tip();
    }
    request();
  }
  // Короткий шумовой импульс для пластика, металла и защёлки.
  // Включается только жестом пользователя и следует звуку окружения.
  let audio,lastKnock=-1;
  const volume=()=>document.querySelector('.sound-toggle.audible')?
    Number(document.getElementById('ambience-volume')?.value||0)/100:0;
  function enableAudio(){
    if(!volume()||!window.AudioContext)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{}
  }
  function impact(kind,strength){
    if(!audio||audio.state!=='running'||document.hidden||!volume()||strength<.07)return;
    // При непрерывном нажатии пружина остаётся нагружена без серии щелчков.
    if(drag?.nudge&&performance.now()-drag.time>95)return;
    const t=audio.currentTime;
    if(t-lastKnock<.045)return;
    lastKnock=t;
    const hard=kind==='plug',metal=kind==='cassette',seconds=hard?.053:.145;
    const source=audio.createBufferSource(),gain=audio.createGain();
    const samples=audio.createBuffer(1,Math.ceil(audio.sampleRate*seconds),audio.sampleRate);
    const data=samples.getChannelData(0);
    let wood=0,skin=0;
    for(let i=0;i<data.length;i++){
      const s=i/audio.sampleRate,n=Math.random()*2-1;
      wood+=.032*(n-wood);
      skin+=(hard?.52:metal?.26:.15)*(n-skin);
      const snap=hard&&s>.016?Math.exp(-560*(s-.016))*.6:0;
      data[i]=skin*(Math.exp(-s*(hard?450:196))+snap)+wood*Math.exp(-s*(hard?112:38))*1.65;
    }
    source.buffer=samples;
    gain.gain.value=volume()*Math.min(strength,1)*.86;
    source.connect(gain).connect(audio.destination);source.start();
  }
  // Небольшой сдвиг на резиновом коврике, затем прибор садится на место.
  // Дискретизация до 1/120 с сохраняет отклик при ограничении частоты кадров.
  function overlap(a,b){
    // Проекции углов на нормали к боковым граням. По Y корпуса всегда
    // перекрываются в пределах хода на коврике, толчок передаётся по X.
    const dx=b.x+b.shift.x-a.x-a.shift.x,dy=b.y+b.shift.y-a.y-a.shift.y;
    const c=a.axis.dot(b.axis),s=Math.abs(a.axis.cross(b.axis));
    return Math.min(
      ((a.size.x+b.size.x*c+b.size.y*s)*.5-dy*a.axis.y)/a.axis.x,
      ((b.size.x+a.size.x*c+a.size.y*s)*.5-dy*b.axis.y)/b.axis.x
    )-dx;
  }
  function dynamics(items,dt,animate){
    const moving=items.filter(o=>!o.value).sort((a,b)=>a.x-b.x);
    const count=Math.max(1,Math.ceil(dt*120)),h=dt/count;
    let active=false;
    for(let i=0;i<count;i++){
      for(const o of items){
        if(!animate){
          o.bounce=o.vz=o.vturn=o.vlean=0;
          o.shift.set(0,0);o.speed.set(0,0);
          continue;
        }
        if(o.bounce>0||o.vz){
          o.vz-=370*h;
          o.bounce+=o.vz*h;
          if(o.bounce<=0){
            impact(o.id,-o.vz/39);
            o.bounce=0;o.vz=o.vz< -8?-o.vz*.18:0;
          }
        }
        if(o.value){
          if(!drag&&rigs[selected]===o){
            o.turn+=o.vturn*h;
            o.lean=limit(o.lean+o.vlean*h,-1.23,1.57);
            const friction=Math.exp(-10*h);
            o.vturn*=friction;o.vlean*=friction;
          }
          continue;
        }
        const held=drag?.nudge===o;
        const k=held?470:92,friction=held?36:14;
        for(const a of ['x','y']){
          const delta=(held?drag.goal[a]:0)-o.shift[a];
          o.speed[a]+=(delta*k-friction*o.speed[a])*h;
          o.shift[a]+=o.speed[a]*h;
        }
      }
      if(!animate)break;
      for(let j=0;j<moving.length;j++){
        const o=moving[j],b=moving[j+1];
        // Ограничители со стороны отвёртки, крепежа и краёв стола.
        const [left,right,front,back]=o.stop;
        for(const [a,lo,hi] of [['x',left,right],['y',front,back]]){
          const clipped=limit(o.shift[a],lo,hi);
          if(o.shift[a]!==clipped){
            impact(o.id,Math.abs(o.speed[a])/25);
            o.shift[a]=clipped;o.speed[a]*=-.14;
          }
        }
        if(!b)continue;
        // Выступающие углы корпуса, массы и неупругий удар между соседями.
        const depth=overlap(o,b);
        if(depth<=0)continue;
        const r=b.mass/(o.mass+b.mass),v=o.speed.x-b.speed.x;
        const leftShift=limit(depth*r,depth-(b.stop[1]-b.shift.x),o.shift.x-left);
        o.shift.x-=leftShift;b.shift.x+=depth-leftShift;
        if(v>0){
          impact('cassette',v/22);
          o.speed.x-=1.17*v*r;b.speed.x+=1.17*v*(1-r);
          if(drag?.nudge&&v>2&&drag.contact!==o){
            drag.contact=o;
            q('.vi-tip').textContent=names[o.id]+' · '+names[b.id]+' — касание';
          }
        }
      }
    }
    for(const o of items){
      if(o.speed.lengthSq()<.0009&&o.shift.lengthSq()<.00005){o.speed.set(0,0);o.shift.set(0,0)}
      if(Math.abs(o.vturn)+Math.abs(o.vlean)<.02)o.vturn=o.vlean=0;
      if(o.bounce||o.vz||o.vlean||o.vturn||o.speed.lengthSq()||o.shift.lengthSq())active=true;
    }
    return active;
  }
  function tip(){
    const left=Object.keys(names).filter(id=>!rigs[id]&&!failed.has(id));
    const linked=leads.filter(l=>l.on).map(l=>l.id==='cassette'?'Наушники подключены':'Питание 9 В подключено');
    q('.vi-tip').textContent=selected?names[selected]+' · Потяни для поворота':
      left.length?'Загрузка · '+left.map(id=>names[id]).join(', '):
      failed.size?'Часть моделей недоступна · кнопка откроет отдельный пример':
      !cables.visible?'Нажми на прибор или слегка сдвинь его':
      linked.length?linked.join(' · '):'Нажми на прибор или перетащи штекер к гнезду';
  }
  // Все три модели принадлежат только этому окну. При быстром закрытии
  // освобождаем также ресурсы, которые успели загрузиться уже после close.
  function own(model){
    const resources=new Set();
    model.traverse(o=>{
      if(!o.isMesh)return;
      resources.add(o.geometry);
      const materials=Array.isArray(o.material)?o.material:[o.material];
      o.castShadow=materials.some(m=>!m.transparent&&!m.isMeshBasicMaterial);
      o.receiveShadow=materials.some(m=>m.isMeshStandardMaterial);
      for(const m of materials){
        resources.add(m);
        for(const v of Object.values(m))if(v?.isTexture)resources.add(v);
        for(const u of Object.values(m.uniforms||{}))if(u.value?.isTexture)resources.add(u.value);
        if(m.userData.patina?.isTexture)resources.add(m.userData.patina);
      }
    });
    for(const r of resources)if(dead)r.dispose();else assets.add(r);
  }
  async function mount(id,x,y,angle,width,height,slope=0){
    const b=button(id);
    b.disabled=true;
    try{
      if(id!=='radio')await window.vmBenchAssets(id);
      if(dead||!dialog.open)return;
      const model=await (id==='pda'?window.vmPdaModel(T):id==='cassette'?window.vmDeckModel(T):radioModel());
      own(model);
      if(dead||!dialog.open)return;
      const bounds=new T.Box3().setFromObject(model,true);
      const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
      const scale=Math.min(width/size.x,height/size.y);
      size.multiplyScalar(scale);
      const g=group(scene,x,y);
      // Опора на выступ петли у плеера и на клипсу у рации.
      g.rotation.set(slope,0,angle,'ZXY');
      const rest=g.quaternion.clone();
      g.userData.pick=id;
      const inside=group(g);
      inside.scale.setScalar(scale);inside.position.copy(center).multiplyScalar(-scale);
      inside.add(model);
      const z=.012-new T.Box3().setFromObject(g,true).min.z;
      g.position.z=z;
      socketFor(id,g,model);
      const shadow=imprint(g);
      const limits={pda:[-.48,2.4,-.92,.68],cassette:[-2.7,2.7,-2.14,1.8],radio:[-2.9,.52,-.72,.35]};
      const axis=new T.Vector2(Math.cos(angle),Math.sin(angle));
      rigs[id]={id,g,x,y,z,rest,size,axis,shadow,shadowHome:shadow.position.clone(),
        stop:limits[id],mass:id==='cassette'?2.2:id==='radio'?1.5:1,
        shift:new T.Vector2(),speed:new T.Vector2(),bounce:0,vz:0,vturn:0,vlean:0,
        value:0,turn:0,lean:0,example:model.userData.example||id};
      selectables.push(g);
      b.disabled=false;
    }catch(error){
      if(dead)return;
      failed.add(id);b.disabled=false;b.textContent=names[id]+' →';
      console.warn('Стол · '+names[id],error);
    }
    cached=null;tip();request();
  }
  // Окна и длинные светильники мастерской читаются в бликах на металле.
  const room=painted(512,256,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h);
    for(const [t,col] of [[0,'#55606c'],[.46,'#464e54'],[.52,'#232627'],[1,'#4d4942']])sky.addColorStop(t,col);
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    for(const [x,y,a,b,color] of [[32,50,68,35,'#c2d6e8'],[120,56,28,8,'#a4bacc'],[183,75,45,6,'#ffe7ce'],[284,42,99,15,'#f4fcff'],[320,102,83,4,'#ffffff'],[468,73,9,47,'#ffe8cd']]){
      c.fillStyle=color;c.fillRect(x,y,a,b);
    }
  });
  room.mapping=T.EquirectangularReflectionMapping;
  scene.environment=room;
  // Шарнирный кронштейн, у которого перемещение плафона меняет реальное пятно света.
  scene.add(new T.HemisphereLight(0xfff1de,0xc0d6ed,modern?1.04:.53));
  const rim=new T.DirectionalLight(0xcde6ff,modern?1.68:.52);rim.position.set(13,25,11);scene.add(rim);
  const lamp=new T.SpotLight(0xffe6c6,1,86,1.14,.66,2);
  lamp.castShadow=true;lamp.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?512:1024);
  lamp.shadow.camera.near=3;lamp.shadow.normalBias=.015;lamp.shadow.bias=-.0002;
  scene.add(lamp,lamp.target);
  const bulb=new T.MeshBasicMaterial({color:0xffe6c6});
  const shade=group(scene),arm=wheel(scene,0,0,0,.17,1,dark,true),axis=new T.Vector3(0,1,0);
  const base=new T.Vector3(-15,13,9),vector=new T.Vector3();
  const collar=plastic(0x9ca1a1,.7,.31),paint=plastic(0xaa5224,.43,.42);
  const post=group(scene,base.x,base.y);
  for(const [z,r,h,m] of [[.095,1.75,.185,rubber],[.325,1.82,.31,dark],[.52,1.75,.09,paint],
    [.65,1.71,.19,black],[.83,.56,.26,dark],[1.01,.43,.18,collar],[4.92,.21,7.86,dark],
    [1.32,.29,.41,black],[8.46,.27,.15,collar],[8.76,.31,.33,black]])wheel(post,0,0,z,r,h,m);
  for(const s of [-1,1]){
    wheel(post,1.29*s,0,.756,.103,.04,collar);
    box(post,1.29*s,0,.779,.14,.026,.012,black).rotation.z=s*.48;
  }
  wheel(post,0,0,9,.5,.68,dark,true);
  wheel(post,0,-.36,9,.36,.065,collar,true);
  wheel(post,0,-.42,9,.2,.08,black,true);
  box(post,0,-1.07,.786,.72,.48,.12,dark);
  box(post,0,-1.07,.874,.58,.35,.12,paint).rotation.x=.18;
  wheel(shade,0,0,1,.48,.66,black);
  wheel(shade,0,0,.86,.54,.11,paint);
  wheel(shade,0,0,-.74,1.54,.15,black);
  imprint(post);
  const head=mesh(shade,new T.CylinderGeometry(.56,1.52,1.57,26),dark);
  head.rotation.x=pi/2;
  wheel(shade,0,0,-.83,1.45,.07,bulb);
  shade.children.forEach(o=>{o.castShadow=false});
  arm.castShadow=false;
  const [pan,level]=stage.querySelectorAll('input');
  function illuminate(){
    cached=null;
    const x=+pan.value,v=+level.value/100;
    lamp.position.set(x,7.5,19);
    lamp.target.position.set(x*.42,-1,0);
    lamp.intensity=(modern?1260:2.6)*v;
    bulb.color.setRGB(.2+.8*v,.14+.72*v,.11+.56*v);
    shade.position.copy(lamp.position);shade.lookAt(lamp.target.position);shade.rotateY(pi);
    vector.subVectors(shade.position,base);arm.scale.y=vector.length();
    arm.position.lerpVectors(base,shade.position,.5);
    arm.quaternion.setFromUnitVectors(axis,vector.normalize());
    request();
  }
  function request(){if(!frame&&!dead)frame=requestAnimationFrame(draw)}
  const target=new T.Vector3(),localPose=new T.Quaternion(),tilt=new T.Euler();
  const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
  let zoom=1;
  // В крупном плане дальние предметы уходят из фокуса. Когда прибор уже
  // поднят, вращение перерисовывает только его, пока свет и фон неизменны.
  const background=new T.WebGLRenderTarget(1,1);
  assets.add(background);
  const lens=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{photo:{value:background.texture},blur:{value:new T.Vector2()},amount:{value:1}},
    vertexShader:`varying vec2 point;
      void main(){point=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 point;
      uniform sampler2D photo;uniform vec2 blur;uniform float amount;
      void main(){
        vec3 col=vec3(0.);
        for(int i=0;i<16;++i){
          float t=float(i)*2.399963;
          vec2 offset=vec2(cos(t),sin(t))*sqrt(float(i)/16.);
          col+=texture2D(photo,point+offset*blur*amount).rgb;
        }
        float edge=smoothstep(.22,.7,length(point-.5));
        gl_FragColor=vec4(col*(1.-amount*(.59+.24*edge))/16.,1.);
        #include <colorspace_fragment>
      }`
  });
  const backdrop=sheet(scene,0,0,0,2,2,lens);
  backdrop.frustumCulled=false;backdrop.renderOrder=-1000;backdrop.layers.set(1);
  scene.traverse(o=>{if(o.isLight)o.layers.enable(1)});
  let cached=null;
  function paintView(focus,progress){
    if(progress<=.58){
      cached=null;
      renderer.render(scene,camera);
      return;
    }
    const {g}=focus,amount=limit((progress-.58)/.42,0,1);
    lens.uniforms.amount.value=amount*amount*(3-2*amount);
    const lead=links[focus.id];
    const cord=lead?.progress>0?lead.root:null;
    g.traverse(o=>o.layers.set(1));
    cord?.traverse(o=>o.layers.set(1));
    try{
      if(progress<1||cached!==focus){
        renderer.setRenderTarget(background);
        renderer.render(scene,camera);
        renderer.setRenderTarget(null);
        cached=progress===1?focus:null;
      }
      camera.layers.set(1);
      renderer.render(scene,camera);
    }finally{
      camera.layers.set(0);g.traverse(o=>o.layers.set(0));
      cord?.traverse(o=>o.layers.set(0));
    }
  }
  // Достаточная дистанция до всех восьми углов с учётом перспективы.
  // Ручное увеличение применяется поверх автоматического кадрирования.
  const corner=new T.Vector3(),viewAngle=new T.Quaternion();
  function closeDistance(o){
    const {x,y,z}=o.size;
    viewAngle.setFromEuler(tilt.set(o.lean-.24,o.turn-.49,0,'XYZ'));
    const slope=Math.tan(camera.fov*pi/360);
    let far=Math.max(y,x/camera.aspect)/(.78*2*slope)+z*.34;
    for(let i=0;i<8;i++){
      corner.set(i&1?x:-x,i&2?y:-y,i&4?z:-z).multiplyScalar(.5).applyQuaternion(viewAngle);
      const vertical=Math.abs(corner.y)/(corner.y<0?.79:.91);
      far=Math.max(far,corner.z+Math.max(vertical,Math.abs(corner.x)/(.90*camera.aspect))/slope);
    }
    return far/zoom;
  }
  // Камера обходит стол с ровным горизонтом. В крайних ракурсах
  // оставляем в кадре три места на коврике, включая антенну рации.
  function tableDistance(){
    const c=Math.cos(yaw),s=Math.sin(yaw),up=Math.cos(pitch),tilt=Math.sin(pitch);
    let d=dist;
    for(const x of [-15.6,15.6])for(const y of [-7.8,7.8])for(const z of [0,3.2]){
      const across=x*c+y*s,deep=y*c-x*s,v=deep*up+z*tilt;
      const projected=Math.max(Math.abs(across)/(.92*camera.aspect),Math.abs(v)/(v<0?.80:.93));
      d=Math.max(d,projected/.325+z*up-deep*tilt);
    }
    return d;
  }
  const frameReady=window.vmQuality?.gate(canvas)??(()=>true);
  function draw(now){
    frame=0;if(dead||!dialog.open)return;
    if(!frameReady(now)){request();return}
    const dt=Math.min(.09,(now-(last||now-16))*.001);last=now;
    const animate=motion(),items=Object.values(rigs);
    // При смене прибора предыдущий сначала освобождает место перед камерой.
    const waiting=animate&&items.some(o=>o!==rigs[selected]&&o.value>0);
    let focus,progress=0,pending=advanceLeads(dt,animate);
    for(const o of items){
      const held=o===rigs[selected],end=held&&!waiting?1:0;
      const before=o.value;
      o.value=animate?limit(o.value+(end?dt/.54:-dt/.43),0,1):end;
      // При возвращении последние два сантиметра прибор падает на коврик.
      if(animate&&before>=.24&&o.value<.24){o.bounce=2.14;o.vz=-2}
      if(!animate&&before&&!o.value)impact(o.id,.62);
      if(o.value!==(held?1:0))pending=true;
      if(o.value>0){focus=o;progress=o.value*o.value*(3-2*o.value)}
    }
    pending=dynamics(items,dt,animate)||pending;
    const f=progress;
    const overview=tableDistance();
    const distance=focus?overview+(closeDistance(focus)-overview)*f:overview;
    const az=yaw*(1-f),elevation=pitch*(1-f)+.46*f;
    target.set(0,-.55*f,10.5*f);
    camera.position.set(Math.sin(az)*Math.sin(elevation)*distance,-Math.cos(az)*Math.sin(elevation)*distance,Math.cos(elevation)*distance).add(target);
    camera.up.set(-Math.sin(az),Math.cos(az),0);
    camera.lookAt(target);
    for(const o of items){
      const {g,x,y,z,rest,shadow}=o,a=o===focus?f:0;
      const roll=o.id==='radio'?flip(links.radio.progress):0;
      const release=(o.bounce||o.vz)&&o!==rigs[selected];
      const lift=release?o.bounce:(10.5-z)*a+1.6*Math.sin(pi*a);
      const rocker=Math.sin(pi*roll)*2.1;
      g.position.set((x+o.shift.x)*(1-a),(y+o.shift.y)*(1-a)-.55*a,z+lift+rocker*(1-a));
      g.quaternion.copy(rest);
      if(a){
        localPose.copy(viewAngle).premultiply(camera.quaternion);
        g.quaternion.slerp(localPose,a);
      }
      if(roll)g.rotateY(roll*pi);
      shadow.position.copy(o.shadowHome);
      shadow.position.x+=o.shift.x;shadow.position.y+=o.shift.y;
      shadow.material.uniforms.strength.value=Math.max(0,1-.94*(lift+rocker));
    }
    for(const l of leads)if(l.dirty||l.progress||l.on||drag?.link===l)moveLead(l);
    paintView(focus,f);
    if(pending)request();
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    renderer.setPixelRatio(Math.min(window.vmStudio?.resolution?.(canvas,1.8)??Math.min(1.8,devicePixelRatio||1),Math.sqrt(1500000/w/h)));
    renderer.setSize(w,h,false);camera.aspect=w/h;
    background.setSize(Math.ceil(w*.62),Math.ceil(h*.62));
    lens.uniforms.blur.value.set(5/w,5/h);cached=null;
    dist=Math.max(42/camera.aspect,22.4)/.65;
    camera.far=Math.max(160,dist+95);
    camera.updateProjectionMatrix();request();
  }
  function take(id){
    if(failed.has(id)){open(id);return}
    if(id&&!rigs[id])return;
    if(selected){rigs[selected].vturn=0;rigs[selected].vlean=0}
    selected=id===selected?null:id;
    if(selected){
      const o=rigs[selected];
      o.bounce=o.vz=0;o.shift.set(0,0);o.speed.set(0,0);
    }
    if(selected){rigs[selected].turn=0;rigs[selected].lean=0;zoom=1;magnify(0)}
    for(const b of stage.querySelectorAll('[data-lift]'))b.setAttribute('aria-pressed',String(b.dataset.lift===selected));
    q('.vi-return').hidden=q('.vi-open').hidden=q('.vi-zoom').hidden=!selected;
    cached=null;tip();request();
  }
  function rotate(dx,dy){
    if(selected){
      const o=rigs[selected];
      o.turn+=dx*.012;o.lean=limit(o.lean+dy*.01,-1.23,1.57);
    }else{
      yaw=limit(yaw+dx*.009,-.78,.78);pitch=limit(pitch+dy*.006,.08,1.01);
    }
    request();
  }
  function magnify(step){
    cached=null;
    zoom=limit(zoom+step,.72,1.85);
    q('.vi-zoom [data-zoom="1"]').disabled=zoom>=1.85;
    q('.vi-zoom [data-zoom="-1"]').disabled=zoom<=.72;
    request();
  }
  canvas.onkeydown=e=>{
    const moves={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-22],ArrowDown:[0,22]};
    if(moves[e.key])rotate(...moves[e.key]);
    else if(selected&&['+','=','-'].includes(e.key))magnify(e.key==='-'?-.16:.16);
    else if(selected&&e.key==='Home'){rigs[selected].turn=.49;rigs[selected].lean=.24;magnify(1-zoom)}
    else return;
    e.preventDefault();
  };
  canvas.addEventListener('wheel',e=>{
    if(!selected||e.ctrlKey)return;
    e.preventDefault();magnify(-Math.sign(e.deltaY)*.09);
  },{passive:false});
  const pixel=new T.Vector3(),world=new T.Vector3(),plane=new T.Plane(new T.Vector3(0,0,1));
  function project(position){
    pixel.copy(position).project(camera);
    pixel.x=(pixel.x+1)*canvas.clientWidth/2;
    pixel.y=(1-pixel.y)*canvas.clientHeight/2;
    return pixel;
  }
  function pointerRay(e){
    const r=canvas.getBoundingClientRect();
    pointer.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
    rays.setFromCamera(pointer,camera);
    return r;
  }
  function pickLead(e,rect){
    if(!cables.visible||selected||Object.values(rigs).some(o=>o.value))return;
    const min=e.pointerType==='touch'?21:12;
    for(const l of leads){
      if(!l.socket)continue;
      // Расширенная зона захвата вдоль рукоятки и контакта, в пикселях экрана.
      for(const d of [0,l.length*.5,l.length,l.length+(l.on?0:.57)]){
        const p=project(l.plug.localToWorld(world.set(0,d,0)));
        if(Math.hypot(e.clientX-rect.left-p.x,e.clientY-rect.top-p.y)<min)return l;
      }
    }
  }
  function hit(){
    let obj=rays.intersectObjects(selectables,true)[0]?.object;
    while(obj&&!obj.userData.pick)obj=obj.parent;
    return obj?.userData.pick;
  }
  function planar(z){
    plane.constant=-z;
    return rays.ray.intersectPlane(plane,world);
  }
  function poseGuide(l,e,rect){
    const p=project(l.socket.getWorldPosition(world));
    const valid=hit()===l.id||Math.hypot(e.clientX-rect.left-p.x,e.clientY-rect.top-p.y)<27;
    guide.hidden=false;
    guide.classList.toggle('ready',valid);
    guide.style.left=p.x+'px';guide.style.top=p.y+'px';
    q('.vi-tip').textContent=valid?'Отпусти, чтобы подключить':l.id==='radio'?'Поднеси 9 В к рации':'Поднеси аудио к плееру';
    return valid;
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    enableAudio();
    canvas.setPointerCapture(e.pointerId);
    const rect=pointerRay(e),link=pickLead(e,rect),pick=link?null:hit();
    const start=planar(0)?.clone();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,pick,moved:false,link,start,time:e.timeStamp};
    if(selected){rigs[selected].vturn=0;rigs[selected].vlean=0}
  };
  canvas.onpointermove=e=>{
    const rect=pointerRay(e);
    if(!drag){canvas.style.cursor=pickLead(e,rect)?'grab':hit()?'pointer':'grab';return}
    if(drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    const elapsed=Math.max(16,e.timeStamp-drag.time);
    drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;drag.time=e.timeStamp;
    if(drag.link){
      const l=drag.link;
      if(!drag.hand){
        drag.hand=new T.Vector3();
        l.from=null;
        syncLink(l,false);
      }
      const point=planar(4);
      if(point){
        drag.hand.copy(point).sub(l.direction.set(0,l.length,0).applyQuaternion(l.rot));
        drag.hand.x=limit(drag.hand.x,-20,20);
        drag.hand.y=limit(drag.hand.y,-12,12);
        drag.ready=poseGuide(l,e,rect);
      }
      request();return;
    }
    if(!selected&&drag.pick&&drag.start&&motion()&&!rigs[drag.pick].value){
      const point=planar(0);
      if(!point)return;
      drag.nudge=rigs[drag.pick];
      drag.goal??=new T.Vector2();
      drag.goal.set(point.x-drag.start.x,point.y-drag.start.y).clampLength(0,3.6);
      if(!drag.contact)q('.vi-tip').textContent='Отпусти, чтобы вернуть на место';
      request();return;
    }
    if(selected&&motion()){
      const o=rigs[selected];
      o.vturn=limit(dx*7/elapsed,-3.1,3.1);
      o.vlean=limit(dy*5/elapsed,-1.7,1.7);
    }
    rotate(dx,dy);
  };
  function release(e,cancel){
    if(e.pointerId!==drag?.id)return;
    const {link,pick,moved,ready,nudge,time,hand}=drag;
    drag=null;guide.hidden=true;
    if(link){
      if(hand&&motion()){
        // От текущего положения пальца до входа, без скачка в исходную точку.
        link.progress=Math.min(link.progress,link.id==='radio'?.43:.22);
        link.from={position:hand,start:Math.max(link.id==='radio'?.43:0,link.progress),elapsed:0};
      }
      if(!cancel)syncLink(link,moved?!!ready:!link.on);
      link.dirty=true;
    }else if(!cancel&&!moved)take(pick||null);
    if(selected&&(cancel||e.timeStamp-time>90)){
      rigs[selected].vturn=0;rigs[selected].vlean=0;
    }
    if(nudge||link)tip();
    request();
  }
  canvas.onpointerup=e=>release(e,false);
  canvas.onlostpointercapture=canvas.onpointercancel=e=>release(e,true);
  stage.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    enableAudio();
    if(b.dataset.plug){
      const l=links[b.dataset.plug];
      syncLink(l,!l.on);
    }else if(b.dataset.zoom)magnify(Number(b.dataset.zoom)*.16);
    else if(b.dataset.prop){
      toggleProp(b.dataset.prop);
    }else if(b.dataset.lift)take(b.dataset.lift);
    else if(b.classList.contains('vi-return'))take(null);
    else if(selected&&b.classList.contains('vi-open'))open(rigs[selected].example);
  };
  pan.oninput=level.oninput=illuminate;
  dialog.querySelector('.vi-boards').remove();dialog.querySelector('label').remove();dialog.append(stage);
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  window.addEventListener('vm-quality',resize);
  dialog.addEventListener('close',()=>{
    dead=true;cancelAnimationFrame(frame);observer.disconnect();
    window.removeEventListener('vm-quality',resize);audio?.close().catch(()=>{});
    for(const resource of assets)resource.dispose();
    lamp.shadow.dispose?.();renderer.dispose();renderer.forceContextLoss();
  },{once:true});
  illuminate();resize();
  mount('pda',-11.45,-1.6,.137,6.65,11.02);
  mount('cassette',-.2,-.92,-.073,13.2,7.8,.036);
  mount('radio',11.75,-.08,-.131,5.35,15.2,.013);
};
