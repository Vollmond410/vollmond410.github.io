(() => {
  'use strict';
  const gallery = document.getElementById('gallery');
  if (!gallery) return;
  const source = document.getElementById('gallery-info');
  const links = document.querySelectorAll('#navigation a[href="#gallery"],[data-gallery-link]');
  const pad = n => String(n).padStart(2,'0');
  const photoName = (item,index) => item.title || (item.category+', снимок '+(index+1));
  const countText = n => n+' '+(n%100>=11&&n%100<=14?'снимков':
    n%10===1?'снимок':n%10>=2&&n%10<=4?'снимка':'снимков');
  const node = (tag, cls, label) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (label != null) el.textContent = label;
    return el;
  };
  function localImage(src) {
    if (typeof src !== 'string' || !src.trim()) return false;
    if (/^data:image\/(?:jpeg|png|webp|avif);base64,/i.test(src)) return true;
    try {
      const url = new URL(src, location.href);
      return url.origin === location.origin && /^(?:https?|file|blob):$/.test(url.protocol);
    } catch { return false; }
  }

  // Подбираем ряды для всей подборки в заданном порядке. Высота ограничена,
  // чтобы последний вертикальный кадр не занял экран целиком.
  function arrange(grid, items) {
    const width = Math.floor(grid.getBoundingClientRect().width);
    if (!width || !items.length) return;
    const gap = parseFloat(getComputedStyle(grid).columnGap);
    const target = width < 570 ? Math.min(228,Math.max(155,width*.5)) : Math.min(345,Math.max(206,width*.248));
    const minWidth = width < 570 ? 94 : 126;
    // Акцент увеличивает обе стороны, с сохранением пропорций. Два акцента
    // не конкурируют в одном ряду. На телефоне панорама занимает отдельный ряд.
    const wide = item => width<570 && item.width/item.height>=1.9;
    const scale = item => item.featured?1.58:1;
    const best = [];
    best[items.length] = { score: 0 };
    for (let i=items.length-1;i>=0;i--) {
      let sum = 0,accent=false;
      for (let j=i;j<Math.min(items.length,i+7);j++) {
        if(j>i&&(wide(items[i])||wide(items[j])||(accent&&items[j].featured)))break;
        accent ||= items[j].featured;
        sum += scale(items[j])*items[j].width/items[j].height;
        const full = (width-gap*(j-i))/sum;
        if (j>i && full<target*.41) break;
        const h = Math.min(target*(accent?1.4:1.67),full);
        let penalty = Math.log(h/target)**2 + (1-h/full)**2*(j===items.length-1 ? .85 : 3);
        for (let k=i;k<=j;k++) {
          const w = h*scale(items[k])*items[k].width/items[k].height;
          if (w<minWidth) penalty += 1.2*(1-w/minWidth)**2;
          if (items[k].height<h) penalty += .24*(1-items[k].height/h)**2;
        }
        const score = penalty+best[j+1].score+.07;
        if (!best[i] || score<best[i].score) best[i]={score,end:j+1,h,accent};
      }
    }
    for (let i=0;i<items.length;) {
      const {end,h}=best[i];
      let used=0;
      for (let k=i;k<end;k++) {
        const tile=grid.children[k], entry=items[k];
        const height=wide(entry)||entry.featured?h*scale(entry):Math.min(entry.height,h);
        const w=Math.max(1,Math.min(width-used,Math.round(height*entry.width/entry.height)));
        tile.style.width=w+'px';
        tile.classList.toggle('vm-narrow',w<122);
        tile.classList.toggle('vm-featured-neighbor',best[i].accent&&!entry.featured);
        tile.style.setProperty('--shot-height',Math.max(1,Math.round(height))+'px');
        used+=w+(k===end-1?0:gap);
        tile.style.marginRight=k===end-1 ? Math.max(0,width-used)+'px' : '';
      }
      i=end;
    }
  }

  let photos=[], shown=[], category=null, current=-1, lastWidth=0;
  let grid, filters, viewer, frame, resize, opener, deck;
  let picking=false, picks=[], pickBar, pickStart, canShare=false;
  const maxPicks=30;
  const picksHash=items=>'#picks-'+items.map(item=>item.id).join('.');
  function button(cls,text,onClick){
    const el=node('button',cls,text);
    el.type='button';
    el.onclick=onClick;
    return el;
  }
  function updatePicks(){
    if(!pickBar)return;
    pickStart.hidden=picking;
    pickBar.hidden=!picking;
    for (const tile of grid.children){
      if(!picking){
        tile.removeAttribute('aria-pressed');
        tile.removeAttribute('data-pick');
        tile.setAttribute('aria-haspopup','dialog');
        continue;
      }
      const n=picks.findIndex(o=>o.id===tile.dataset.shot);
      tile.removeAttribute('aria-haspopup');
      tile.setAttribute('aria-pressed',String(n!==-1));
      tile.dataset.pick=n===-1?'+':String(n+1);
    }
    if(!picking)return;
    pickBar.querySelector('span').textContent=picks.length===maxPicks?'Выбран максимум · '+maxPicks:
      picks.length?'Выбрано · '+picks.length+' / '+maxPicks:'Отметь снимки в нужном порядке';
    pickBar.querySelector('input').hidden=true;
    for(const action of pickBar.querySelectorAll('button:not(.vm-pick-cancel)'))action.disabled=!picks.length;
  }
  function pick(item){
    const i=picks.indexOf(item);
    if(i!==-1)picks.splice(i,1);
    else if(picks.length<maxPicks)picks.push(item);
    updatePicks();
  }
  function selection(){
    pickBar=node('div','vm-pick-bar');
    const status=node('span');
    status.setAttribute('role','status');
    const text=node('input');
    text.readOnly=true;
    text.setAttribute('aria-label','Ссылка на подборку');
    const preview=button('vm-pick-show','Посмотреть',()=>open(0,preview,{kind:'picks',items:picks.slice()}));
    const copy=button('vm-pick-copy','Копировать ссылку',async()=>{
      const address=new URL(location.pathname,location.origin);
      address.hash=picksHash(picks);
      text.value=address.href;
      try{
        await navigator.clipboard.writeText(text.value);
        status.textContent='Ссылка скопирована';
      }catch{
        status.textContent='Скопируй ссылку из поля';
        text.hidden=false;
        text.select();
      }
    });
    const cancel=button('vm-pick-cancel','Закрыть',()=>{
      picking=false;picks=[];
      updatePicks();
      pickStart.focus({preventScroll:true});
    });
    pickBar.append(status,preview,copy,cancel,text);
    pickStart=button('vm-pick-start','Создать подборку',()=>{
      picking=true;updatePicks();
      grid.firstElementChild?.focus({preventScroll:true});
    });
  }
  function seriesCovers(){
    const series=new Map();
    for(const item of photos){
      if(!item.series)continue;
      if(!series.has(item.series))series.set(item.series,[]);
      series.get(item.series).push(item);
    }
    if(!series.size)return;
    const group=node('div','vm-gallery-series');
    group.append(node('span','','Серии'));
    for(const [name,items] of series){
      const first=Math.max(0,items.findIndex(o=>o.seriesCover));
      const card=button('vm-series','',()=>open(first,card,{kind:'series',items}));
      const img=node('img');
      img.src=items[first].thumb;img.alt='';img.loading='lazy';
      card.setAttribute('aria-haspopup','dialog');
      card.append(img,node('b','',name),node('small','',countText(items.length)));
      group.append(card);
    }
    gallery.append(group);
  }
  function renderGrid() {
    shown=category===null ? photos : photos.filter(o=>o.category===category);
    for (const [key,button] of filters) button.setAttribute('aria-pressed',String(category===key));
    grid.replaceChildren(...shown.map((item,k)=>{
      const tile=node('button','vm-photo');
      tile.type='button';
      tile.dataset.shot=item.id;
      tile.classList.toggle('vm-featured',item.featured);
      tile.setAttribute('aria-haspopup','dialog');
      const img=node('img');
      img.alt='';
      img.loading='lazy';
      img.decoding='async';
      img.width=item.width;
      img.height=item.height;
      img.onerror=()=>{
        // Не скачиваем полноразмерный файл при ошибке миниатюры.
        img.replaceWith(node('span','vm-photo-error','Нет превью'));
      };
      img.src=item.thumb;
      tile.append(img);
      if (item.title) {
        tile.title=item.title;
        const label=node('span','vm-photo-label');
        if(!/^Кадр\s+\d+$/i.test(item.title))label.append(node('span','',pad(k+1)));
        label.append(node('b','',item.title));
        tile.append(label);
      } else {
        tile.setAttribute('aria-label',photoName(item,k));
      }
      tile.onclick=()=>picking?pick(item):open(k,tile);
      return tile;
    }));
    lastWidth=grid.clientWidth;
    arrange(grid,shown);
    updatePicks();
  }
  function section() {
    const header=node('header','section-title vm-gallery-head');
    const heading=node('h2','','Галерея');
    heading.id='gallery-heading';
    const name=node('div','vm-gallery-name');
    name.append(heading,node('span','','Ashes World'));
    const tabs=node('div','vm-gallery-filters');
    tabs.setAttribute('role','group');
    tabs.setAttribute('aria-label','Темы галереи');
    const counts=new Map([[null,photos.length]]);
    for (const o of photos) counts.set(o.category,(counts.get(o.category)||0)+1);
    filters=new Map();
    if(counts.size<=2){
      tabs.append(node('span','vm-gallery-count',countText(photos.length)));
      counts.clear();
      category=null;
    }
    for (const [key,total] of counts) {
      const button=node('button','vm-gallery-filter');
      button.type='button';
      button.append(node('span','',key??'Все'),node('small','',total));
      button.onclick=()=>{
        if (category===key) return;
        category=key;
        renderGrid();
      };
      filters.set(key,button);
      tabs.append(button);
    }
    pickBar=pickStart=null;
    picking=false;picks=[];
    // В редакторе и автономном файле могут быть локальные кадры.
    canShare=window.top===window.self&&/^https?:$/.test(location.protocol)&&location.pathname!=='/preview'
      &&photos.every(item=>item.published);
    if(canShare&&photos.length>1){
      selection();
      tabs.append(pickStart);
    }
    header.append(name,tabs);
    grid=node('div','vm-gallery-grid');
    gallery.replaceChildren(header);
    seriesCovers();
    if(pickBar)gallery.append(pickBar);
    gallery.append(grid);
    renderGrid();
    if (window.ResizeObserver) {
      resize=new ResizeObserver(()=>{
        if (grid.clientWidth===lastWidth) return;
        lastWidth=grid.clientWidth;
        arrange(grid,shown);
      });
      resize.observe(grid);
    }
  }

  const part=cls=>viewer.querySelector('.vm-shot-'+cls);
  const control=key=>viewer.querySelector('[data-shot-action="'+key+'"]');
  const primary=()=>deck?.items[current];
  function photoHash(item){
    if(deck.kind==='series')return '#series-'+item.id;
    if(deck.kind==='picks')return picksHash(deck.items)+(current?'~'+current:'');
    return '#shot-'+item.id;
  }
  function saveHash(push=false) {
    const url=photoHash(primary());
    if (url===location.hash) return;
    try {
      if (push) history.pushState({shotId:primary().id},'',url);
      else history.replaceState(history.state?.shotId ? {shotId:primary().id} : null,'',url);
    } catch {
      // Некоторые браузеры ограничивают History API при открытии автономной HTML-копии.
      if (push) location.hash=url;
      else location.replace(url);
    }
  }
  function open(index,from,group={kind:'photo',items:shown}) {
    if(!group.items[index])return;
    deck=group;
    current=index;
    if (!viewer) initViewer();
    if (!viewer.open) {
      opener=from;
      viewer.showModal();
      control('close').focus({preventScroll:true});
    }
    paintViewer();
    saveHash(Boolean(from));
  }
  function advance(dir) {
    const n=deck.items.length;
    if (n<2) return;
    current=(current+dir+n)%n;
    paintViewer();
    saveHash();
  }
  function closeViewer() {
    if (!viewer?.open) return;
    viewer.close();
    frame.replaceChildren();
    if (opener?.isConnected && !document.querySelector('dialog[open]')) opener.focus({preventScroll:true});
    opener=null;
    deck=null;
    current=-1;
  }
  function dismiss() {
    // Возврат закрывает окно через hashchange. Если сначала снять
    // модальность, браузер успеет прокрутить к началу раздела.
    if (history.state?.shotId===primary().id) {
      history.back();
      return;
    }
    closeViewer();
    history.replaceState(null,'','#gallery');
    gallery.scrollIntoView({behavior:'instant'});
    grid.querySelector('button')?.focus({preventScroll:true});
  }
  function followHash() {
    const hash=location.hash;
    gallery.querySelector('.vm-gallery-message')?.remove();
    if(hash.startsWith('#picks-')&&canShare&&photos.length){
      const [ids,offset]=hash.slice(7,7+maxPicks*66+4).split('~');
      const bank=new Map(photos.map(o=>[o.id,o]));
      const items=Array.from(new Set(ids.split('.',maxPicks))).map(id=>bank.get(id)).filter(Boolean);
      if(items.length){
        const index=items.indexOf(bank.get(ids.split('.')[Number(offset)]));
        open(Math.max(0,index),null,{kind:'picks',items});
        return;
      }
      const notice=node('p','vm-gallery-message','Снимки из этой подборки больше недоступны. Открой другой кадр из галереи.');
      notice.setAttribute('role','status');
      gallery.querySelector('header').after(notice);
      requestAnimationFrame(()=>gallery.scrollIntoView({behavior:'instant'}));
    }
    if(hash.startsWith('#series-')){
      const item=photos.find(o=>o.id===hash.slice(8));
      if(item?.series){
        const items=photos.filter(o=>o.series===item.series);
        open(items.indexOf(item),null,{kind:'series',items});
        return;
      }
    }
    if (hash.startsWith('#shot-')) {
      const id=hash.slice(6);
      if (photos.some(o=>o.id===id)) {
        if (!shown.some(o=>o.id===id)) {
          category=null;
          renderGrid();
        }
        if (!viewer?.open || deck.kind!=='photo'||primary()?.id!==id) open(shown.findIndex(o=>o.id===id),null);
        return;
      }
    }
    closeViewer();
  }

  function zoom(on,point) {
    const img=frame.querySelector('img');
    if (!img) return;
    const rect=img.getBoundingClientRect();
    const x=point ? (point.clientX-rect.left)/rect.width : .5;
    const y=point ? (point.clientY-rect.top)/rect.height : .5;
    const factor=img.naturalWidth>frame.clientWidth || img.naturalHeight>frame.clientHeight ? 1 : 2;
    frame.classList.toggle('vm-zoomed',on);
    img.style.width=on ? img.naturalWidth*factor+'px' : '';
    img.style.height=on ? img.naturalHeight*factor+'px' : '';
    frame.scrollLeft=on ? img.offsetWidth*x-frame.clientWidth/2 : 0;
    frame.scrollTop=on ? img.offsetHeight*y-frame.clientHeight/2 : 0;
    const button=control('zoom');
    button.setAttribute('aria-pressed',String(on));
    button.title=on?'Уместить в окне':'Увеличить';
    button.setAttribute('aria-label',button.title);
  }
  function paintViewer() {
    const item=primary(), image=node('img');
    const count=deck.items.length;
    viewer.setAttribute('aria-label',photoName(item,current));
    part('title').textContent=item.title;
    part('title').hidden=!item.title;
    part('count').textContent=pad(current+1)+' / '+pad(count);
    part('dimensions').textContent=item.width+' × '+item.height;
    const prefix=deck.kind==='series'?item.series:deck.kind==='picks'?'Подборка':'';
    part('category').textContent=(prefix?prefix+' · ':'')+item.category;
    part('category').title=part('category').textContent;
    part('caption').textContent=item.caption;
    part('caption').hidden=!item.caption;
    part('details').tabIndex=item.title||item.caption?0:-1;
    part('bottom').hidden=count===1&&!item.title&&!item.caption;
    part('details').scrollTop=0;
    for (const key of ['prev','next']) control(key).hidden=count<2;
    control('zoom').disabled=true;
    image.alt=item.title||item.caption||photoName(item,current);
    image.width=item.width;
    image.height=item.height;
    image.draggable=false;
    image.decoding='async';
    const note=node('span','vm-shot-notice','Загрузка кадра…');
    frame.replaceChildren(image,note);
    frame.setAttribute('aria-busy','true');
    zoom(false);
    image.onload=()=>{
      if (!frame.contains(image)) return;
      image.width=image.naturalWidth;
      image.height=image.naturalHeight;
      frame.setAttribute('aria-busy','false');
      control('zoom').disabled=false;
      note.remove();
    };
    image.onerror=()=>{
      if (!frame.contains(image)) return;
      frame.setAttribute('aria-busy','false');
      image.remove();
      note.textContent='Не удалось загрузить кадр.';
      const retry=node('button','','Повторить');
      retry.type='button';
      retry.onclick=()=>{control('close').focus({preventScroll:true});paintViewer();};
      note.append(retry);
    };
    image.src=item.src;
  }

  function gestures() {
    let drag;
    const zoomed=()=>frame.classList.contains('vm-zoomed');
    function start(e) {
      if (!e.isPrimary || e.button!==0 || !e.target.matches('img,.vm-shot-frame')) {
        drag=null;
        return;
      }
      drag={x:e.clientX,y:e.clientY,left:frame.scrollLeft,top:frame.scrollTop,pan:zoomed(),onImage:e.target.tagName==='IMG'};
      frame.setPointerCapture(e.pointerId);
    }
    function move(e) {
      if (!drag || !drag.pan) return;
      frame.scrollLeft=drag.left+drag.x-e.clientX;
      frame.scrollTop=drag.top+drag.y-e.clientY;
    }
    function finish(e) {
      if (!drag) return;
      const {x,y,pan,onImage}=drag;
      drag=null;
      const dx=e.clientX-x,dy=e.clientY-y;
      if (onImage && Math.hypot(dx,dy)<7 && !control('zoom').disabled) zoom(!pan,e);
      else if (!pan && Math.abs(dx)>44 && Math.abs(dx)>Math.abs(dy)*1.5) advance(dx<0 ? 1 : -1);
    }
    frame.onpointerdown=start;
    frame.onpointermove=move;
    frame.onpointerup=finish;
    frame.onpointercancel=frame.onlostpointercapture=()=>{drag=null;};
    control('zoom').onclick=()=>zoom(!zoomed());
    viewer.onkeydown=e=>{
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key==='ArrowRight') advance(1);
      else if (e.key==='ArrowLeft') advance(-1);
      else if (['+','=','-','0'].includes(e.key) && !control('zoom').disabled) zoom(e.key==='+' || e.key==='=');
      else return;
      e.stopPropagation();
      e.preventDefault();
    };
  }
  function initViewer() {
    viewer=node('dialog');
    viewer.id='shot-viewer';
    viewer.setAttribute('aria-describedby','shot-caption');
    const icon=(key,name,path)=>
      '<button type="button" data-shot-action="'+key+'" title="'+name+'" aria-label="'+name+'">'+
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65"><path d="'+path+'"/></svg></button>';
    viewer.innerHTML=
      '<div class="vm-shot-bar">'+
        '<span class="vm-shot-count" aria-live="polite"></span>'+
        '<span class="vm-shot-category"></span><span class="vm-shot-dimensions"></span>'+
        icon('zoom','Увеличить','M10 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14M15 15l6 6M6 10h8m-4-4v8')+
        icon('close','Закрыть','M5 5l14 14M19 5 5 19')+
      '</div>'+
      '<div class="vm-shot-frame"></div>'+
      '<div class="vm-shot-bottom">'+
        icon('prev','Предыдущий кадр','M20 12H4M11 5l-7 7 7 7')+
        '<div class="vm-shot-details" tabindex="0">'+
          '<h3 class="vm-shot-title" id="shot-title"></h3><p class="vm-shot-caption" id="shot-caption"></p>'+
        '</div>'+
        icon('next','Следующий кадр','M4 12h16M13 5l7 7-7 7')+
      '</div>';
    frame=part('frame');
    document.body.append(viewer);
    control('prev').onclick=()=>advance(-1);
    control('next').onclick=()=>advance(1);
    control('close').onclick=dismiss;
    viewer.oncancel=e=>{e.preventDefault();dismiss();};
    gestures();
  }

  function setItems(items) {
    const seen=new Set();
    photos=[];
    for (const item of Array.isArray(items)?items:[]) {
      const src=item?.src || item?.thumb;
      if (!item || typeof item.id!=='string' || !/^[a-zA-Z0-9_-]+$/.test(item.id) || seen.has(item.id)
          || !Number.isSafeInteger(item.width) || !Number.isSafeInteger(item.height)
          || item.width<1 || item.height<1 || !localImage(item.thumb) || !localImage(src)) continue;
      seen.add(item.id);
      photos.push({
        id:item.id, title:String(item.title||'').trim(),
        category:String(item.category||'').trim() || 'Без категории', caption:String(item.caption||'').trim(),
        featured:item.featured===true,series:String(item.series||'').trim(),seriesCover:item.seriesCover===true,
        published:item.published!==false,
        width:item.width,height:item.height,thumb:item.thumb,src
      });
    }
    resize?.disconnect();
    closeViewer();
    gallery.hidden=!photos.length;
    for (const link of links) link.hidden=gallery.hidden;
    if (gallery.hidden) {
      canShare=false;
      shown=[];
      category=null;
      gallery.replaceChildren();
      grid=filters=null;
      return;
    }
    if (!photos.some(item=>item.category===category)) category=null;
    section();
    followHash();
  }
  window.VollmondGallery={setItems};
  window.addEventListener('hashchange',followHash);
  if (!window.ResizeObserver) window.addEventListener('resize',()=>{if(grid)arrange(grid,shown);});
  let initial=[];
  if (source) {
    try { initial=JSON.parse(source.textContent); }
    catch { console.warn('Не удалось прочитать список снимков.'); }
  }
  setItems(initial);
  if (location.hash==='#gallery' && !gallery.hidden) {
    requestAnimationFrame(()=>{if(location.hash==='#gallery')gallery.scrollIntoView({behavior:'instant'});});
  }
})();
