(() => {
  'use strict';
  const w = 1024, h = 600;
  const iron = 0x38363c, tin = 0x939193, rust = 0x834540, red = 0xc75861;
  const dark = 0x19191e, ivory = 0xe9ddd0, glass = 0x6f858e;

  // Геометрия в условных единицах. Каждая плоскость задаётся тремя углами.
  function garage() {
    const faces = [], roof = [];
    let list = faces, seed = 43;
    const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    function face(a,b,c,color,light=1) {
      list.push([a,b,c,color,light]);
    }
    function box(x,y,z,dx,dy,dz,color) {
      const t=z+dz;
      face([x,y,t],[x+dx,y,t],[x,y+dy,t],color,1.14);
      face([x,y,z],[x+dx,y,z],[x,y,t],color,.64);
      face([x,y+dy,z],[x+dx,y+dy,z],[x,y+dy,t],color,.92);
      for (const i of [x,x+dx]) face([i,y,z],[i,y+dy,z],[i,y,t],color,i===x ? .81 : .70);
    }
    function drum(x,y,z,r,dy,c) {
      for(let j=0;j<20;j++) {
        const a=j*Math.PI/10, b=a+Math.PI/10;
        const p=(angle,t) => [x+r*Math.cos(angle),y+r*Math.sin(angle),z+t];
        face(p(a,0),p(b,0),p(a,dy),c,.7+.27*Math.sin(a-.35));
      }
      // Крышка составлена из параллельных полос.
      for(let a=-r+.5;a<r;a++){
        const d=Math.sqrt(r*r-a*a);
        face([x-d,y+a-.5,z+dy],[x+d,y+a-.5,z+dy],[x-d,y+a+.5,z+dy],c);
      }
    }
    function number(x,y,z,mask,color) {
      mask.forEach((s,i) => [...s].forEach((v,j) => {
        if(v==='1') box(x+j*3,y,z-i*3,3,.6,3,color);
      }));
    }

    // Плита, затёртые линии разметки, въезд.
    box(-143,-100,-5,286,205,5,0x575659);
    for(let i=-120;i<=120;i+=40) box(i,-99,0,.7,203,.1,iron);
    for(let y=-80;y<100;y+=40) box(-142,y,0,284,.7,.1,iron);
    for(let i=0;i<630;i++){
      const x=random()*280-140, y=random()*200-98;
      box(x,y,.12,.8+random()*3,.8,.02,i%2?iron:0x676567);
    }
    for(const s of [-1,1]){
      box(s*58-22,83,.2,44,3,.2,red);
      box(s*80-1,86,.2,2,13,.2,red);
      box(s*106-1,-85,.2,2,164,.2,0xa99e8c);
    }
    box(-94,-72,0,188,144,3,iron);
    box(-90,-69,3,180,136,1,0x4c494b);
    for(let i=-50;i<60;i+=24) box(i,-68,4,.9,134,.1,iron);
    for(let i=-50;i<=26;i+=76) box(i,-42,4,19,110,.14,0x343338);

    // Стены, рёбра жёсткости и следы коррозии.
    box(-94,-71,2,188,3,82,0x68676a);
    for(let x=-91;x<94;x+=5) box(x,-72,5,1.5,5,77,0x928c89);
    for(const s of [-1,1]){
      const x=s*92;
      box(x-1,-70,2,2,140,82,tin);
      for(let y=-69;y<=67;y+=5) box(x-2,y,3,4,1.6,80,0x6a6563);
      for(let i=0;i<75;i++){
        const y=random()*134-67;
        box(x+s*2-.5,y,3+random()*50,1,random()*2+.5,1+random()*8,i%3?0x685953:rust);
      }
      for(const y of [-70,0,68]){
        box(x-3,y-2,3,6,5,81,iron);
        box(x-4,y-4,2,8,9,13,0x535054);
      }
      box(x-3,-70,42,6,140,4,red);
      box(x-3,-70,76,6,140,7,iron);
      for(let n=0;n<2;n++){
        const y=n*70-64;
        box(x-3.1,y,49,6.2,58,22,dark);
        for(let i=0;i<6;i++) for(let j=0;j<2;j++)
          box(x-3.3,y+2+i*9.3,51+j*10,6.6,8.2,8,i===n+2 && !j?iron:i%3===0?glass:0xb6b8b8);
      }
      for(const y of [-58,-26,6,38]){
        box(x-3,y,10,6,25,3,iron);
        box(x-3,y,32,6,25,2,iron);
      }
      // Открытые ворота и красно-белые сигнальные полосы.
      const k=s*71;
      box(k-19,65,3,38,5,70,0x757378);
      for(let i=-16;i<=17;i+=4) box(k+i,70,4,1,1,68,0x4a4647);
      box(k-19,71,42,38,1,4,red);
      box(s*51-3,65,3,6,8,69,dark);
      for(let i=0;i<6;i++){
        const u=s*51;
        face([u-3,73.2,8+i*9],[u+3,73.2,8+i*9+4],[u-3,73.2,13+i*9],i%2?red:ivory);
      }
    }
    box(-95,65,68,190,9,16,iron);
    box(-95,74,78,190,1,4,red);
    for(let z=59;z<69;z+=3) box(-49,67,z,98,4,2.4,tin);
    box(-25,74,67,50,5,2,dark);
    box(-23,78,67,46,2,1.9,0xffefce);
    box(54,73,48,35,2,26,red);
    number(58,75,67,['1110111','1010001','1010010','1010100','1110100'],ivory);
    box(-87,72,48,26,2,15,dark);
    for(let z=49;z<63;z+=3) box(-86,74,z,24,1,1,tin);
    box(-91,71,5,27,3,33,iron);
    box(-88,74,22,21,1,13,glass);
    for(const x of [-82,-74]) box(x,75,21,1,1,15,iron);
    box(-90,76,27,24,1,1,iron);
    box(-71,74,16,5,2,1.5,ivory);
    // Задний фасад с воздуховодами, решёткой и наружной лестницей.
    box(-93,-74,42,186,2,4,red);
    box(-92,-74,3,184,2,6,iron);
    for (const x of [-72,-51]) box(x,-79,1,2.4,4,82,iron);
    for (let z=6;z<80;z+=7) box(-72,-80,z,23,2,1.8,tin);
    box(-32,-76,53,48,5,21,iron);
    for (let z=55;z<73;z+=3) box(-30,-78,z,44,2,1.4,tin);
    box(-33,-79,74,50,7,2,red);
    for (const z of [16,24]){
      box(-41,-80,z,100+z,4,4,z===16 ? rust : tin);
      box(55+z,-80,z,4,4,84-z,iron);
      for (let x=-40;x<70;x+=20) box(x,-81,z-1,2,7,6,iron);
      for (let h=33;h<84;h+=11) box(54+z,-81,h,6,7,2,tin);
    }
    // Стеллажи, ящики, верстак, инструмент.
    box(-83,-63,4,165,24,19,iron);
    box(-85,-64,23,169,26,3,0xa19382);
    for(let i=0;i<6;i++){
      box(-79+i*27,-39,6,24,1,14,i%3?0x635b56:red);
      box(-72+i*27,-38,17,9,1,1,ivory);
    }
    box(-50,-66,32,100,3,36,iron);
    for(let i=0;i<11;i++){
      box(-44+i*8,-62,43+i%3*3,2,2,13,i%2?tin:red);
      box(-46+i*8,-62,56+i%3*3,6,2,3,tin);
    }
    for(const x of [-73,70]){
      for(let j=0;j<3;j++){
        box(x-11,-25,4+j*14,22,25,13,0x927c6a);
        for(const y of [-26,-1]) box(x-10,y,6+j*14,20,2,9,0x63534b);
        for(const y of [-19,-6]) box(x-12,y,4+j*14,24,2,13,iron);
      }
    }
    for(const [x,y,c] of [[-69,31,red],[-78,9,iron],[72,26,0x81645d],[116,45,rust],[125,23,red],[116,0,iron]]){
      const base = x>100?.5:4;
      drum(x,y,base,10,27,c);
      for(const z of [1,9,18,26]) drum(x,y,base+z,10.5,1.3,iron);
      drum(x,y,base+27.3,10,.5,c);
      drum(x+5,y,base+27.8,2,.8,dark);
    }
    for(let j=0;j<4;j++) {
      drum(-119,46,1+j*8,13,7.7,dark);
      drum(-119,46,8+j*8,13,.7,iron);
      drum(-119,46,8.7+j*8,11,.3,iron);
      drum(-119,46,9+j*8,7,.2,0x0d0e0e);
    }
    box(-130,-52,.5,25,52,29,iron);
    box(-130,-52,29,25,52,3,rust);
    for(let i=0;i<10;i++) box(-131,-49+i*4.8,3,2,3,23,0x5c595a);

    // Съёмная кровля, заплаты, вытяжная шахта.
    list=roof;
    box(-102,-78,83,204,156,4,iron);
    for(let i=0;i<8;i++){
      const x=-100+i*25;
      for(let j=0;j<3;j++){
        const y=-78+j*52;
        const c=[0x8c8787,0x79767a,0x9a918e,0x716c6b][Math.floor(random()*4)];
        box(x,y,87,24.5,51.6,1,c);
        for(let k=0;k<5;k++) box(x+5*k,y,88,1.2,51.6,1,0xb0a9a4);
        for(let k=0;k<6;k++) box(x+random()*23,y+random()*39,89,1+random()*1.5,2+random()*9,.1,k%2?rust:0x615756);
      }
    }
    for(let y=-72;y<=72;y+=48) box(-100,y,89.2,200,2,2,iron);
    box(-91,2,89.2,33,39,2,0x7d4942);
    for(let j=0;j<4;j++) box(-90+j*8,2,91.2,2,39,1,rust);
    box(31,-53,90,42,39,3,iron);
    box(34,-50,93,36,33,15,0x646469);
    box(33,-51,108,38,35,2,0xa9a5a4);
    drum(52,-33,110,14,1,dark);
    for(let j=-10;j<=10;j+=4){
      const r=Math.sqrt(180-j*j);
      box(52+j,-33-r,111,1,r*2,.8,tin);
    }
    for(let i=0;i<7;i++) box(36+i*4.5,-17,96,3,.5,9,dark);
    return [faces,roof];
  }
  // Параллельная проекция с буфером глубины. Высота в карте теней
  // считается один раз для каждого из двух состояний крыши.
  function raster(faces, project, depth, colors) {
    for(const [a,b,c,color,light] of faces){
      const [x,y,z] = project(a[0],a[1],a[2]);
      const [bx,by,bz] = project(b[0],b[1],b[2]);
      const [cx,cy,cz] = project(c[0],c[1],c[2]);
      const ux=bx-x, uy=by-y, vx=cx-x, vy=cy-y;
      const area=ux*vy-uy*vx;
      if(Math.abs(area)<1e-6) continue;
      const left=Math.max(0, Math.ceil(x+Math.min(ux,0)+Math.min(vx,0)));
      const right=Math.min(w-1, Math.floor(x+Math.max(ux,0)+Math.max(vx,0)));
      const top=Math.max(0, Math.ceil(y+Math.min(uy,0)+Math.min(vy,0)));
      const bottom=Math.min(h-1, Math.floor(y+Math.max(uy,0)+Math.max(vy,0)));
      const du=vy/area, dv=-uy/area;
      const shade = Math.round(light*100) << 24 | color;
      const dz = du*(bz-z)+dv*(cz-z);
      for(let j=top;j<=bottom;j++){
        const u=((left-x)*vy-(j-y)*vx)/area;
        const v=((j-y)*ux-(left-x)*uy)/area;
        // Пересекаем строку с обеими парами граней параллелограмма.
        let lo=0, hi=right-left;
        if(du>0){lo=Math.max(lo,-u/du); hi=Math.min(hi,(1-u)/du);}
        else if(du<0){lo=Math.max(lo,(1-u)/du); hi=Math.min(hi,-u/du);}
        else if(u<0 || u>1) continue;
        if(dv>0){lo=Math.max(lo,-v/dv); hi=Math.min(hi,(1-v)/dv);}
        else if(dv<0){lo=Math.max(lo,(1-v)/dv); hi=Math.min(hi,-v/dv);}
        else if(v<0 || v>1) continue;
        const offset=Math.ceil(lo-1e-8);
        let d=z+u*(bz-z)+v*(cz-z)+offset*dz;
        for(let i=left+offset;i<=left+hi+1e-8;i++,d+=dz){
          const k=j*w+i;
          if(d<depth[k]) continue;
          depth[k]=d;
          if(colors) colors[k]=shade;
        }
      }
    }
  }

  function renderer(canvas) {
    const ctx = canvas.getContext('2d',{alpha:false});
    const [walls,roof] = garage(), complete=walls.concat(roof);
    const depth = new Float32Array(w*h), shadows = new Map();
    const colors = new Uint32Array(w*h);
    const shadowProject = (x,y,z) => [512+2*(x+.47*z),340+2*(y-.52*z),z];
    const buffer = ctx.createImageData(w,h), pixels=buffer.data;
    const background = new Uint8ClampedArray(pixels.length);
    for(let j=0;j<h;j++) for(let i=0;i<w;i++){
      const k=(j*w+i)*4;
      const grid = Math.min((i+2*j)%84,(i-2*j+1680)%84);
      const value = 16+(grid<2?14:0)+Math.max(0,16-((i-510)**2+(j-300)**2)/12000);
      background[k]=value;
      background[k+1]=value;
      background[k+2]=value+3;
      background[k+3]=255;
    }

    return (angle, covered) => {
      const faces = covered ? complete : walls;
      if(!shadows.has(covered)){
        const map = new Float32Array(w*h);
        raster(faces,shadowProject,map);
        shadows.set(covered,map);
      }
      const map=shadows.get(covered);
      const a=angle*Math.PI/180, cos=Math.cos(a), sin=Math.sin(a);
      const project=(x,y,z) => {
        const near=x*sin+y*cos;
        return [512+2.18*(x*cos-y*sin),393+1.04*near-1.92*z,.88*near+.48*z];
      };
      pixels.set(background);
      depth.fill(-Infinity);
      raster(faces,project,depth,colors);
      // Затеняем только ближайшие фрагменты, восстанавливая позицию по глубине.
      const det=1.92*.88+1.04*.48;
      for(let j=0;j<h;j++) for(let i=0;i<w;i++){
        const k=j*w+i;
        if(depth[k]===-Infinity) continue;
        const color=colors[k], light=(color>>>24)*.01;
        const z=(depth[k]*1.04-.88*(j-393))/det;
        const near=(depth[k]*1.92+.48*(j-393))/det;
        const side=(i-512)/2.18;
        const x=near*sin+side*cos, y=near*cos-side*sin;
        const sx=Math.round(512+2*(x+.47*z)), sy=Math.round(340+2*(y-.52*z));
        const shade=map[sy*w+sx]>z+1.5 ? .52 : 1;
        const grain=((Math.imul(Math.floor(x*7+y*13+z*57),2654435761)>>>24)-128)/2600;
        const brightness = light*shade+grain;
        pixels[4*k] = 4+((color>>16)&255)*brightness;
        pixels[4*k+1] = 4+((color>>8)&255)*brightness;
        pixels[4*k+2] = 6+(color&255)*brightness;
      }
      ctx.putImageData(buffer,0,0);
    };
  }

  window.mountShelterDemo = container => {
    const board=document.createElement('div');
    board.className='wd-board';
    board.innerHTML='<canvas width="1024" height="600" role="img" aria-label="Гараж с открытыми воротами, стеллажами и верстаком. Для поворота перетащите изображение или используйте ползунок." style="width:100%;height:auto;touch-action:pan-y;cursor:grab"></canvas>'+
      '<div class="wd-controls"><label><span>Поворот</span><output></output><input type="range" min="0" max="360" value="34" aria-label="Поворот гаража"></label>'+
      '<button type="button" style="padding-inline:3px">Снять крышу</button></div>';
    const canvas=board.querySelector('canvas'), draw=renderer(canvas);
    const slider=board.querySelector('input'), output=board.querySelector('output');
    const toggle=board.querySelector('button');
    let covered=true, start=null, pending=false;
    function refresh(){
      output.value=slider.value+'°';
      slider.setAttribute('aria-valuetext',output.value);
      toggle.textContent=covered?'Снять крышу':'Вернуть крышу';
      if(pending) return;
      pending=true;
      requestAnimationFrame(()=>{
        pending=false;
        if(board.isConnected) draw(slider.valueAsNumber,covered);
      });
    }
    toggle.addEventListener('click',()=>{covered=!covered; refresh();});
    slider.addEventListener('input',refresh);
    canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary || e.button!==0) return;
      start={x:e.clientX,angle:slider.valueAsNumber};
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor='grabbing';
    });
    canvas.addEventListener('pointermove',e=>{
      if(!start || !canvas.hasPointerCapture(e.pointerId)) return;
      const delta=Math.round(270*(e.clientX-start.x)/canvas.clientWidth);
      slider.value=((start.angle-delta)%360+360)%360;
      refresh();
    });
    canvas.addEventListener('lostpointercapture',()=>{
      start=null;
      canvas.style.cursor='grab';
    });
    container.replaceChildren(board);
    refresh();
  };
})();
