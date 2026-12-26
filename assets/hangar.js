// Ангар 04. Окружение в метрах, начало координат в точке механика.
(() => {
  'use strict';

  window.makeHangar = function(T) {
    const root = new T.Group();
    root.name = 'Hangar 04';
    const pi = Math.PI, up = new T.Vector3(0,1,0);
    const V = (x,y,z) => new T.Vector3(x,y,z);
    let seed = 1203;
    const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
    const steel=0x4a5357, dark=0x222a30, edge=0x788589, yellow=0xa7834d;
    const rubber=0x1b2024, red=0x903b28, faded=0x95816b;
    const lamp=0xffdb92, sky=0xacd3e2;

    // Мелкая геометрия комбинируется по форме, цвет хранится в инстансе.
    const groups = {box:[], tube:[], glow:[], ball:[], cone:[]};
    let lights;
    function part(type,x,y,z,w,h,d,c,rotation) {
      const q = rotation?.isQuaternion ? rotation : new T.Quaternion()
        .setFromEuler(new T.Euler(...(rotation || [0,0,0])));
      groups[type].push([new T.Matrix4().compose(V(x,y,z), q, V(w,h,d)), c]);
    }
    const box=(...a)=>part('box',...a), glow=(...a)=>part('glow',...a);
    function beam(p1,p2,diam,c,type='tube') {
      const a=V(...p1), b=V(...p2), pos=a.clone().lerp(b,.5);
      const q=new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize());
      part(type,pos.x,pos.y,pos.z,diam,a.distanceTo(b),diam,c,q);
    }
    function batch() {
      const geometries={
        box:new T.BoxGeometry(), tube:new T.CylinderGeometry(.5,.5,1,20),
        glow:new T.BoxGeometry(), ball:new T.SphereGeometry(.5,16,10),
        cone:new T.CylinderGeometry(.13,.5,1,12)
      };
      const metal = new T.MeshStandardMaterial({roughness:.7,metalness:.18});
      const bright = new T.MeshBasicMaterial();
      for(const [type,items] of Object.entries(groups)) {
        const mesh=new T.InstancedMesh(geometries[type], type==='glow'?bright:metal, items.length);
        items.forEach(([m,color],n)=>{mesh.setMatrixAt(n,m);mesh.setColorAt(n,new T.Color(color));});
        if(type==='glow')lights=mesh;
        mesh.computeBoundingSphere();
        root.add(mesh);
      }
    }

    function paint(w,h,background) {
      const canvas=document.createElement('canvas');
      canvas.width=w; canvas.height=h;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle=background;ctx.fillRect(0,0,w,h);
      return ctx;
    }
    function pool(ctx,x,y,w,h,color) {
      ctx.save();
      ctx.translate(x,y);ctx.scale(w,h);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,color);g.addColorStop(1,'transparent');
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    function weather(ctx,n) {
      const {width:w,height:h}=ctx.canvas;
      for(let j=0;j<n;j++){
        ctx.fillStyle=j%3?'#131a2273':'#efd9ae42';
        ctx.fillRect(random()*w,random()*h,.6+random()*3,.5+random()*(j%20?2:24));
      }
    }
    // Вкрапления в бетоне, ржавчина у стыков. Рельеф использует ту же карту.
    function patina(ctx){
      const {width:w,height:h}=ctx.canvas;
      const image=ctx.getImageData(0,0,w,h), pixels=image.data;
      let state=139;
      for(let i=0;i<pixels.length;i+=4){
        state=(Math.imul(state,1664525)+1013904223)>>>0;
        const delta=((state>>>24)-128)*.145;
        pixels[i]+=delta;pixels[i+1]+=delta;pixels[i+2]+=delta;
      }
      ctx.putImageData(image,0,0);
    }
    const surfaces = new Map();
    function plane(w,h,x,y,z,ry,ctx,rx=0,crop) {
      if (!surfaces.has(ctx)) {
        patina(ctx);
        const map=new T.CanvasTexture(ctx.canvas);
        map.colorSpace=T.SRGBColorSpace;
        map.anisotropy=4;
        surfaces.set(ctx,new T.MeshStandardMaterial({map,roughness:rx ? .69:.79,
          bumpMap:map,bumpScale:rx ? .007:.014}));
      }
      const panel=new T.Mesh(new T.PlaneGeometry(w,h),surfaces.get(ctx));
      if(crop){
        const [u,v,width,height]=crop,uv=panel.geometry.attributes.uv;
        for(let i=0;i<uv.count;i++)uv.setXY(i,u+width*uv.getX(i),v+height*uv.getY(i));
      }
      panel.receiveShadow=!!rx;
      panel.position.set(x,y,z); panel.rotation.set(rx,ry,0);
      root.add(panel);
      return panel;
    }

    // Мягкие контактные тени, пятна света и разметка запечены в бетон.
    const floor=paint(1600,1760,'#616769');
    for(let i=0;i<350;i++)pool(floor,1600*random(),1760*random(),
      30+random()*220,15+random()*100,i%3?'#19202a35':'#c6c5a927');
    for(let i=0;i<=1760;i+=160) {
      floor.fillStyle='#192327a8';floor.fillRect(i,0,2,1760);floor.fillRect(0,i,1600,2);
      floor.fillStyle='#d3c9b23d';floor.fillRect(i+2,0,2,1760);floor.fillRect(0,i+2,1600,2);
    }
    floor.save();
    floor.translate(800,880);
    for(const dir of [-1,1]) {
      floor.fillStyle='#d4a449ba';floor.fillRect(dir*245-4,-880,8,1760);
      floor.fillStyle='#dbd4a078';floor.fillRect(dir*259,-880,2,1760);
      for(let j=-860;j<880;j+=40)floor.fillRect(dir*274-7,j,14,4);
      for(let j=0;j<14;j++){
        floor.beginPath();floor.lineWidth=4+random()*11;floor.strokeStyle='#161d2254';
        floor.arc(dir*400,-530,580+j*2,.24*pi,.78*pi);floor.stroke();
      }
    }
    floor.strokeStyle='#e2b45e9c';floor.lineWidth=6;
    floor.setLineDash([102,18]);floor.beginPath();floor.arc(0,0,153,0,2*pi);floor.stroke();
    floor.restore();
    for(let j=0;j<1400;j++){
      floor.fillStyle='#3d414853';
      floor.fillRect(random()*1600,random()*1760,4+random()*45,random()*4);
    }
    for(const dir of [-1,1]){
      pool(floor,800+dir*795,880,346,1800,'#0e1219ed');
      pool(floor,800,880+dir*870,1800,390,'#0e1219e0');
      pool(floor,800+dir*516,1020,255,620,dir===1?'#e79a4b70':'#91c7e37c');
    }
    pool(floor,800,880,400,490,'#cad7df36');
    pool(floor,186,414,240,390,'#08101bef');
    const shadow=(x,z,a,b)=>pool(floor,800+x*80,880+z*80,a*80,b*80,'#090d11e8');

    function wall(gate) {
      const c=paint(1280,512,'#525e66');
      for(let i=0;i<1280;i+=12) {
        c.fillStyle='#20262eab'; c.fillRect(i,0,3,512);
        c.fillStyle='#97a8ae55'; c.fillRect(i+3,0,2,512);
      }
      c.fillStyle='#1f2c37c4';c.fillRect(0,358,1280,154);
      c.fillStyle='#afa078a6';c.fillRect(0,356,1280,3);
      if(gate) {
        c.fillStyle='#353f48';c.fillRect(266,128,748,384);
        for(let i=270;i<1014;i+=62) {
          c.fillStyle=i%4?'#5e6a71':'#54616a';c.fillRect(i,128,57,384);
          c.fillStyle='#31393d';c.fillRect(i+3,138,52,365);
          c.fillStyle='#47535a';c.fillRect(i+5,141,48,357);
        }
        c.fillStyle='#f0e2ba90'; c.font='158px Terminus, monospace';c.textAlign='center';
        c.fillText('04',640,364);
        c.fillStyle='#dbaf5e91';c.fillRect(266,381,748,10);
        c.fillStyle='#1e2528';c.fillRect(637,128,7,384);
      }
      for(let i=0;i<260;i++) {
        c.fillStyle='#1919163b';c.fillRect(random()*1280,random()*512,random()*8,random()*100);
      }
      for(let i=0;i<5;i++)pool(c,128+256*i,234,157,256,i%2?'#ecc28a53':'#97cde152');
      for(let i=0;i<128;i++) {
        const h=128-i;
        c.fillStyle='#080e1410';c.fillRect(0,512-h*.5,1280,1+h*.5);
        c.fillStyle='#080e1406';c.fillRect(0,0,1280,h);
      }
      weather(c,12000);return c;
    }
    const siding=wall(false),gate=wall(true);
    // Раздвижные ворота. Каждая створка сохраняет свою половину надписи «04».
    plane(20,2.1,0,6.95,-11,0,gate,0,[0,5.9/8,1,2.1/8]);
    for(const k of [-1,1]){
      plane(4.16,5.9,k*7.92,2.95,-11,0,gate,0,[k<0?0:.792,0,.208,5.9/8]);
      plane(5.84,5.9,k*6.92,2.95,-11.08,0,gate,0,[k<0 ? .208 : .5,0,.292,5.9/8]);
      box(k*4.02,2.95,-11,.11,5.9,.19,dark);
      box(k*4.02,.52,-10.9,.12,.87,.024,yellow);
    }
    box(0,.009,-11,11.8,.018,.22,edge);
    plane(20,8,0,4,11,pi,siding);
    for(const k of [-1,1])plane(22,8,k*10,4,0,-k*pi/2,siding);
    box(0,8.05,0,20,.1,22,dark);
    for(const k of [-1,1]){
      box(k*5.96,3,-10.78,.26,6,.45,dark);
      for(let i=0;i<11;i++)box(k*5.96,.21+i*.45,-10.52,.23,.23,.04,yellow,[0,0,-.35]);
      glow(k*5.69,3.8,-10.57,.055,1.3,.07,lamp);
      box(k*3,5.9,-10.72,6,.28,.45,steel);
      glow(k*3,5.73,-10.5,2,.08,.08,sky);
      for(let j=0;j<5;j++){
        const z=4.4*j-8.8;
        glow(k*9.94,4.52,z,.05,1.37,3.84,0x617f91);
        for(let g=-2;g<=2;g++)box(k*9.89,4.52,z+g*.96,.07,1.46,.06,dark);
        box(k*9.84,4.47,z,.12,.07,3.9,dark);
        box(k*9.72,3.74,z,.44,.13,4.04,dark);
        box(k*9.5,3.4,z,.39,.2,1.7,steel);
        glow(k*9.42,3.32,z,.3,.1,1.54,j%2?lamp:sky);
      }
      for(let i=0;i<3;i++) {
        beam([k*9.65,2.77+i*.19,-10.85],[k*9.65,2.77+i*.19,10.85],.13,i===0?red:steel);
        if(k===1)beam([-9.7,4.25+.28*i,10.7],[9.7,4.25+.28*i,10.7],.22,i===1?red:dark);
      }
    }
    for(let i=0;i<=5;i++) {
      const z=4.32*i-10.8;
      box(0,5.98,z,19.65,.18,.18,steel);box(0,7.53,z,19.65,.25,.24,dark);
      for(let j=0;j<12;j++) {
        const x=1.6*j-9.6;
        beam([x,j%2?7.53:5.98,z],[x+1.6,j%2?5.98:7.53,z],.11,steel,'box');
      }
      for(const k of [-1,1]) {
        box(k*9.68,3.85,z,.52,7.7,.28,dark);
        box(k*9.4,3.85,z,.08,7.7,.48,steel);
        box(k*9.3,.67,z,.16,1.34,.5,yellow);
        beam([k*9.5,4.3,z],[k*7.7,6,z],.24,dark,'box');
        box(k*3.1,5.78,z,2.7,.28,.43,dark);
        glow(k*3.1,5.66,z,2.54,.08,.42,sky);
      }
    }
    // Склад запчастей, рабочие столы и кабельная катушка у задней стены.
    function crate(x,y,z,w,h,d,c) {
      box(x,y+h/2,z,w,h,d,c);
      for(const k of [-1,1])box(x+k*w*.35,y+h/2,z,.06,h+.012,d+.018,dark);
      box(x,y+h-.035,z,w+.025,.07,d+.022,edge);
      box(x,y+h*.63,z-d/2-.006,.13,.06,.012,0xcac0a0);
    }
    function rack(x,z){
      shadow(x,z,2.4,1.25);
      for(const k of [-1,1])for(const j of [-1,1])box(x+k*1.41,1.63,z+j*.5,.1,3.26,.1,steel);
      for(let shelf=0;shelf<4;shelf++) {
        const y=.16+shelf*.85;
        box(x,y,z,2.91,.1,1.1,shelf%2?steel:yellow);
        for(let i=0;i<3;i++)if(random()>.18) {
          crate(x+i*.9-.9,y+.05,z,.6+random()*.23,.26+random()*.42,.73,[faded,steel,red,0x546052][Math.floor(random()*4)]);
        }
      }
    }
    rack(-7.67,9.87);rack(-4.42,9.87);rack(7.6,9.87);
    for(let i=0;i<3;i++){
      const z=4.23*i-6.1;
      shadow(8.8,z,1.73,2.3);
      box(8.93,1,z,1.25,.13,3.66,faded);
      box(9.43,1.79,z,.08,1.54,3.54,dark);
      box(9.25,2.54,z,.55,.09,3.54,steel);
      glow(9.12,2.47,z,.2,.05,2.72,lamp);
      for(const k of [-1,1])for(const j of [-1,1])box(8.95+.51*k,.49,z+j*1.73,.11,.99,.1,steel);
      for(let j=0;j<12;j++) {
        const p=z-1.42+j*.26;
        if(j%6===0)continue;
        const h=.14+random()*.39;
        box(9.355,2.12-h/2,p,.09,h,.04,edge);
        box(9.348,2.15,p,.1,.11,.122,j%3?steel:red);
        if(random()>.4)beam([9.04,1.07,p],[9.04,1.18+random()*.26,p],.13,j%3?red:edge);
      }
      crate(8.9,0,z+.73,.81,.65,1.19,0x4d5650);
      box(8.85,.48,z-.88,.99,.96,1.4,red);
      for(let j=0;j<6;j++)box(8.345,.19+j*.132,z-.88,.05,.044,1.24,dark);
    }
    for(const k of [-1,1]) {
      box(k*2.83,1.8,10.64,.13,3.6,.15,steel);
      glow(k*2.65,2.41,10.57,.09,1.4,.08,lamp);
      box(k*1.29,1.65,10.86,2.51,3.3,.14,steel);
      box(k*1.29,2.18,10.77,1.65,.78,.08,dark);
      glow(k*1.29,2.18,10.71,1.52,.68,.06,0x6a899a);
      box(k*1.29,.96,10.72,2.38,.13,.12,yellow);
    }
    for(let i=0;i<4;i++){
      const z=2.92+i*1.46;
      for(let j=0;j<=i%3;j++){
        beam([-8.44,j*.34+.02,z],[-8.44,(j+1)*.34,z],1.22,rubber);
        beam([-8.44,(j+1)*.34,z],[-8.44,(j+1)*.34+.012,z],.63,steel);
      }
      shadow(-8.44,z,1.23,1.18);
    }
    shadow(4.62,8.52,1.3,1.35);
    beam([4,1,8.52],[5,1,8.52],1.37,dark);
    for(const x of [3.95,5.05]){
      beam([x-.05,1,8.52],[x+.05,1,8.52],1.99,faded);
      beam([x-.08,1,8.52],[x+.08,1,8.52],.48,steel);
    }
    for(let i=0;i<9;i++)beam([4.04+i*.1,1,8.52],[4.12+i*.1,1,8.52],1.42,rubber);

    // Дальний угол лётной мастерской. У самолёта неподвижный винт.
    const x=-7.7, paintwork=0x8e795b;
    part('ball',x,1.34,-5.51,1.52,1.51,3.51,paintwork);
    beam([x,1.39,-5.83],[x,1.66,-9.6],1.44,paintwork,'cone');
    part('ball',x,1.97,-5.52,1.29,1.45,2.12,0x26373e);
    box(x,2.66,-5.56,6,.16,1.48,paintwork);
    box(x,1.73,-9.15,2.47,.1,.73,paintwork);
    box(x,2.14,-9.19,.1,1.26,.76,yellow,[-.3,0,0]);
    for(const k of [-1,1]){
      const dx=x+k*.56;
      beam([dx,1.81,-4.75],[x+k*.47,2.68,-5.11],.07,edge);
      beam([dx,1.71,-6.16],[x+k*.47,2.63,-6.09],.06,steel);
      beam([dx,1.14,-5.6],[x+k*2.22,2.65,-5.76],.07,edge);
      beam([dx,1.15,-5.01],[x+k*.99,.37,-4.8],.12,steel);
      beam([x+k*.83,.35,-4.8],[x+k*1.12,.35,-4.8],.69,rubber);
      beam([x+k*.80,.35,-4.8],[x+k*1.15,.35,-4.8],.33,edge);
      box(x+k*2.78,2.66,-5.56,.33,.18,1.5,red);
      box(x+k*1.08,1.73,-9.15,.22,.11,.75,red);
    }
    beam([x,1.39,-4.6],[x,1.39,-3.85],1.29,steel);
    beam([x,1.39,-3.84],[x,1.39,-3.77],1.07,dark);
    beam([x,1.39,-3.79],[x,1.39,-3.47],.45,yellow,'cone');
    for(let i=0;i<3;i++) {
      const a=i*2*pi/3+.21;
      const along=r=>[x+Math.sin(a)*r,1.39+Math.cos(a)*r,-3.68];
      beam(along(.12),along(1.11),.127,rubber,'box');
      beam(along(1.11),along(1.25),.127,yellow,'box');
    }
    beam([x,1.6,-9.14],[x,.22,-9.5],.1,steel);
    beam([x-.09,.21,-9.5],[x+.09,.21,-9.5],.41,rubber);
    for(let i=0;i<3;i++) {
      const z=-9.45+i*.88;
      shadow(8.11,z,1.09,.93);
      beam([8.11,.02,z],[8.11,1.16,z],.74,i===0?red:steel);
      for(const y of [.09,.45,.87,1.14])beam([8.11,y,z],[8.11,y+.05,z],.78,dark);
    }
    // Передвижной инструментальный шкаф и шланг лежат за пределами прохода.
    const tx=-2.56,tz=-2.9;
    shadow(tx,tz,1.35,.67);
    for(const k of [-1,1]) for(const j of [-1,1]){
      const px=tx+.399*k,pz=tz+.21*j;
      shadow(px,pz,.21,.15);
      beam([px-.032,.065,pz],[px+.032,.065,pz],.13,rubber);
      box(px,.114,pz,.085,.081,.068,edge);
    }
    box(tx,.493,tz,.984,.69,.556,0x652e25);
    box(tx,.854,tz,1.01,.04,.58,steel);
    box(tx,.879,tz,.95,.014,.54,rubber);
    for(let i=0;i<6;i++) {
      const z=tz+(i===4?.36:.29), y=.228+i*.108;
      box(tx,y,z-.084,.905,.1,.2,dark);
      box(tx,y,z+.015,.9,.09,.024,0x8c4031);
      box(tx,y+.022,z+.034,.74,.018,.018,edge);
      box(tx-.4,y-.019,z+.028,.056,.019,.003,0xb6ac98);
    }
    for(let i=0;i<7;i++){
      const u=tx-.296+i*.045;
      beam([u,.89,tz+.08],[u,.93+i*.003,tz+.08],.037,edge);
      beam([u,.93+i*.003,tz+.08],[u,.932+i*.003,tz+.08],.026,dark);
    }
    for(const k of [-1,1]) {
      beam([tx+.47,.79,tz+.2*k],[tx+.594,.79,tz+.2*k],.028,edge);
    }
    beam([tx+.594,.79,tz-.2],[tx+.594,.79,tz+.2],.033,rubber);
    const hose=[[-2.08,.305,-2.87],[-1.88,.037,-2.59],[-1.96,.018,-2.03],
      [-2.49,.018,-1.89],[-2.74,.018,-2.13],[-2.41,.018,-2.29],[-1.94,.054,-2.19],
      [-1.22,.018,-2.45],[-1.11,.018,-3.15],[-1.87,.018,-4.21],[-2.66,.018,-5.43]];
    const path=new T.CatmullRomCurve3(hose.map(p=>V(...p)));
    const pipe=new T.Mesh(new T.TubeGeometry(path,100,.017,8,false),
      new T.MeshStandardMaterial({color:0x1d1b19,roughness:.55}));
    root.add(pipe);
    for(const p of path.getPoints(180))shadow(p.x,p.z,.06,.06);
    // Внешний свет из высоких секций остекления на полу у ворот.
    floor.save();floor.translate(820,455);floor.rotate(.37);
    for(let i=0;i<5;i++){
      const grad=floor.createLinearGradient(-480,0,280,0);
      grad.addColorStop(0,'#a6daef51');grad.addColorStop(1,'#a6daef00');
      floor.fillStyle=grad;
      floor.fillRect(-480,i*58,760,49);
    }
    floor.restore();
    for(let i=0;i<90;i++) {
      let x=Math.floor(random()*10)*160,y=random()*1760;
      floor.strokeStyle='#171d2278';floor.lineWidth=.5+random();floor.beginPath();floor.moveTo(x,y);
      const dx=random()*6-3;
      for(let k=0;k<19;k++){
        x+=dx+random()*5-2.5;y+=random()*8-4;
        floor.lineTo(x,y);
      }
      floor.stroke();
    }
    weather(floor,46000);
    plane(20,22,0,0,0,0,floor,-pi/2);

    // Перрон начинается у наружной кромки порога. Разметка продолжает
    // полосы на полу ангара, колея остаётся видимой в рыхлом снегу.
    const apron=paint(1024,768,'#75797a'),mask=paint(1024,768,'#c7c7c7');
    for(let i=0;i<192;i++){
      const x=random()*1024,y=random()*768,w=12+random()*85,h=9+random()*35;
      pool(apron,x,y,w,h,i%2?'#40484977':'#a6a09449');
      pool(mask,x,y,w,h,i%2?'#666666d5':'#ffffffae');
    }
    for(let i=0;i<1024;i+=96){
      apron.fillStyle='#1b272d8c';apron.fillRect(i,0,1.5,768);apron.fillRect(0,i,1024,1.5);
      apron.fillStyle='#d2cabc70';apron.fillRect(i+2,0,1,768);apron.fillRect(0,i+2,1024,1);
    }
    for(const k of [-1,1]){
      apron.fillStyle='#eebb54';apron.fillRect(510+k*98,0,4,768);
      apron.fillStyle='#e1ddc2';apron.fillRect(512+k*103,0,1.5,768);
      for(let j=0;j<90;j++){
        const x=512+k*35+random()*6;
        mask.fillStyle='#0a0a0a80';mask.fillRect(x,random()*780-40,2,58+random()*120);
        apron.fillStyle='#0c161b25';apron.fillRect(x,random()*780-40,1.5,115);
      }
    }
    for(let i=0;i<8;i++){
      apron.fillStyle='#eee6cd';apron.fillRect(509,12+i*89,6,43);
    }
    weather(apron,14000);patina(mask);
    const slab=plane(32,24,0,0,-23,0,apron,-pi/2).material;
    slab.roughnessMap=new T.CanvasTexture(mask.canvas);
    slab.roughnessMap.anisotropy=4;
    const cover={value:0},water={value:0},twilight={value:0};
    slab.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{cover,water,twilight});
      shader.fragmentShader='uniform float cover, water, twilight;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`#include <map_fragment>
          float drift = texture2D(roughnessMap,vRoughnessMapUv).g;
          float coat = smoothstep(.02,.78,cover*(.18+drift));
          float puddle = water*(1.-coat)*(1.-smoothstep(.42,.93,drift));
          diffuseColor.rgb = mix(diffuseColor.rgb*(1.-.7*puddle),
            vec3(.64,.74,.81)*(.5+.65*drift)+diffuseColor.rgb*.28,coat);`)
        .replace('#include <opaque_fragment>',`
          float grazing = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          outgoingLight += vec3(.33,.51,.63)*grazing*puddle*(1.-.8*twilight);
          #include <opaque_fragment>`);
    };
    // Боковые огни дорожки и длинные блики на мокрой полосе бетона.
    const sheen=paint(512,384,'transparent');
    const halos=[];
    for(const k of [-1,1]){
      for(let i=0;i<5;i++){
        const z=-13-i*4;
        box(k*3.54,.12,z,.13,.24,.13,dark);
        glow(k*3.54,.29,z,.15,.11,.15,0x68cfff);
        halos.push([k*3.54,.29,z+.08,.82,0x51c4ff]);
        pool(sheen,256+k*56.6,(35+z)*16+11,4,22,'#76c9ffde');
      }
      const x=k*5.2;
      beam([x,0,-21],[x,5.55,-21],.13,steel);
      box(x-k*.48,5.55,-21,1.13,.14,.32,dark);
      glow(x-k*.75,5.45,-21,.51,.09,.3,lamp);
      halos.push([x-k*.75,5.42,-20.82,2.1,0xffd393]);
      pool(sheen,256+(x-k*.75)*16,274,10,87,'#ffb566eb');
    }
    const reflection=new T.MeshBasicMaterial({map:new T.CanvasTexture(sheen.canvas),transparent:true,
      blending:T.AdditiveBlending,depthWrite:false,opacity:0});
    const patches=new T.Mesh(new T.PlaneGeometry(32,24),reflection);
    patches.rotation.x=-pi/2;patches.position.set(0,.005,-23);root.add(patches);
    // Дальний край поля. В просвете ворот остаётся силуэт диспетчерской.
    const skyMap=paint(512,128,'#96b6c8');
    const skyTint=skyMap.createLinearGradient(0,0,0,128);
    skyTint.addColorStop(0,'#487797');skyTint.addColorStop(.52,'#94bed4');skyTint.addColorStop(1,'#ffefcc');
    skyMap.fillStyle=skyTint;skyMap.fillRect(0,0,512,128);
    for(let i=0;i<60;i++)pool(skyMap,random()*512,random()*112,20+random()*77,1+random()*4,'#f2ffff45');
    const skyTexture=new T.CanvasTexture(skyMap.canvas);
    skyTexture.colorSpace=T.SRGBColorSpace;
    const horizon=new T.Mesh(new T.PlaneGeometry(70,18),new T.MeshBasicMaterial({
      map:skyTexture,transparent:true,depthWrite:false,toneMapped:false,fog:false
    }));
    horizon.position.set(0,9,-34);root.add(horizon);
    for(let i=0;i<18;i++){
      const h=1.5+random()*2;
      box(i*2-17,h/2,-33,2.1,h,2,0x303f46);
    }
    box(-4,2.8,-28,3.8,5.6,3.8,steel);
    box(-4,1.14,-26.08,1.4,2.28,.05,dark);
    box(-4,1.67,-26.03,1,.57,.05,0x345563);
    for(let i=0;i<3;i++)box(-4,3.1+i*.7,-26.09,3.84,.12,.08,edge);
    for(const k of [-1,1])box(-2.87+k*.25,2.85,-25.94,.07,5.7,.11,dark);
    for(let i=0;i<15;i++)box(-2.87,.35*i+.3,-25.94,.56,.05,.08,dark);
    box(-4,5.68,-28,4.7,.26,4.5,dark);
    box(-4,6.34,-28,4.3,1.25,4,0x233440);
    for(let i=0;i<5;i++)glow(-5.65+i*.83,6.34,-25.99,.74,.91,.05,i%2?lamp:sky);
    box(-4,7.04,-28,4.8,.18,4.5,dark);
    beam([-4,7.1,-28],[-4,8.85,-28],.09,steel);
    glow(-4,8.93,-28,.14,.16,.14,0xff4025);
    halos.push([-4,8.93,-27.9,1.73,0xff4a32]);
    box(6,1.87,-28,10,3.74,5,0x45535b);
    box(6,3.8,-28,10.5,.18,5.5,dark);
    for(let i=0;i<3;i++){
      const x=2.8+i*3.16;
      box(x,1.08,-25.46,2.76,2.16,.11,dark);
      for(let j=0;j<7;j++)box(x,j*.29+.16,-25.37,2.61,.26,.06,steel);
    }
    for(let i=0;i<6;i++)glow(2+i*1.6,2.72,-25.47,1.15,.59,.08,sky);
    const flare=paint(64,64,'transparent');
    pool(flare,32,32,32,32,'#ffffff6b');pool(flare,32,32,11,11,'#ffffffad');pool(flare,32,32,5,5,'#fff');
    const haloMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(flare.canvas),transparent:true,
      blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,fog:false});
    const glowSpots=new T.InstancedMesh(new T.PlaneGeometry(),haloMaterial,halos.length);
    halos.forEach(([x,y,z,size,color],i)=>{
      glowSpots.setMatrixAt(i,new T.Matrix4().makeScale(size,size,1).setPosition(x,y,z));
      glowSpots.setColorAt(i,new T.Color(color));
    });
    root.add(glowSpots);
    batch();
    const glass=new T.Color(),lit=new T.Color(),nightSky=new T.Color(0x192937);
    root.setWeather=({night=0,snow=0,wet=0,weather='clear'})=>{
      const dim=night+(1-night)*(weather==='storm'||weather==='blizzard' ? .61 : weather==='clear'?0:.24);
      cover.value=snow;water.value=wet;twilight.value=dim;
      slab.roughness=.84-.58*wet+.11*snow;
      slab.metalness=.08+.15*wet;
      reflection.opacity=wet*(1-snow)*(.52+.48*dim);
      horizon.material.opacity=(1-dim)*(weather==='clear' ? 1 : weather==='fog'?0:.22);
      haloMaterial.opacity=(weather==='fog' ? .38 : .08)+.86*dim;
      glass.setHex(0x8db5cb).lerp(nightSky,dim);
      groups.glow.forEach(([,color],i)=>{
        const glazing=color===0x617f91||color===0x6a899a;
        lights.setColorAt(i,glazing?glass:lit.setHex(color).multiplyScalar(.82+1.6*dim));
      });
      lights.instanceColor.needsUpdate=true;
    };
    return root;
  };
})();
