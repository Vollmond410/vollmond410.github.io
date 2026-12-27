// Выноски привязаны к исходному кадру 1670 × 942. На узком экране
// часть кадра уходит за границу, поэтому на нём своя компоновка схемы.
window.mountDrawingLinks = function (projects, openProject) {
  const hero = document.querySelector('.hero');
  const nav = hero.querySelector('.drawing-links');
  const grip = hero.querySelector('.split-grip');
  const photo = hero.querySelector('.scene');
  const svgNS = 'http://www.w3.org/2000/svg';
  // Координаты узла на фото, подписи на большом экране и позиции на малом.
  const layout = {
    radio:    [1452,439, .916,.377, 1,0],
    shells:   [1198,377, .632,.471, 1,1],
    pda:      [1298,648, .908,.722, 1,2],
    auger: [721,230,  .618,.222, 0,0],
    world:    [886,573,  .567,.731, 0,2]
  };
  const labels = {
    radio:'Выйти в эфир', shells:'Выбрать корпус', pda:'Включить КПК',
    auger:'Осмотреть шнек', world:'Собрать мост'
  };
  const clamp = (n,low,high)=>Math.max(low, Math.min(n,high));
  const card = document.createElement('a');
  card.className = 'drawing-preview';
  card.tabIndex = -1;
  card.hidden = true;
  card.innerHTML = '<svg aria-hidden="true" viewBox="0 0 300 260" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"><use/></svg><span><strong></strong><small></small></span>';
  nav.append(card);
  let split = 100, active, width, height, portrait, short, leaveTimer;
  function close() {
    clearTimeout(leaveTimer);
    active?.link.classList.remove('inspecting');
    active = null;
    card.hidden = true;
  }
  function leave() {
    clearTimeout(leaveTimer);
    leaveTimer=setTimeout(close,180);
  }
  function preview(item) {
    clearTimeout(leaveTimer);
    if (item.link.hidden || active === item) return;
    close();
    active = item;
    const {id,link,entry,x,y} = item;
    link.classList.add('inspecting');
    card.href = link.getAttribute('href');
    card.querySelector('use').setAttribute('href','#draft-'+(id==='radio'?'radio':entry.group));
    card.querySelector('strong').textContent = entry.title;
    card.querySelector('small').textContent = labels[id]+' →';
    card.hidden = false;
    const cw = card.offsetWidth, ch = card.offsetHeight;
    card.style.left = clamp(x-cw/2,10,width-cw-10)+'px';
    const below = y+30+ch < height-80 && (y<height*(portrait ? .41 : .53) || y-30-ch<85);
    card.style.top = (below ? y+28 : y-28-ch)+'px';
  }
  function launch(event,item) {
    if (!item || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
    event.preventDefault();
    close();
    item.link.focus({preventScroll:true});
    openProject(item.id,item.link);
  }
  card.onclick = e=>launch(e, active);
  card.onpointerenter=()=>clearTimeout(leaveTimer);
  card.onpointerleave=e=>{if(e.pointerType==='mouse')leave();};
  card.onblur=close;
  const items = [...nav.querySelectorAll('a[href]')].map((link,i)=>{
    const id = link.hash.slice(6), entry = projects.get(id);
    const label = link.textContent;
    link.setAttribute('aria-label',label+' · '+entry.title);
    link.setAttribute('aria-haspopup','dialog');
    link.innerHTML='<span class="drawing-name"><b></b><span></span></span><i aria-hidden="true"></i>';
    link.querySelector('b').textContent = String(i+1).padStart(2,'0');
    link.querySelector('.drawing-name span').textContent = label;
    const svg = document.createElementNS(svgNS,'svg');
    svg.setAttribute('aria-hidden','true');
    const line = document.createElementNS(svgNS,'path');
    line.setAttribute('pathLength','1');
    svg.append(line);
    link.prepend(svg);
    const item = {id,link,line,entry,dot:link.querySelector('i')};
    let touch=false;
    link.onpointerenter = e=>{if(e.pointerType==='mouse') preview(item);};
    link.onpointerleave = e=>{if(e.pointerType==='mouse' && active===item) leave();};
    link.onpointerdown = e=>{touch=e.pointerType!=='mouse';};
    link.onfocus = ()=>{if(!touch && link.matches(':focus-visible'))preview(item);};
    link.onblur = e=>{if(active===item && e.relatedTarget!==card)close();};
    link.onclick = e=>{
      if(touch && e.detail && active!==item) {
        e.preventDefault();
        preview(item);
      } else launch(e,item);
    };
    return item;
  });
  document.addEventListener('pointerdown',e=>{if(active&&!nav.contains(e.target))close();});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && active) {
      close();
      e.preventDefault();
      e.stopPropagation();
    }
  },true);
  function show(value) {
    split = value;
    const enabled = value <= 70 && items.some(item=>item.edge >= width*value/100+5);
    nav.hidden = !enabled;
    hero.classList.toggle('marked',enabled);
    if(!enabled) { close(); return; }
    for (const item of items) {
      const shown = item.edge >= width*value/100+5;
      if(!shown && active===item)close();
      item.link.hidden = !shown;
    }
  }
  function place() {
    close();
    width=hero.clientWidth;
    height=hero.clientHeight;
    short=height<=550 && width>height;
    portrait=width<760 || width/height<1.18;
    nav.classList.toggle('compact',portrait && !short);
    hero.classList.toggle('short-drawing',short);
    const [px,py]=getComputedStyle(photo).objectPosition.split(' ').map(parseFloat);
    const scale=Math.max(width/1670,height/942);
    const x0=(width-1670*scale)*px/100, y0=(height-942*scale)*py/100;
    const header = document.querySelector('.masthead').getBoundingClientRect().bottom - hero.getBoundingClientRect().top;
    const heading=hero.querySelector('.profession').getBoundingClientRect().top-hero.getBoundingClientRect().top;
    const start=header+66, end=Math.max(start+90,heading-34);
    for(const item of items) {
      const {id,link,dot,line}=item;
      const [ax,ay,lx,ly,column,row]=layout[id];
      let x=lx*width, y=ly*height;
      let tx=clamp(ax*scale+x0, width*.399,width-32);
      let ty=clamp(ay*scale+y0,header+32,height*.77);
      if(short) {
        x=width*(column ? .81 : .225);
        y=header+42+(height-header-139)*row/2;
        tx=x+(column?-1:1)*width*.14;
        ty=y+(row===2?-16:16);
      } else if(portrait) {
        x=column?width-Math.max(74,.21*width):Math.max(74,.21*width);
        y=start+row*(end-start)/2;
        tx=width*(column ? .565 : .435);
        ty=y+(end-start<126?0:[18,0,-10][row]);
      }
      item.x=Math.round(x); item.y=Math.round(y);
      const dx=Math.round(tx-item.x), dy=Math.round(ty-item.y);
      // Начало выноски и текст остаются одной ссылкой с общей областью фокуса.
      link.style.left=item.x+'px'; link.style.top=item.y+'px';
      dot.style.left='calc(50% + '+dx+'px)'; dot.style.top='calc(50% + '+dy+'px)';
      const bend=Math.sign(dx)*Math.min(Math.abs(dx)*.58,Math.abs(dy));
      line.setAttribute('d','M'+dx+' '+dy+' L'+(dx-bend)+' 0 H0');
      item.edge=Math.min(item.x-64,tx-14);
    }
    show(split);
  }
  place();
  const resize=new ResizeObserver(place);
  resize.observe(hero);
  resize.observe(hero.querySelector('.hero-copy'));
  document.fonts.ready.then(place);
  return show;
};
