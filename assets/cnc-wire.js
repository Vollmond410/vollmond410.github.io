// Учебная проволочная резка. Перемещения показаны относительно неподвижной плиты.
window.createCncWire=({T,root,metal,group,mesh,box,cyl,bolt,instances,rand,machineFinish},card)=>{
  // Верхняя грань остаётся на Y=0. Высота плиты условная, в старой сцене
  // она равна 14. Приводы и опоры сдвигаются без растяжения.
  const depth=14*(card?.thickness??80)/80;
  const tau=Math.PI*2;
  const steel=metal(0x9ca8b1,.38),rim=metal(0xced5db,.24).clone(),dark=metal(0x202c38,.52,.62);
  const black=metal(0x0b1118,.58,.34),brass=metal(0xcc8f43,.32),ceramic=metal(0xf6f1dc,.24,.14);
  const top=steel.clone(),wall=metal(0x76828a,.53,.58);
  const edge=wall.clone();
  const data=new Uint8Array(512*256*4);
  let seed=5;
  for(let i=0;i<data.length;i+=4){
    seed=Math.imul(seed,1664525)+1013904223|0;
    const c=224+14*seed/2147483648+7*Math.cos(Math.floor(i/2048)*2.77);
    data.set([c,c,c,255],i);
  }
  top.map=new T.DataTexture(data,512,256);
  top.map.wrapT=top.map.wrapS=T.RepeatWrapping;
  top.map.repeat.set(.011,.02);
  top.map.magFilter=T.LinearFilter;top.map.minFilter=T.LinearMipmapLinearFilter;top.map.generateMipmaps=true;
  top.map.needsUpdate=true;
  // На срезе видны матовые лунки разрядов и тонкие следы проволоки.
  const pits=new Uint8Array(512*128*4);
  for(let i=0;i<pits.length;i+=4){
    const u=i/4%512,v=112+rand()*99+19*Math.sin(u*1.7)+15*Math.sin(u*.75);
    pits.set([v,v,v,255],i);
  }
  const erosion=wall.clone(),finish=new T.DataTexture(pits,512,128);
  finish.wrapS=finish.wrapT=T.RepeatWrapping;
  finish.magFilter=T.LinearFilter;finish.minFilter=T.LinearMipmapLinearFilter;finish.generateMipmaps=true;
  finish.repeat.set(.022,.0625);finish.needsUpdate=true;
  erosion.map=erosion.bumpMap=erosion.roughnessMap=finish;
  erosion.color.setHex(0xb9bdba);erosion.roughness=.92;erosion.bumpScale=.067;
  const base=metal(0x080f13,.65,.38);
  box(root,base,450,10,290,0,-94,0);
  const bed=group(root,0,14-depth,0);
  for(const s of [-1,1]){
    box(bed,black,31,42,225,s*74,-39,0,1.3);
    box(bed,dark,31,9,225,s*74,-19,0,.8);
    box(bed,steel,28,2.5,225,s*73,-15.25,0,.6);
    box(bed,black,5,1.2,225,s*77,-14.5,0);
    for(const z of [-19,19]){
      box(root,dark,31,6.6,13,s*69,3.3,z,1.2);
      box(root,steel,6,depth,12,s*80,-depth/2,z,.6);
      cyl(root,black,5,.75,s*70,6.9,z);
      bolt(root,s*70,7.3,z,4.2);
      for(let j=0;j<3;j++)box(root,steel,.6,.16,8,s*(57+1.6*j),6.6,z,.06);
    }
    for(const z of [-49,49])bolt(bed,s*68,-14,z,3.7);
  }
  const v=(x,y)=>new T.Vector2(x,y);
  function rounded(vertices,r){
    const list=vertices.map(([x,y])=>v(x,y)),points=[];
    list.forEach((p,i)=>{
      const a=list[(i+list.length-1)%list.length],b=list[(i+1)%list.length];
      const start=p.clone().lerp(a,r/p.distanceTo(a)),end=p.clone().lerp(b,r/p.distanceTo(b));
      points.push(...new T.QuadraticBezierCurve(start,p,end).getPoints(10));
    });
    return points;
  }
  // Непрорезанная часть перемычки состоит из сегментов. При перемотке
  // возвращается ровно тот же участок обеих поверхностей, без следов прежнего кадра.
  const path=[v(0,20),...rounded([[14,20],[14,11],[32,11],[32,-12],[14,-12],[14,-20],[-14,-20],[-14,-12],[-32,-12],[-32,11],[-14,11],[-14,20]],3.5),v(0,20)];
  const half=.61,holeRadius=1.86;
  const outer=[],inner=[];
  path.forEach((pt,i)=>{
    const a=pt.clone().sub(path[i-1]||path[path.length-2]).normalize();
    const b=(path[i+1]||path[1]).clone().sub(pt).normalize();
    const m=a.clone().add(b).multiplyScalar(half/(1+a.dot(b)));
    const shift=v(-m.y,m.x);
    outer.push(pt.clone().add(shift));inner.push(pt.clone().sub(shift));
  });
  const board=new T.Shape(rounded([[-62,34],[62,34],[62,-34],[-62,-34]],3));
  // Внутренние стенки обращены к вырезу, обход противоположен контуру плиты.
  board.holes.push(new T.Path(outer.slice().reverse()));
  for(const x of [-47,47])for(const y of [-22,22]){
    const h=new T.Path();h.absarc(x,y,4.3,0,tau,false);board.holes.push(h);
    const ring=mesh(root,new T.RingGeometry(4.27,5.08,48),rim,x,.02,-y);
    ring.rotation.x=-Math.PI/2;
  }
  function extrude(shape){
    const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:26});
    // У исходной плиты и отверстий оставляем прежнюю фактуру.
    const sides=geo.groups.pop(),pos=geo.attributes.position;
    for(let i=sides.start;i<sides.start+sides.count;i+=6){
      const cut=Math.abs(pos.getX(i))<34&&Math.abs(pos.getY(i))<22;
      const mat=cut?2:1,prev=geo.groups.at(-1);
      if(prev.materialIndex===mat)prev.count+=6;
      else geo.addGroup(i,6,mat);
    }
    const o=mesh(root,geo,[top,edge,erosion],0,-depth,0);o.rotation.x=-Math.PI/2;
    return o;
  }
  extrude(board);
  // Заход от стартового отверстия остаётся на вырезаемой части.
  const first=v(0,9),dy=Math.sqrt(holeRadius**2-half**2),u=Math.asin(half/holeRadius);
  const plug=new T.Shape([v(half,20-half),...inner.slice(1,-1),v(-half,20-half)]);
  plug.lineTo(-half,9+dy);plug.absarc(0,9,holeRadius,Math.PI/2+u,Math.PI/2-u,false);
  plug.lineTo(half,20-half);
  const slug=extrude(plug);
  // Уплотняем прямые отрезки для плавного движения края реза.
  const pts=[],sides=[],dist=[];
  function append(p,a,b){
    const j=pts.length;
    dist.push(j?dist[j-1]+pts[j-1].distanceTo(p):0);
    pts.push(p);sides.push([a,b]);
  }
  for(let i=0;i<=36;i++){
    const y=9+dy+(11-half-dy)*i/36;
    append(v(0,y),v(-half,y),v(half,y));
  }
  const leadEnd=pts.length-1;
  for(let i=0;i<path.length-1;i++){
    const steps=Math.ceil(path[i].distanceTo(path[i+1])/.26);
    for(let n=0;n<steps;n++){
      const p=n/steps;
      append(path[i].clone().lerp(path[i+1],p),outer[i].clone().lerp(outer[i+1],p),inner[i].clone().lerp(inner[i+1],p));
    }
  }
  append(path[0],outer[0],inner[0]);
  const total=dist[dist.length-1],run=dist[leadEnd+1];
  const seams=[];
  function bridge(y){
    const xyz=[],uv=[],idx=[];
    sides.forEach(([a,b],i)=>{
      for(const pt of [a,b]){xyz.push(pt.x,pt.y,y);uv.push(pt.x,pt.y)}
      if(!i)return;
      const k=i*2;
      if(i===leadEnd+1)idx.push(k,k,k,k,k,k);
      else idx.push(k-2,k-1,k,k,k-1,k+1);
    });
    const geo=new T.BufferGeometry();
    geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
    const mat=top.clone();mat.side=T.DoubleSide;
    seams.push(mat);
    const o=mesh(root,geo,mat);o.rotation.x=-Math.PI/2;
    return geo;
  }
  const bands=[bridge(0),bridge(-depth)];
  const appearance=machineFinish('wire',{blank:[top,edge,erosion,rim,...seams],chuck:[top,...seams]});
  // Узкая матовая кайма проявляется только за электродом. После отделения
  // сердцевины на плите остаётся внешняя кромка замкнутого контура.
  const traces=[0,1].map(side=>{
    const coords=[],colors=[],idx=[];
    sides.forEach((pair,j)=>{
      const a=pair[side],b=pair[1-side],width=.13+.22*rand();
      coords.push(a.x,.028,-a.y,a.x+(a.x-b.x)*width,.028,-a.y-(a.y-b.y)*width);
      colors.push(.052,.043,.037,.86,.92,.97);
      if(j&&j!==leadEnd+1){const k=2*j;idx.push(k-2,k-1,k,k,k-1,k+1)}
    });
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);
    const trace=mesh(root,g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.57,
      side:T.DoubleSide,depthWrite:false}));
    return trace;
  });
  const rig=group(root),head=group(rig),lower=group(rig);
  // Пара направляющих, керамические вставки, штуцер и проволока.
  function nozzle(holder){
    for(const [r,len,y,m] of [[5,2,1,ceramic],[7,4,4,brass],[10,2,7,rim],[10.5,9,12.5,steel],[11,1.4,17.6,black],[10.8,1,18.7,rim],[9.2,15,26.7,dark],[13,3,35,rim],[14,22,47,steel],[12,44,80,dark]]){
      cyl(holder,m,r,len,0,y,0);
    }
    const cone=mesh(holder,new T.CylinderGeometry(10,6,4,48),brass,0,5,0);
    cone.scale.x=cone.scale.z=.98;
    for(let i=0;i<4;i++)cyl(holder,wall,10.6,.38,0,10+i*1.65,0);
    cyl(holder,black,2,.4,0,0,0);
    cyl(holder,brass,3.2,6,10,25,0,'x',6);
    cyl(holder,black,3.4,3,14,25,0,'x');
    mesh(holder,new T.TubeGeometry(new T.CatmullRomCurve3([[15,25,0],[24,27,-1],[30,40,-3],[31,78,-6]].map(p=>new T.Vector3(...p))),22,2.3,9),dark);
  }
  nozzle(head);nozzle(lower);lower.rotation.x=Math.PI;
  const filament=cyl(rig,new T.MeshBasicMaterial({color:0xffe6ac}),.19,depth+28,0,-depth/2,0);
  const halo=group(rig,0,.3,0);
  const bright=new T.MeshBasicMaterial({color:0xfffbdf});
  mesh(halo,new T.SphereGeometry(.55,10,8),bright);
  const glow=new T.PointLight(0xff982f,65,10,2);
  halo.add(glow);glow.position.y=1.7;
  const mist=document.createElement('canvas');
  mist.width=mist.height=64;
  const brush=mist.getContext('2d'),light=brush.createRadialGradient(32,32,1,32,32,32);
  for(const [at,color] of [[0,'#fffffd'],[.13,'#fff6b8bf'],[.35,'#ffa64868'],[1,'#ff630000']])light.addColorStop(at,color);
  brush.fillStyle=light;brush.fillRect(0,0,64,64);
  const bloom=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(mist),blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
  halo.add(bloom);bloom.position.y=.6;
  const sparks=Array.from({length:11},()=>cyl(halo,bright,.047,1,0,0,0,'y',5));
  const flush=new T.MeshStandardMaterial({color:0xb3dbf2,transparent:true,depthWrite:false,
    opacity:.23,roughness:.12,metalness:.08,envMapIntensity:1.75});
  const jets=group(rig);
  mesh(jets,new T.CylinderGeometry(1.48,2.4,13,20),flush,0,6.5,0);
  mesh(jets,new T.CylinderGeometry(2.4,1.48,13,20),flush,0,-depth-6.5,0);
  const air=flush.clone();air.opacity=.66;air.color.setHex(0xe4f6ff);
  const bubbles=instances(jets,new T.SphereGeometry(1,7,5),air,38);
  const water=flush.clone();water.opacity=.14;
  mesh(jets,new T.CylinderGeometry(11,10,.12,48),water,0,.1,0);
  const waves=Array.from({length:4},()=>{
    const ring=mesh(jets,new T.TorusGeometry(1,.018,6,40),air.clone(),0,.22,0);
    ring.rotation.x=Math.PI/2;
    return ring;
  });
  return {
    spraying:t=>t>.012&&t<.895,
    duration:21,camera:{width:181,pitch:.84,yaw:.33,target:[0,1,0],
      operator:{yaw:.02,pitch:.42,zoom:1.1},
      cut:{yaw:.53,pitch:.52,zoom:4.05,track:true,offset:new T.Vector3(0,3,0)},
      tool:{yaw:-.74,pitch:.83,zoom:2.35,track:true,offset:new T.Vector3(0,4,0)},
      sequence:['operator','tool','cut','wide']},
    phases:[{at:0,name:'Заход'},{at:.085,name:'Рез по контуру'},{at:.83,name:'Замыкание'},{at:.91,name:'Вырез'}],
    update(t,angle,moving,settings={alloy:card?.material}){
      const clamp=x=>Math.max(0,Math.min(1,x));
      const d=t<.085?run*(t/.085):run+(total-run)*clamp((t-.085)/.81);
      let i=1;
      while(i<pts.length-1&&dist[i]<d)i++;
      const f=(d-dist[i-1])/(dist[i]-dist[i-1]);
      const p=pts[i-1].clone().lerp(pts[i],f);
      if(t<.085)p.y=9+11*t/.085;
      rig.position.set(p.x,0,-p.y);
      appearance(settings,[p.x,13,-p.y],t*21);
      for(const g of bands)g.setDrawRange((i-1)*6,t>=.895?0:(pts.length-i)*6);
      const cut=t>.012&&t<.895;
      const passed=Math.max(0,i-1-(i>leadEnd?1:0));
      const separated=t>.93;
      traces.forEach((o,j)=>{
        const start=separated?leadEnd:0;
        o.visible=!j||!separated;
        o.geometry.setDrawRange(start*6,(passed-start)*6);
      });
      jets.visible=cut;
      const flash=.5+.3*Math.sin(t*426)+.2*Math.sin(1020*t);
      glow.intensity=24+110*flash;
      bloom.scale.setScalar(5+11*flash);
      bloom.material.opacity=.35+.55*flash;
      waves.forEach((ring,j)=>{
        const f=(t*26+j*.25)%1;
        ring.scale.setScalar(2.2+8.8*f);
        ring.material.opacity=.49*(1-f)**2;
      });
      filament.position.x=cut&&moving ? .024*Math.sin(t*1438) : 0;
      if(cut)bubbles.update((o,j)=>{
        const f=(t*(25+j%9)+.618*j)%1,theta=j*2.39+f*.79;
        const r=j%3?1+f*1.1:2.4+f*8.6;
        o.position.set(r*Math.cos(theta),j%3?12.4-12*f:.36+f*(1-f)*(1+j%7),r*Math.sin(theta));
        o.scale.setScalar((.19+j%5*.076)*Math.sin(Math.PI*f)**.4);
      });
      const lift=clamp((t-.895)/.06);
      head.position.y=13+lift*65;lower.position.y=-depth-13-lift*75;
      filament.visible=t<=.895;
      slug.position.y=-depth-70*clamp((t-.93)/.07)**2;
      slug.visible=t<.995;
      halo.visible=cut;
      sparks.forEach((o,j)=>{
        const k=(t*86+j*.618)%1,theta=j*2.39+Math.floor(t*45);
        o.position.set(k*2.8*Math.sin(theta),.15+k*.5,k*2.8*Math.cos(theta));
        o.rotation.set(0,theta,1.23);o.scale.y=(1-k)*1.6;
      });
      return {point:[p.x,0,-p.y],cut,readout:'Контур '+Math.round(100*clamp((d-run)/(total-run)))+'%'};
    }
  };
};
