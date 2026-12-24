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
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const W=Math.round(w*scale), H=Math.round(h*scale);
    if (canvas.width!==W || canvas.height!==H) { canvas.width=W; canvas.height=H; }
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,w,h);
    return {w,h};
  }

  window.mountVeles = function mountVeles(host, id) {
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

    function draw(now) {
      frame=0;
      if(gone || !root.isConnected) return;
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
    if(observer) { observer.observe(view); observer.observe(profile); }
    else on(window,'resize',queue);
    document.fonts?.ready.then(queue);
    selectBand(); setMode('cloud');
    return ()=>{
      gone=true; life.abort(); observer?.disconnect();
      cancelAnimationFrame(frame); root.remove();
    };
  };
})();
