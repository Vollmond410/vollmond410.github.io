'use strict';
// Общий вид верстака использует собственные объёмные корпуса и атласы,
// снятые с полноразмерных моделей. Детальный режим открывает исходный прибор.
window.createVollmondBench=({T,dialog,names,art,motion,open})=>{
  const stage=document.createElement('div');
  stage.className='vi-space';
  stage.innerHTML=`
    <div class="vi-viewport">
      <canvas tabindex="0" aria-label="Стол в 3D. Выбери прибор или поверни вид перетаскиванием."></canvas>
      <span class="vi-tip" role="status">Выбери прибор, чтобы взять его со стола</span>
    </div>
    <div class="vi-take" role="group" aria-label="Осмотреть прибор">
      ${Object.entries(names).map(([id,name])=>'<button type="button" aria-pressed="false" data-lift="'+id+'">'+name+'</button>').join('')}
      <button type="button" class="vi-return" hidden>Вернуть</button>
      <button type="button" class="vi-open" hidden>Открыть →</button>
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
  let frame=0,last=0,dead=false,selected=null,yaw=0,pitch=.41,dist=56,drag;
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
  const black=plastic(0x202428),rubber=plastic(0x16181a,0,.79),steel=plastic(0x899093,.66,.29);
  const amber=plastic(0xbf6027,.27,.39),dark=plastic(0x33373a,.42),bronze=plastic(0x856144,.5);
  function mesh(parent,g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m);
    assets.add(g);assets.add(m);o.castShadow=o.receiveShadow=true;
    o.position.set(x,y,z);parent.add(o);return o;
  }
  const box=(p,x,y,z,w,h,d,m)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
  function round(p,x,y,z,w,h,d,r,m){
    const s=new T.Shape(),a=w*.5,b=h*.5;
    s.moveTo(r-a,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,r-b);
    s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);
    s.lineTo(r-a,b);s.quadraticCurveTo(-a,b,-a,b-r);
    s.lineTo(-a,r-b);s.quadraticCurveTo(-a,-b,r-a,-b);
    const bevel=Math.min(.09,r*.42,d*.24);
    const g=new T.ExtrudeGeometry(s,{depth:d-bevel*2,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:4});
    return mesh(p,g,m,x,y,z+bevel);
  }
  function wheel(p,x,y,z,r,h,m,horizontal=false){
    const o=mesh(p,new T.CylinderGeometry(r,r,h,22),m,x,y,z);
    if(!horizontal)o.rotation.x=pi/2;
    return o;
  }
  function line(p,points,r,m){
    return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),36,r,7,false),m);
  }
  function screw(p,x,y,z){
    wheel(p,x,y,z,.135,.06,steel);
    box(p,x,y,z+.035,.18,.032,.01,black).rotation.z=x+y;
  }
  function sheet(p,x,y,z,w,h,m){
    const o=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);o.castShadow=false;return o;
  }
  const mat=painted(1536,1024,(c,w,h)=>{
    c.fillStyle='#303d39';c.fillRect(0,0,w,h);
    for(let i=0;i<80;i++){
      c.fillStyle=i%5?'#b9bfaa22':'#bbc4b34a';
      c.fillRect(i*24,0,i%5?1:2,h);c.fillRect(0,i*24,w,i%5?1:2);
      c.fillRect(i*24,18,2,i%5?9:23);
    }
    for(let i=0;i<28000;i++){
      c.fillStyle=i%3?'#fbdfbf13':'#0c0d0e35';c.fillRect(Math.random()*w,Math.random()*h,Math.random()*3,1);
    }
    c.strokeStyle='#e2d9be20';
    for(let i=0;i<280;i++){
      const x=Math.random()*w,y=Math.random()*h;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.random()**3*105,y+Math.random()*18-8);c.stroke();
    }
    c.font='bold 33px monospace';c.fillStyle='#c5cbaf70';c.fillText('A–03   /   SERVICE',148,189);
    c.strokeStyle='#b9bfaa55';c.lineWidth=2;
    for(const r of [78,98,132,174]){c.beginPath();c.arc(1190,752,r,0,2*pi);c.stroke()}
  });
  box(scene,0,0,-.8,122,95,1.3,plastic(0x372d29));
  sheet(scene,0,0,0,66,44,plastic(0xffffff,.07,.87,mat));
  const tools=group(scene),cables=group(scene),note=group(scene,-8.5,9.3,.03);
  const props={tools,cables,note};
  note.rotation.z=-.115;
  const paper=painted(530,378,(c,w,h)=>{
    c.fillStyle='#e6d9ba';c.fillRect(0,0,w,h);c.fillStyle='#7d8f8e55';
    for(let i=22;i<550;i+=22){c.fillRect(i,0,1,h);c.fillRect(0,i,w,1)}
    c.fillStyle='#813e29';c.fillRect(31,0,2,h);c.font='bold 34px monospace';c.fillText('РС–07С',56,55);
    c.fillStyle='#374254';c.font='27px monospace';c.fillText('М1   156,80   Север',55,120);
    c.fillText('М2   143,25   Караван',55,170);c.fillText('М3    89,40   Укрытие',55,220);
    c.fillText('М4   173,60   Резерв',55,270);
    c.strokeStyle='#44506b';c.lineWidth=3;c.strokeRect(48,237,392,44);
  });
  sheet(note,0,0,0,13,9,plastic(0xffffff,0,.9,paper));
  const screwdriver=group(tools,-17.8,1,.48);screwdriver.rotation.z=-.39;
  wheel(screwdriver,0,0,0,.54,4.7,black,true);
  for(const y of [-2,-1.7,1.8,2.1])wheel(screwdriver,0,y,0,.55,.16,amber,true);
  wheel(screwdriver,0,5,0,.135,5.4,steel,true);
  box(screwdriver,0,7.92,0,.31,.52,.085,steel);
  const pliers=group(tools,6,9,.38);pliers.rotation.z=1.28;
  for(const side of [-1,1]){
    line(pliers,[[side*.28,3,0],[side*.54,1.55,0],[0,0,side*.1],[-side*.91,-1.8,0],[-side*1.1,-3.6,0]],.28,steel);
    line(pliers,[[-side*.83,-1.65,0],[-side*1.11,-3.7,0],[-side*1.2,-4.8,0]],.37,amber);
  }
  wheel(pliers,0,0,.19,.52,.48,dark);screw(pliers,0,0,.45);
  for(let i=0;i<6;i++)wheel(tools,17+Math.sin(i*9),4-i*1.1,.13,.35,.23,i%2?bronze:steel);
  line(cables,[[-4,-3.5,1.7],[-5.5,-5,.18],[-8,-10,.18],[-2,-10.7,.18],[6,-8,.18],[10,-10,.18],[18,-9,.18],[27,-5,.18]],.118,rubber);
  line(cables,[[17,14,.2],[19,8,.2],[20,1,.2],[19,-6,.2],[14,-10,.2],[9,-11,.2],[6,-11,.2]],.087,amber);
  wheel(cables,5.4,-11,.26,.27,1.45,black,true).rotation.z=pi/2;
  wheel(cables,4.1,-11,.26,.12,1.2,steel,true).rotation.z=pi/2;
  const rigs={},selectables=[],loader=new T.TextureLoader();
  function handset(id,x,y,angle,w,h,d,m,top=0,bottom=1){
    const g=group(scene,x,y,.04);g.rotation.z=angle;g.userData.pick=id;
    rigs[id]={g,x,y,angle,h,d,value:0,turn:0,lean:0};
    selectables.push(g);
    round(g,0,0,0,w-.22,h-.22,d*.73,.43,m);
    round(g,0,0,d*.53,w-.1,h-.09,d*.18,.41,rubber);
    round(g,0,0,d*.69,w-.15,h-.15,d*.31,.4,m);
    const map=texture(loader.load(art[id],request));
    const ink=plastic(0xffffff,.08,.56,map);ink.alphaTest=.42;
    // Координаты фрагментов атласа сопоставлены с выступами корпуса.
    const facet=(cx,cy,a,b,z=d+.012)=>{
      const o=sheet(g,(cx-.5)*w,(.5-cy)*h,z,a*w,b*h,ink),uv=o.geometry.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,cx+(uv.getX(i)-.5)*a,1-top-(cy+(.5-uv.getY(i))*b)*(bottom-top));
      return o;
    };
    facet(.5,.5,1,1);
    function key(cx,cy,a,b,r=.08){
      round(g,(cx-.5)*w,(.5-cy)*h,d+.018,a*w-.065,b*h-.045,.16,r,black);
      facet(cx,cy,a,b,d+.19);
    }
    function lens(cx,cy,a,b){
      const o=sheet(g,(cx-.5)*w,(.5-cy)*h,d+.085,a*w,b*h,window.vmOpticalGlass(T));
      o.renderOrder=3;
    }
    return {g,lens,key,facet};
  }
  const pda=handset('pda',-11.45,-1.6,.137,6.65,11.02,1.45,plastic(0x34423e));
  pda.lens(.5,.473,.78,.79);
  for(let i=0;i<5;i++)pda.key(.267+.115*i,.941,.103,.049);
  for(const side of [-1,1])for(const end of [-1,1]){
    const x=side*2.83,y=end*5.04;
    round(pda.g,x,y,.26,.89,.92,1.38,.13,rubber);
    screw(pda.g,x,y,1.65);
  }
  const deck=handset('cassette',-.2,-.92,-.073,13.2,7.6,2.35,plastic(0x655448,.34),0,.76);
  deck.lens(.733,.35,.365,.303);
  for(let i=0;i<5;i++)deck.key(.49+i*.097,.893,.086,.18);
  for(const y of [.44,.767]){
    const x=(.128-.5)*13.2;
    wheel(deck.g,x,(.5-y)*7.6,2.48,.69,.27,dark);
    deck.facet(.128,y,.094,.16,2.626);
  }
  for(const side of [-1,1])for(const end of [-1,1])screw(deck.g,side*6.28,end*3.48,2.37);
  const radio=handset('radio',11.75,-1.78,-.131,5.35,11.7,2.51,black,.19,1);
  radio.lens(.468,.265,.72,.24);
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)radio.key(.21+i*.173,.656+j*.055,.151,.049);
  for(const x of [-1.6,-.49]){
    wheel(radio.g,x,6.03,1.6,.39,.69,dark,true);wheel(radio.g,x,6.19,1.6,.4,.12,amber,true);
  }
  wheel(radio.g,1.48,6.97,1.36,.18,2.61,rubber,true);
  for(let i=0;i<5;i++)wheel(radio.g,1.48,5.84+i*.13,1.36,.28,.09,dark,true);
  round(radio.g,-2.72,3.8,1.1,.24,1.3,.69,.13,amber);
  // Шарнирный кронштейн, у которого перемещение плафона меняет реальное пятно света.
  scene.add(new T.HemisphereLight(0xfff0d7,0xbfd2d6,modern?1.12:.53));
  const rim=new T.DirectionalLight(0xcfe8ff,modern?1.07:.52);rim.position.set(13,25,11);scene.add(rim);
  const lamp=new T.SpotLight(0xffdfb1,1,86,1.14,.66,2);
  lamp.castShadow=true;lamp.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?512:1024);
  lamp.shadow.normalBias=.018;lamp.shadow.bias=-.0002;
  scene.add(lamp,lamp.target);
  const bulb=new T.MeshBasicMaterial({color:0xffe6c6});
  const shade=group(scene),arm=wheel(scene,0,0,0,.17,1,dark,true),axis=new T.Vector3(0,1,0);
  const base=new T.Vector3(-15,13,9),vector=new T.Vector3();
  wheel(scene,-15,13,4.5,.22,9,dark);wheel(scene,-15,13,.4,1.8,.72,black);
  wheel(scene,-15,13,9,.46,.74,bronze);
  const head=mesh(shade,new T.CylinderGeometry(.56,1.52,1.57,26),dark);
  head.rotation.x=pi/2;
  wheel(shade,0,0,-.8,1.45,.07,bulb);
  shade.children.forEach(o=>{o.castShadow=false});
  arm.castShadow=false;
  const [pan,level]=stage.querySelectorAll('input');
  function illuminate(){
    const x=+pan.value,v=+level.value/100;
    lamp.position.set(x,7,17.5);
    lamp.target.position.set(x*.42,-1,0);
    lamp.intensity=(modern?1060:2.6)*v;
    bulb.color.setRGB(.2+.8*v,.14+.72*v,.11+.56*v);
    shade.position.copy(lamp.position);shade.lookAt(lamp.target.position);shade.rotateY(pi);
    vector.subVectors(shade.position,base);arm.scale.y=vector.length();
    arm.position.lerpVectors(base,shade.position,.5);
    arm.quaternion.setFromUnitVectors(axis,vector.normalize());
    request();
  }
  function request(){if(!frame&&!dead)frame=requestAnimationFrame(draw)}
  function draw(now){
    frame=0;if(dead||!dialog.open)return;
    const dt=Math.min(.09,(now-(last||now-16))*.001);last=now;
    let pending=false;
    for(const [id,rig] of Object.entries(rigs)){
      const {g,x,y,angle}=rig,held=id===selected;
      const delta=motion()?dt/(held?.54:.49):1;
      rig.value=Math.max(0,Math.min(1,rig.value+(held?delta:-delta)));
      const t=rig.value,f=t*t*(3-2*t);
      if(t!==(held?1:0))pending=true;
      const z=9*f+1.6*Math.sin(pi*f);
      g.position.set(x*(1-f),y*(1-f)-4.5*f,.04+z);
      g.rotation.set((.31+rig.lean)*f+.065*Math.sin(pi*f),(.09+rig.turn)*f,angle*(1-f)-.08*Math.sin(2*pi*f),'YXZ');
    }
    camera.position.set(Math.sin(yaw)*Math.sin(pitch)*dist,-Math.cos(yaw)*Math.sin(pitch)*dist,Math.cos(pitch)*dist);
    camera.up.set(0,1,0);camera.lookAt(0,0,0);
    renderer.render(scene,camera);
    if(pending)request();
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    renderer.setPixelRatio(Math.min(window.vmStudio?.screenCap()??2,1.7,devicePixelRatio||1,Math.sqrt(1500000/w/h)));
    renderer.setSize(w,h,false);camera.aspect=w/h;
    dist=Math.max(37,Math.min(100,Math.max(37.5/camera.aspect,24.5)/.65));
    camera.updateProjectionMatrix();request();
  }
  function take(id){
    selected=id===selected?null:id;
    if(selected){rigs[selected].turn=0;rigs[selected].lean=0}
    for(const b of stage.querySelectorAll('[data-lift]'))b.setAttribute('aria-pressed',String(b.dataset.lift===selected));
    q('.vi-return').hidden=q('.vi-open').hidden=!selected;
    q('.vi-tip').textContent=selected?names[selected]+' · Потяни для поворота':'Выбери прибор, чтобы взять его со стола';
    request();
  }
  function hit(e){
    const r=canvas.getBoundingClientRect();
    pointer.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
    rays.setFromCamera(pointer,camera);
    let obj=rays.intersectObjects(selectables,true)[0]?.object;
    while(obj&&!obj.userData.pick)obj=obj.parent;
    return obj?.userData.pick;
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,pick:hit(e),moved:false};
  };
  canvas.onpointermove=e=>{
    if(!drag){canvas.style.cursor=hit(e)?'pointer':'grab';return}
    if(drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<4)return;
    drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;
    if(selected){
      const o=rigs[selected];o.turn=Math.max(-1.28,Math.min(1.28,o.turn+dx*.012));o.lean=Math.max(-.86,Math.min(.86,o.lean+dy*.01));
    }else{
      yaw=Math.max(-.9,Math.min(.9,yaw+dx*.009));pitch=Math.max(.08,Math.min(.85,pitch+dy*.006));
    }
    request();
  };
  canvas.onpointerup=e=>{
    if(e.pointerId===drag?.id&&!drag.moved)take(drag.pick||null);
    drag=null;
  };
  canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null};
  stage.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.prop){
      const p=props[b.dataset.prop];p.visible=!p.visible;b.setAttribute('aria-pressed',String(p.visible));request();
    }else if(b.dataset.lift)take(b.dataset.lift);
    else if(b.classList.contains('vi-return'))take(null);
    else if(selected&&b.classList.contains('vi-open'))open(selected);
  };
  pan.oninput=level.oninput=illuminate;
  dialog.querySelector('.vi-boards').remove();dialog.querySelector('label').remove();dialog.append(stage);
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  dialog.addEventListener('close',()=>{
    dead=true;cancelAnimationFrame(frame);observer.disconnect();
    for(const resource of assets)resource.dispose();
    lamp.shadow.dispose?.();renderer.dispose();renderer.forceContextLoss();
  },{once:true});
  illuminate();resize();
};
