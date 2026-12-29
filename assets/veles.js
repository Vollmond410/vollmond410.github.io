(() => {
  'use strict';
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const fixed = v => v.toFixed(2).replace('.', ',');
  const met = v => fixed(v) + ' м';
  const cases = new Intl.PluralRules('ru');
  const count = v => v.toLocaleString('ru-RU')+' '+({one:'точка',few:'точки'}[cases.select(v)] || 'точек');
  const facility = [8, 6, 4.3], gate = [3.2, 2.6];
  const vehicles = { pickup: [2.05, 1.95], van: [2.25, 2.85] };

  // Все размеры в метрах. Одна и та же учебная геометрия для вида, скана и среза.
  function warehouse() {
    const surfaces = [], samples = [];
    let seed = 1342;
    const jitter = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - .5) * .68;
    function panel(layer, paint, a, b, c, d, step = .105) {
      surfaces.push({ layer, paint, vertices: d ? [a,b,c,d] : [a,b,c] });
      if (!step) return;
      const edge = (v, w) => Math.ceil(Math.hypot(...v.map((q,i) => q - w[i])) / step);
      const n = edge(a,b), m = edge(a,d || c);
      for (let j = 0; j <= m; ++j) {
        const v = (j + (j && j < m ? jitter() : 0)) / m;
        const cols = d ? n : Math.ceil(n * (1 - v));
        for (let i = 0; i <= cols; ++i) {
          const u = cols ? (i + (i && i < cols ? jitter() : 0)) / cols : 0;
          samples.push(a.map((x,k) =>
            (x + (b[k]-x)*u)*(1-v) + ((d || c)[k] + (d ? (c[k]-d[k])*u : 0))*v));
        }
      }
    }
    const front = (y,x,X,z,Z,col,step) => panel(y ? 'back':'entry',col,[x,y,z],[X,y,z],[X,y,Z],[x,y,Z],step);
    const side = (x,y,Y,z,Z,col,step) => panel(x ? 'east':'west',col,[x,y,z],[x,Y,z],[x,Y,Z],[x,y,Z],step);
    const [width,depth,top] = facility;
    const edge = 3.5, mid = width/2, L = mid-gate[0]/2, R = mid+gate[0]/2;
    panel('pad','#394652',[0,0,0],[width,0,0],[width,depth,0],[0,depth,0],.14);
    for (const x of [L,R]) panel('pad','#ce994e',[x,0,0],[x+.06,0,0],[x+.06,depth,0],[x,depth,0],0);
    for (const y of [0,depth]) {
      const wall = y ? 'back':'entry';
      front(y,0,L,0,edge,'#75838b');
      front(y,R,width,0,edge,'#75838b');
      front(y,L,R,y ? 0 : gate[1],edge,'#65757e');
      panel(wall,'#697b86',[0,y,edge],[width,y,edge],[mid,y,top]);
      for (let x = .2; x < width; x += .2) {
        front(y,x,x+.024,y || x < L || x > R ? 0 : gate[1],edge,'#4e606a',0);
      }
      for (const [a,b] of [[0,L],[R,width]]) {
        front(y,a,b,0,.26,'#41494f',0);
        front(y,a,b,2.1,2.42,'#9b5039',0);
      }
      for (const x of [mid-.48,mid+.12]) front(y,x,x+.36,3.2,3.43,'#192e39',0);
    }
    for (const x of [L-.18,R]) {
      front(0,x,x+.18,0,gate[1],'#252e35',0);
      for (let i=0; i<7; ++i) {
        const z = i * .38;
        panel('entry','#e4ac46',[x,0,z],[x+.18,0,z+.1],[x+.18,0,z+.24],[x,0,z+.14],0);
      }
    }
    front(0,L-.18,R+.18,gate[1],gate[1]+.28,'#242f39',0);
    front(0,mid-.55,mid+.55,2.69,2.79,'#ffe4b2',0);
    for (const x of [0,width]) {
      side(x,0,depth,0,edge,'#505f6c');
      for (let y=.2; y<depth; y+=.2) side(x,y,y+.03,0,edge,'#394753',0);
      side(x,0,depth,0,.26,'#343c42',0);
      side(x,0,depth,2.1,2.42,'#743d31',0);
      for (let y=.5; y<depth; y+=2) {
        side(x,y,y+1.15,2.5,3.18,'#232f38',0);
        for (let i=0;i<3;i++) side(x,y+.04+i*.37,y+.37+i*.37,2.56,3.12,'#8baebb',0);
      }
    }
    for (const x of [.5,6.6]) {
      for (const y of [1,2.8,4.6]) {
        const z = 1.2 + .75 * (y > 2);
        panel('store','#79644c',[x,y,0],[x+.9,y,0],[x+.9,y,z],[x,y,z],.13);
        panel('store','#514536',[x+.9,y,0],[x+.9,y+1,0],[x+.9,y+1,z],[x+.9,y,z],.13);
        panel('store','#998564',[x,y,z],[x+.9,y,z],[x+.9,y+1,z],[x,y+1,z],.13);
      }
    }
    for (const x of [0,width]) {
      panel('roof',x ? '#6d7f89':'#8c9ca3',[x,0,edge],[mid,0,top],[mid,depth,top],[x,depth,edge]);
      for(let y=.12;y<depth;y+=.31) {
        panel('roof','#475b68',[x,y,edge],[mid,y,top],[mid,y+.035,top],[x,y+.035,edge],0);
      }
    }
    return { surfaces, samples };
  }

  function path(ctx, vertices, fill, stroke, weight=1) {
    ctx.beginPath();
    for (const [x,y] of vertices) ctx.lineTo(x,y);
    if (fill) { ctx.closePath(); ctx.fillStyle=fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=weight; ctx.stroke(); }
  }

  function fitCanvas(canvas, ctx) {
    const { width:w, height:h } = canvas.getBoundingClientRect();
    const scale = window.vmQuality?.resolution(canvas,2)??Math.min(2, window.devicePixelRatio || 1);
    const W=Math.round(w*scale), H=Math.round(h*scale);
    if (canvas.width!==W || canvas.height!==H) { canvas.width=W; canvas.height=H; }
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,w,h);
    return {w,h};
  }

  function mountSection(host) {
    const root = document.createElement('div');
    root.className='veles';
    root.innerHTML=[
      '<div class="vl-head"><button type="button" data-v="scan">Сканировать</button>',
      '<button type="button" data-v="solid">Модель</button><button type="button" data-v="cloud">Облако</button></div>',
      '<div class="vl-views"><section class="vl-view">',
      '<div class="vl-label"><span>Велес</span><span data-v="total"></span></div>',
      '<canvas tabindex="0" data-v="view" aria-label="Гараж. Вращайте перетаскиванием или стрелками влево и вправо"></canvas>',
      '<div class="vl-turn"><button type="button" data-v="left" aria-label="Повернуть влево">←</button>',
      '<button type="button" data-v="front" title="Вид спереди">Фасад</button>',
      '<button type="button" data-v="right" aria-label="Повернуть вправо">→</button></div></section>',
      '<section class="vl-section"><div class="vl-label"><span data-v="plane"></span><span data-v="hits"></span></div>',
      '<canvas tabindex="0" data-v="profile" aria-label="Профиль высот. Выберите две точки для замера мышью или стрелками и Enter"></canvas>',
      '<div class="vl-measure"><span data-v="length" role="status"></span>',
      '<button type="button" data-v="clear" aria-label="Сбросить замер" hidden>Сброс</button></div></section></div>',
      '<div class="vl-tools"><div class="vl-axis" role="group" aria-label="Ось среза">',
      '<button type="button" data-v="x" aria-label="Срез по X">X</button>',
      '<button type="button" data-v="y" aria-label="Срез по Y">Y</button></div>',
      '<label>Срез <output data-v="position"></output><input type="range" min="0" max="6" step=".05" value="0" aria-label="Положение среза в метрах" data-v="pos"></label>',
      '<label>Полоса <output data-v="width"></output><input type="range" min=".2" max="2" step=".05" value=".25" aria-label="Ширина полосы в метрах" data-v="band"></label></div>',
      '<div class="vl-gate"><button type="button" data-v="gate">Проём</button>',
      '<button type="button" data-v="pickup">Пикап</button><button type="button" data-v="van">Фургон</button></div>',
      '<div class="vl-result" role="status"></div>'
    ].join('');
    host.replaceChildren(root);
    const el = key => root.querySelector('[data-v="'+key+'"]');
    const view=el('view'), profile=el('profile'), pos=el('pos'), band=el('band');
    const ctx=view.getContext('2d'), plot=profile.getContext('2d');
    if (!ctx || !plot) {
      root.textContent='Для просмотра скана нужен Canvas 2D. В учебной модели через проём 3,20 × 2,60 м проходит пикап высотой 1,95 м. Фургон выше проёма на 0,25 м.';
      return () => root.remove();
    }
    const { surfaces,samples }=warehouse();
    const result=root.querySelector('.vl-result');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const life=new AbortController();
    const on=(node,event,handler) => node.addEventListener(event,handler,{signal:life.signal});
    const toggle=(key,active) => el(key).setAttribute('aria-pressed',String(active));
    let axis=1, angle=32, mode='cloud', car='', sliced=[], marks=[], cursor=null;
    let drag=null, diagram=null, progress=1, started=0, frame=0, gone=false;
    let sceneDirty=true, profileDirty=true;

    function selectBand() {
      const center=pos.valueAsNumber, radius=band.valueAsNumber/2;
      sliced=samples.filter(p => Math.abs(p[axis]-center) <= radius + 1e-8);
      marks=[]; cursor=null;
      el('plane').textContent='Профиль '+(axis ? 'XZ' : 'YZ');
      el('hits').textContent=count(sliced.length);
      el('position').value=met(center);
      el('width').value=met(2*radius);
      pos.setAttribute('aria-valuetext',met(center));
      band.setAttribute('aria-valuetext',met(2*radius));
      toggle('x',axis===0); toggle('y',axis===1);
      const atGate=axis===1 && center===0;
      if (!atGate) car='';
      toggle('gate',atGate && !car);
      for (const key of Object.keys(vehicles)) toggle(key,car===key);
      result.classList.remove('vl-tall');
      if (car) {
        const [w,h]=vehicles[car], clearance=gate[1]-h;
        result.classList.toggle('vl-tall',clearance<0);
        const margin=((gate[0]-w)*50).toFixed(1).replace('.', ',');
        result.textContent=(clearance<0?'Не проходит':'Проходит')+' · '+fixed(w)+' × '+met(h)+
          (clearance<0?' · выше на ':' · запас сверху ')+met(Math.abs(clearance))+' · по бокам по '+margin+' см';
      } else {
        result.textContent=atGate?'Проём 3,20 × 2,60 м · Выберите машину для проверки.':'Выберите «Проём», чтобы вернуть срез к воротам.';
      }
      updateMeasure();
      queue();
    }

    function updateMeasure() {
      const n=marks.length;
      el('clear').hidden=!n;
      el('length').textContent=!n ? 'Замер · укажите две точки' : n===1 ? 'Укажите вторую точку' :
        'Длина '+met(Math.hypot(marks[1][0]-marks[0][0],marks[1][1]-marks[0][1]));
    }

    function drawScene(accent) {
      const {w,h}=fitCanvas(view,ctx);
      if(!w || !h) return;
      const a=angle*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
      const up=.38, zScale=.925;
      const scale=Math.min((w-18)/10.25,(h-12)/8);
      const project=([x,y,z]) => [w/2+((x-4)*c+(y-3)*s)*scale,
        h/2+(((x-4)*s-(y-3)*c)*up-(z-1.95)*zScale)*scale];
      for(let i=-8; i<=14; i++) {
        for(const line of [[[i,-10,0],[i,16,0]],[[-10,i,0],[18,i,0]]]) {
          path(ctx,line.map(project),null,'#80a3af26',.8);
        }
      }
      const seam=progress*w;
      if (mode!=='cloud') {
        ctx.save();
        if (mode==='scan') { ctx.beginPath(); ctx.rect(seam,0,w-seam,h); ctx.clip(); }
        const order=['pad',c>=0?'back':'entry',s>=0?'west':'east','store',
          s>=0?'east':'west',c>=0?'entry':'back','roof'];
        for(const layer of order) for(const face of surfaces) {
          if(face.layer===layer) path(ctx,face.vertices.map(project),face.paint,'#121e283f',.55);
        }
        ctx.restore();
      }
      const center=pos.valueAsNumber, radius=band.valueAsNumber/2;
      const plane = u => {
        const corner=(v,z)=>axis?[v,u,z]:[u,v,z];
        const max=facility[1-axis];
        return [corner(0,0),corner(max,0),corner(max,4.5),corner(0,4.5)].map(project);
      };
      ctx.save();
      ctx.globalAlpha=.12;
      path(ctx,plane(center),accent);
      ctx.globalAlpha=.55;
      for(const edge of [Math.max(0,center-radius),Math.min(facility[axis],center+radius)]) {
        const corners=plane(edge);
        path(ctx,[...corners,corners[0]],null,accent,1);
      }
      ctx.restore();
      if(mode!=='solid') {
        const dot=Math.max(1.05,scale*.042);
        const colors=['#527389','#67899b','#7296a5','#89adbb','#a3c7d2','#bee5e8'];
        ctx.save();
        if(mode==='scan') { ctx.beginPath(); ctx.rect(0,0,seam,h); ctx.clip(); }
        ctx.globalAlpha=.78;
        for(const p of samples) {
          const [x,y]=project(p);
          ctx.fillStyle=colors[Math.floor(p[2]/.8)];
          ctx.fillRect(x,y,dot,dot);
        }
        ctx.fillStyle=accent;
        ctx.globalAlpha=.96;
        for(const p of sliced) {
          const [x,y]=project(p);
          ctx.fillRect(x,y,dot*1.25,dot*1.25);
        }
        ctx.restore();
      }
      if(mode==='scan') {
        ctx.save(); ctx.shadowBlur=12; ctx.shadowColor=accent;
        path(ctx,[[seam,0],[seam,h]],null,accent,2);
        ctx.restore();
      }
      el('total').textContent=mode==='scan'?'Скан '+Math.floor(progress*100)+'%' :
        mode==='solid'?'Модель · '+angle+'°':count(samples.length);
    }

    function drawCar(at,accent) {
      const [width,height]=vehicles[car], van=car==='van';
      const tint=height>gate[1]?'#ff785f':'#9ee3bd';
      const p=(u,v)=>at(4+u*width/2,height*v);
      const poly=(vertices,fill,stroke) => path(plot,vertices.map(([x,z])=>p(x,z)),fill,stroke);
      const rect=(l,b,r,t,fill)=>poly([[l,b],[r,b],[r,t],[l,t]],fill);
      for(const side of [-1,1]) {
        rect(side*.65,0,side*.94,.22,tint);
        rect(side*.68,.02,side*.91,.2,'#17232d');
        rect(side*.73,.52,side,.63,tint);
      }
      const top=van ? .87 : .65;
      poly([[-.95,.13],[-.96,.5],[-top,.965],[-.57,1],[.57,1],[top,.965],[.96,.5],[.95,.13]],'#263a43',tint);
      poly([[-.81,.58],[-top*.9,.88],[top*.9,.88],[.81,.58]],'#10191e','#98b5bf');
      rect(-.47,.25,.47,.42,'#0c1419');
      rect(-.91,.31,-.57,.41,'#f9e3ac');
      rect(.57,.31,.91,.41,'#f9e3ac');
      rect(-.91,.18,.91,.23,'#8ba0a7');
      rect(-.18,.16,.18,.24,'#edf2e8');
      if(van) rect(-top,.916,top,1,'#ff785f');
      const left=(facility[0]-gate[0])/2, right=left+gate[0];
      path(plot,[at(left,0),at(left,gate[1]),at(right,gate[1]),at(right,0)],null,accent,1.3);
    }

    function drawProfile(accent) {
      const {w,h}=fitCanvas(profile,plot);
      if(!w || !h) return;
      const span=facility[1-axis], scale=Math.min((w-43)/span,(h-40)/4.5);
      const ox=(w+12-span*scale)/2, oy=(h-14+4.5*scale)/2;
      const at=(u,z)=>[ox+u*scale,oy-z*scale];
      diagram={ox,oy,scale,span};
      plot.font='14px Terminus, monospace';
      plot.fillStyle='#a1b5bf'; plot.textAlign='right';
      for(let z=0;z<=4;z++) {
        path(plot,[at(0,z),at(span,z)],null,'#33404a');
        plot.fillText(z===4?'4 м':String(z),ox-5,oy-z*scale+4);
      }
      plot.textAlign='center';
      for(let i=0;i<=span;i++) {
        path(plot,[at(i,0),at(i,4.5)],null,'#28363e');
        if(!(i%2)) plot.fillText(i===span?span+' м':String(i),ox+i*scale,oy+17);
      }
      const side=1-axis;
      plot.fillStyle='#617d8b';
      plot.globalAlpha=.22;
      for(const p of samples) plot.fillRect(ox+p[side]*scale,oy-p[2]*scale,1,1);
      plot.globalAlpha=.95;
      plot.fillStyle=accent;
      const d=clamp(scale*.052,1.35,2.4);
      for(const p of sliced) plot.fillRect(ox+p[side]*scale-d/2,oy-p[2]*scale-d/2,d,d);
      plot.globalAlpha=1;
      if(car) drawCar(at,accent);
      const display=marks.map(p=>at(...p));
      if(cursor) {
        const [x,y]=at(...point(...cursor));
        plot.setLineDash([3,3]);
        path(plot,[[ox,y],[ox+span*scale,y]],null,'#e1f4ff99');
        path(plot,[[x,oy],[x,oy-4.5*scale]],null,'#e1f4ff99');
        plot.setLineDash([]);
        if(marks.length<=1) display.push([x,y]);
      }
      if(display.length===2) {
        path(plot,display,null,'#081114',4);
        path(plot,display,null,'#ffffff',1.5);
      }
      for(const [x,y] of display) {
        plot.fillStyle='#091315'; plot.strokeStyle='#ffffff'; plot.lineWidth=1.5;
        plot.beginPath(); plot.arc(x,y,4,0,2*Math.PI); plot.fill(); plot.stroke();
      }
    }

    const allowFrame=window.vmQuality?.gate(view,false)??(()=>true);
    function draw(now) {
      frame=0;
      if(gone || !root.isConnected) return;
      if(!allowFrame(now)){queue();return}
      if(mode==='scan') {
        const paused=document.documentElement.classList.contains('paused');
        progress=(paused || reduced.matches) ? 1 : clamp((now-started)/1700,0,1);
        if(progress===1) setMode('cloud');
      }
      const accent=getComputedStyle(el('plane')).color;
      if(sceneDirty) drawScene(accent);
      if(profileDirty) drawProfile(accent);
      sceneDirty=profileDirty=false;
      if(mode==='scan') queue('view');
    }
    function queue(target) {
      if(target!=='profile') sceneDirty=true;
      if(target!=='view') profileDirty=true;
      if(!gone && !frame) frame=requestAnimationFrame(draw);
    }
    function setMode(value) {
      mode=value;
      if(mode==='scan') started=performance.now();
      for(const key of ['scan','solid','cloud']) toggle(key,key===mode);
      queue('view');
    }
    function section(key,value=facility[key]/2) {
      axis=key; pos.max=facility[key]; pos.value=value;
      selectBand();
    }
    function turn(value) { angle=(Math.round(value)%360+360)%360; queue('view'); }
    function point(u,z) {
      let best=Infinity, hit=null;
      for(const p of sliced) {
        const d=(p[1-axis]-u)**2+(p[2]-z)**2;
        if(d<best) { best=d; hit=[p[1-axis],p[2]]; }
      }
      return hit;
    }
    function measure(hit) {
      if(!hit) return;
      if(marks.length===2) marks=[];
      if(marks.length && Math.hypot(marks[0][0]-hit[0],marks[0][1]-hit[1])<.005) {
        el('length').textContent='Выберите другую точку';
        return;
      }
      marks.push(hit); updateMeasure(); queue('profile');
    }

    for(const key of ['scan','solid','cloud']) on(el(key),'click',()=>setMode(key));
    for(const key of ['gate','pickup','van']) on(el(key),'click',()=>{
      car=key==='gate' || car===key?'':key;
      band.value=.25;
      section(1,0); turn(32); setMode('cloud');
    });
    on(el('x'),'click',()=>section(0));
    on(el('y'),'click',()=>section(1));
    on(pos,'input',selectBand);
    on(band,'input',selectBand);
    on(el('left'),'click',()=>turn(angle-15));
    on(el('right'),'click',()=>turn(angle+15));
    on(el('front'),'click',()=>turn(0));
    on(el('clear'),'click',()=>{ marks=[]; cursor=null; updateMeasure(); queue('profile'); });
    on(view,'pointerdown',e=>{
      if(!e.isPrimary || e.button!==0) return;
      drag={x:e.clientX,angle}; view.setPointerCapture(e.pointerId);
    });
    on(view,'pointermove',e=>{
      if(drag && view.hasPointerCapture(e.pointerId)) turn(drag.angle-270*(e.clientX-drag.x)/view.clientWidth);
    });
    on(view,'lostpointercapture',()=>{drag=null;});
    on(view,'keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.stopPropagation(); e.preventDefault(); turn(angle+(e.key==='ArrowRight'?10:-10));
    });
    function pointer(e) {
      const rect=profile.getBoundingClientRect(), {ox,oy,scale}=diagram;
      return [(e.clientX-rect.left-ox)/scale,(oy-e.clientY+rect.top)/scale];
    }
    on(profile,'pointermove',e=>{
      if(!diagram || e.pointerType==='touch') return;
      cursor=pointer(e); queue('profile');
    });
    on(profile,'pointerleave',()=>{cursor=null; queue('profile');});
    on(profile,'click',e=>{
      if(!diagram) return;
      cursor=null;
      measure(point(...pointer(e)));
    });
    on(profile,'keydown',e=>{
      if(!diagram || !['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Enter',' '].includes(e.key)) return;
      e.stopPropagation(); e.preventDefault();
      if(!cursor) cursor=[diagram.span/2,axis===1 && pos.valueAsNumber===0 ? gate[1] : 0];
      if(e.key==='Enter'||e.key===' ') measure(point(...cursor));
      else {
        const step=e.shiftKey ? .5 : .1;
        cursor[0]=clamp(cursor[0]+step*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),0,diagram.span);
        cursor[1]=clamp(cursor[1]+step*((e.key==='ArrowUp')-(e.key==='ArrowDown')),0,4.3);
      }
      queue('profile');
    });
    on(profile,'blur',()=>{cursor=null; queue('profile');});
    const observer=typeof ResizeObserver==='function' ? new ResizeObserver(queue) : null;
    on(window,'vm-quality',queue);
    if(observer) { observer.observe(view); observer.observe(profile); }
    else on(window,'resize',queue);
    document.fonts?.ready.then(queue);
    selectBand(); setMode('cloud');
    return ()=>{
      gone=true; life.abort(); observer?.disconnect();
      cancelAnimationFrame(frame); root.remove();
    };
  }

  // Учебный портовый район. Облако генерируется на устройстве из размеров
  // зданий и рельефа и не содержит карты, координат или меток сервера.
  function makeDistrict(){
    const cloud=[],faces=[];
    function face(layer,color,...points){
      const mean=i=>points.reduce((s,p)=>s+p[i],0)/points.length;
      faces.push({layer,color,points,x:mean(0),y:mean(1),z:mean(2)});
    }
    let seed=127;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const add=(x,y,z,layer,tone=1)=>cloud.push({x,y,z,layer,tone});
    const river=y=>65+Math.cos(y*.057)*7;
    const roadAt=(x,y)=>Math.abs(x+13)<5||Math.abs(y+13)<5||Math.abs(y-38)<4;
    const waterAt=(x,y)=>x>river(y)&&x<91&&!(roadAt(x,y)&&y<0);
    function height(x,y){
      if(waterAt(x,y))return -1;
      if(roadAt(x,y))return .01;
      const hill=Math.max(0,Math.abs(y)-44)*.17+Math.max(0,Math.abs(x)-80)*.14;
      return Math.max(0,hill*(1+.4*Math.sin(x*.17)+.25*Math.cos(y*.14)));
    }
    // У плиток модели и проб облака одна функция высоты и границы дорог.
    const vertex=(x,y)=>[x,y,height(x,y)];
    for(let y=-87;y<96;y+=4)for(let x=-123;x<123;x+=4){
      const a=vertex(x,y),b=vertex(x+4,y),c=vertex(x+4,y+4),d=vertex(x,y+4);
      const light=clamp(35+(a[2]-c[2])*4+Math.sin(x*.17+y*.26)*1.5+Math.cos(y*.11)*2,23,54);
      const color=waterAt(x+2,y+2)?'#366377':roadAt(x+2,y+2)?'#464d51':'hsl(72 14% '+light+'%)';
      face('terrain',color,a,b,c,d);
    }
    // Поверхность дороги, грунта и северного склона.
    for(let i=0;i<38000;i++){
      const x=random()*246-123,y=random()*183-87;
      const road=roadAt(x,y);
      if(waterAt(x,y)){
        if(random()<.2)add(x,y,-1,'terrain',.3);
        continue;
      }
      const z=height(x,y)+(road?0:random()*.2);
      add(x,y,z,'terrain',road?.83:.35+random()*.3);
    }
    function line(a,b,n,shade=1,layer='yard'){
      if(layer==='terrain'||layer==='machine')face(layer,layer==='terrain'?'#d7cba0':'#e5a545',a,b);
      for(let i=0;i<n;i++){
        const f=i/n;add(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f,layer,shade);
      }
    }
    for(const delta of [-4,4]){
      line([-120,-13+delta,.35],[120,-13+delta,.35],520,.94,'terrain');
      line([-13+delta,-90,.35],[-13+delta,93,.35],364,.94,'terrain');
      line([-120,38+delta,.35],[58,38+delta,.35],398,.94,'terrain');
    }
    for(let i=-120;i<120;i+=7)line([i,-13,.5],[i+3,-13,.5],8,1,'terrain');
    function block(x,y,w,d,h,roof=0,layer='yard',paint){
      const l=x-w/2,r=x+w/2,f=y-d/2,b=y+d/2;
      const top=paint||(layer==='goods'?'#ae6341':'#647780');
      const shadow=2+h*.26;
      face(layer,'#12222673',[l,f,0],[r,f,0],[r+shadow,f+shadow,0],[r+shadow,b+shadow,0],[l+shadow,b+shadow,0],[l,b,0]);
      for(const edge of [l,r]){
        face(layer,edge===l?'#828383':'#776e62',[edge,f,0],[edge,b,0],[edge,b,h],[edge,f,h]);
        face(layer,edge===l?top:paint||'#41565d',[edge,f,h],[edge,b,h],[x,b,h+roof],[x,f,h+roof]);
      }
      for(const edge of [f,b])face(layer,paint||'#c8b391',[l,edge,0],[r,edge,0],[r,edge,h],[x,edge,h+roof],[l,edge,h]);
      if(layer==='yard'){
        for(const edge of [f,b]){
          const sign=edge===f?-1:1;
          for(let offset=l+1;offset<r-2;offset+=3){
            const v=edge+sign*.03;
            face(layer,'#394d59',[offset,v,h*.54],[offset+1.6,v,h*.54],[offset+1.6,v,h*.76],[offset,v,h*.76]);
          }
          const v=edge+sign*.04;
          face(layer,'#544e42',[x-1.6,v,0],[x+1.6,v,0],[x+1.6,v,2.7],[x-1.6,v,2.7]);
        }
      }
      const point=(u,v,z,t)=>add(x+u*w,y+v*d,z,layer,t);
      for(let i=0;i<(w*d+2*(w+d)*h)*2.8;i++){
        const u=random()-.5,v=random()-.5;
        if(i<w*d*2.8)point(u,v,h+roof*(1-2*Math.abs(u)),u<0?.85:.57);
        else if(random()<w/(w+d))point(u,random()<.5?-.5:.5,random()*h,.77);
        else point(random()<.5?-.5:.5,v,random()*h,.54);
      }
      for(const q of [-1,1]){
        for(const s of [-1,1])line([x+q*w/2,y+s*d/2,0],[x+q*w/2,y+s*d/2,h],h*6,1,layer);
        line([x+q*w/2,y-d/2,h],[x+q*w/2,y+d/2,h],d*5,1,layer);
        line([x+q*w/2,y-d/2,h],[x,y-d/2,h+roof],w*3,1,layer);
      }
      line([x,y-d/2,h+roof],[x,y+d/2,h+roof],d*4,1,layer);
    }
    for(const args of [[-60,4,21,14,9,2],[-38,5,15,12,6,2],[-52,22,32,12,13,1],
      [-30,22,8,7,5,1],[-28,-32,8,6,3.5,.8],[-46,-33,17,10,5,2],[-59,-31,5,5,4],
      [12,16,19,25,11,3],[35,14,17,21,8,2],[13,-34,23,14,7,2],[35,-43,12,14,11,1],
      [48,10,4,18,4],[101,-30,10,19,5],[105,9,9,22,12]])block(...args);
    for(let i=0;i<12;i++)block(36+7*(i%3),-23-3*Math.floor(i/3),6,2.4,2.6*(1+i%2),0,'goods');
    for(let i=0;i<4;i++){
      const x=-64+i*9;
      const h=i%2?24:29;
      const rim=(a,z)=>[x+(2-z*.028)*Math.cos(a),30+(2-z*.028)*Math.sin(a),z];
      for(let j=0;j<10;j++){
        const a=Math.PI*j/5,b=Math.PI*(j+1)/5;
        face('yard',j>5?'#ae7056':'#744e44',rim(a,0),rim(b,0),rim(b,h),rim(a,h));
      }
      for(let n=0;n<1250;n++){
        const a=random()*Math.PI*2,z=random()*(i%2?24:29),r=2-z*.028;
        add(x+r*Math.cos(a),30+r*Math.sin(a),z,'yard',Math.cos(a)>.5?.65:1);
      }
    }
    const steel=(a,b,n)=>line(a,b,n,1,'machine');
    for(const x of [51,54])for(const y of [19,22]){
      steel([x,y,0],[x,y,18],100);steel([x,y,18],[52.5,20,24],40);
      for(let j=0;j<4;j++)steel([x,y,j*4],[105-x,41-y,j*4+4],55);
    }
    for(const y of [19,22]){
      for(const z of [16,18])steel([42,y,z],[78,y,z],240);
      for(let x=42;x<78;x+=3)steel([x,y,16],[x+3,y,18],18);
      steel([52.5,y,24],[72,y,18],92);steel([72,y,18],[72,y,5],74);
    }
    for(const [x,y] of [[-39,-7],[-24,9],[9,-4],[43,-6],[53,-36]]){
      block(x,y,5,2.4,1.9,0,'machine','#a45835');
      block(x+3.4,y,1.8,2.4,2.45,0,'machine','#dbac55');
    }
    for(let i=0;i<76;i++){
      const x=-88+random()*148,y=(i%2?1:-1)*(46+random()*21);
      if(roadAt(x,y)||(x>27&&x<43&&y>-53&&y<0))continue;
      const base=height(x,y),h=5+random()*7,r=h*.25;
      face('trees','#10251a88',[x-r,y,base],[x+r,y,base],[x+h*.4,y+h*.34,base]);
      face('trees','#6f5040',[x,y,base],[x,y,base+h*.28]);
      const edge=a=>[x+Math.cos(a)*r,y+Math.sin(a)*r,base+h*.14];
      for(let j=0;j<6;j++)face('trees',j>3?'#3f684f':'#244c40',
        edge(j*Math.PI/3),edge((j+1)*Math.PI/3),[x,y,base+h]);
      for(let j=0;j<145;j++){
        const f=random(),a=random()*Math.PI*2;
        add(x+Math.cos(a)*r*(1-f),y+Math.sin(a)*r*(1-f),base+h*(.14+.86*f),'trees',.4+random()*.55);
      }
    }
    // Равномерная выборка для изменения детализации во время панорамирования.
    for(let i=cloud.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));[cloud[i],cloud[j]]=[cloud[j],cloud[i]];
    }
    return {cloud,faces};
  }

  const palettes={
    'Классика':['#71acf5','#82d2e7','#d2efe5','#efca86','#ffa55f'],
    'Лёд':['#5576be','#669edc','#7ed1ef','#b6edf7','#f1fdff'],
    'Жар':['#754f96','#b2649c','#e58476','#fbb75f','#fff2a1'],
    'Рельеф':['#498f87','#76b38a','#b6c980','#d3a97b','#ede4cf']
  };
  const themes=[
    ['Babylon','#ffbb63','#121615'],['Полевой терминал','#bee28f','#0f2015'],
    ['Тихий режим','#b6cadd','#10151e'],['Архив','#473b2c','#d5cba9'],
    ['Промышленный терминал','#ff8465','#261813'],['Ретро-ОС','#68ffae','#002f23'],
    ['Фокус','#ede9ee','#121112']
  ];
  const glyphs={
    back:'M20 12H4m7-7-7 7 7 7',settings:'M4 5h16M4 12h16M4 19h16M8 3v4m8 3v4m-6 3v4',
    screen:'M4 3h7v12H4zM10 15h11v6H10zm11-4a8 8 0 0 0-7-8m4 5 3 3 2-4',
    north:'M12 2 4 22l8-5 8 5-8-20Zm0 2v13',travel:'M4 4l17 8-7 2-2 7z',
    view:'M12 2 2 7v10l10 5 10-5V7L12 2Zm0 20V12l10-5M2 7l10 5',
    layers:'M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
    places:'M12 22S4 14 4 9a8 8 0 0 1 16 0c0 5-8 13-8 13Zm3-13a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    route:'M8 5h8a4 4 0 1 1 0 8H8a3.5 3.5 0 0 0 0 7h8M8 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm12 15a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
    plus:'M4 12h16M12 4v16',minus:'M4 12h16',hide:'M5 5l14 14m0-14L5 19',show:'M3 5h18M3 12h18M3 19h18',
    locate:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 1v6m0 10v6M1 12h6m10 0h6M11 12h2',
    target:'M5 22V3h14l-3 5 3 5H5',profile:'M3 20V5m0 15h18M4 15l4-6 4 3 5-8 4 9M12 3v15',
    pins:'M8 4v8l-4 3h16l-4-3V4M6 4h12m-6 11v7'
  };
  const ico=(key,title)=>'<button type="button" class="vp-icon" title="'+title+'" aria-label="'+title+'" data-cmd="'+key+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+glyphs[key]+'"/></svg></button>';
  const btn=(key,title,pressed)=>'<button type="button" data-cmd="'+key+'"'+(pressed===undefined?'':' aria-pressed="'+pressed+'"')+'>'+title+'</button>';
  const row=(...parts)=>'<div class="vp-row">'+parts.join('')+'</div>';
  const themeOptions=themes.map(([theme],i)=>'<option value="'+i+'">'+theme+'</option>').join('');
  const defaultView=()=>({x:-6,y:1,yaw:-14,tilt:44,zoom:1});
  const meters=d=>Math.round(d)+' м';
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const number=new Intl.NumberFormat('ru-RU');
  const storageKey='vollmond.veles.preferences.v1';
  const categories={work:'Производство',supply:'Торговля',hazard:'Опасные районы',own:'Свои метки'};
  const sources={terrain:'Рельеф и дороги',yard:'Здания',goods:'Контейнеры',machine:'Техника',trees:'Растительность'};
  const newPlayer=()=>({x:-13,y:-13,z:1.6});

  window.mountVeles=(host,id,mediaTail)=>{
    const app=document.createElement('div');
    app.className='vp-device';
    const tools=[['north','Север'],['travel','В пути'],['view','Вид карты'],['layers','Слои карты'],['places','Места'],['route','Остановки маршрута'],['minus','Отдалить'],['plus','Приблизить'],['locate','Я здесь'],['target','К цели']];
    app.innerHTML='<div class="vp-case"><div class="vp-screen">'+
      '<header><time></time><b>ВЕЛЕС</b><span aria-hidden="true"><i></i><i></i><i></i><i></i><em></em></span></header>'+
      '<div class="vp-map"><canvas tabindex="0" aria-label="Облако точек порта. Стрелки перемещают карту, Shift со стрелками вращает её. Плюс и минус меняют масштаб."></canvas>'+
      '<div class="vp-top">'+ico('back','Назад к обзору')+ico('screen','Повернуть экран')+ico('settings','Точки')+ico('pins','Значки')+ico('profile','Разрез гаража')+'</div>'+
      ico('hide','Скрыть кнопки')+ico('show','Показать кнопки')+
      '<div class="vp-nav">'+tools.map(args=>ico(...args)).join('')+'</div>'+
      '<div class="vp-legend"></div><div class="vp-readout"></div><div class="vp-divider" hidden></div>'+
      '<div class="vp-scale"><span></span><i></i></div><button type="button" class="vp-count" data-cmd="settings"></button>'+
      '<section class="vp-pop" hidden><div class="vp-heading"><h4></h4>'+btn('close','Закрыть')+'</div><div class="vp-options"></div></section>'+
      '</div><div class="vp-section" hidden>'+btn('map','← Назад к карте')+'<div></div></div></div>'+
      '<span class="vp-stamp" aria-hidden="true">S A R C O F A G U S</span></div>'+
      '<div class="vp-compare">'+btn('scan','Скан')+btn('cloud','Облако',true)+btn('solid','3D',false)+btn('split','Сравнить',false)+
      '<input hidden type="range" min="0" max="100" value="50" aria-label="Граница между моделью и облаком"></div>'+
      '<div class="vp-under"><select aria-label="Тема интерфейса КПК">'+themeOptions+'</select>'+btn('view','Вид')+btn('places','Места')+btn('profile','Разрез')+'</div>';
    host.replaceChildren(app);
    const q=s=>app.querySelector(s),all=s=>[...app.querySelectorAll(s)];
    const map=q('.vp-map'),canvas=q('canvas'),ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx)return mountSection(host);
    const panel=q('.vp-pop'),content=q('.vp-options'),section=q('.vp-section'),readout=q('.vp-readout');
    const {cloud,faces}=makeDistrict();
    const places=[
      {x:-28,y:-32,z:4,title:'Гараж',group:'work'},
      {x:-52,y:22,z:14,title:'Котельная',group:'hazard'},
      {x:12,y:16,z:14,title:'Мастерская',group:'work'},
      {x:40,y:-26,z:5,title:'Снабжение',group:'supply'},
      {x:52,y:20,z:18,title:'Портовый кран',group:'work'},
      {x:-60,y:4,z:11,title:'Склад',group:'supply'},
      {x:101,y:-30,z:5,title:'Переправа',group:'hazard'}
    ];
    const prefs={theme:0,limit:75000,size:1.1,light:1,color:'Классика',labels:true,pins:1};
    try{
      const data=JSON.parse(localStorage.getItem(storageKey));
      if(data){
        for(const key of ['size','light','limit','pins'])if(Number.isFinite(data[key])){
          const limits={size:[.5,2],light:[.3,1.5],limit:[5000,100000],pins:[.65,1.4]};
          prefs[key]=clamp(data[key],...limits[key]);
        }
        if(Number.isInteger(data.theme)&&themes[data.theme])prefs.theme=data.theme;
        if(Object.hasOwn(palettes,data.color))prefs.color=data.color;
        if(typeof data.labels==='boolean')prefs.labels=data.labels;
      }
    }catch{}
    const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(prefs))}catch{}};
    const clock=()=>q('time').textContent=new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
    clock();const timer=setInterval(clock,30000);
    const applyTheme=()=>{
      const [,accent,bg]=themes[prefs.theme];
      app.style.setProperty('--vp-accent',accent);
      app.style.setProperty('--vp-bg',bg);
      app.style.setProperty('--vp-ink',prefs.theme===3?'#201c16':'#e0e5df');
      q('.vp-under select').value=prefs.theme;
      save();
    };
    applyTheme();
    const touchSound=new Audio('assets/audio/pda/tap.ogg');
    const buttonSound=new Audio('assets/audio/pda/clickbutton.ogg');
    function sound(hardware=false){
      if(document.hidden)return;
      const audio=hardware?buttonSound:touchSound;
      mediaTail?.stop();audio.volume=.28;audio.currentTime=0;
      audio.play().catch(()=>{});
    }
    const hidden=new Set(),favorites=new Set(),route=[];
    const state={...defaultView(),slice:false,z:3,radius:2,focus:false,byZ:false};
    let player=newPlayer(),chosen,target,active='',trip=false,follow=false,manualRotate=false;
    let overlay=[],toMap,scale=1,drag,frame,last=0,gone=false,disposeSection;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const divider=q('.vp-divider'),split=q('.vp-compare input');
    let display='cloud',scanTime=null,origin={...player},sliceZ=state.z,sliceR=35,lastDraw=0,fadeTimer,rebuild=false;
    const delay={terrain:0,yard:525,goods:525,machine:1040,trees:1470};
    const visible=o=>!hidden.has(o.group)&&(!state.byZ||Math.abs(o.z-sliceZ)<=sliceR);
    function showDisplay(mode){
      display=mode;scanTime=-Infinity;rebuild=false;
      split.hidden=divider.hidden=mode!=='split';
      for(const button of all('.vp-compare [aria-pressed]'))button.setAttribute('aria-pressed',String(button.dataset.cmd===mode));
      q('.vp-legend').hidden=q('.vp-count').hidden=mode==='solid';
      queue();
    }
    split.oninput=queue;
    function clipHeight(points,z,sign){
      if(!points.length)return points;
      const result=[];
      let a=points.at(-1),inside=sign*(a[2]-z)>=0;
      for(const b of points){
        const keep=sign*(b[2]-z)>=0;
        if(inside!==keep){
          const f=(z-a[2])/(b[2]-a[2]);
          result.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,z]);
        }
        if(keep)result.push(b);
        a=b;inside=keep;
      }
      return result;
    }
    function model(xy,w,h,depth,front=Infinity){
      const visibleFaces=[];
      for(const f of faces){
        if(hidden.has(f.layer)||(state.focus&&dist(f,state)>35))continue;
        if(front!==Infinity&&dist(f,origin)>front+8)continue;
        const [u,v]=xy(f.x,f.y,f.z),margin=scale*24;
        if(u<-margin||u>w+margin||v<-margin||v>h+margin)continue;
        const order=f.layer==='terrain'?(f.points.length===2?2:3):f.color.length===9?1:0;
        f.depth=depth(f)+order*1000;
        visibleFaces.push(f);
      }
      visibleFaces.sort((a,b)=>b.depth-a.depth);
      for(const f of visibleFaces){
        let vertices=f.points;
        if(sliceR<34){
          vertices=clipHeight(clipHeight(vertices,sliceZ-sliceR,1),sliceZ+sliceR,-1);
          if(vertices.length<2)continue;
        }
        const line=f.points.length===2,ground=f.layer==='terrain';
        if(front!==Infinity)ctx.globalAlpha=clamp((front-dist(f,origin)+8)/13,0,1);
        path(ctx,vertices.map(p=>xy(...p)),line?null:f.color,line||ground?f.color:'#151f254f',line?1.45:ground?1:.75);
      }
    }
    const fit=()=>Math.min(canvas.clientHeight/126,canvas.clientWidth/182);
    const center=o=>{state.x=o.x;state.y=o.y;follow=false};
    const zoom=factor=>state.zoom=clamp(state.zoom*factor,.48,5);
    function queue(){
      if(!gone&&!map.hidden&&!frame)frame=requestAnimationFrame(draw);
    }
    const allowFrame=window.vmQuality?.gate(canvas,false)??(()=>true);
    function draw(now){
      frame=0;if(gone||map.hidden)return;
      if(!allowFrame(now)){queue();return}
      const {w,h}=fitCanvas(canvas,ctx);
      if(!w||!h)return;
      scanTime??=now;
      if(reduce.matches)scanTime=-Infinity;
      const age=now-scanTime,scanning=age<2400;
      if(rebuild&&age>=4310)showDisplay('solid');
      const front=rebuild&&age>2070?(age-2070)*.112:-Infinity;
      const radius=state.slice?state.radius:35;
      const blend=reduce.matches?1:1-Math.exp(-Math.min(50,now-lastDraw)/92);
      lastDraw=now;
      sliceZ+=(state.z-sliceZ)*blend;sliceR+=(radius-sliceR)*blend;
      const slicing=Math.abs(state.z-sliceZ)>.015||Math.abs(radius-sliceR)>.015;
      if(!slicing){sliceZ=state.z;sliceR=radius}
      let moving=false;
      if(trip&&target){
        const d=dist(player,target),step=last?Math.min(1,(now-last)/1000*10/Math.max(.001,d)):0;
        player.x+=(target.x-player.x)*step;player.y+=(target.y-player.y)*step;
        if(dist(player,target)<.1){
          if(route[0]===target)route.shift();
          target=route[0];trip=!!target;
          q('[data-cmd=target]').disabled=!target;
          q('[data-cmd=travel]').setAttribute('aria-pressed',String(trip));
          if(active==='route')open('route');
        }
        moving=trip;
      }
      last=moving?now:0;
      if(follow){state.x=player.x;state.y=player.y}
      const yaw=state.yaw*Math.PI/180,tilt=state.tilt*Math.PI/180;
      const ca=Math.cos(yaw),sa=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
      scale=fit()*state.zoom;
      const xy=(x,y,z=0)=>[w/2+((x-state.x)*ca+(y-state.y)*sa)*scale,h/2-(((y-state.y)*ca-(x-state.x)*sa)*ct+z*st)*scale];
      toMap=(x,y)=>{
        const u=(x-w/2)/scale,v=(h/2-y)/(ct*scale);
        return {x:state.x+u*ca-v*sa,y:state.y+u*sa+v*ca,z:0};
      };
      const colors=palettes[prefs.color];
      ctx.fillStyle=prefs.theme===3?'#191714':themes[prefs.theme][2];ctx.fillRect(0,0,w,h);
      const cut=w*Number(split.value)/100;
      if(front>0){
        ctx.save();
        model(xy,w,h,p=>(p.y*ca-p.x*sa)*st-p.z*ct,front);
        ctx.restore();
      }else if(display!=='cloud'){
        ctx.save();
        if(display==='split'){
          ctx.beginPath();ctx.rect(0,0,cut,h);ctx.clip();
          divider.style.left=split.value+'%';
        }
        model(xy,w,h,p=>(p.y*ca-p.x*sa)*st-p.z*ct);
        ctx.restore();
      }
      const n=display==='solid'?0:Math.min(cloud.length,prefs.limit,drag||moving||slicing||scanning?22000:100000);
      const size=clamp(scale*.44,1.05,3.7)*prefs.size;
      const emitter=scanning?xy(origin.x,origin.y,(origin.z||0)+1.55):null;
      const hits=[];
      let count=0;
      for(let i=0;i<n;i++){
        const p=cloud[i];
        if(hidden.has(p.layer)||Math.abs(sliceZ-p.z)>sliceR||state.focus&&dist(p,state)>35)continue;
        const x=p.x-state.x,y=p.y-state.y;
        const u=w/2+(x*ca+y*sa)*scale,v=h/2-((y*ca-x*sa)*ct+p.z*st)*scale;
        if(u<0||u>w||v<0||v>h||display==='split'&&u<cut)continue;
        const travel=scanning?Math.hypot(p.x-origin.x,p.y-origin.y,p.z-(origin.z||0)-1.55)*3.1:0;
        const ageHere=scanning?age-delay[p.layer]-travel:Infinity;
        if(ageHere<0){
          // От сканера до точки идёт короткий световой импульс.
          if(i%11===0&&ageHere>=-75&&travel>0&&ageHere>=-travel){
            const fraction=1+ageHere/travel;
            ctx.globalAlpha=.77;ctx.fillStyle='#befff8';
            const ax=emitter[0]+(u-emitter[0])*fraction,ay=emitter[1]+(v-emitter[1])*fraction;
            ctx.fillRect(ax,ay,size*1.12,size*1.12);
            if(hits.length<16)hits.push([ax,ay]);
          }
          continue;
        }
        const high=state.slice?(p.z-sliceZ+sliceR)/(2*sliceR):p.z/23;
        const edge=front>0?dist(origin,p)-front:Infinity;
        if(edge< -7)continue;
        ctx.fillStyle=ageHere<80||Math.abs(edge)<3?'#d9fff4':colors[clamp(Math.round(high*4),0,4)];
        ctx.globalAlpha=Math.min(1,prefs.light*p.tone)*clamp(ageHere/90,0,1)*clamp((edge+7)/9,0,1);
        ctx.fillRect(u,v,size,size);count++;
      }
      ctx.globalAlpha=1;
      if(scanning){
        ctx.save();
        ctx.beginPath();ctx.strokeStyle='#89f5ec60';ctx.lineWidth=.85;
        for(const [u,v] of hits){ctx.moveTo(...emitter);ctx.lineTo(u,v)}
        ctx.stroke();
        const halo=ctx.createRadialGradient(...emitter,0,...emitter,23);
        halo.addColorStop(0,'#d7fffa');halo.addColorStop(1,'#43dfda00');
        ctx.fillStyle=halo;ctx.fillRect(emitter[0]-23,emitter[1]-23,46,46);
        ctx.restore();
        const [x,y]=xy(origin.x,origin.y);
        for(const start of new Set(Object.values(delay))){
          const ageRing=age-start;
          if(ageRing<0||ageRing>600)continue;
          const r=ageRing/3.1*scale;
          ctx.globalAlpha=1-ageRing/600;ctx.strokeStyle='#8ff5ee';
          ctx.beginPath();ctx.ellipse(x,y,r,r*ct,0,0,Math.PI*2);ctx.lineWidth=1.6;ctx.stroke();
        }
        ctx.globalAlpha=1;
      }
      const playerPoint=xy(player.x,player.y,player.z);
      const demoPath=age<4300&&!target&&!route.length&&!hidden.has(places[0].group);
      if(target||route.length||demoPath){
        ctx.globalAlpha=clamp((age-2110)/275,0,1)*(demoPath?clamp((4300-age)/450,0,1):1);
        const stops=demoPath?[places[0]]:target&&route[0]!==target?[target]:route;
        const coords=[playerPoint,...stops.map(o=>xy(o.x,o.y,o.z))];
        path(ctx,coords,null,'#0b111c',4);
        ctx.setLineDash([6,4]);path(ctx,coords,null,'#ffb65e',2);ctx.setLineDash([]);
      }
      ctx.font='15px Terminus, monospace';ctx.textBaseline='middle';
      ctx.globalAlpha=clamp((age-1920)/225,0,1);
      overlay=[];
      for(const o of new Set([...places,...route,target,chosen])){
        if(!o||(!visible(o)&&o!==target&&o!==chosen))continue;
        let [x,y]=xy(o.x,o.y,o.z);
        const isGoal=o===target;
        if(isGoal){x=clamp(x,16,w-16);y=clamp(y,54,h-46)}
        const color=isGoal?'#ffbf6a':({hazard:'#ff9076',work:'#9fe9ff',supply:'#bbeba0',own:'#d2baff'})[o.group];
        const radius=11*prefs.pins;
        const item=route.indexOf(o);
        ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fillStyle='#0c151df5';ctx.fill();
        ctx.lineWidth=isGoal||o===chosen?2.5:1.5;ctx.strokeStyle=color;ctx.stroke();
        ctx.textAlign='center';ctx.fillStyle=color;
        ctx.fillText(item>=0?String(item+1):o.group==='hazard'?'!':o.group==='supply'?'$':o.group==='own'?'•':o===places[0]?'Г':'+',x,y);
        const name=o.title,tw=ctx.measureText(name).width+8;
        if((prefs.labels&&w>440&&scale>2.65)||isGoal||o===chosen){
          const tx=clamp(x,tw/2,w-tw/2);
          ctx.fillStyle='#090d10de';ctx.fillRect(tx-tw/2,y+radius+2,tw,18);
          ctx.fillStyle=color;ctx.fillText(name,tx,y+radius+11);
        }
        if(ctx.globalAlpha>.5)overlay.push({x,y,o,radius:Math.max(15,radius+4)});
      }
      ctx.globalAlpha=1;
      const [x,y]=playerPoint;
      ctx.save();ctx.translate(x,y);ctx.rotate(yaw);
      path(ctx,[[0,-12],[9,9],[0,5],[-9,9]],'#fafbdf','#141617',2);ctx.restore();
      const direction=q('[data-cmd=north] svg');
      direction.style.transform='rotate('+state.yaw+'deg)';
      const scaleMeters=[1,2,5,10,20,50,100].filter(n=>n*scale<84).pop()||1;
      q('.vp-scale i').style.width=scaleMeters*scale+'px';
      q('.vp-scale span').textContent=meters(scaleMeters);
      q('.vp-count').textContent=number.format(count)+' точек';
      readout.hidden=!target&&!state.slice&&!state.focus;
      readout.textContent=target?(trip?'В пути · ':'GPS · ')+target.title+' · '+meters(dist(player,target)):
        state.slice?'Z '+state.z+' ± '+state.radius+' м':'Фокус · 35 м';
      if(scanning||demoPath){
        readout.hidden=false;
        readout.textContent=age<1920?'Скан · '+(age<525?'Рельеф':age<1040?'Здания':age<1470?'Техника':'Растительность'):
          age<2110?'Метки':demoPath?'Пример пути · Гараж':'Маршрут';
      }
      clearTimeout(fadeTimer);
      if(front>0){readout.hidden=false;readout.textContent='Построение 3D · '+Math.min(100,Math.round((age-2070)/22.4))+'%'}
      if(moving||scanning||rebuild||slicing||demoPath&&age>=3850)queue();
      else if(demoPath)fadeTimer=setTimeout(queue,3850-age);
    }

    const labels={settings:'Точки',view:'Вид карты',pins:'Значки',places:'Места',route:'Остановки маршрута',layers:'Слои карты'};
    const range=(key,title,min,max,step=1,units='')=>{
      const value=state[key]??prefs[key];
      return '<label class="vp-range">'+title+' <output>'+number.format(value)+units+'</output><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'" data-key="'+key+'" data-units="'+units+'" aria-label="'+title+'"></label>';
    };
    function sync(){
      q('[data-cmd=target]').disabled=!target;
      for(const button of all('[data-cmd]')){
        const key=button.dataset.cmd;
        if(labels[key]||key==='travel')button.setAttribute('aria-pressed',String(key==='travel'?trip:active===key));
      }
      const legend=q('.vp-legend');
      legend.innerHTML='<span>Z, м</span>'+palettes[prefs.color].map((c,i)=>{
        const z=state.slice?state.z-state.radius+i*state.radius/2:Math.round(23*i/4);
        return '<span><i style="background:'+c+'"></i>'+z+'</span>';
      }).reverse().join('');
      queue();
    }
    let placeFilter='all';
    const placeTabs={all:'Все',own:'Свои',star:'Избр.',hazard:'Зоны'};
    function filterRows(){
      const input=content.querySelector('.vp-search');
      if(!input)return;
      const text=input.value.trim().toLowerCase().replace(/ё/g,'е');
      let found=0;
      for(const row of content.querySelectorAll('.vp-results .vp-row')){
        const button=row.firstElementChild;
        const place=active==='places'?places[Number(button.dataset.cmd.split(':')[1])]:null;
        const match=!place||placeFilter==='all'||(placeFilter==='star'?favorites.has(place):place.group===placeFilter);
        row.hidden=!match||!button.textContent.toLowerCase().replace(/ё/g,'е').includes(text);
        if(!row.hidden)found++;
      }
      for(const group of content.querySelectorAll('.vp-results'))group.hidden=!group.querySelector('.vp-row:not([hidden])');
      const empty=content.querySelector('.vp-empty');
      empty.hidden=!!found;
      empty.textContent=text?'Совпадений нет':placeFilter==='star'?'Добавь место в избранное через его карточку.':'Своих меток пока нет.';
    }
    function open(key){
      const scroll=active===key?content.scrollTop:0;
      const query=active===key?content.querySelector('.vp-search')?.value:'';
      if(key==='places'&&active!==key)placeFilter='all';
      active=key;
      panel.hidden=!key;
      if(key!=='card')chosen=null;
      if(!key){sync();return}
      q('.vp-heading h4').textContent=key==='card'?chosen.title:labels[key];
      let html='';
      if(key==='view'){
        html=row(btn('tilt',state.tilt?'3D '+state.tilt+'°':'Сверху',!!state.tilt),btn('focus','Фокус',state.focus))+
          row(btn('left','−30°'),btn('right','+30°'),btn('rotate','Вращать',manualRotate))+
          range('tilt','Наклон',0,70,1,'°')+row(btn('slice','Срез Z',state.slice),btn('here','Высота игрока'))+
          range('z','Высота Z',-1,30,.1,' м')+range('radius','Толщина ±',1,12,1,' м')+row(btn('profile','Разрез гаража →'));
      }else if(key==='settings'){
        html=range('limit','Лимит точек',5000,100000)+
          '<label class="vp-limit">Точно <input type="number" inputmode="numeric" min="5000" max="100000" required value="'+prefs.limit+'" aria-label="Точное число точек"></label>'+
          row(...[10,50,100].map(v=>btn('limit:'+v,v+' тыс.')))+
          range('size','Размер',.5,2,.1,'×')+range('light','Яркость',.3,1.5,.1,'×')+
          '<h5>Цвет по высоте</h5><div class="vp-tiles">'+Object.keys(palettes).map(k=>btn('color:'+k,k,k===prefs.color)).join('')+'</div>';
      }else if(key==='pins'){
        html=range('pins','Размер значков',.65,1.4,.05,'×')+row(btn('labels','Названия мест',prefs.labels))+row(btn('layers','Выбрать слои'));
      }else if(key==='layers'){
        const group=(title,items)=>'<div class="vp-results"><h5>'+title+'</h5>'+Object.entries(items)
          .map(([id,label])=>row(btn('layer:'+id,label,!hidden.has(id)))).join('')+'</div>';
        html='<input type="search" class="vp-search" placeholder="Поиск слоя" aria-label="Поиск слоя">'+
          row(btn('byZ','Метки по Z',state.byZ),btn('all','Показать всё'))+
          group('Метки',categories)+group('Облака',sources)+'<p class="vp-empty"></p>';
      }else if(key==='places'){
        html='<input type="search" class="vp-search" placeholder="Поиск места" aria-label="Поиск места">'+
          '<div class="vp-filters">'+Object.entries(placeTabs).map(([key,title])=>btn('filter:'+key,title,key===placeFilter)).join('')+'</div><div class="vp-results">'+
          places.map((o,i)=>({o,i})).sort((a,b)=>Number(favorites.has(b.o))-Number(favorites.has(a.o))||dist(player,a.o)-dist(player,b.o))
          .map(({o,i})=>row(btn('place:'+i,(favorites.has(o)?'★ ':'')+o.title+' · '+meters(dist(player,o))),btn('gps:'+i,'Вести'))).join('')+
          '</div><p class="vp-empty"></p><p>Нажми на пустое место карты, чтобы создать свою метку.</p>';
      }else if(key==='card'){
        const idx=route.indexOf(chosen);
        html='<p>'+categories[chosen.group]+' · '+meters(dist(player,chosen))+'</p>'+
          row(btn('go',chosen===target?'Снять GPS':'Вести'),btn('zoom','К точке'))+
          row(btn('add',idx<0?'В маршрут':'Из маршрута',idx>=0),btn('star','Избранное',favorites.has(chosen)))+
          (chosen===places[0]?row(btn('profile','Разрез гаража →')):'')+
          (chosen.group==='own'?row(btn('save',places.includes(chosen)?'Удалить метку':'Сохранить метку')):'')+
          row(btn('places','Все места'),btn('route','Маршрут'));
      }else if(key==='route'){
        const total=route.reduce((sum,o,i)=>sum+dist(i?route[i-1]:player,o),0);
        html=route.length?'<p>'+route.length+' ост. · '+meters(total)+' по прямой</p>'+
          route.map((o,i)=>row(btn('stop:'+i,(i+1)+' · '+o.title),i?btn('up:'+i,'↑'):'',btn('remove:'+i,'×'))).join('')+
          row(btn('start','Вести маршрут'),btn('clear','Очистить')):
          '<p>Выбери метку на карте и нажми «В маршрут». Можно добавить несколько остановок.</p>';
        html+=row(btn('places','Выбрать места'));
      }
      content.innerHTML=html;
      if(query)content.querySelector('.vp-search').value=query;
      filterRows();
      content.scrollTop=scroll;sync();
    }
    function travel(o){
      target=o;
      trip=follow=Boolean(o);
      last=0;
      open('');
    }
    function select(o){
      chosen=o;
      open('card');
    }
    function reset(){
      Object.assign(state,defaultView(),{focus:false,slice:false});
      manualRotate=follow=false;canvas.classList.remove('vp-rotate');open('');
    }
    function act(command){
      const [key,arg]=command.split(':'),i=Number(arg);
      if(!section.hidden&&key!=='profile'){section.hidden=true;map.hidden=false}
      scanTime=-Infinity;
      if(labels[key]){open(active===key?'':key);return}
      switch(key){
        case 'cloud':case 'split':case 'solid':showDisplay(key);open('');return;
        case 'scan':showDisplay('cloud');origin={...player};scanTime=null;rebuild=true;open('');return;
        case 'profile':
          open('');
          trip=follow=false;last=0;map.hidden=true;section.hidden=false;
          if(!disposeSection)disposeSection=mountSection(q('.vp-section>div'));
          return;
        case 'map':sync();return;
        case 'close':open('');return;
        case 'back':if(active)open('');else reset();return;
        case 'hide':case 'show':app.classList.toggle('vp-hidden',key==='hide');open('');return;
        case 'screen':app.classList.toggle('vp-portrait');queue();return;
        case 'north':state.yaw=0;break;
        case 'travel':if(!target){open('places');return}
          trip=!trip;follow=trip;last=0;break;
        case 'locate':center(player);follow=true;break;
        case 'target':if(target)center(target);break;
        case 'minus':zoom(.8);break;
        case 'plus':zoom(1.25);break;
        case 'left':state.yaw-=30;break;
        case 'right':state.yaw+=30;break;
        case 'rotate':manualRotate=!manualRotate;canvas.classList.toggle('vp-rotate',manualRotate);open('');return;
        case 'tilt':state.tilt=state.tilt?0:44;break;
        case 'focus':state.focus=!state.focus;break;
        case 'slice':state.slice=!state.slice;break;
        case 'here':state.z=player.z;state.slice=true;break;
        case 'layer':if(hidden.has(arg))hidden.delete(arg);else hidden.add(arg);break;
        case 'all':hidden.clear();break;
        case 'byZ':state.byZ=!state.byZ;break;
        case 'color':prefs.color=arg;save();break;
        case 'limit':prefs.limit=i*1000;save();break;
        case 'labels':prefs.labels=!prefs.labels;save();break;
        case 'filter':
          placeFilter=arg;
          for(const tab of content.querySelectorAll('.vp-filters button'))tab.setAttribute('aria-pressed',tab.dataset.cmd===command);
          filterRows();return;
        case 'gps':travel(places[i]);return;
        case 'place':center(places[i]);select(places[i]);return;
        case 'stop':center(route[i]);select(route[i]);return;
        case 'go':travel(target===chosen?null:chosen);return;
        case 'zoom':center(chosen);state.zoom=2.4;open('');return;
        case 'save':
          if(places.includes(chosen)){
            places.splice(places.indexOf(chosen),1);favorites.delete(chosen);
            if(route.includes(chosen))route.splice(route.indexOf(chosen),1);
            if(target===chosen){trip=false;target=null}
          }else places.push(chosen);
          open('');return;
        case 'star':
          if(favorites.has(chosen))favorites.delete(chosen);else favorites.add(chosen);
          if(!places.includes(chosen))places.push(chosen);
          break;
        case 'add':
          if(route.includes(chosen))route.splice(route.indexOf(chosen),1);else route.push(chosen);
          open('route');return;
        case 'up':[route[i],route[i-1]]=[route[i-1],route[i]];break;
        case 'remove':route.splice(i,1);break;
        case 'start':travel(route[0]);return;
        case 'clear':route.length=0;trip=follow=false;target=null;break;
      }
      open(active);
    }
    app.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      sound(b.closest('.vp-under'));
      if(b.dataset.cmd)act(b.dataset.cmd);
    });
    q('.vp-under select').onchange=e=>{prefs.theme=Number(e.target.value);applyTheme();sound(true);sync()};
    content.onchange=e=>{
      if(e.target.matches('.vp-limit input')&&!e.target.validity.valid)e.target.value=prefs.limit;
    };
    content.oninput=e=>{
      const input=e.target,key=input.dataset.key;
      if(input.matches('.vp-search'))return filterRows();
      if(input.matches('.vp-limit input')){
        if(!input.validity.valid)return;
        prefs.limit=input.valueAsNumber;
        const slider=content.querySelector('[data-key=limit]');
        slider.value=prefs.limit;
        slider.previousElementSibling.textContent=number.format(prefs.limit);
        save();sync();
        return;
      }
      if(!key)return;
      const val=input.valueAsNumber;
      if(key==='limit')content.querySelector('.vp-limit input').value=val;
      if(Object.hasOwn(state,key)){
        state[key]=val;
        if(key==='tilt'){
          const b=q('[data-cmd=tilt]');b.textContent=val?'3D '+val+'°':'Сверху';b.setAttribute('aria-pressed',!!val);
        }else{
          state.slice=true;q('[data-cmd=slice]').setAttribute('aria-pressed','true');
        }
      }else{prefs[key]=val;save()}
      input.previousElementSibling.textContent=number.format(val)+input.dataset.units;
      sync();
    };
    let serial=0;
    const local=e=>{
      const r=canvas.getBoundingClientRect();
      return [e.clientX-r.left,e.clientY-r.top];
    };
    canvas.onpointerdown=e=>{
      if(!toMap||!e.isPrimary||e.button!==0)return;
      scanTime=-Infinity;
      canvas.setPointerCapture(e.pointerId);
      const [x,y]=local(e);
      drag={x,y,initial:toMap(x,y),yaw:state.yaw,tilt:state.tilt,rotate:e.shiftKey||manualRotate,moved:false};
    };
    canvas.onpointermove=e=>{
      if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
      const [x,y]=local(e),dx=x-drag.x,dy=y-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<4)return;
      drag.moved=true;
      if(drag.rotate){
        state.yaw=drag.yaw+dx*.6;state.tilt=clamp(Math.round(drag.tilt+dy*.3),0,70);
      }else{
        follow=false;
        const p=toMap(x,y);
        state.x=clamp(state.x+drag.initial.x-p.x,-135,135);
        state.y=clamp(state.y+drag.initial.y-p.y,-100,100);
      }
      queue();
    };
    canvas.onpointerup=e=>{
      if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
      if(!drag.moved){
        const [x,y]=local(e);
        const hit=overlay.find(o=>Math.hypot(x-o.x,y-o.y)<=o.radius);
        if(app.classList.contains('vp-hidden'))act('show');
        else if(active&&!hit)open('');
        else{select(hit?.o||{...toMap(x,y),title:'Метка '+(++serial),group:'own'});sound()}
      }
      drag=null;queue();
    };
    canvas.onlostpointercapture=()=>{drag=null;queue()};
    canvas.addEventListener('wheel',e=>{
      e.preventDefault();
      zoom(Math.exp(clamp(-e.deltaY*.0015,-.35,.35)));queue();
    },{passive:false});
    canvas.onkeydown=e=>{
      if(!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','-','+','=','Enter','Home'].includes(e.key))return;
      e.stopPropagation();e.preventDefault();
      const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),dy=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown');
      if(e.key==='Enter'){open('places');return}
      if(e.key==='Home'){reset();return}
      if(e.shiftKey){state.yaw+=dx*30;state.tilt=clamp(state.tilt+dy*5,0,70)}
      else if(dx||dy){center({x:clamp(state.x+dx*10,-135,135),y:clamp(state.y+dy*10,-100,100)})}
      else zoom(e.key==='-'?.8:1.25);
      queue();
    };
    const observer=new ResizeObserver(queue);
    observer.observe(canvas);sync();
    window.addEventListener('vm-quality',queue);
    return ()=>{
      window.removeEventListener('vm-quality',queue);
      gone=true;clearInterval(timer);clearTimeout(fadeTimer);observer.disconnect();cancelAnimationFrame(frame);
      disposeSection?.();
      if(mediaTail)mediaTail.leave(null,[touchSound,buttonSound]);
      else{touchSound.pause();buttonSound.pause()}
      app.remove();
    };
  };
})();
