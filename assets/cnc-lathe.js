'use strict';
// Три продольных прохода. Ось шпинделя X, резец подаётся со стороны +Z.
window.createCncLathe=({T,root,metal,box,cyl,mesh,group,bolt,coolant,instances,rand,machineFinish,swarfTray})=>{
  const tau=Math.PI*2;
  const steel=metal(0xb9c4cb,.32), edge=metal(0xe4edf0,.23), iron=metal(0x67717b,.37);
  const graphite=metal(0x323d46,.42,.55), dark=metal(0x10161c,.51,.4), bed=metal(0x253139,.52,.34);
  const brass=metal(0xffbb4a,.29,.69), carbide=metal(0xffdc83,.24), blue=metal(0x5d849d,.26);
  const rotor=group(root);

  // Профиль задан парами [x,радиус]. Каждый отрезок имеет свои нормали,
  // поэтому плоские уступы не сглаживаются вместе с обточенными шейками.
  function surface(parent,mat,profile,segments=96){
    const count=(profile.length-1)*2*(segments+1);
    const pos=new T.BufferAttribute(new Float32Array(count*3),3);
    const normal=new T.BufferAttribute(new Float32Array(count*3),3);
    const uv=new T.BufferAttribute(new Float32Array(count*2),2);
    const colors=new T.BufferAttribute(new Float32Array(count*3),3);
    const indices=[],dirs=[];
    for(let i=0;i<=segments;i++){
      const a=i/segments*tau;
      dirs.push([Math.sin(a),Math.cos(a)]);
    }
    for(let j=1;j<profile.length;j++){
      const start=(j-1)*2*(segments+1);
      for(let i=0;i<segments;i++){
        const k=start+i*2;
        indices.push(k,k+1,k+2,k+2,k+1,k+3);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position',pos);
    geo.setAttribute('normal',normal);
    geo.setAttribute('uv',uv);
    if(mat.vertexColors)geo.setAttribute('color',colors);
    function redraw(){
      let n=0;
      for(let j=1;j<profile.length;j++){
        const [x0,r0,tone=1]=profile[j-1], [x1,r1]=profile[j];
        const dx=x1-x0,dr=r1-r0,length=Math.hypot(dx,dr)||1;
        const nx=-dr/length,ny=dx/length;
        for(let i=0;i<=segments;i++){
          const [y,z]=dirs[i];
          pos.setXYZ(n,x0,r0*y,r0*z);
          pos.setXYZ(n+1,x1,r1*y,r1*z);
          for(let k=n;k<n+2;k++){
            normal.setXYZ(k,nx,ny*y,ny*z);
            colors.setXYZ(k,tone,tone,tone);
          }
          const v=mat.vertexColors ? (tone<.7&&dx ? .04 : .54)+.42*i/segments : i/segments;
          uv.setXY(n,(x0+r0)/64,v);
          uv.setXY(n+1,(x1+r1)/64,v);
          n+=2;
        }
      }
      pos.needsUpdate=normal.needsUpdate=uv.needsUpdate=true;
    }
    redraw();
    mesh(parent,geo,mat);
    return redraw;
  }

  // Оснастка. Выточки на торце патрона, ключевые гнёзда и радиальные пазы.
  cyl(root,graphite,36,80,-132,0,0,'x',96);
  surface(rotor,iron,[[-98,0],[-98,38],[-96,40],[-90,40],[-89.5,39.6],[-89,40],[-86,40],[-86,0]]);
  const chuck=steel.clone();
  surface(rotor,chuck,[[-86,0],[-86,40],[-84.7,41.3],[-81,41.3],[-80.6,40.5],
    [-80,41.3],[-64,41.3],[-63.5,40.7],[-63,41.3],[-60.5,41.3],[-59,39.8],
    [-59,38.2],[-59.5,38],[-59,37.8],[-59,29],[-59.6,28.7],[-59,28.4],[-59,24],[-60,23],[-60,18]]);
  cyl(rotor,dark,23,2,-60.6,0,0,'x',96);
  for(let i=0;i<3;i++){
    const jaw=group(rotor);
    jaw.rotation.x=tau*i/3+.26;
    box(jaw,dark,.8,20.5,15,-58.8,30.1,0,.2);
    box(jaw,graphite,6,20,13.4,-56,30,0,.45);
    box(jaw,iron,10.8,14,12.5,-48.3,27,0,.65);
    box(jaw,steel,6.8,5,12.5,-50.3,36.1,0,.45);
    for(let j=0;j<5;j++)box(jaw,graphite,.35,.45,10.5,-42.9,21.3+j*1.14,0);
    bolt(jaw,-42.9,30.2,0,2.4,'x');
    bolt(jaw,-46.8,36,0,1.9,'x');
    cyl(jaw,graphite,5.25,.8,-72,41,0,'y');
    cyl(jaw,steel,4.55,.65,-72,41.52,0,'y');
    cyl(jaw,dark,3.55,.4,-72,41.85,0,'y',4);
    const face=group(rotor);
    face.rotation.x=jaw.rotation.x+Math.PI/3;
    cyl(face,dark,4.8,1,-59,33,0,'x');
    bolt(face,-58.5,33,0,3.9,'x');
    for(const z of [-8,8])bolt(face,-58.8,24.5,z,1.25,'x');
    for(let k=0;k<8;k++)box(face,graphite,.35,k%4===0?2.3:1.2,.22,-58.95,39,(k-4)*1.1);
  }

  // Мелкая фактура точения идёт по окружности. Текстура привязана к
  // координате металла, а не к текущей длине обработанного участка.
  const pixels=new Uint8Array(1024*128*4);
  for(let i=0;i<1024*128;i++){
    const u=i%1024,row=Math.floor(i/1024);
    // У проката продольные риски, у шейки один виток за оборот.
    const phase=tau*(u/8+(row-69)/54);
    const shade=row<64?184+35*rand()+19*Math.cos(row*3):
      218+18*Math.cos(phase)+8*Math.cos(phase*2)+11*rand();
    pixels.set([shade,shade,shade,255],i*4);
  }
  const grain=new T.DataTexture(pixels,1024,128,T.RGBAFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.generateMipmaps=true;
  grain.minFilter=T.LinearMipmapLinearFilter;
  grain.magFilter=T.LinearFilter;
  grain.needsUpdate=true;
  const finish=edge.clone();
  finish.vertexColors=true;
  finish.map=finish.bumpMap=finish.roughnessMap=grain;
  finish.bumpScale=.035;finish.roughness=.32;finish.envMapIntensity=1.6;
  const passes=[
    {start:.05,end:.44,x:-24,r:16},
    {start:.55,end:.74,x:8,r:12},
    {start:.85,end:.965,x:38,r:8}
  ];
  const profile=[[-61,20,.61]];
  for(const p of passes){
    p.wall=[66,p.r+4,.68];
    p.face=[66,p.r,.99];
    profile.push(p.wall,p.face);
  }
  profile.push([66,8,.68],[66,0]);
  // На начальном торце все три торцевых кольца лежат в одной плоскости.
  const shape=surface(rotor,finish,profile);
  const tip=group(root);
  // Державка с подкладкой, ромбической сменной пластиной и прижимом.
  const prism=(points,top,height,mat,bevel=.16)=>{
    const path=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
    const body=new T.ExtrudeGeometry(path,{depth:height,bevelEnabled:true,
      bevelThickness:bevel,bevelSize:bevel,bevelSegments:2});
    body.rotateX(-Math.PI/2);
    mesh(tip,body,mat,0,top-height,0);
  };
  prism([[.72,1.3],[10.9,2.6],[18.6,12.5],[18.6,38],[1.5,38],[1.5,12]],-4.1,12.5,graphite,.5);
  prism([[1.1,10.7],[10.9,11.8],[10.7,3],[18.3,12.4],[18.3,41],[1.5,41]],-.85,3.3,iron,.32);
  const insert=[[.15,.22],[.55,.07],[9.55,1.43],[10.85,10.4],[10.5,10.78],[1.35,9.52]];
  prism(insert,-2.86,1.23,dark);
  prism(insert,-.13,2.42,brass,.12);
  prism([[1.4,1.4],[8.65,2.48],[9.43,9.45],[2.43,8.52]],0,.12,carbide,.07);
  cyl(tip,brass,2.8,.22,5.5,.1,5.5);
  bolt(tip,5.5,.2,5.5,1.76);
  for(let k=0;k<3;k++)box(tip,graphite,8,.25,.6,10,-.44,15+k*1.7);
  box(tip,graphite,17.4,15.8,32,10,-8.65,47,.6);
  box(tip,iron,36,13,35,10,-23,48,.85);
  box(tip,graphite,78,12,52,10,-35,49,.7);
  box(tip,iron,33,7,23,10,2.5,46,.65);
  for(const x of [1.5,18.5])for(const z of [40.5,51])bolt(tip,x,6.1,z,3.05);
  for(const x of [-3,23])box(tip,graphite,8,15.7,22,x,-8.8,46,.4);
  const carriage=group(root);
  box(carriage,graphite,70,6.7,136,10,-46.35,21,.7);
  for(const x of [-12,32])box(carriage,iron,12,2,134,x,-42,21,.35);
  // Станина, направляющие и защитное ограждение.
  const guard=group(root);
  box(guard,bed,520,170,7,0,5,-77,1);
  for(let i=0;i<5;i++)box(guard,graphite,520,1,1,0,-13+i*11,-73.2);
  box(root,bed,510,8,194,0,-62,0);
  for(const z of [-32,32]){
    box(root,graphite,490,7,21,0,-55,z,.4);
    box(root,iron,490,2,16,0,-50.7,z,.4);
  }
  // Стружка — лента с меняющимся радиусом, а не сплошной цилиндр.
  function shaving(turns,radius,width,mat){
    const vertices=[],faces=[],n=54;
    for(let i=0;i<=n;i++){
      const f=i/n,a=f*tau*turns,r=radius*(.75+.25*f);
      for(const side of [-.5,.5]){
        vertices.push(f*turns*1.45+side*width,Math.sin(a)*r,radius-Math.cos(a)*r);
      }
      if(i<n){const k=i*2;faces.push(k,k+1,k+2,k+2,k+1,k+3);}
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setIndex(faces);geo.computeVertexNormals();
    const material=mat.clone();
    material.side=T.DoubleSide;
    return mesh(tip,geo,material);
  }
  const spiral=shaving(4.2,1.66,1.2,steel);
  spiral.position.set(.13,.25,.3);
  const chips=Array.from({length:6},(_,i)=>shaving(1+i%3*.42,.63+.13*(i%4),.84,i%2?edge:blue));
  // Стружка остаётся на горизонтальных полках суппорта. Количество
  // пропорционально объёму снятых колец и возвращается при перемотке.
  const heap=instances(carriage,chips[2].geometry,chips[2].material,126,(o,i)=>{
    const side=i%3?1:-1;
    o.position.set(10+side*(4+rand()*12),-42.05+rand()*.65,rand()*21-2);
    o.rotation.set(rand()*tau,rand()*tau,rand()*.34-.17);
    o.scale.setScalar(.78+rand()*.45);
  }).items;
  const removed=pass=>(66-pass.x)*((pass.r+4)**2-pass.r**2);
  const volume=passes.reduce((sum,p)=>sum+removed(p),0);
  const tray=swarfTray(root,chips[2].geometry,chips[2].material,112,-57);
  const appearance=machineFinish('lathe',{polished:[finish],chuck:[chuck],
    shavings:[spiral,...chips].map(part=>part.material)});
  let radius;
  const spray=coolant(tip,[[22,17,9],[33,24,20],[32,20,42],[23,5,46]],(o,i,f)=>{
    // Струйки огибают шейку в направлении вращения и срываются вниз.
    const a=f*1.38,r=radius+4.4;
    o.position.set(-f*(3+i%5),-r*Math.sin(a)-12*f**4,r*Math.cos(a)-radius);
    o.rotation.set(a,0,0);o.scale.set(.28,1.4-f*.6,.34);
  });
  const clamp=x=>Math.max(0,Math.min(x,1));
  const lerp=(a,b,f)=>a+(b-a)*clamp(f);
  return {
    spraying:t=>passes.some(p=>t>=p.start&&t<=p.end),
    guard,camera:{target:[-9,-3,0],width:201,yaw:.41,pitch:.38,
      tray:tray.camera,
      operator:{yaw:.06,pitch:.23,zoom:1.08},
      cut:{yaw:.39,pitch:.58,zoom:3.15,track:true,offset:new T.Vector3(2,2,0)},
      tool:{yaw:.09,pitch:.93,zoom:2,track:true,offset:new T.Vector3(5,0,5)},
      sequence:['operator','tool','cut']},duration:24,
    phases:[{at:0,name:'Ø32 мм'},{at:.47,name:'Ø24 мм'},{at:.77,name:'Ø16 мм'}],
    update(t,angle,moving,settings={}){
      rotor.rotation.x=angle;
      let dirty=false,amount=0;
      for(const p of passes){
        const progress=clamp((t-p.start)/(p.end-p.start));
        amount+=removed(p)*progress;
        const x=lerp(66,p.x,progress);
        if(p.wall[0]!==x){p.wall[0]=p.face[0]=x;dirty=true;}
      }
      if(dirty)shape();
      heap.count=Math.round(heap.instanceMatrix.count*amount/volume);
      const index=t<.47?0:t<.77?1:2;
      const p=passes[index],before=passes[index-1],at=[0,.47,.77][index];
      const cut=t>=p.start&&t<=p.end;
      let x=p.wall[0],z=p.r;
      if(t<p.start){
        const f=(t-at)/(p.start-at);
        x=before?lerp(before.x+2,70,f/.65):70;
        z=lerp(25,p.r,before?(f-.65)/.2:f/.85);
        x=lerp(x,66,(f-.85)/.15);
      }else if(t>p.end){
        const f=(t-p.end)/([.47,.77,1][index]-p.end);
        x=lerp(x,x+(index===2?11:2),f);
        z=lerp(p.r,25,f);
      }
      const vibration=moving&&cut ? .048*Math.sin(t*1850) : 0;
      tip.position.set(x,vibration,z+vibration*.45);
      radius=p.r;spray(t,cut&&settings.cooling!==false,0,0,0);
      appearance(settings,[x,0,z],t*24,angle);
      tray.update(amount/volume,cut,t*24);
      carriage.position.x=x;
      spiral.visible=cut;
      // Лента вырастает от кромки, отламывается и падает на суппорт.
      const age=Math.max(0,t-p.start);
      spiral.geometry.setDrawRange(0,6*Math.floor(54*Math.min(1,(age*36%1)*1.12)));
      spiral.rotation.z=.92+.18*Math.sin(t*331);
      spiral.rotation.x=-.26+.2*Math.cos(t*429);
      chips.forEach((chip,i)=>{
        const f=(age*6+i/6)%1;
        chip.visible=cut&&age*6>f+.001;
        chip.position.set(3.6+f*(3+i*1.7),4+f*12-f*f*59,3+f*(7+3*i));
        chip.rotation.set(i+f*8,f*13,i*.92+f*5);
        chip.scale.setScalar(Math.min(1.25,(1-f)*9));
      });
      return {point:[x,0,z],cut,removed:Math.PI*amount/1000,operation:t<p.start?'Подвод':'Отвод',
        readout:t===1?'3 ступени':t<passes[0].start?'Заготовка Ø40 мм':'Ø'+2*p.r+' мм · L '+Math.round(66-p.wall[0])+' мм'};
    }
  };
};
