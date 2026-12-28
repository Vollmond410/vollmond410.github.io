(() => {
  'use strict';
  // Ортографическая проекция. Верхние торцы и стенки используют одни границы
  // при рисовании и выборе детали. На телефоне не требуется контекст WebGL.
  const PI=Math.PI, turn=PI*2, width=768, height=588;
  const cx=width/2, cy=366, tilt=.54, outer=302, inner=116;
  const x=(r,a)=>r*Math.cos(a), y=(r,a)=>r*Math.sin(a)*tilt;
  function arc(path,r,from,to,lift=0){
    path.ellipse(0,-lift,r,r*tilt,0,from,to,to<from);
  }
  function sector(start,end,r=outer,bore=inner){
    const path=new Path2D();
    arc(path,r,start,end);
    arc(path,bore,end,start);
    path.closePath();
    return path;
  }
  function wall(r,from,to,h){
    const side=new Path2D();
    arc(side,r,from,to);
    arc(side,r,to,from,-h);
    side.closePath();
    return side;
  }
  function edge(angle,h){
    const side=new Path2D();
    side.moveTo(x(inner,angle),y(inner,angle));
    side.lineTo(x(outer,angle),y(outer,angle));
    side.lineTo(x(outer,angle),y(outer,angle)+h);
    side.lineTo(x(inner,angle),y(inner,angle)+h);
    side.closePath();
    return side;
  }
  function ramp(g,colors){
    colors.forEach((value,i)=>g.addColorStop(i/(colors.length-1),value));
    return g;
  }
  function ring(c,r,stroke,weight=1){
    const path=new Path2D();arc(path,r,0,turn);
    c.strokeStyle=stroke;c.lineWidth=weight;c.stroke(path);
  }

  // Полосы отражений от двух рассеивателей и тонкие следы подачи резца.
  // Текстуру торца повторно используем для всех деталей.
  function turnedSteel(){
    const t=document.createElement('canvas'),s=outer*4;
    t.width=t.height=s;
    const c=t.getContext('2d');
    c.translate(s/2,s/2);c.scale(2,2);
    const colors=['#82909a','#e1e6e9','#80909e','#455361','#b8c5cb','#e3e7e7',
      '#77848e','#47525e','#b4c3cd','#53616c','#85919a','#f7f8f6','#697783','#52606c','#82909a'];
    const reflection=c.createConicGradient?.(-.12,0,0)||c.createLinearGradient(-outer,0,outer,0);
    c.fillStyle=ramp(reflection,colors);c.fillRect(-outer,-outer,s/2,s/2);
    let seed=1721;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let r=1;r<outer;r+=.49){
      c.beginPath();c.arc(0,0,r,0,turn);
      c.lineWidth=.25+rand()*.45;
      c.strokeStyle=rand()<.46?'#0c182b3d':'#fff7e330';c.stroke();
    }
    for(let i=0;i<3300;i++){
      const a=rand()*turn;
      c.beginPath();c.arc(0,0,rand()*outer,a,a+.012+rand()*.13);
      c.lineWidth=rand()*.7;c.strokeStyle=rand()<.5?'#ffffff35':'#0a14222b';c.stroke();
    }
    return t;
  }

  function drawing(canvas,items,chooseIndex){
    const c=canvas.getContext('2d');
    let steel,hover=-1,hits=[];
    const pitch=turn/items.length;
    const slices=items.map((item,i)=>{
      const angle=-PI*.68+i*pitch;
      const gap=Math.min(.012,pitch*.05);
      const a=angle-pitch/2+gap,b=angle+pitch/2-gap;
      return {i,a,b,angle,top:sector(a,b),inset:sector(a+.012,b-.012,outer-6,inner+6),
        mark:sector(a+.035,b-.035,outer-17,outer-22),
        sides:[edge(a,item.h),edge(b,item.h),wall(inner,a,b,item.h),wall(outer,a,b,item.h)]};
    }).sort((a,b)=>Math.sin(a.angle)-Math.sin(b.angle));
    function paint(selected){
      if(!canvas.clientWidth)return;
      const pixels=Math.round(Math.min(1700,canvas.clientWidth*Math.max(1.5,devicePixelRatio)));
      if(canvas.width!==pixels){
        canvas.width=pixels;canvas.height=Math.round(pixels*height/width);
      }
      steel??=turnedSteel();
      c.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
      c.clearRect(0,0,width,height);
      c.translate(cx,cy);
      const accent=getComputedStyle(canvas).color;
      c.lineJoin='round';
      c.save();
      c.shadowColor='#000';c.shadowBlur=24;c.shadowOffsetY=12;
      c.fillStyle='#080b0f';c.fill(wall(320,0,PI,15));
      c.restore();
      c.fillStyle='#151b21';c.beginPath();arc(c,320,0,turn);c.fill();
      ring(c,320,'#566069',2);ring(c,312,'#06080b',4);
      ring(c,306,'#58616a');
      // Риски на неподвижном лимбе.
      c.beginPath();
      for(let j=0;j<120;j++){
        const a=j*turn/120,r=j%5?336:344;
        c.moveTo(x(329,a),y(329,a));c.lineTo(x(r,a),y(r,a));
      }
      c.strokeStyle='#99adba83';c.lineWidth=1.5;c.stroke();
      hits=[];
      for(const s of slices){
        const {i,a,b,angle,sides}=s,item=items[i],lift=item.shift;
        const dx=45*lift*Math.cos(angle),dy=30*lift*Math.sin(angle)-lift*9-item.h;
        c.save();c.translate(dx,dy+item.h);
        c.shadowBlur=12+lift*16;c.shadowColor='#000c';c.shadowOffsetY=5+lift*6;
        c.fillStyle='#05070a';c.fill(s.top);c.restore();
        c.save();c.translate(dx,dy);
        const side=ramp(c.createLinearGradient(-outer,0,outer,0),
          ['#1a232b','#526574','#252d34','#53616c','#a1b0b8','#515d67','#303941','#7e8d95','#15191f']);
        const cut=ramp(c.createLinearGradient(0,y(200,angle),0,y(200,angle)+item.h),
          ['#6c7b86','#3a454d','#1b2025']);
        for(let j=0;j<sides.length;j++){
          // Изнутри видна дальняя стенка, снаружи — ближняя.
          if(j===0&&Math.cos(a)>0||j===1&&Math.cos(b)<0||
             j===2&&Math.sin(angle)>0||j===3&&Math.sin(angle)<0)continue;
          const path=sides[j];
          c.fillStyle=j<2?cut:side;c.fill(path);
          c.lineWidth=1.7;c.strokeStyle='#070d13';c.stroke(path);
          if(j>1)for(let k=4;k<item.h;k+=4){
            c.beginPath();arc(c,j===2?inner:outer,a,b,-k);
            c.strokeStyle=k%12?'#06111a45':'#e1f3ff26';c.lineWidth=1;c.stroke();
          }
          hits.push({path,dx,dy,i});
        }
        // Фаска светлее торца со стороны источника света.
        c.fillStyle=ramp(c.createLinearGradient(-160,-160,124,170),
          ['#fafcff','#63707b','#dce6ea','#41505c','#e4ecec','#55616a']);
        c.fill(s.top);c.strokeStyle='#0c131a';c.lineWidth=1.8;c.stroke(s.top);
        c.save();c.clip(s.inset);
        c.drawImage(steel,-outer,-outer*tilt,2*outer,2*outer*tilt);
        c.fillStyle=i===selected?accent:'#111b22';
        c.globalAlpha=i===selected?.36:i===hover?.04:.19;c.fill(s.inset);
        c.restore();
        c.strokeStyle='#172027aa';c.lineWidth=1.2;c.stroke(s.inset);
        c.fillStyle=i===selected||i===hover?accent:'#1e2935';c.fill(s.mark);
        if(i===selected||i===hover){c.strokeStyle=accent;c.lineWidth=2.2;c.stroke(s.top)}
        c.translate(x(213,angle),y(213,angle));
        c.textAlign='center';c.textBaseline='middle';c.font='bold 34px Terminus, monospace';
        c.fillStyle='#fff9';c.fillText(item.tag,0,1.9);
        c.fillStyle='#11191f';c.fillText(item.tag,0,0);
        c.restore();
        hits.push({path:s.top,dx,dy,i});
      }
      // Ступица с расточкой и шестью крепёжными отверстиями.
      c.save();c.translate(0,-9);
      c.beginPath();arc(c,102,0,turn);c.clip();
      c.drawImage(steel,-113,-113*tilt,226,226*tilt);
      c.fillStyle='#16202b69';c.fillRect(-108,-65,216,130);
      ring(c,101,'#dae9f1',3);ring(c,94,'#172732',2);
      for(let j=0;j<6;j++){
        c.save();c.translate(x(76,turn*j/6),y(76,turn*j/6));
        c.beginPath();arc(c,9,0,turn);c.fillStyle='#090c0f';c.fill();
        ring(c,10,'#c7d6de9c',2);c.restore();
      }
      c.beginPath();arc(c,52,0,turn);
      c.fillStyle=ramp(c.createLinearGradient(0,-30,0,30),['#080c11','#455260','#090c10','#101419']);
      c.fill();ring(c,54,'#dae5edab',3);ring(c,58,'#172431',1.8);
      c.restore();
      c.resetTransform();
    }
    function hit(e){
      const rect=canvas.getBoundingClientRect();
      const u=(e.clientX-rect.left)*width/rect.width-cx;
      const v=(e.clientY-rect.top)*height/rect.height-cy;
      for(let j=hits.length-1;j>=0;j--){
        const {path,dx,dy,i}=hits[j];
        if(c.isPointInPath(path,u-dx,v-dy))return i;
      }
      return -1;
    }
    canvas.addEventListener('click',e=>{const i=hit(e);if(i>=0)chooseIndex(i)});
    return {paint,hit,highlight(index){
      if(hover===index)return false;
      hover=index;
      canvas.style.cursor=index<0?'default':'pointer';
      return true;
    }};
  }

  window.mountMetalChart=({values,target,scale,units,number,percent,make,choose,motionAllowed,reduced,showProjects,barSelection})=>{
    const data=window.VOLLMOND_STATS,snapshot=data?.metrics?.at(-1);
    // Не приписываем строкам данные из другого замера и не подменяем их числом файлов.
    if(!snapshot?.lines||snapshot.date!==data.asOf||values.length<2||!window.Path2D||
       !values.every(v=>Number.isFinite(snapshot.lines[v.name])&&snapshot.languages[v.name]===v.count))return;
    const peak=Math.max(1,...Object.values(snapshot.lines));
    const items=values.map(({name,count},i)=>{
      const lines=snapshot.lines[name];
      return {name,count,lines,tag:String(i+1).padStart(2,'0'),h:20+157*Math.sqrt(lines/peak),shift:0};
    });
    const files=items.reduce((sum,item)=>sum+item.count,0),lines=items.reduce((sum,item)=>sum+item.lines,0);
    const tab=target.closest('section'),toolbar=units[0].parentNode;
    const modes=make('div','years metal-views'),panel=make('div','metal-panel');
    modes.setAttribute('role','group');modes.setAttribute('aria-label','Вид диаграммы языков');
    toolbar.before(modes);
    const figure=make('figure','metal-figure'),canvas=make('canvas');
    if(!canvas.getContext('2d')){modes.remove();return}
    const caption=make('figcaption','','Высота над основанием показывает число непустых строк. Шкала квадратного корня помогает различить небольшие значения.');
    const summary=make('div','metal-summary'),list=make('div','metal-list');
    canvas.setAttribute('aria-hidden','true');
    summary.setAttribute('aria-live','polite');summary.setAttribute('aria-atomic','true');
    list.setAttribute('role','group');list.setAttribute('aria-label','Выберите язык по номеру сегмента');
    figure.append(canvas,caption);
    panel.append(figure,summary,list);
    panel.hidden=true;
    target.after(panel);
    let selected=-1,frame=0,last=0;
    const graphic=drawing(canvas,items,select);
    function draw(now){
      frame=0;
      if(panel.hidden||tab.hidden||document.hidden)return;
      const k=motionAllowed()?1-Math.exp(-Math.min(50,Math.max(1,now-last))*.017):1;
      last=now;
      let moving=false;
      items.forEach((item,i)=>{
        const goal=Number(i===selected);
        if(Math.abs(item.shift-goal)<.002||k===1)item.shift=goal;
        else{item.shift+=(goal-item.shift)*k;moving=true}
      });
      graphic.paint(selected);
      if(moving)redraw();
    }
    function redraw(){if(!frame)frame=requestAnimationFrame(draw)}
    function highlight(i){
      if(graphic.highlight(i))redraw();
      if(i>=0 && selected<0)showProjects(i);
    }
    const keys=items.map(({name,lines,tag},i)=>{
      const b=make('button');
      b.type='button';
      b.setAttribute('aria-controls','language-projects');
      b.append(make('i','',tag),make('span','',name),make('b','',number(lines)));
      b.setAttribute('aria-label',name+' · Непустых строк '+number(lines));
      b.onclick=()=>select(i);
      b.addEventListener('pointerenter',()=>highlight(i));
      b.addEventListener('pointerleave',()=>highlight(-1));
      b.addEventListener('focus',()=>highlight(i));
      b.addEventListener('blur',()=>highlight(-1));
      list.append(b);
      return b;
    });
    function select(i){
      selected=selected===i?-1:i;
      const item=items[selected];
      if(!panel.hidden)showProjects(selected);
      choose(keys,keys[selected]);
      const name=item?item.tag+' / '+item.name:'Все языки';
      const stat=(title,n,total)=>make('span','',title+' '+number(n)+(item&&total?' · '+percent.format(n/total):''));
      summary.replaceChildren(make('strong','',name),stat('Непустых строк',item?.lines??lines,lines),
        stat('Файлов',item?.count??files,files),
        make('small','',item?'В среднем строк на файл · '+number(Math.round(item.lines/item.count)):'Выбери сегмент или язык в списке'));
      last=performance.now();redraw();
    }
    canvas.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')highlight(graphic.hit(e))});
    canvas.addEventListener('pointerleave',()=>highlight(-1));
    list.addEventListener('keydown',e=>{
      const i=keys.indexOf(e.target);
      const n=keys.length;
      const j={ArrowDown:(i+1)%n,ArrowRight:(i+1)%n,ArrowUp:(i+n-1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1}[e.key];
      if(e.key==='Escape'&&selected!==-1)select(selected);
      if(j!==undefined){e.preventDefault();keys[j].focus();if(selected!==j)select(j)}
    });
    const views=['Полосы','Объёмная'].map((name,i)=>{
      const b=make('button','',name);
      b.type='button';b.dataset.chart=i?'metal':'bars';
      b.onclick=()=>{
        choose(views,b);panel.hidden=!i;target.hidden=scale.hidden=toolbar.hidden=!!i;
        showProjects(i?selected:barSelection());
        if(i)redraw();
      };
      modes.append(b);return b;
    });
    choose(views,views[0]);
    select(-1);
    if(window.ResizeObserver)new ResizeObserver(redraw).observe(canvas);
    else window.addEventListener('resize',redraw);
    new MutationObserver(redraw).observe(tab,{attributeFilter:['hidden']});
    new MutationObserver(redraw).observe(document.documentElement,{attributeFilter:['class','style']});
    document.addEventListener('visibilitychange',redraw);
    reduced.addEventListener('change',redraw);
  };
})();
