// Траектория проецируется той же камерой, что и инструмент. В плоском
// режиме те же координаты показаны в рабочей плоскости или в разрезе.
window.createCommandView=(host,redraw)=>{
  const T=window.THREE,stage=window.createCncStage(T,host),models=new Map();
  const layer=document.createElement('canvas'),c=layer.getContext('2d');
  layer.setAttribute('aria-hidden','true');
  host.append(layer);
  const marker=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'#ff903e';
  const vec=new T.Vector3(),aim=new T.Vector3(),view={},tau=2*Math.PI;
  let model,lathe,path,flat=!stage.available,drag,project;
  function reset(){
    if(model){
      const {target,yaw,pitch}=model.camera;
      Object.assign(view,{yaw,pitch,zoom:1});
      aim.set(...target);
      if(path.drill)view.pitch=.37;
      if(lathe&&['cw','ccw','threePoint'].includes(path.motion))view.pitch=.82;
      if(!lathe&&path.plane==='ZX')view.pitch=.23;
      if(!lathe&&path.plane==='YZ'){view.yaw=1.23;view.pitch=.25}
    }
  }
  function select(turning,plan){
    const changed=lathe!==turning||path?.motion!==plan.motion;
    lathe=turning;path=plan;
    if(!stage.available)return;
    if(!models.has(lathe))models.set(lathe,stage.build(kit=>window.createCommandTools(kit,lathe)));
    model=models.get(lathe);
    if(changed)reset();
  }
  function stroke(points,color,size=1,dash=[]){
    c.beginPath();c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=size;
    for(const [x,y] of points)c.lineTo(x,y);
    c.stroke();c.setLineDash([]);
  }
  function dot([x,y],r,ink){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=ink;c.fill();
  }
  function arrow(a,b){
    const d=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const wing=side=>[b[0]-9*Math.cos(d+side),b[1]-9*Math.sin(d+side)];
    const tip=[wing(.5),b,wing(-.5)];
    stroke(tip,'#121518',5);stroke(tip,marker,2.4);
  }
  // Выносные линии уходят от вершины инструмента к нулевой плоскости
  // каждой оси. Для GSK показываем диаметр на полной ширине сечения.
  function dimensions([x,y,z],w,h){
    if(path.program||path.flow||path.spindle||!path.route.length)return;
    const tip=project([x,y,z]);
    const axes=lathe?[['Z',x-28,[28,y,z]],['XØ',2*y,[x,-y,z]]]:
      [['X',x,[0,y,z]],['Y',-z,[x,y,0]],['Z',y,[x,0,z]]];
    const placed=[],ink='#ace3f4';
    c.save();c.font='15px Terminus, monospace';c.textBaseline='middle';
    for(const [name,value,point] of axes){
      if(Math.abs(value)<.05||(!lathe&&name==='Z'&&path.plane==='XY'&&!path.drill))continue;
      const base=project(point),dx=tip[0]-base[0],dy=tip[1]-base[1];
      const length=Math.hypot(dx,dy);
      if(length<4)continue;
      const line=(u,v)=>[base[0]+(dx*u-dy*v)/length,base[1]+(dy*u+dx*v)/length];
      const text=name+' '+value.toFixed(1).replace('.',',');
      const half=c.measureText(text).width/2+5;
      for(const gap of [22,-22,41,-41]){
        const [cx,cy]=line(length/2,gap+Math.sign(gap)*(Math.abs(dy)*half+Math.abs(dx)*13)/length);
        if(cx<half+2||cx>w-half-2||cy<58||cy>h-44||placed.some(p=>Math.abs(p[0]-cx)<half+p[2]+3&&Math.abs(p[1]-cy)<22))continue;
        placed.push([cx,cy,half]);
        const marks=[[line(0,gap),line(length,gap)]];
        for(const u of [0,length]){
          marks.push([line(u,Math.sign(gap)*5),line(u,gap+Math.sign(gap)*4)]);
          const end=u+(u?-1:1)*Math.min(6,length*.35);
          marks.push([line(end,gap-2),line(u,gap),line(end,gap+2)]);
        }
        for(const [color,width] of [['#061723ae',2.8],[ink,1.1]])for(const mark of marks)stroke(mark,color,width);
        c.fillStyle='#061521ee';c.fillRect(cx-half,cy-10,half*2,20);
        c.fillStyle=ink;c.fillText(text,cx-half+5,cy);
        break;
      }
    }
    c.restore();
  }
  function track(progress,frame){
    for(const g of path.guides){
      const a=project(g.a),b=project(g.b);
      stroke([a,b],'#151c25c9',3);stroke([a,b],'#abe3f6',1.5,[4,4]);
      c.font='15px Terminus, monospace';c.textBaseline='middle';
      const w=c.measureText(g.label).width;
      c.fillStyle='#10171fe6';c.fillRect(a[0]-w-7,a[1]-10,w+8,20);
      c.fillStyle='#b5e5fb';c.fillText(g.label,a[0]-w-3,a[1]);
    }
    const route=path.route.map(s=>project(s.point));
    if(route.length){
      const done=route.filter((_,i)=>path.route[i].p<=progress);
      const current=project(frame.point);
      if(done.length)done.push(current);
      stroke(route,'#10151ccb',4.4);
      stroke(route,'#f1f6fc',1.8,[5,5]);
      if(done.length>1)stroke(done,marker,2.7);
      dot(route[0],4.6,'#171c20');dot(route[0],2.7,'white');
      if(!path.drill){
        for(const s of path.steps)if(s.kind!=='hold')arrow(project(s.at(.48)),project(s.at(.6)));
      }else if(frame.step.kind!=='hold'){
        arrow(project(frame.step.at(.26)),project(frame.step.at(.46)));
      }
      dot(current,6,'#16191d');dot(current,4.2,marker);dot(current,1.7,'#fff');
    }
  }
  function projection(w,h,frame){
    const cross=path.drill||(!lathe&&['YZ','ZX'].includes(path.plane));
    const scale=Math.min(w/(frame.tailstock!=null?145:111),h/(lathe?82:cross?84:74));
    const ox=w/2,oy=h/2+(lathe?-12:cross?14:0)*scale;
    project=([x,y,z])=>[ox+(path.plane==='YZ'?-z:x)*scale,oy+(lathe?y:cross?-y:z)*scale];
    c.save();c.translate(ox,oy);c.scale(scale,scale);
    c.fillStyle='#11161b';c.fillRect(-w/scale,-h/scale,2*w/scale,2*h/scale);
    for(let i=-150;i<=150;i+=5){
      stroke([[i,-100],[i,100]],'#28323d',.13);
      stroke([[-150,i],[150,i]],'#28323d',.13);
    }
    function metal(x,y,width,height){
      const fill=c.createLinearGradient(0,y,0,y+height);
      for(const [p,color] of [[0,'#67737d'],[.25,'#d7e0e6'],[.58,'#888f94'],[1,'#39444f']])fill.addColorStop(p,color);
      c.fillStyle=fill;c.fillRect(x,y,width,height);
      c.lineWidth=.25;c.strokeStyle='#d3e2ea';c.strokeRect(x,y,width,height);
    }
    const [x,y,z]=frame.point;
    if(lathe){
      c.scale(1,-1);
      metal(-55,-26,17,52);
      const end=frame.cut?.end??frame.cut?.start??28,r=frame.cut?.bore??frame.cut?.radius;
      metal(-38,-17,38+end,34);
      if(end<28&&r>0)metal(end,-r,28-end,r*2);
      stroke([[-53,0],[44,0]],'#ccdfef',.34,[3,1]);
      if(frame.tailstock!=null){
        const tip=46-18*frame.tailstock;
        metal(55,-11,28,22);metal(tip+9,-5,50-tip,10);
        c.fillStyle='#cedbe5';c.beginPath();c.moveTo(tip,0);c.lineTo(tip+9,-5);c.lineTo(tip+9,5);c.fill();
      }
      for(let j=0;j<3;j++){
        // Вид сверху на ту же тройку кулачков, что в command-tools.js.
        const a=frame.angle+tau*j/3+.26;
        if(Math.cos(a)>0)metal(-47,-22*Math.sin(a)-3,15,6);
      }
      metal(x+3,-y-40,11,36);
      c.fillStyle='#d7993d';c.beginPath();c.moveTo(x,-y);c.lineTo(x+2,-y-10);c.lineTo(x+12,-y-12);c.lineTo(x+9,-y-2);c.fill();
      if(frame.coolant){
        stroke([[x+14,-y-18],[x,-y],[x-8,-y+2]],'#a1e2ff',1.1);
        for(let i=0;i<15;i++)dot([x-9*Math.cos(i),-y+9*Math.sin(i+frame.time*6)],.45,'#cdf4ff');
      }
    }else if(cross){
      metal(-42,0,84,14);
      if(frame.drill){c.fillStyle='#171e24';c.fillRect(-4,0,8,frame.cut.depth)}
      c.translate(path.plane==='YZ'?-z:x,0);
      metal(-4,-y-29,8,29);
      for(let i=0;i<7;i++)stroke([[-4,-y-i*4],[4,-y-i*4-3]],'#25303c',1.5);
      metal(-11,-y-51,22,22);
    }else{
      metal(-42,-27,84,54);
      for(let i=-1;i<=1;i+=2)metal(-46,i*31-3,92,6);
      dot([x,z],5.4,'#272933');dot([x,z],4,'#c18235');
      for(let j=0;j<4;j++){
        const a=frame.angle+tau*j/4;
        stroke([[x,z],[x+5*Math.cos(a),z-5*Math.sin(a)]],'#f6d395',1.35);
      }
    }
    c.restore();
  }
  function draw(t,frame){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    if(layer.width!==Math.round(w*dpr)||layer.height!==Math.round(h*dpr)){
      layer.width=Math.round(w*dpr);layer.height=Math.round(h*dpr);
    }
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
    c.lineJoin='round';c.lineCap='round';
    if(flat)projection(w,h,frame);
    else{
      model.pose(...frame.point,frame.angle,frame.coolant,frame.drill,frame.cut,t,frame.tailstock);
      const camera=stage.render(model,view,aim,w,h);
      project=point=>{
        if(lathe)vec.set(point[0],0,point[1]);
        else vec.set(...point);
        vec.project(camera);
        return [(vec.x+1)*w/2,(1-vec.y)*h/2];
      };
    }
    track(t,frame);
    dimensions(frame.point,w,h);
    const showSpin=path.spindle||(lathe&&frame.speed>0);
    if(showSpin||path.motion==='dwell'){
      const x=w-43,y=h-46,r=23;
      dot([x,y],r+6,'#0e131be6');
      const fraction=showSpin?-frame.angle/tau:t;
      const at=a=>[x+r*Math.cos(tau*a),y+r*Math.sin(tau*a)];
      for(let i=0;i<12;i++)dot(at(i/12),1.4,'#9babb4');
      const sign=showSpin?-path.spinSign:1;
      const arc=Array.from({length:28},(_,i)=>at(fraction-sign*(27-i)/48-.25));
      stroke(arc,marker,2.2);arrow(arc.at(-3),arc.at(-1));
      stroke([[x,y],arc.at(-1)],'#f5f8fa',1.7);
    }
  }
  function rotate(dx,dy){
    view.yaw=Math.max(-1.25,Math.min(1.25,view.yaw+dx));
    view.pitch=Math.max(.02,Math.min(1.49,view.pitch+dy));
    redraw();
  }
  layer.onpointerdown=e=>{
    if(flat||e.button!==0)return;
    layer.setPointerCapture(e.pointerId);drag=e;
  };
  layer.onpointermove=e=>{
    if(drag?.pointerId!==e.pointerId)return;
    rotate((drag.clientX-e.clientX)*.009,(e.clientY-drag.clientY)*.009);
    drag=e;
  };
  layer.onlostpointercapture=()=>drag=null;
  const observer=new ResizeObserver(redraw);
  observer.observe(host);
  return {select,draw,available:stage.available,reset,rotate,
    mode(isFlat){flat=isFlat||!stage.available;host.classList.toggle('is-flat',flat);stage.canvas.hidden=flat},
    dispose(){observer.disconnect();stage.dispose()}};
};
