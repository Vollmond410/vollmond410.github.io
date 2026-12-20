(() => {
  'use strict';
  const scope = (el, sel) => el.querySelector(sel);
  const TAU = 2 * Math.PI;
  const rad = value => value * Math.PI / 180;
  function buttons(host, data, onChange, initial = 0) {
    const all = data.map((name,n) => {
      const button = document.createElement('button');
      button.type='button';
      button.textContent=name;
      button.addEventListener('click',()=>select(n));
      host.append(button);
      return button;
    });
    function select(n) {
      all.forEach((b,index) => b.setAttribute('aria-pressed',index===n));
      onChange(n);
    }
    select(initial);
  }
  function dragAxis(el,slider,factor) {
    let drag;
    el.addEventListener('pointerdown', e => {
      if(slider.disabled || e.button!==0 || !e.isPrimary || e.target.closest('button')) return;
      drag={x:e.clientX,from:slider.valueAsNumber};
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove',e => {
      if(slider.disabled || !drag || !el.hasPointerCapture(e.pointerId)) return;
      if(Math.abs(e.clientX-drag.x)<5)return;
      const angle=drag.from+(e.clientX-drag.x)*factor/el.clientWidth;
      slider.value=(angle%360+360)%360;
      slider.dispatchEvent(new Event('input'));
    });
    el.addEventListener('lostpointercapture',()=>{ drag=null; });
  }
  // Без WebGL рисуем те же профили в той же ортографической проекции.
  // Контуры, отверстия и направления боковых граней рассчитываются один раз.
  function canvasAssembly(canvas,T){
    const pen=canvas.getContext('2d'),cache=new Map();
    function profile(shape){
      if(cache.has(shape))return cache.get(shape);
      const data=shape.extractPoints(15),face=new Path2D(),sides=[];
      for(const [i,loop] of [data.shape,...data.holes].entries()){
        const area=loop.reduce((v,p,j)=>v+p.x*loop[(j+1)%loop.length].y-p.y*loop[(j+1)%loop.length].x,0);
        if((area>0)!==(i===0))loop.reverse();
        face.moveTo(loop[0].x,loop[0].y);
        for(let j=0;j<loop.length;j++){
          const a=loop[j],b=loop[(j+1)%loop.length];
          face.lineTo(b.x,b.y);
          const len=a.distanceTo(b);
          if(len>.01)sides.push([a,b,(b.x-a.x)/len,(b.y-a.y)/len]);
        }
        face.closePath();
      }
      const result={face,sides};
      cache.set(shape,result);
      return result;
    }
    const projection=new T.Matrix4(),matrix=new T.Matrix4();
    return (camera,layers,metal,accent,seat)=>{
      const w=canvas.width,h=canvas.height,ratio=w/canvas.clientWidth;
      pen.resetTransform();
      pen.clearRect(0,0,w,h);
      const sx=w/(camera.right-camera.left);
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      function project(x){
        const p=new T.Vector3(x,0,0).applyMatrix4(projection);
        return [(p.x+1)*w/2,(1-p.y)*h/2];
      }
      pen.beginPath();pen.moveTo(...project(-1200));pen.lineTo(...project(1200));
      pen.setLineDash([9*ratio,5*ratio]);pen.lineWidth=ratio;pen.strokeStyle=accent;
      pen.globalAlpha=.6;pen.stroke();pen.setLineDash([]);pen.globalAlpha=1;
      // Коаксиальные детали упорядочены вдоль X. У винтов скрываем только
      // часть стержня внутри пакета, пока не перейдём к отдельному виду крепежа.
      const positive=camera.position.x>=0;
      const order=row=>{
        const length=row.item.scale.z;
        const key=row.group===1&&length>40?(positive?0:length):length*.5;
        return (positive?1:-1)*(row.item.position.x+key)+.0005*row.item.position.z;
      };
      const visible=layers.filter(r=>r.item.visible).sort((a,b)=>order(a)-order(b));
      for(const row of visible){
        const {item,group,finish}=row;
        const {face,sides}=profile(row.shape);
        matrix.multiplyMatrices(projection,item.matrixWorld);
        if(group===4&&item.scale.z>13){
          const cut=Math.min(1,Math.max(0,(seat-item.position.x)/item.scale.z));
          if(cut===1)continue;
          matrix.multiply(new T.Matrix4().makeTranslation(0,0,cut)).multiply(new T.Matrix4().makeScale(1,1,1-cut));
        }
        const m=matrix.elements,dx=m[8]*w/2,dy=-m[9]*h/2;
        const near=m[10]<0?1:0,sign=near*2-1;
        const a=m[0]*w/2,b=-m[1]*h/2,c=m[4]*w/2,d=-m[5]*h/2;
        const tx=(1+m[12])*w/2,ty=(1-m[13])*h/2;
        const alpha=finish.alpha,border=(.76+.38*metal)*ratio;
        const stroke=finish.lines.color.getStyle();
        function plane(z){
          pen.setTransform(a,b,c,d,tx+dx*z,ty+dy*z);
          pen.lineWidth=Math.min(2.2,border/sx);
          pen.strokeStyle=stroke;
        }
        pen.save();
        plane(1-near);
        pen.globalAlpha=(.36+.64*metal)*alpha;pen.fillStyle='#17222e';pen.fill(face,'evenodd');
        if(metal<1){pen.globalAlpha=.15*(1-metal)*alpha;pen.stroke(face)}
        pen.resetTransform();
        pen.lineWidth=.6*ratio;
        for(const [p,q,u,v] of sides){
          const ux=a*u+c*v,uy=b*u+d*v;
          if((ux*dy-uy*dx)*(a*d-b*c)*sign<0)continue;
          const px=tx+a*p.x+c*p.y,py=ty+b*p.x+d*p.y,qx=tx+a*q.x+c*q.y,qy=ty+b*q.x+d*q.y;
          if(metal>.01){
            const shade=Math.round(9-4*u+v);
            pen.globalAlpha=metal*alpha;pen.strokeStyle=pen.fillStyle=finish.shades[shade];
            pen.beginPath();pen.moveTo(px,py);pen.lineTo(qx,qy);pen.lineTo(qx+dx,qy+dy);
            pen.lineTo(px+dx,py+dy);pen.closePath();pen.fill();pen.stroke();
          }
          if(metal<1 && Math.abs(ux*dy-uy*dx)/sx<.26*Math.hypot(dx,dy)){
            pen.globalAlpha=.33*(1-metal)*alpha;pen.strokeStyle=stroke;
            pen.beginPath();pen.moveTo(px,py);pen.lineTo(px+dx,py+dy);pen.stroke();
          }
        }
        plane(near);
        const gradient=pen.createLinearGradient(-18,112,25,-110);
        gradient.addColorStop(0,finish.shades[23]);gradient.addColorStop(.52,finish.shades[19]);
        gradient.addColorStop(1,finish.shades[14]);
        pen.fillStyle=metal<.1?'#13202e':gradient;pen.globalAlpha=(.28+.72*metal)*alpha;
        pen.fill(face,'evenodd');pen.globalAlpha=finish.lines.opacity;pen.stroke(face);
        pen.restore();
      }
    };
  }

  let introShown=false;
  function sprocket(el) {
    el.innerHTML=`
    <div class="ex-board ex-assembly">
      <div class="ex-stages" role="group" aria-label="Вид звёздочки"></div>
      <div class="ex-viewport">
        <canvas class="sprocket" aria-label="Звёздочка конвейера. Выбери деталь или потяни, чтобы повернуть." role="img"></canvas>
        <div class="ex-callout" aria-hidden="true">
          <span></span>
          <svg width="100%" height="100%"><path pathLength="1"/><circle r="3.5"/><circle class="ex-lock" opacity="0"/></svg>
        </div>
      </div>
      <div class="ex-caption" role="status"></div>
      <div class="ex-bottom">
        <label>Поворот <output></output><input type="range" min="0" max="360" value="34" aria-label="Поворот звёздочки"></label>
        <label>Разнос <output></output><input type="range" min="0" max="100" value="64" aria-label="Разнос сборки"></label>
        <button type="button" class="ex-wire" aria-pressed="false">Каркас</button>
      </div>
      <div class="ex-switch" role="group" aria-label="Рассмотреть часть сборки"></div>
    </div>`;
    const get=sel=>scope(el,sel),T=window.THREE;
    if(!T)return gallery(el);
    const [turn,gap]=el.querySelectorAll('input'),wire=get('.ex-wire');
    let canvas=get('.sprocket'),renderer;
    try{
      const opt={alpha:true,antialias:true};
      const context=canvas.getContext('webgl2',opt)||canvas.getContext('webgl',opt);
      if(context)renderer=new T.WebGLRenderer({canvas,context,...opt});
    }catch{
      const blank=canvas.cloneNode();
      canvas.replaceWith(blank);
      canvas=blank;
    }
    const fallback=renderer?null:canvasAssembly(canvas,T);
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,2200);
    const axis=new T.Line(new T.BufferGeometry().setFromPoints([
      new T.Vector3(-860,0,0),new T.Vector3(860,0,0)
    ]),new T.LineDashedMaterial({dashSize:10,gapSize:5,transparent:true,opacity:.63,depthWrite:false}));
    axis.computeLineDistances();
    const key=new T.DirectionalLight(0xfffaf4,2.1),rim=new T.DirectionalLight(0xd0e3ff,1.3);
    key.position.set(6,8,4);rim.position.set(-5,3,-2);
    scene.add(axis,new T.HemisphereLight(0xf6faff,0x8992a3,1.25),key,rim);

    // Условные пропорции по видам КОМПАС. Все детали собираются вдоль X.
    const innerCircle=33.4,outerCircle=51;
    const xy=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
    function circle(r,x=0,y=0){
      const path=new T.Path();
      path.absarc(x,y,r,0,TAU,false);
      return path;
    }
    function bore(shape,r,n=0,pitch=0,hole=0,phase=0){
      if(r)shape.holes.push(circle(r));
      for(let j=0;j<n;j++)shape.holes.push(circle(hole,...xy(pitch,phase+j*TAU/n)));
      return shape;
    }
    function disc(radius,hole=0){
      const shape=new T.Shape();
      shape.absarc(0,0,radius,0,TAU,false);
      return bore(shape,hole);
    }
    const four=(shape,center)=>bore(shape,center,4,outerCircle,3.8,Math.PI/4);
    const inner=new T.Shape(),r=60.5;
    // Открытая выборка на краю фланца внутренней втулки.
    inner.absarc(0,0,r,rad(-79),rad(259),false);
    inner.lineTo(-8,-51);
    inner.absarc(0,-51,8,Math.PI,0,true);
    inner.closePath();
    bore(inner,27,6,innerCircle,4.6,Math.PI/6);
    const outer=four(disc(60),23.1);
    // Дуги на наружной втулке остаются сквозными на всю длину.
    for(let n=0;n<3;n++){
      const a=rad(90+120*n),lo=a-rad(34),hi=a+rad(34);
      const slot=new T.Path(),s=7.6;
      slot.absarc(0,0,innerCircle+s,lo,hi,false);
      slot.absarc(...xy(innerCircle,hi),s,hi,hi+Math.PI,false);
      slot.absarc(0,0,innerCircle-s,hi,lo,true);
      slot.absarc(...xy(innerCircle,lo),s,lo+Math.PI,lo+TAU,false);
      outer.holes.push(slot);
    }
    const barrel=disc(42.8,23.1);
    barrel.holes.push(...outer.holes.slice(5));
    const blade=new T.Shape();
    for(let j=0;j<9;j++){
      const at=(a,d)=>xy(d,rad(a+j*40));
      if(!j)blade.moveTo(...at(-18,65));
      blade.bezierCurveTo(...at(-13,65),...at(-11,70),...at(-11,80));
      blade.lineTo(...at(-11,117));
      blade.quadraticCurveTo(...at(-11,120),...at(-9,120));
      blade.lineTo(...at(-6.8,120));
      blade.quadraticCurveTo(...at(-5.3,120),...at(-4.3,117));
      blade.lineTo(...at(13,73));
      blade.quadraticCurveTo(...at(17,65),...at(22,65));
    }
    blade.closePath();four(blade,43.3);
    const spacer=four(disc(60),43.3);
    const washer=bore(disc(42),22.9,3,innerCircle,5.1,Math.PI/2);
    function socket(radius){
      const head=disc(radius),hex=new T.Path();
      for(let i=0;i<6;i++)hex[i?'lineTo':'moveTo'](...xy(radius*.59,i*TAU/6));
      hex.closePath();head.holes.push(hex);
      return head;
    }

    // Для повторяющихся деталей используются общие геометрия и материалы.
    const layers=[],pickable=[],profiles=new Map(),finishes=new Map();
    function add(group,shape,pos,travel,length,tint,u=0,v=0){
      let part=profiles.get(shape);
      if(!part){
        const body=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,curveSegments:20});
        body.computeBoundingBox();
        const edge=new T.EdgesGeometry(body,20);
        part={body,edge};profiles.set(shape,part);
      }
      if(!finishes.has(tint))finishes.set(tint,{
        tint,group,highlight:0,wash:0,
        solid:new T.MeshStandardMaterial({color:tint,metalness:.22,roughness:.48}),
        lines:new T.LineBasicMaterial({color:0x141920,transparent:true,depthWrite:false})
      });
      const {solid,lines}=finishes.get(tint);
      const mesh=new T.Mesh(part.body,solid);
      mesh.userData.partGroup=group;
      const edges=new T.LineSegments(part.edge,lines);
      const item=new T.Group();
      item.rotation.y=Math.PI/2;
      item.scale.z=length-.025;
      item.position.set(pos,v,-u);
      item.add(mesh,edges);scene.add(item);
      layers.push({item,mesh,pos,travel,group,shape,finish:finishes.get(tint)});
    }

    // Обе втулки направлены от своего фланца вправо. Малая входит в большую.
    const step=15.7,face=10+6*step+3.4+9;
    const end=face+5.6;
    add(1,inner,-12,-263,12,0xc3cbd2);
    add(1,disc(27,15),-4,-263,4,0xaab3bf);
    add(1,disc(22.5,15),0,-263,end+8,0xe8ecf1);
    add(1,outer,0,-114,10,0xc3cbd2);
    add(1,barrel,10,-114,face-10,0xb7c1cc);
    for(let j=0;j<7;j++){
      const x=10+j*step,travel=15+j*9;
      add(2,blade,x,travel,3.4,0xc4c9d0);
      add(3,spacer,x+3.4,travel+(j===6?10:4.5),j===6?9:step-3.4,0x98a5b2);
    }
    add(3,washer,face,103,5.6,0xc8d1d9);

    // Четыре винта стягивают пакет, три проходят через шайбу к внутренней втулке.
    function screws(count,pitch,phase,shank,head,start,seat,travel){
      const stem=disc(shank),thread=disc(shank+.18),base=disc(head),cap=socket(head);
      for(let i=0;i<count;i++){
        const point=xy(pitch,phase+i*TAU/count);
        add(4,thread,start,travel,25,0x656972,...point);
        add(4,stem,start+25,travel,seat-start-25,0xbab9b6,...point);
        add(4,base,seat,travel,head*.65,0xa5a29e,...point);
        add(4,cap,seat+head*.65,travel,head*.58,0xbcbab7,...point);
      }
    }
    screws(4,outerCircle,Math.PI/4,3.3,8.1,1,face,210);
    screws(3,innerCircle,Math.PI/2,4.1,9.7,-10,end,244);

    const stages=[
      ['Эскиз',51,0,0,'Каркас показывает профиль лопастей и общую ось сборки.'],
      ['В сборе',32,0,1,'Семь лопастей собраны на наружной втулке. Между ними стоят проставки.'],
      ['Разнос',14,96,1,'Детали разнесены вдоль общей оси. Цветом выделены проставки.'],
      ['Втулки',40,55,1,'Малая втулка входит в большую. Оба фланца обращены в одну сторону.']
    ];
    const groups=['Узел','Втулки','Лопасти','Проставки','Крепёж'];
    const notes=['',stages[3][4],'Четыре отверстия на каждой лопасти служат для стяжных винтов.',
      'Кольца разделяют лопасти. Справа показана торцевая шайба.',
      'Четыре винта стягивают пакет, ещё три проходят через шайбу к внутренней втулке.'];
    const stageButtons=get('.ex-stages'),groupButtons=get('.ex-switch');
    const leader=get('.ex-callout'),legend=get('.ex-callout span');
    const line=get('.ex-callout path'),pin=get('.ex-callout circle'),ring=get('.ex-lock');
    function controls(host,labels,handler){
      return labels.map((label,i)=>{
        const button=document.createElement('button');
        button.type='button';
        button.textContent=label;
        if(host===stageButtons)button.dataset.stage=i;
        else button.dataset.group=i;
        button.onclick=()=>handler(i);
        host.append(button);
        return button;
      });
    }
    const views=controls(stageButtons,stages.map(row=>row[0]),showStage);
    const parts=controls(groupButtons,groups,showPart);

    // Интерполируем ракурс, разнос, заливку и видимость четырёх групп.
    const pose=[51,0,0,1,1,1,1],reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const page=document.documentElement;
    const animated=()=>!page.classList.contains('paused') && !reduced.matches && !document.hidden;
    let active=0,stage=0,target=pose.slice(),frame=0,disposed=false,waiting=false;
    const bounds=new T.Box3(),box=new T.Box3(),transform=new T.Matrix4(),point=new T.Vector3();
    const accent=new T.Color(),shade=new T.Color();
    let ink,glint=0;
    function theme(){
      ink=getComputedStyle(el).getPropertyValue('--accent').trim()||'#ff903e';
      accent.set(ink);
      axis.material.color.copy(accent);
    }
    function material(f){
      const {group,tint,solid,lines}=f,metal=pose[2];
      const gleam=active===group?glint:0;
      f.alpha=pose[group+2];
      solid.color.set(tint);
      // Короткий блик по выбранным граням. В конце остаётся цветной контур.
      solid.color.lerp(accent,f.wash);
      solid.opacity=metal*f.alpha;
      if(solid.transparent!==(solid.opacity<1)){
        solid.transparent=solid.opacity<1;solid.needsUpdate=true;
      }
      solid.depthWrite=solid.opacity>.58;
      lines.color.set(group===2?'#b4d4ec':ink).lerp(shade.set(0x15191e),metal);
      lines.color.lerp(accent,.66*f.highlight+.34*gleam);
      lines.opacity=(.54+.24*metal)*f.alpha;
      if(fallback){
        // Общая таблица бликов каждого материала, без вычисления цвета на каждой грани.
        if(f.last!==solid.color.getHex()){
          f.last=solid.color.getHex();
          f.shades=Array.from({length:24},(_,i)=>shade.copy(solid.color).multiplyScalar((i/20)**2).getStyle());
        }
      }
    }
    function annotate(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const group=active||[2,2,3,1][stage];
      const anchor=layers.find(row=>row.group===group);
      const offsets=[[0,0],[0,51],[35,103],[0,54],[0,0]];
      point.set(...offsets[group],1).applyMatrix4(anchor.item.matrixWorld).project(camera);
      const x=(point.x+1)*w/2,y=(1-point.y)*h/2;
      const start=legend.offsetLeft+legend.offsetWidth+6,startY=legend.offsetTop+legend.offsetHeight/2;
      const bend=Math.max(start+10,x-Math.abs(startY-y));
      line.setAttribute('d','M'+start+' '+startY+'H'+bend+'L'+x+' '+y);
      for(const dot of [pin,ring]){
        dot.setAttribute('cx',x);dot.setAttribute('cy',y);
      }
    }
    function draw(){
      if(disposed||!canvas.clientWidth||!canvas.clientHeight)return;
      const [angle,spread,metal]=pose,a=rad(angle),e=spread/100;
      turn.value=angle===360?360:(Math.round(angle)%360+360)%360;
      gap.value=Math.round(spread);
      turn.previousElementSibling.value=turn.value+'°';
      gap.previousElementSibling.value=gap.value+'%';
      camera.position.set(920*Math.sin(a),224,920*Math.cos(a));
      camera.lookAt(0,0,0);camera.updateMatrixWorld();
      bounds.makeEmpty();
      pickable.length=0;
      for(const f of finishes.values())material(f);
      for(const row of layers){
        const {item,mesh,finish}=row;
        item.position.x=row.pos+e*row.travel;
        item.updateMatrixWorld();
        item.visible=finish.alpha>.01;
        if(item.visible)pickable.push(mesh);
        mesh.visible=metal>.002;
        transform.multiplyMatrices(camera.matrixWorldInverse,item.matrixWorld);
        box.copy(mesh.geometry.boundingBox).applyMatrix4(transform);
        box.min.multiplyScalar(finish.alpha);box.max.multiplyScalar(finish.alpha);
        bounds.union(box);
      }
      const cx=(bounds.max.x+bounds.min.x)/2,cy=(bounds.max.y+bounds.min.y)/2;
      const aspect=canvas.width/canvas.height;
      const focus=1-Math.min(pose[3],pose[4],pose[5],pose[6]);
      const h=(.57-.032*focus)*Math.max(1.15*(bounds.max.y-bounds.min.y),(bounds.max.x-bounds.min.x)/aspect);
      camera.left=cx-h*aspect;camera.right=cx+h*aspect;
      camera.bottom=cy-h;camera.top=cy+h;
      camera.updateProjectionMatrix();
      if(fallback){
        const seat=active===4?-Infinity:end+e*103;
        fallback(camera,layers,metal,ink,seat);
      }else renderer.render(scene,camera);
      annotate();
    }
    function resize(){
      if(disposed)return;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const ratio=Math.min(1.75,devicePixelRatio||1,Math.sqrt(2350000/(w*h)));
      if(renderer){
        renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
      }else{
        canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      }
      draw();
    }
    // Используем тот же ход камеры для фокуса, контура и выноски.
    // При прерывании новый переход начинается с текущего оттенка.
    function highlight(ease){
      glint=active?4*ease*(1-ease):0;
      for(const f of finishes.values()){
        const marked=stage===2&&f.tint===0x98a5b2;
        f.highlight=f.start+(Number(active===f.group || marked)-f.start)*ease;
        f.wash=f.startWash+(Number(marked)-f.startWash)*ease;
        if(active===f.group)f.wash+=.24*glint*(1-f.wash);
      }
      canvas.style.filter=glint>.03?'blur('+(glint*.78).toFixed(2)+'px)':'';
      line.style.strokeDashoffset=Math.max(0,1-2*ease);
      ring.setAttribute('r',4+(1-ease)*16);
      ring.setAttribute('opacity',glint*.8);
    }
    function finish(){
      cancelAnimationFrame(frame);frame=0;
      pose.splice(0,pose.length,...target);
      highlight(1);
      draw();
    }
    function transition(next,duration=720){
      cancelAnimationFrame(frame);
      waiting=false;
      target=next;
      for(const f of finishes.values()){
        f.start=f.highlight;
        f.startWash=f.wash;
      }
      if(!animated()||!duration)return finish();
      const from=pose.slice(),start=performance.now();
      target[0]+=360*Math.round((from[0]-target[0])/360);
      function tick(now){
        if(disposed)return;
        const t=Math.max(0,Math.min(1,(now-start)/duration));
        if(t===1||!animated())return finish();
        const ease=t*t*(3-2*t);
        for(let i=0;i<pose.length;i++)pose[i]=from[i]+(target[i]-from[i])*ease;
        highlight(ease);
        draw();frame=requestAnimationFrame(tick);
      }
      frame=requestAnimationFrame(tick);
    }
    function describe(){
      views.forEach((b,i)=>b.setAttribute('aria-pressed',i===stage&&(i===3||!active)));
      parts.forEach((b,i)=>b.setAttribute('aria-pressed',i===active));
      wire.setAttribute('aria-pressed',target[2]===0);
      legend.textContent=active?groups[active]:['Профиль','Лопасть','Проставка','Втулки'][stage];
      get('.ex-caption').textContent=active?notes[active]:stages[stage][4];
    }
    function showStage(n,ms=780){
      stage=n;
      active=n===3?1:0;
      const [,angle,spread,metal]=stages[n];
      const others=active?0:1;
      transition([angle,spread,metal,1,others,others,others],ms);
      describe();
      annotate();
    }
    function showPart(n){
      if(!n||active===n)return showStage(target[2]===0?0:gap.valueAsNumber>0?2:1);
      if(n===1)return showStage(3);
      stage=1;
      active=n;
      const angle=n===4?28:40;
      transition([angle,n===4?12:65,1,...[1,2,3,4].map(i=>Number(i===n))]);
      describe();
      annotate();
    }
    wire.onclick=()=>{
      if(!active)stage=target[2]===1?0:gap.valueAsNumber>0?2:1;
      transition([pose[0],pose[1],1-target[2],...target.slice(3)],320);
      describe();
    };
    turn.oninput=gap.oninput=()=>{
      const previous=stage;
      if(!active&&target[2])stage=gap.valueAsNumber>0?2:1;
      transition([turn.valueAsNumber,gap.valueAsNumber,target[2],...target.slice(3)],0);
      if(previous!==stage){describe();annotate()}
    };
    dragAxis(canvas,turn,285);
    const ray=new T.Raycaster(),pointer=new T.Vector2();
    function hitAt(x,y){
      const r=canvas.getBoundingClientRect();
      pointer.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      ray.setFromCamera(pointer,camera);
      return ray.intersectObjects(pickable,false)[0]?.object.userData.partGroup;
    }
    canvas.hitHint=(x,y)=>{
      const group=hitAt(x,y);
      if(group)return group===active?'К сборке':groups[group];
    };
    let down;
    canvas.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0)down=[e.clientX,e.clientY]});
    canvas.addEventListener('pointerup',e=>{
      if(!down||!e.isPrimary||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
      down=null;
      const group=hitAt(e.clientX,e.clientY);
      if(group)showPart(group);
    });

    function onMotion(){
      if(!animated()&&frame)finish();
    }
    const observer=new MutationObserver(records=>{
      if(records.some(r=>r.attributeName==='style')){theme();draw()}
      onMotion();
    });
    observer.observe(page,{attributes:true,attributeFilter:['style','class']});
    reduced.addEventListener('change',onMotion);
    document.addEventListener('visibilitychange',onMotion);
    const size=new ResizeObserver(resize);
    size.observe(canvas);
    let enter;
    theme();resize();
    if(!introShown&&animated()&&window.IntersectionObserver){
      showStage(0,0);
      waiting=true;
      enter=new IntersectionObserver(entries=>{
        if(disposed||!entries.some(e=>e.isIntersecting))return;
        enter.disconnect();
        introShown=true;
        if(waiting)showStage(1,1250);
      });
      enter.observe(canvas);
    }else{
      introShown=true;showStage(1,0);
    }
    return ()=>{
      disposed=true;
      delete canvas.hitHint;
      cancelAnimationFrame(frame);
      observer.disconnect();size.disconnect();enter?.disconnect();
      reduced.removeEventListener('change',onMotion);
      document.removeEventListener('visibilitychange',onMotion);
      for(const {body,edge} of profiles.values()){body.dispose();edge.dispose()}
      for(const {solid,lines} of finishes.values()){solid.dispose();lines.dispose()}
      axis.geometry.dispose();axis.material.dispose();
      renderer?.dispose();renderer?.forceContextLoss();
    };
  }

  function gallery(el) {
    el.innerHTML=`<div class="ex-board">
      <div class="assembly-photo assembled" role="img" aria-label="Сборка звёздочки в КОМПАС-3D"></div>
      <div class="ex-switch" role="group" aria-label="Вид КОМПАС-3D"></div>
    </div>`;
    const view=scope(el,'.assembly-photo');
    buttons(scope(el,'.ex-switch'),['Собранный узел','Разнесённый вид'],i=>{
      view.classList.toggle('assembled',!i);
      view.setAttribute('aria-label',i?'Звёздочка в разнесённом виде':'Собранная звёздочка');
    });
  }

  function cam(el) {
    el.innerHTML=`<div class="ex-board">
      <svg class="ex-cam" viewBox="0 0 520 285" role="img" aria-label="Условная последовательность обработки внутренней втулки">
      <defs><linearGradient id="turned" x2="0" y2="100%"><stop stop-color="#535961"/><stop offset=".23" stop-color="#d0d5df"/><stop offset=".59" stop-color="#80848b"/><stop offset="1" stop-color="#34373b"/></linearGradient></defs>
      <path d="M25 142H498 M200 10V275" stroke="color-mix(in srgb, var(--accent) 57%, #17191f)" stroke-dasharray="14 5 2 5"/>
      <path d="M211 96L452 96C496 96 496 188 452 188H211Z" fill="url(#turned)" stroke="#d1ced0"/>
      <path d="M198 28h36a85 114 0 0 1 0 228h-36Z" fill="url(#turned)" stroke="#edecec"/>
      <g transform="translate(198 142) scale(.74 1)">
      <circle r="114" fill="#909299" stroke="#f1eded" stroke-width="2"/>
      <g data-slice="1"><circle r="53" fill="#36393d" stroke="#ece9ea" stroke-width="2"/><circle r="33" fill="#161619" stroke="#c7c9cb"/><circle r="53" fill="none" stroke="var(--accent)" stroke-dasharray="7 3" stroke-width="3"/></g>
      <g data-slice="2">${Array.from({length:6},(_,i)=>'<g transform="rotate('+60*i+') translate(0 -82)"><circle r="12" fill="#282a30" stroke="#ececf0"/><path d="M-17 0H17M0-17V17" stroke="var(--accent)" stroke-width="2"/></g>').join('')}
      <circle r="82" fill="none" stroke="var(--accent)" stroke-dasharray="5 6" stroke-width="2"/></g></g>
      <path d="M191 28H60V56" stroke="var(--accent)" fill="none"/><circle cx="191" cy="28" r="3" fill="var(--accent)"/>
      <text x="34" y="77" fill="var(--accent-light)" font-size="18">Втулка</text>
      <text x="313" y="224" fill="#ccc" font-size="16">Схема / ADEM</text>
      </svg><div class="ex-switch" role="group" aria-label="Что показать на втулке"></div>
      <p class="ex-description" aria-live="polite"></p></div>`;
    buttons(scope(el,'.ex-switch'),['Заготовка','Профиль','Отверстия'],i=>{
      el.querySelectorAll('[data-slice]').forEach(node=>node.style.display=+node.dataset.slice>i?'none':'');
      scope(el,'.ex-description').textContent=['Фланец и цилиндрическая часть внутренней втулки.','Выделен кольцевой контур на торце фланца.','Отверстия распределены по делительной окружности.'][i];
    });
  }
  function docs(el) {
    const pages = [
      {title:'FANUC 0i-MF Plus', cols:4, keys:[
        ['POS','Положение осей','Открывает экран координат и положения осей.'],
        ['PROG','Программа','Показывает программу и каталог. Доступные вкладки зависят от режима.'],
        ['OFS/SET','Коррекции','Открывает вкладки коррекций инструмента, смещений и настроек.'],
        ['INPUT','Ввод','Подтверждает ввод в активном поле. Действие зависит от выбранного окна.'],
        ['SYSTEM','Система','Системные экраны и диагностическая информация стойки.'],
        ['MESSAGE','Сообщения','Показывает сообщения и историю аварийных уведомлений.'],
        ['PAGE ↑','Предыдущая страница','Переход на страницу выше в открытом списке или окне программы.'],
        ['PAGE ↓','Следующая страница','Переход на следующую страницу в открытом списке или окне программы.']
      ]},
      {title:'SINO V-10B',cols:3, keys:[
        ['SINGLE BLOCK','Покадровый режим','Подсказка к функции покадрового выполнения программы.'],
        ['OPTIONAL STOP','Условный останов','Опция для программ с предусмотренной точкой условного останова.'],
        ['BLOCK SKIP','Пропуск кадров','Функция условного пропуска отмеченных кадров.'],
        ['MODE','Режим работы','Переключатель между режимами управления и редактирования.'],
        ['FEED OVERRIDE','Корректор подачи','На пульте обозначает процентную корректировку рабочей подачи.'],
        ['SPINDLE OVERRIDE','Корректор оборотов','На пульте обозначает процентную корректировку частоты вращения шпинделя.']
      ]}
    ];
    el.innerHTML=`<div class="ex-board">
      <div class="ex-switch" role="group" aria-label="Группа клавиш"></div>
      <div class="fanuc-panel">
        <div class="fanuc-brand"><span></span><span>СПРАВКА</span></div>
        <div class="fanuc-display" aria-live="polite"><small></small><strong></strong><p></p></div>
        <div class="fanuc-keys" role="group" aria-label="Клавиши панели"></div>
      </div>
    </div>`;
    const q=s=>scope(el,s);
    buttons(q('.ex-switch'),['Стойка FANUC','Пульт SINO'],page=>{
      const spec=pages[page],kbd=q('.fanuc-keys');
      kbd.replaceChildren();
      kbd.style.setProperty('--cols',spec.cols);
      q('.fanuc-brand span').textContent=spec.title;
      buttons(kbd,spec.keys.map(row=>row[0]),n=>{
        const [key,title,desc]=spec.keys[n];
        q('.fanuc-display small').textContent='[ '+key+' ]';
        q('.fanuc-display strong').textContent=title;
        q('.fanuc-display p').textContent=desc;
      },page?0:1);
    });
  }
  const modules={sprocket,gallery,cam,docs};
  window.mountExhibit=(el,id)=> modules[id](el);
})();
