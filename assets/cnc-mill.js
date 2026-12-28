// Учебная выборка закрытого паза. X вдоль плиты, Y вверх, Z к зрителю.
window.createCncMill = ({T,root,metal,box,cyl,mesh,group,bolt,coolant,instances,rand,live,machineFinish,swarfTray}) => {
  const steel=metal(0x889299,.32), iron=metal(0x303b48,.47,.54);
  const dark=metal(0x191f24,.4,.58), black=metal(0x070b10,.75,.22);
  const shine=metal(0xe4e7e9,.22,.85), alloy=metal(0xb8c1c6,.35,.72);
  const nitride=metal(0xd8a650,.26,.76), bronze=metal(0x866133,.36);
  const body=metal(0x334a60,.61,.32);
  const sides=[-1,1], tau=2*Math.PI;

  // Стол с Т-пазами, основание тисков, две стальные губки и параллельки.
  box(root,black,540,14,353,0,-59,0);
  for(let i=-5;i<=5;i++) box(root,iron,540,9,26,0,-49,32*i,.65);
  box(root,body,185,10,124,0,-39.5,0,2);
  box(root,iron,160,9,112,0,-30,0,1.3);
  for(const s of sides){
    box(root,steel,125,6.6,10,0,-22.3,s*22,.25);
    box(root,body,150,19,19,0,-16,s*46,1.4);
    box(root,steel,150,21,6,0,-15,s*33,.35);
    box(root,alloy,150,1,6,0,-4.75,s*33,.2);
    box(root,dark,149,1.2,1.6,0,-7,s*37.4,.15);
    for(const k of sides){
      cyl(root,dark,5.4,1,s*85,-34,k*32);
      bolt(root,s*85,-33.5,k*32,3.8);
      cyl(root,black,4.4,.35,s*46,-16,k*55.5,'z');
    }
    bolt(root,s*46,-16,55.55,3.2,'z');
    box(root,steel,14,1.2,104,s*70,-25,0,.2);
  }
  cyl(root,steel,9,6,0,-20,57,'z');
  cyl(root,dark,7.6,1,0,-20,60.2,'z');
  cyl(root,steel,5.8,11,0,-20,65,'z',6);

  // Риска после торцевого фрезерования. Координаты привязаны к заготовке,
  // поэтому текстура не растягивается при изменении длины паза.
  function finish(cut){
    const w=1024,h=512,data=new Uint8Array(w*h*4);
    let seed=812;
    for(let j=0;j<h;j++){
      const z=60*(j/h-.5);
      const sweep=Math.sqrt(Math.max(0,(cut?64:1960)-z*z))*w/130;
      for(let i=0;i<w;i++){
        seed=Math.imul(seed,1664525)+1013904223|0;
        const x=i-sweep;
        const shade=211+(cut?19:10)*Math.sin(x*(cut?1.32:1.75))+7*Math.sin(x*.17)+5*Math.sin(j*2.8)+11*(seed/2147483648);
        const offset=(j*w+i)*4;
        data[offset]=data[offset+1]=data[offset+2]=shade;
        data[offset+3]=255;
      }
    }
    const tex=new T.DataTexture(data,w,h);
    tex.generateMipmaps=true;
    tex.magFilter=T.LinearFilter;
    tex.minFilter=T.LinearMipmapLinearFilter;
    tex.anisotropy=4;
    tex.needsUpdate=true;
    const mat=(cut?steel:alloy).clone();
    mat.map=mat.bumpMap=mat.roughnessMap=tex;
    mat.bumpScale=cut ? .041 : .018;
    mat.roughness=cut ? .32 : .48;
    if(cut){mat.color.setHex(0x9caeba);mat.envMapIntensity=1.42}
    return mat;
  }
  const skin=finish(false), floor=finish(true);
  const flank=metal(0x667684,.39,.68),stockSide=alloy.clone(),boreWall=steel.clone();
  const xMax=65, zMax=30, radius=8, limit=39;
  // Боковая поверхность без крышки. Фаска на наружных рёбрах.
  const outline=[[61,-30],[65,-26],[65,26],[61,30],[-61,30],[-65,26],[-65,-26],[-61,-30]];
  const profile=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)));
  const wall=new T.ExtrudeGeometry(profile,{depth:9,bevelEnabled:false});
  wall.rotateX(-Math.PI/2);
  mesh(root,wall,stockSide,0,-19,0);
  const edgePoints=[];
  for(let i=0;i<outline.length;i++){
    const [x,z]=outline[i],[u,v]=outline[(i+1)%outline.length];
    edgePoints.push(x,0,z,u,0,v,u,-10,v,x,0,z,u,-10,v,x,-10,z);
  }
  const edgeGeo=new T.BufferGeometry();
  edgeGeo.setAttribute('position',new T.Float32BufferAttribute(edgePoints,3));
  edgeGeo.computeVertexNormals();
  mesh(root,edgeGeo,stockSide);

  // Поля по сторонам от паза с четырьмя предварительно обработанными отверстиями.
  const uvX=x=>x/(2*xMax)+.5,uvZ=z=>z/(2*zMax)+.5;
  for(const side of sides){
    const rim=[[-65,8],[65,8],[65,26],[61,30],[-61,30],[-65,26]];
    const shape=new T.Shape(rim.map(([x,z])=>new T.Vector2(x,-side*z)));
    for(const end of sides){
      const x=52*end,z=19*side;
      const hole=new T.Path();
      hole.absarc(x,-z,4.8,0,tau);
      shape.holes.push(hole);
      const bore=new T.LatheGeometry([[4.8,0],[4.4,-.4],[4.4,-2.4],[2.65,-2.4],[2.65,-9.99]]
        .map(p=>new T.Vector2(...p)),48);
      mesh(root,bore,boreWall,x,0,z);
      cyl(root,black,2.7,.1,x,-9.7,z);
    }
    const cap=new T.ShapeGeometry(shape,24);
    cap.rotateX(-Math.PI/2);
    const {position,uv}=cap.attributes;
    for(let i=0;i<position.count;i++) uv.setXY(i,uvX(position.getX(i)),uvZ(position.getZ(i)));
    mesh(root,cap,skin);
  }

  // В каждом продольном сечении ширины паза положение круглой кромки
  // задаёт хорда. Независимые участки дна сохраняют ступень между проходами.
  const N=48;
  const stations=Array.from({length:N+1},(_,i)=>{
    const a=Math.PI*(i/N-.5);
    return {z:radius*Math.sin(a),w:radius*Math.cos(a)};
  });
  function strip(mat,dir=1){
    const geo=new T.BufferGeometry(), size=2*(N+1);
    const pos=new T.BufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage);
    const normal=new T.BufferAttribute(new Float32Array(size*3),3);
    const uv=new T.BufferAttribute(new Float32Array(size*2),2).setUsage(T.DynamicDrawUsage);
    const indices=[];
    for(let i=0;i<N;i++){
      const j=2*i;
      indices.push(j,j+2,j+3,j,j+3,j+1);
    }
    geo.setIndex(indices);
    geo.setAttribute('position',pos);
    geo.setAttribute('normal',normal);
    geo.setAttribute('uv',uv);
    const panel=mesh(root,geo,mat);
    panel.frustumCulled=false;
    return (left,right,y0,y1,curve=0)=>{
      for(let i=0;i<=N;i++){
        const {z,w}=stations[i];
        const a=left(w),b=right(w),j=2*i;
        pos.setXYZ(j,a,y0,z);
        pos.setXYZ(j+1,b,y1,z);
        uv.setXY(j,uvX(dir*a),uvZ(z));
        uv.setXY(j+1,uvX(dir*b),uvZ(z));
        for(let k=j;k<=j+1;k++)normal.setXYZ(k,curve*w/radius,curve?0:1,curve?-z/radius:0);
      }
      pos.needsUpdate=uv.needsUpdate=normal.needsUpdate=true;
    };
  }
  const before=strip(skin),after=strip(skin),first=strip(floor),second=strip(floor,-1);
  const startArc=strip(flank),endArc=strip(flank),stepArc=strip(flank);
  const flats=sides.map(side=>[0,1].map(()=>{
    const plane=mesh(root,new T.PlaneGeometry(1,1),flank,0,0,side*radius);
    if(side>0)plane.rotation.y=Math.PI;
    return plane;
  }));
  const left=w=>-limit-w;
  const outerLeft=()=>-xMax,outerRight=()=>xMax;
  before(outerLeft,left,0,0);
  function stock(x1,x2,d1,d2){
    const right=w=>x1+w;
    const split=d2>0?w=>x2-w:right;
    // До контакта нет даже отпечатка фрезы на исходной поверхности.
    after(d1>0?right:left,outerRight,0,0);
    first(d1>0?left:split,split,-d1,-d1);
    second(split,right,-d1-d2,-d1-d2);
    startArc(left,left,0,-d1,1);
    endArc(right,right,-d1-d2,0,-1);
    stepArc(split,split,-d1,-d1-d2,1);
    for(const [a,b] of flats){
      a.position.x=(x1-limit)/2;a.position.y=-d1/2;
      a.scale.set(x1+limit,d1,1);
      b.position.x=(x1+x2)/2;b.position.y=-d1-d2/2;
      b.scale.set(x1-x2,d2,1);
      a.visible=d1>0&&x1>-limit;
      b.visible=d2>0&&x1>x2;
    }
  }

  // Шпиндель, оправка, прорезная гайка цанги и цельная концевая фреза.
  const spindle=group(root);
  const turned=(mat,profile)=>mesh(spindle,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),64),mat);
  cyl(spindle,alloy,8,11.52,0,26.24,0);
  cyl(spindle,steel,10,4,0,30,0);
  turned(dark,[[9.8,30],[14.5,30],[16,31.8],[16,43],[15,44],[0,44]]);
  cyl(spindle,steel,16.2,.65,0,42,0);
  for(let k=0;k<8;k++){
    const notch=group(spindle);
    notch.rotation.y=k*tau/8;
    box(notch,black,3.8,7.8,.5,0,36,15.92,.17);
    box(notch,steel,.45,7.7,.3,1.95,36,16,.08);
  }
  turned(steel,[[12,43],[12,47],[16,59],[16,62],[23,62],[24,63],[24,67],[22,68],[22,70],[24,71],[24,75],[23,76],[19,76],[19,82]]);
  cyl(spindle,shine,16.25,.84,0,60,0);
  const quill=group(root);
  cyl(quill,iron,31,48,0,106,0);
  cyl(quill,dark,28,95,0,177,0);
  cyl(quill,alloy,30,2,0,82,0);
  cyl(quill,dark,27,3,0,80,0);

  // Переменный радиус вдоль дуги зуба даёт винтовую канавку и узкую ленточку.
  const tooth=[[0,8],[.08,8],[.28,7.25],[.52,5.35],[.7,4.9],[.85,5.4],[1,8]];
  for(const [lo,hi,mat] of [[0,1,shine],[1,3,nitride],[3,5,bronze],[5,6,nitride]]){
    const vertices=[],faces=[];
    for(let j=0;j<4;j++){
      for(let h=0;h<=32;h++){
        for(let i=lo;i<=hi;i++){
          const [fraction,r]=tooth[i], a=(j+fraction)*tau/4+h*.045;
          const radius=r+(8-r)*Math.max(0,(h-27)/5),p=vertices.length/3;
          vertices.push(radius*Math.cos(a),h*.64,radius*Math.sin(a));
          if(h===32||i===hi)continue;
          const q=p+hi-lo+1;
          faces.push(p,q,q+1,p,q+1,p+1);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setIndex(faces);geo.computeVertexNormals();
    mesh(spindle,geo,mat);
  }
  cyl(spindle,bronze,5,.3,0,.16,0);
  for(let i=0;i<4;i++){
    const toothEnd=group(spindle);
    toothEnd.rotation.y=i*tau/4;
    box(toothEnd,nitride,7.7,.32,.82,4,.16,.29,.12);
  }

  // Учебный двухзахватный механизм. Оба инструмента одного диаметра,
  // с разным покрытием. Магазин подаёт второй инструмент в гнездо слева.
  const changer=group(root),rack=group(changer,-135,0,0),arm=group(changer,-15,94,0);
  const secondTool=spindle.clone();
  root.add(secondTool);
  const carbide=metal(0x9caeca,.24,.8);
  secondTool.traverse(o=>{if(o.material===nitride)o.material=carbide});
  for(const tool of [spindle,secondTool]){
    cyl(tool,tool===spindle?nitride:carbide,16.3,3,0,33,0);
    cyl(tool,alloy,12,10,0,85,0);
  }
  cyl(rack,iron,92,11,0,116,0,'y',64);
  cyl(rack,steel,92.4,1.8,0,112,0,'y',64);
  cyl(rack,dark,31,30,0,121,0);
  cyl(rack,steel,28,92,0,178,0);
  cyl(rack,alloy,18,3,0,105,0);
  for(let i=0;i<6;i++){
    const socket=group(rack);
    socket.rotation.y=tau*i/6;
    cyl(socket,steel,24,9,66,108,0);
    cyl(socket,black,20,2,66,103,0);
    if(i){
      cyl(socket,alloy,19,21,66,93,0);
      cyl(socket,dark,14,24,66,71,0);
      cyl(socket,i%2?steel:bronze,4+i%4,19+3*i,66,50-1.5*i,0);
    }
  }
  const safety=metal(0xff8c22,.48,.26);
  const piston=cyl(changer,iron,13,149,-15,175,0);
  cyl(arm,steel,17,14,0,0,0);
  cyl(arm,dark,12,3,0,-8,0);
  bolt(arm,0,-9,0,6);
  const grips=sides.map(side=>{
    const half=group(arm);
    half.rotation.y=side>0?0:Math.PI;
    box(half,safety,34,8,14,20,0,0,.8);
    const grip=group(half,54,0,0);
    // Дуга обхватывает кольцевой паз оправки с боковой стороны.
    const collar=new T.TorusGeometry(24.2,2.4,8,36,Math.PI);
    collar.rotateX(-Math.PI/2);
    mesh(grip,collar,iron);
    for(const s of sides)box(grip,steel,4.6,4.6,10,s*24,0,0,.4);
    return grip;
  });
  const smooth=(u,a,b)=>{const k=ramp(u,a,b);return k*k*(3-2*k)};
  function exchange(u,x,y,angle){
    const swapping=u>0&&u<1;
    changer.visible=swapping;
    if(!swapping){
      const current=u===1?secondTool:spindle;
      spindle.visible=current===spindle;
      secondTool.visible=current===secondTool;
      current.position.set(x,y,0);
      current.rotation.y=angle;
      quill.position.copy(current.position);
      return;
    }
    spindle.visible=secondTool.visible=true;
    const raised=smooth(u,0,.19)-smooth(u,.81,1);
    const free=smooth(u,.29,.39)-smooth(u,.61,.71);
    const swivel=Math.PI*smooth(u,.39,.61);
    const reach=smooth(u,.19,.29)-smooth(u,.71,.81);
    const top=y+raised*(25-y);
    const retreat=(1-raised)*135;
    quill.position.set(39,top+free*23,0);
    arm.rotation.y=swivel+(.5*Math.PI)*(1-reach);
    arm.position.y=94+retreat;
    piston.position.y=175+retreat;
    for(const grip of grips)grip.position.z=-6*(1-reach);
    rack.rotation.y=tau/6*(1-smooth(u,0,.19)-smooth(u,.81,1));
    rack.position.y=free*23+retreat;
    const dx=Math.cos(rack.rotation.y)*66-135,dz=-Math.sin(rack.rotation.y)*66;
    const docked=u<.5?spindle:secondTool,parked=u<.5?secondTool:spindle;
    if(u<=.39||u>=.61){
      docked.position.set(39,top,0);
      parked.position.set(dx,25+retreat,dz);
    }else{
      const x=54*Math.cos(swivel),z=-54*Math.sin(swivel);
      spindle.position.set(-15+x,25,z);
      secondTool.position.set(-15-x,25,-z);
    }
    spindle.rotation.y=secondTool.rotation.y=swivel;
    return u<.19?'Подача из магазина':u<.29?'Захват':u<.39?'Расфиксация':
      u<.61?'Обмен оправок':u<.71?'Зажим':u<.81?'Освобождение':'Возврат к пазу';
  }

  // Короткие завитки. Фазы зависят от позиции на шкале, а не от порядка кадров.
  const curl=new T.CatmullRomCurve3(Array.from({length:13},(_,i)=>new T.Vector3(
    Math.sin(i*.65)*.63,i*.15,Math.cos(i*.65)*.63)));
  const curls=new T.TubeGeometry(curl,14,.18,4);
  const swarf=shine.clone(),fragments=carbide.clone();
  const chips=Array.from({length:18},(_,i)=>mesh(root,curls,i%3?swarf:fragments));
  const tray=swarfTray(root,curls,swarf,106,-42);
  const appearance=machineFinish('mill',{blank:[stockSide,boreWall,flank,skin],
    polished:[floor],chuck:[skin],shavings:[swarf,fragments]});
  // На обратном проходе порядок осаждения завитков меняется вместе с подачей.
  const heap=instances(root,curls,swarf,154,(o,i,n)=>{
    const x=limit*(1-2*Math.abs(i*2/n-1)),side=i%2?1:-1;
    o.position.set(x+rand()*11-5.5,.75+rand()*.32,side*(11+rand()*15));
    o.rotation.set(Math.PI/2,rand()*tau,rand()*tau,'YXZ');
    o.scale.setScalar(.78+rand()*.43);
  }).items;
  const spray=coolant(root,[[-20,18,6],[-34,41,9],[-36,73,3],[-27,113,-7]],(o,i,f)=>{
    // Поток растекается по плите и уходит через кромку на губку тисков.
    const edge=.72,a=Math.min(1,f/edge),drop=Math.max(0,(f-edge)/(1-edge));
    const spread=6+i%4*2.15;
    o.position.set(-a*spread,.09-4.1*drop**2,21.8*a);
    o.rotation.set(f<edge ? Math.PI/2 : 0,-Math.atan(spread/21.8),0,'YXZ');
    o.scale.set(.46,1.96,f<edge ? .21 : .33);
  });
  let prev=-1;
  const ramp=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)));
  // Во время смены координаты паза и объём снятого материала постоянны.
  // Покадровый резервный просмотр сохраняет прежнюю шкалу.
  const duration=live?30:22,start=.49*22/duration,end=start+(duration-22)/duration;
  const phases=live?[
    {at:0,name:'Подвод'},{at:.08*22/duration,name:'Проход 1'},
    {at:start,preview:start+.2*(end-start),name:'Смена'},{at:end,name:'Проход 2'},{at:1-.10*22/duration,name:'Отвод'}
  ]:[
    {at:0,name:'Подвод'},
    {at:.08,name:'Первый проход'},
    {at:.49,name:'Второй проход'},
    {at:.90,name:'Отвод'}
  ];
  return {
    spraying:t=>t>=.08*22/duration&&t<1-.1*22/duration&&!(t>=start&&t<end),
    camera:{target:[0,4,0],width:202,yaw:.29,pitch:.76,
      tray:tray.camera,
      operator:{yaw:-.12,pitch:.36,zoom:1.14},
      cut:{yaw:.47,pitch:.66,zoom:3.26,track:true,offset:new T.Vector3(2,2,3)},
      tool:{yaw:0,pitch:.9,zoom:2.08,track:true,offset:new T.Vector3(0,6,0)},
      exchange:{yaw:.49,pitch:.28,zoom:.49,target:[-27,77,0]},
      sequence:live?['operator','tool','exchange','cut','wide']:['operator','tool','cut','wide']},
    duration, phases,
    update(progress,angle,playing,settings={}){
      const changing=live&&progress>=start&&progress<end;
      const u=live?ramp(progress,start,end):0;
      const t=changing ? .49 : (progress*duration-u*8)/22;
      const x1=limit*(2*ramp(t,.14,.49)-1), x2=limit*(1-2*ramp(t,.55,.90));
      const d1=3*ramp(t,.08,.14),d2=3*ramp(t,.49,.55);
      const x=t<.49?x1:x2,y=15*(1-ramp(t,0,.08))-d1-d2+23*ramp(t,.90,.98);
      if(t!==prev){stock(x1,x2,d1,d2);prev=t;}
      const cut=!changing&&t>=.08&&t<.90;
      const vibration=playing&&cut ? .056*Math.sin(2012*t) : 0;
      const operation=exchange(u,x+vibration,y,angle);
      heap.count=Math.round(heap.instanceMatrix.count*(ramp(t,.14,.49)+ramp(t,.55,.9))/2);
      const clear=smooth(u,0,.19)-smooth(u,.81,1);
      spray(t,cut&&settings.cooling!==false,x+70*clear,.18+28*clear,8.45);
      appearance(settings,[x,y+28*clear,0],progress*duration,angle);
      chips.forEach((c,i)=>{
        c.visible=cut;
        if(!c.visible)return;
        const age=(t-(t<.49 ? .08 : .49))*56,f=(age+i*.618)%1;
        const dir=i*2.4+Math.floor(age+i*.618)*1.41,r=7.8+f*(11+i%11);
        c.visible=age>=f;
        c.position.set(x+r*Math.cos(dir),.38+f*(1-f)*(19+i%6*5),r*Math.sin(dir));
        c.rotation.set(i*2+f*7,dir+f*8,i-f*4);
        c.scale.setScalar(Math.min(1.25,f*12,(1-f)*14));
      });
      const turn=ramp(t,.49,.55);
      const mm3=d1*(16*(x1+39)+Math.PI*64)+d2*(16*(39-x2)+Math.PI*64);
      tray.update(mm3/(6*(16*78+Math.PI*64)),cut,progress*duration);
      return {point:[x,Math.max(0,y),0],cut,heading:-.98+1.96*turn*turn*(3-2*turn),
        operation,changing,sourceTime:t,removed:mm3/1000,
        readout:changing?'T01 → T02':'Глубина '+(d1+d2).toFixed(1).replace('.',',')+' мм'};
    }
  };
};
