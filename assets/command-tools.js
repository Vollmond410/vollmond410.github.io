'use strict';
// Сцены справочника. Координаты условные, ноль инструмента находится на режущей кромке.
window.createCommandTools=({T,root,metal,group,mesh,box,cyl,bolt},lathe)=>{
  const tau=Math.PI*2;
  const steel=metal(0x9caab5,.32),silver=metal(0xe4ebef,.23),satin=metal(0xb9c3c8,.41);
  const iron=metal(0x525e6c,.38),body=metal(0x2c4054,.55,.42),dark=metal(0x171f29,.4,.55);
  const black=metal(0x0b121a,.58,.21),gold=metal(0xf8b142,.29,.69),cutting=metal(0xffde90,.25);
  const tool=group(root),head=group(root);
  function turned(parent,mat,profile){
    const geometry=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),80);
    return mesh(parent,geometry,mat);
  }

  // Шарнирный шланг закреплён на невращающейся части. Поток и брызги
  // привязаны к шкале времени и останавливаются вместе с демонстрацией.
  const hose=group(head,lathe?23:-18,lathe?25:26,lathe?6:9);
  const target=new T.Vector3(lathe?1:0,1,lathe?0:2).sub(hose.position);
  const length=target.length();
  hose.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),target.normalize());
  const polymer=metal(0x26629b,.41,.13),orange=metal(0xff8325,.44,.15);
  const link=turned(hose,polymer,[[1.5,-1.7],[2.5,-.4],[2.65,.85],[2.4,1.3],[1.5,1.4],[1.5,2.1]]);
  const feed=new T.CubicBezierCurve3(hose.position,hose.position.clone().addScaledVector(target,-22),
    lathe?new T.Vector3(35,47,5):new T.Vector3(-39,56,9),
    lathe?new T.Vector3(16,47,1):new T.Vector3(-18,56,6));
  const links=Math.ceil(feed.getLength()/3.3);
  for(let i=1;i<=links;i++){
    const part=mesh(head,link.geometry,polymer);
    feed.getPointAt(i/links,part.position);
    part.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),feed.getTangentAt(i/links));
  }
  turned(hose,orange,[[2.1,1.2],[2.6,1.6],[2.6,4],[1.18,7],[1.18,8],[.72,8],[.72,6]]);
  const flow=group(hose);
  const water=new T.MeshStandardMaterial({color:0xbcecff,transparent:true,opacity:.68,
    metalness:.16,roughness:.18,depthWrite:false,envMapIntensity:1.75});
  const spritz=new T.SphereGeometry(1,8,6);
  cyl(flow,water,.71,length-8,0,(length+8)/2,0);
  const drops=Array.from({length:24},()=>mesh(flow,spritz,water));
  function coolant(on,t){
    flow.visible=!!on;
    if(!on)return;
    drops.forEach((drop,i)=>{
      const f=((t*16+i*.618)%1+1)%1;
      const r=i<8?.5+f*.42:f*(2+i%6),a=i*2.7;
      const y=i<8?8+f*(length-8):length-1-f*(2+i%4)+f*f*3;
      drop.position.set(r*Math.cos(a),y,r*Math.sin(a));
      const size=i<8?.28:.34*(1-f);
      drop.scale.set(size,size*(i<8?4:1.6),size);
    });
  }

  if(lathe){
    // Трёхкулачковый патрон с пазами, гнёздами под ключ и ступенчатыми губками.
    const rotor=group(root);
    cyl(root,body,33,60,-90,0,0,'x');
    const chuck=turned(rotor,steel,[[0,-63],[33,-63],[34,-62],[34,-59],[33.5,-58.5],
      [34,-58],[34,-43],[33.5,-42.5],[34,-42],[34,-39.4],[32.6,-38],[31,-38],
      [30.7,-38.5],[30.4,-38],[24,-38],[23.6,-38.5],[23.2,-38],[18,-38],[17,-39],[0,-39]]);
    chuck.rotation.z=-Math.PI/2;
    for(let i=0;i<3;i++){
      const jaw=group(rotor);
      jaw.rotation.x=i*tau/3+.26;
      box(jaw,black,.7,17,13,-38,25.2,0,.2);
      box(jaw,dark,4.7,16.3,12,-35.6,25.15,0,.3);
      box(jaw,iron,6.1,11.3,11.3,-30.2,22.65,0,.5);
      box(jaw,steel,3.8,4,11.3,-31.35,30.22,0,.45);
      if(i===0)box(jaw,orange,5,.24,10.5,-35.9,33.36,0,.09);
      for(let j=0;j<4;j++)box(jaw,dark,.24,.31,9.3,-27.18,18+j*.88,0);
      bolt(jaw,-27.15,24.34,0,2,'x');
      bolt(jaw,-29.4,30.15,0,1.5,'x');
      cyl(jaw,black,4.2,.9,-51,33.85,0);
      cyl(jaw,iron,3.73,.45,-51,34.4,0);
      cyl(jaw,black,3,.25,-51,34.66,0,'y',4);
      const face=group(rotor);
      face.rotation.x=jaw.rotation.x+Math.PI/3;
      bolt(face,-37.9,27,0,3.4,'x');
      for(const z of [-6.4,6.4])bolt(face,-37.96,20.6,z,1.15,'x');
    }
    // До уступа сохраняется исходная поверхность. Для торцевания
    // остаток материала перед плоскостью среза сужается к оси.
    const billet=cyl(rotor,satin,17,66,-5,0,0,'x',96);
    const step=cyl(rotor,silver,14,1,27.5,0,0,'x',96);
    // Концентрические риски на торце подхватывают боковой свет.
    const end=turned(rotor,satin,Array.from({length:69},(_,i)=>[i*.25,-.026*Math.sin(i*2.3)]));
    end.rotation.z=Math.PI/2;
    function stock(cut){
      const facing=cut?.end!=null;
      const x=Math.min(28,Math.max(-38,(facing?cut.end:cut?.start)??28));
      const r=Math.max(0,Math.min(17,(facing?cut.bore:cut?.radius)??17));
      billet.position.x=(x-38)/2;
      billet.scale.y=x+38;
      step.visible=x<28&&r>0;
      step.position.x=(x+28)/2;
      step.scale.set(r,28-x,r);
      step.material=facing?satin:silver;
      end.position.x=28.06;
      end.scale.setScalar(r/17);
      end.visible=r>0;
    }
    // Передняя державка. X станка растёт к оператору (+Z сцены).
    // Лицевая сторона пластины и винт обращены вверх, как в «ЧПУ».
    tool.rotation.x=Math.PI/2;
    tool.scale.z=-1;
    function prism(points,z,depth,mat,bevel=.13){
      const shape=new T.Shape(points.map(p=>new T.Vector2(...p)));
      const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,
        bevelSize:bevel,bevelThickness:bevel,bevelSegments:2});
      mesh(tool,geo,mat,0,0,z);
    }
    prism([[1.25,1.12],[8.2,2.1],[12.25,9.65],[12.25,41],[1.8,41],[1.8,9.6]],-10.5,7.77,iron,.34);
    prism([[1.8,8.5],[7.95,9.1],[9,4.1],[12.3,9.65],[12.3,40],[1.8,40]],-2.7,2.5,dark,.22);
    const diamond=[[.16,.33],[.4,.15],[7.9,1.23],[9,8.63],[8.66,8.92],[1.2,7.78]];
    prism(diamond,-3.15,.84,black);
    prism(diamond,-2.14,2,gold,.12);
    prism([[1.14,1.12],[7.18,2.11],[7.95,7.89],[2.06,7.15]],-.08,.15,cutting,.06);
    bolt(tool,4.52,4.51,.1,1.52,'z');
    for(let i=0;i<3;i++)box(tool,iron,6,.45,.32,7.1,11.2+i*1.35,-.1,.12);
    box(tool,body,19,30,17,7,37,-5,.9);
    box(tool,iron,15,16,5.5,7,32,5,.55);
    for(const x of [3.4,10.6])bolt(tool,x,29,7.74,2.45,'z');
    const slide=group(root);
    box(slide,body,32,12,34,7,-19,39,.8);
    box(slide,iron,52,10,43,9,-30,42,.8);
    box(slide,dark,55,5,45,9,-37,42,.6);
    // Пиноль задней бабки. При полном выдвижении вершина доходит до X сцены = 28.
    const tail=group(root),quill=group(tail);
    const cone=turned(quill,silver,[[0,0],[5.6,9.7],[5.6,12],[6.3,12],[6.3,16],[8,16],[8,45]]);
    cone.rotation.z=-Math.PI/2;
    cyl(tail,iron,11,26,69,0,0,'x');
    cyl(tail,satin,11.3,2,56,0,0,'x');
    box(tail,body,22,44,25,76,-10,0,1.3);
    box(tail,iron,31,9,38,77,-36,0,1);
    box(root,black,340,150,9,0,0,-55);
    for(let i=0;i<7;i++)box(root,dark,340,12.2,3,0,-31+i*13,-49,.5);
    box(root,body,320,10,140,0,-48,0);
    for(const z of [-28,28]){
      box(root,dark,320,5,21,0,-41,z,.45);
      box(root,iron,320,2,17,0,-37.5,z,.4);
    }
    return {
      camera:{target:[-3,0,10],width:143,yaw:.4,pitch:.57},
      pose(x,y,z,angle,on,drill,cut,t,extension){
        rotor.rotation.x=angle;
        tool.position.set(x,0,y);
        slide.position.copy(tool.position);
        tail.visible=extension!=null;
        if(tail.visible)quill.position.x=46-18*extension;
        head.position.copy(tool.position);
        stock(cut);
        coolant(on,t??angle/tau);
      }
    };
  }

  // Стол, основание тисков, губки и параллельки под заготовкой.
  box(root,black,360,7,280,0,-39,0);
  for(let i=-5;i<=5;i++)box(root,iron,360,6,18,0,-32.5,i*23,.35);
  box(root,body,136,6,96,0,-26.5,0,.85);
  box(root,dark,113,5.5,91,0,-21,0,.72);
  for(const s of [-1,1]){
    box(root,iron,94,4.27,8,0,-16.13,s*19,.24);
    box(root,body,102,12.5,13,0,-12.1,s*37.5,.9);
    box(root,steel,102,14,4,0,-11.25,s*29,.29);
    box(root,silver,102,.6,4,0,-4.7,s*29,.13);
    box(root,dark,101,.8,1,0,-7,s*32,.12);
    for(const k of [-1,1]){
      bolt(root,s*60,-23.4,k*29,3.8);
      cyl(root,black,3.35,.2,s*34,-12,k*44,'z');
      bolt(root,s*34,-12,44.1,2.4,'z');
    }
    box(root,steel,8,1,83,s*50,-17.9,0,.2);
  }
  cyl(root,iron,7,5,0,-14,46,'z');
  cyl(root,dark,5.6,.6,0,-14,48.5,'z');
  cyl(root,steel,4.5,7,0,-14,52,'z',6);

  // Заполняем центральное отверстие до максимальной достигнутой глубины.
  // При отводе сверла видна полость с коническим дном.
  const profile=new T.Shape([[-42,-25],[-40,-27],[40,-27],[42,-25],
    [42,25],[40,27],[-40,27],[-42,25]].map(p=>new T.Vector2(...p)));
  const hole=new T.Path();
  hole.absarc(0,0,4,0,tau);
  profile.holes.push(hole);
  const plate=new T.ExtrudeGeometry(profile,{depth:13.6,curveSegments:40,
    bevelEnabled:true,bevelSize:.1,bevelThickness:.2,bevelSegments:1});
  plate.rotateX(-Math.PI/2);
  const {position,uv}=plate.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i);
    uv.setXY(i,x/84+.5,(z+Math.sqrt(3000-x*x)-43)/54+.5);
  }
  mesh(root,plate,satin,0,-13.8,0);
  const plug=mesh(root,new T.CircleGeometry(4,80),satin);
  plug.rotation.x=-Math.PI/2;
  const cap=plug.geometry.attributes;
  for(let i=0;i<cap.position.count;i++){
    const x=cap.position.getX(i),z=-cap.position.getY(i);
    cap.uv.setXY(i,x/84+.5,(z+Math.sqrt(3000-x*x)-43)/54+.5);
  }
  const bottom=turned(root,iron,[[4,2],[0,0]]);
  const cavity=turned(root,dark,[[4,0],[4,-1]]);
  function bore(depth){
    plug.visible=depth<=0;
    cavity.visible=depth>2;
    cavity.scale.y=Math.max(.001,depth-2);
    bottom.visible=depth>0;
    bottom.position.y=-depth;
    bottom.scale.y=Math.min(1,depth/2);
  }
  // Неподвижный носок шпинделя, конус и гайка цанги с прорезями.
  cyl(head,body,19,33,0,68,0);
  cyl(head,steel,18,2,0,51,0);
  cyl(head,dark,16,2,0,49,0);
  turned(tool,steel,[[5.8,30],[6.5,31],[6.5,34],[9,40],[9,41],[13.2,41],[14,42],
    [14,44],[12.8,44.7],[12.8,45.3],[14,46],[14,48],[13.3,49],[11,49]]);
  turned(tool,dark,[[3.9,20],[7.3,20],[8.6,21.5],[8.6,29.3],[8,30],[0,30]]);
  cyl(tool,steel,8.7,.45,0,28.5,0);
  cyl(tool,silver,5.85,.65,0,20,0);
  for(let i=0;i<8;i++){
    const slot=group(tool);
    slot.rotation.y=i*tau/8;
    box(slot,i===0?orange:black,2.32,5.76,.46,0,24.7,8.48,.13);
    box(slot,iron,.25,5.67,.25,1.15,24.7,8.58,.05);
  }
  // Винтовые канавки. Два пера с конической вершиной у сверла,
  // четыре режущие кромки с плоскими торцами у фрезы.
  function flutes(drill){
    const cutter=group(tool);
    const count=drill?2:4;
    const tooth=drill?[[0,4],[.08,4],[.4,3.8],[.49,3.6],[.6,1.9],[.76,1.2],[.93,2.84],[1,4]]:
      [[0,4],[.1,4],[.31,3.72],[.49,3.14],[.64,2.43],[.78,2.45],[.94,3.27],[1,4]];
    for(const [lo,hi,mat] of [[0,1,silver],[1,3,drill?steel:gold],[3,6,drill?iron:metal(0x92632e,.33)],[6,7,drill?steel:cutting]]){
      const vertices=[],faces=[];
      for(let j=0;j<count;j++){
        for(let h=0;h<=40;h++){
          for(let i=lo;i<=hi;i++){
            const [fraction,r]=tooth[i], a=(j+fraction)*tau/count-h*.072;
            const y=h*.5;
            const radius=(r+(4-r)*Math.max(0,(h-33)/7))*(drill?Math.min(1,y/2):1);
            const p=vertices.length/3;
            vertices.push(radius*Math.cos(a),y,radius*Math.sin(a));
            if(h===40||i===hi)continue;
            const q=p+hi-lo+1;
            faces.push(p,q,q+1,p,q+1,p+1);
          }
        }
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geo.setIndex(faces);geo.computeVertexNormals();
      mesh(cutter,geo,mat);
    }
    if(!drill){
      cyl(cutter,gold,2.46,.18,0,.1,0);
      for(let i=0;i<4;i++){
        const end=group(cutter);end.rotation.y=i*tau/4;
        box(end,cutting,3.94,.18,.55,2,.09,.21,.08);
      }
    }
    return cutter;
  }
  const mill=flutes(false),bit=flutes(true);
  return {
    camera:{target:[0,9,0],width:133,yaw:.27,pitch:.65},
    pose(x,y,z,angle,on,drill,cut,t){
      tool.position.set(x,y,z);
      head.position.copy(tool.position);
      tool.rotation.y=angle;
      bit.visible=!!drill;
      mill.visible=!drill;
      bore(drill?Math.max(0,Math.min(10,cut?.depth??10)):0);
      coolant(on,t??angle/tau);
    }
  };
};
