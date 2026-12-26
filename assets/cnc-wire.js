// Учебная проволочная резка. Перемещения показаны относительно неподвижной плиты.
window.createCncWire=({T,root,metal,group,mesh,box,cyl,bolt})=>{
  const tau=Math.PI*2;
  const steel=metal(0x9ca8b1,.38),rim=metal(0xced5db,.24),dark=metal(0x202c38,.52,.62);
  const black=metal(0x0b1118,.58,.34),brass=metal(0xcc8f43,.32),ceramic=metal(0xf6f1dc,.24,.14);
  const top=steel.clone(),wall=metal(0x76828a,.53,.58);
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
  const base=metal(0x080f13,.65,.38);
  box(root,base,450,10,290,0,-94,0);
  for(const s of [-1,1]){
    box(root,black,31,42,225,s*74,-39,0,1.3);
    box(root,dark,31,9,225,s*74,-19,0,.8);
    box(root,steel,28,2.5,225,s*73,-15.25,0,.6);
    box(root,black,5,1.2,225,s*77,-14.5,0);
    for(const z of [-19,19]){
      box(root,dark,31,6.6,13,s*69,3.3,z,1.2);
      box(root,steel,6,14,12,s*80,-7,z,.6);
      cyl(root,black,5,.75,s*70,6.9,z);
      bolt(root,s*70,7.3,z,4.2);
      for(let j=0;j<3;j++)box(root,steel,.6,.16,8,s*(57+1.6*j),6.6,z,.06);
    }
    for(const z of [-49,49])bolt(root,s*68,-14,z,3.7);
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
    const geo=new T.ExtrudeGeometry(shape,{depth:14,bevelEnabled:false,curveSegments:26});
    const o=mesh(root,geo,[top,wall],0,-14,0);o.rotation.x=-Math.PI/2;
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
    const o=mesh(root,geo,mat);o.rotation.x=-Math.PI/2;
    return geo;
  }
  const bands=[bridge(0),bridge(-14)];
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
  const filament=cyl(rig,new T.MeshBasicMaterial({color:0xffe6ac}),.19,42,0,-7,0);
  const halo=group(rig,0,.3,0);
  const bright=new T.MeshBasicMaterial({color:0xfffbdf});
  mesh(halo,new T.SphereGeometry(.55,10,8),bright);
  const glow=new T.PointLight(0xff982f,65,10,2);
  halo.add(glow);glow.position.y=1.7;
  const sparks=Array.from({length:11},()=>cyl(halo,bright,.047,1,0,0,0,'y',5));
  return {
    duration:21,camera:{width:181,pitch:.84,yaw:.33,target:[0,1,0]},
    phases:[{at:0,name:'Заход'},{at:.085,name:'Рез по контуру'},{at:.83,name:'Замыкание'},{at:.91,name:'Вырез'}],
    update(t){
      const clamp=x=>Math.max(0,Math.min(1,x));
      const d=t<.085?run*(t/.085):run+(total-run)*clamp((t-.085)/.81);
      let i=1;
      while(i<pts.length-1&&dist[i]<d)i++;
      const f=(d-dist[i-1])/(dist[i]-dist[i-1]);
      const p=pts[i-1].clone().lerp(pts[i],f);
      if(t<.085)p.y=9+11*t/.085;
      rig.position.set(p.x,0,-p.y);
      for(const g of bands)g.setDrawRange((i-1)*6,t>=.895?0:(pts.length-i)*6);
      const cut=t>.012&&t<.895;
      const lift=clamp((t-.895)/.06);
      head.position.y=13+lift*65;lower.position.y=-27-lift*75;
      filament.visible=t<=.895;
      slug.position.y=-14-70*clamp((t-.93)/.07)**2;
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
