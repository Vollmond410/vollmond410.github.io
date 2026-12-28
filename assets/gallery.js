(() => {
  'use strict';
  const gallery = document.getElementById('gallery');
  if (!gallery) return;
  const source = document.getElementById('gallery-info');
  const links = document.querySelectorAll('#navigation a[href="#gallery"],[data-gallery-link]');
  const pad = n => String(n).padStart(2,'0');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const motion=()=>!reduced.matches&&!document.documentElement.classList.contains('paused');
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  // При object-fit:cover центрируем отмеченную точку, не открывая пустых краёв.
  // Полноразмерное изображение в просмотрщике не обрезается.
  function crop(img){
    const item=img.cropItem;
    if(!item||!img.clientWidth||!img.clientHeight)return;
    const ratio=img.clientWidth*item.height/(img.clientHeight*item.width);
    const position=(p,visible)=>visible>=1?50:clamp((p-50*visible)/(1-visible),0,100);
    img.style.objectPosition=position(item.focus[0],ratio)+'% '+position(item.focus[1],1/ratio)+'%';
  }
  const crops=window.ResizeObserver&&new ResizeObserver(entries=>entries.forEach(({target})=>crop(target)));
  function framePhoto(img,item){
    if(!item.focus)return;
    img.cropItem=item;
    img.style.objectPosition=item.focus.join('% ')+'%';
    crops?.observe(img);
  }
  const ease='cubic-bezier(.22,.74,.24,1)';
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
    const strip=mode==='film'&&items.length>1;
    const layout=items.length===1?'natural':strip?'film':mosaic;
    grid.dataset.layout=layout;
    for(const tile of grid.children){
      tile.style.width=tile.style.marginLeft=tile.style.marginRight='';
      tile.style.removeProperty('--shot-height');
      tile.classList.remove('vm-narrow','vm-featured-neighbor');
    }
    if(layout==='film'){
      const height=Math.min(570,Math.max(165,Math.min(width*(width<590?1.08:.55),innerHeight*.62)));
      for(const [i,item] of items.entries()){
        const tile=grid.children[i];
        const w=Math.min(width*.91,height*item.width/item.height);
        const img=tile.querySelector('img');
        if(img&&w*devicePixelRatio>900&&!navigator.connection?.saveData&&item.src!==item.thumb && !img.dataset.large){
          img.dataset.large='true';
          const fallback=img.onerror;
          img.onerror=()=>{img.onerror=fallback;img.src=item.thumb;};
          img.src=item.src;
        }
        tile.style.width=Math.round(w)+'px';
        if(!i)tile.style.marginLeft=Math.round((width-w)/2)+'px';
        if(i===items.length-1)tile.style.marginRight=Math.round((width-w)/2)+'px';
        tile.style.setProperty('--shot-height',Math.round(w*item.height/item.width)+'px');
      }
      updateStrip();
      return;
    }
    if(layout==='dense'||layout==='wide'){
      const cols=layout==='wide'?2:width<590?2:width<970?3:4;
      const gap=parseFloat(getComputedStyle(grid).columnGap);
      const unit=(width-gap*(cols-1))/cols;
      const height=Math.round(layout==='dense'?unit*.84:Math.min(520,width*(width<590?.46:.32)));
      grid.style.setProperty('--tile-width',Math.floor(unit)+'px');
      grid.style.setProperty('--shot-height',height+'px');
      return;
    }
    if(items.length===1){
      const tile=grid.firstElementChild, item=items[0];
      const scale=Math.min(1,width/item.width,Math.max(240,window.innerHeight*.68)/item.height);
      tile.style.width=Math.floor(scale*item.width)+'px';
      tile.style.setProperty('--shot-height',Math.max(1,Math.floor(scale*item.height))+'px');
      tile.style.marginRight='';
      tile.classList.remove('vm-narrow','vm-featured-neighbor');
      return;
    }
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
  let mode='mosaic',mosaic='natural',stripTools,stripBack,stripNext,stripCount,cover;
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
      framePhoto(img,items[first]);
      card.setAttribute('aria-haspopup','dialog');
      card.append(img,node('b','',name),node('small','',countText(items.length)));
      group.append(card);
    }
    gallery.append(group);
  }
  function showCover(){
    const item=shown.find(o=>o.galleryCover)||shown[0];
    if(!item||cover.dataset.cover===item.id)return;
    cover.dataset.cover=item.id;
    cover.setAttribute('aria-label','Открыть обложку · '+photoName(item,shown.indexOf(item)));
    cover.setAttribute('aria-haspopup','dialog');
    const img=node('img'),label=node('span','vm-cover-label');
    img.loading='lazy';img.decoding='async';img.alt='';
    img.width=item.width;img.height=item.height;
    img.src=navigator.connection?.saveData?item.thumb:item.src;
    img.onerror=()=>{img.onerror=null;img.src=item.thumb;};
    framePhoto(img,item);
    if(item.title)label.append(node('small','',item.category));
    label.append(node('b','',item.title||item.category));
    cover.replaceChildren(img,label,node('span','vm-cover-open','Открыть кадр ↗'));
    cover.onclick=()=>open(shown.indexOf(item),cover);
  }
  function stripIndex(){
    const center=grid.getBoundingClientRect().left+grid.clientWidth/2;
    let active=0, distance=Infinity;
    for(let i=0;i<grid.children.length;i++){
      const rect=grid.children[i].getBoundingClientRect();
      const gap=Math.abs(rect.left+rect.width/2-center);
      if(gap<distance){active=i;distance=gap;}
    }
    return active;
  }
  function updateStrip(){
    stripTools.hidden=mode!=='film'||shown.length<2;
    if(stripTools.hidden)return;
    stripBack.disabled=grid.scrollLeft<2;
    stripNext.disabled=grid.scrollWidth-grid.scrollLeft-grid.clientWidth<2;
    const index=stripBack.disabled?0:stripNext.disabled?shown.length-1:stripIndex();
    stripCount.textContent=pad(index+1)+' / '+pad(shown.length);
  }
  function scrollStrip(index,focus=false,animate=true){
    const tile=grid.children[clamp(index,0,shown.length-1)];
    if(!tile)return;
    grid.scrollTo({left:tile.offsetLeft+(tile.clientWidth-grid.clientWidth)/2,
      behavior:animate&&motion()?'smooth':'instant'});
    if(focus)tile.focus({preventScroll:true});
  }
  function viewOptions(){
    const modes=node('div','vm-gallery-modes');
    modes.setAttribute('role','group');
    modes.setAttribute('aria-label','Вид галереи');
    modes.hidden=photos.length<2;
    for(const [key,text] of [['mosaic','Мозаика'],['film','Фотоплёнка']]){
      const option=button('',text,()=>{
        if(mode===key)return;
        mode=key;
        for(const b of modes.children)b.setAttribute('aria-pressed',String(b===option));
        renderGrid();
      });
      option.dataset.galleryView=key;
      option.setAttribute('aria-pressed',String(mode===key));
      modes.append(option);
    }
    stripTools=node('div','vm-strip-tools');
    stripCount=node('span');
    stripCount.setAttribute('role','status');
    stripBack=button('','←',()=>scrollStrip(stripNext.disabled?shown.length-2:stripIndex()-1));
    stripNext=button('','→',()=>scrollStrip(stripBack.disabled?1:stripIndex()+1));
    stripBack.setAttribute('aria-label','Назад по фотоплёнке');
    stripNext.setAttribute('aria-label','Вперёд по фотоплёнке');
    stripTools.append(stripBack,stripCount,stripNext);
    return modes;
  }
  // Сопоставляем снимки по id, включая случай, когда фильтр изменился в середине перехода.
  function renderGrid() {
    shown=category===null ? photos : photos.filter(o=>o.category===category);
    showCover();
    for (const [key,button] of filters) button.setAttribute('aria-pressed',String(category===key));
    const previous=new Map(Array.from(grid.children,tile=>[tile.dataset.shot,tile]));
    const animate=previous.size&&motion();
    const film=mode==='film'||grid.dataset.layout==='film';
    const before=new Map();
    const bounds=grid.getBoundingClientRect();
    if(animate&&!film)for(const tile of previous.values())before.set(tile,tile.getBoundingClientRect());
    grid.getAnimations({subtree:true}).forEach(a=>a.cancel());
    grid.classList.toggle('vm-single',shown.length===1);
    grid.replaceChildren(...shown.map((item,k)=>{
      const cached=previous.get(item.id);
      if(cached){
        const number=cached.querySelector('.vm-photo-label span');
        if(number)number.textContent=pad(k+1);
        if(!item.title)cached.setAttribute('aria-label',photoName(item,k));
        return cached;
      }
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
      framePhoto(img,item);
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
      tile.onclick=()=>picking?pick(item):open(shown.indexOf(item),tile);
      return tile;
    }));
    lastWidth=grid.clientWidth;
    arrange(grid,shown);
    grid.scrollLeft=0;
    updateStrip();
    updatePicks();
    if(!animate)return;
    // У плёнки свой горизонтальный скролл. Не блокируем его обрезкой мозаики
    // и не смещаем области привязки снимков во время смены режима.
    if(film){
      grid.animate([{opacity:.42},{opacity:1}],{duration:240,easing:ease});
      return;
    }
    const after=Array.from(grid.children,tile=>[tile,tile.getBoundingClientRect()]);
    const height=grid.getBoundingClientRect().height;
    for(const [tile,to] of after){
      const from=before.get(tile);
      if(to.top>innerHeight&&(!from||from.top>innerHeight))continue;
      const start=from&&to.width&&to.height
        ?{transform:'translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px) scale('+
            from.width/to.width+','+from.height/to.height+')'}
        :{transform:'translateY(12px)',opacity:0};
      tile.animate([start,{transform:'none',opacity:1}],{duration:320,easing:ease});
    }
    if(height!==bounds.height)grid.animate([{height:bounds.height+'px',overflow:'clip'},
      {height:height+'px',overflow:'clip'}],{duration:320,easing:ease});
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
    if(filters.size)tabs.classList.add('vm-gallery-topics');
    header.append(name,viewOptions());
    cover=button('vm-gallery-hero','',null);
    grid=node('div','vm-gallery-grid');
    grid.addEventListener('scroll',updateStrip,{passive:true});
    grid.addEventListener('keydown',e=>{
      if(mode!=='film'||!e.target.matches('.vm-photo'))return;
      const i=Array.prototype.indexOf.call(grid.children,e.target);
      const index={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:shown.length-1}[e.key];
      if(index===undefined)return;
      e.preventDefault();
      scrollStrip(index,true);
    });
    const controls=node('div','vm-gallery-controls');
    controls.append(tabs,stripTools);
    gallery.replaceChildren(header,cover,controls);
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
      keyboard=!!from?.matches(':focus-visible');
      viewer.classList.remove('vm-clean');
      control('clean').setAttribute('aria-pressed','false');
      viewer.showModal();
      window.dispatchEvent(new Event('galleryvisibility'));
      control('close').focus({preventScroll:true});
    }
    makeFilm();
    paintViewer(0,0,from?.querySelector('img'));
    saveHash(Boolean(from));
  }
  function advance(dir,offset=0) {
    const n=deck.items.length;
    if (n<2) return;
    current=(current+dir+n)%n;
    paintViewer(Math.sign(dir),offset);
    saveHash();
  }
  function closeViewer() {
    if (!viewer?.open) return;
    const item=primary(), image=frame.querySelector('img');
    const origin=motion()&&opener&&image&&!frame.classList.contains('vm-zoomed')
      ?image.getBoundingClientRect():null;
    generation++;
    play(false);
    clearTimeout(idle);
    clearTimeout(tap);
    focusMove?.cancel();
    lastTap=null;
    clearTimeout(hint);
    clearScene();
    neighbours.clear();
    viewer.close();
    window.dispatchEvent(new Event('galleryvisibility'));
    frame.replaceChildren();
    part('film').replaceChildren();
    part('glow').removeAttribute('src');
    const target=opener&&opener!==cover&&deck.kind==='photo' ? grid.querySelector('[data-shot="'+item.id+'"]') : opener;
    if(mode==='film'&&target?.classList.contains('vm-photo'))scrollStrip(shown.indexOf(item),false,false);
    if(origin&&target?.isConnected){
      const thumb=target.querySelector('img');
      if(thumb){
        const pos=thumb.getBoundingClientRect();
        if(pos.bottom<0||pos.top>innerHeight)thumb.scrollIntoView({block:'center',behavior:'instant'});
        const dest=thumb.getBoundingClientRect();
        const copy=node('img','vm-shot-return');
        copy.src=image.src;copy.alt='';
        Object.assign(copy.style,{top:dest.top+'px',left:dest.left+'px',width:dest.width+'px',height:dest.height+'px'});
        document.body.append(copy);
        const fly=moveFrom(copy,origin,dest);
        if(fly)fly.finished.then(()=>copy.remove(),()=>copy.remove());
        else copy.remove();
      }
    }
    if (target?.isConnected && !document.querySelector('dialog[open]')) target.focus({preventScroll:true});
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

  let idle,tap,lastTap,focusMove,keyboard=false;
  function autoHide(){
    clearTimeout(idle);
    if(!viewer.open||document.hidden||keyboard||viewer.classList.contains('vm-clean'))return;
    idle=setTimeout(()=>{
      if(!drag&&frame.getAttribute('aria-busy')==='false'&&!frame.querySelector('.vm-shot-notice'))clean(true);
    },3200);
  }
  function clean(on){
    clearTimeout(tap);
    clearTimeout(idle);
    lastTap=null;
    if(viewer.classList.contains('vm-clean')!==on){
      const img=frame.querySelector('img');
      const from=img?.getBoundingClientRect();
      const [x,y]=[frame.scrollLeft+frame.clientWidth/2,frame.scrollTop+frame.clientHeight/2];
      viewer.classList.toggle('vm-clean',on);
      control('clean').setAttribute('aria-pressed',String(on));
      if(frame.classList.contains('vm-zoomed')){
        frame.scrollLeft=x-frame.clientWidth/2;
        frame.scrollTop=y-frame.clientHeight/2;
      }else if(img&&!drag&&swap?.playState!=='running'){
        focusMove?.cancel();
        focusMove=moveFrom(img,from,img.getBoundingClientRect());
      }
    }
    if(!on)autoHide();
  }
  function zoom(on,point,animate=true) {
    const img=frame.querySelector('img');
    if(animate&&frame.classList.contains('vm-zoomed')===on)return;
    if (on)play(false);
    if (!img) {frame.classList.remove('vm-zoomed');return;}
    focusMove?.cancel();
    const rect=img.getBoundingClientRect();
    const x=point ? clamp((point.clientX-rect.left)/rect.width,0,1) : .5;
    const y=point ? clamp((point.clientY-rect.top)/rect.height,0,1) : .5;
    const factor=clamp(img.naturalWidth/rect.width,2,4);
    frame.classList.toggle('vm-zoomed',on);
    img.style.width=on ? rect.width*factor+'px' : '';
    img.style.height=on ? rect.height*factor+'px' : '';
    frame.scrollLeft=on ? img.offsetWidth*x-frame.clientWidth/2 : 0;
    frame.scrollTop=on ? img.offsetHeight*y-frame.clientHeight/2 : 0;
    if(animate)focusMove=moveFrom(img,rect,img.getBoundingClientRect());
    const button=control('zoom');
    button.setAttribute('aria-pressed',String(on));
    const action=on?'Уместить в окне':'Увеличить';
    button.title=action+' · двойное нажатие по кадру';
    button.setAttribute('aria-label',action);
  }
  let generation=0, hint, swap, drag, playing=false, timer;
  const neighbours=new Map();
  function makeFilm(){
    const film=part('film'), many=deck.items.length>1;
    control('play').hidden=part('delay').hidden=film.hidden=!many;
    film.replaceChildren();
    if(!many){play(false);return}
    for(const [index,item] of deck.items.entries()){
      const tile=button('vm-shot-thumb','',()=>{if(current!==index)advance(index-current)});
      const thumb=node('img');
      thumb.loading='lazy';thumb.alt='';thumb.src=item.thumb;
      framePhoto(thumb,item);
      tile.setAttribute('aria-label','Кадр '+(index+1)+' · '+(item.title||item.category));
      tile.append(thumb);
      film.append(tile);
    }
  }
  function pointFilm(){
    const film=part('film'),selected=film.children[current];
    if(!selected)return;
    for(const el of film.children){
      el.setAttribute('aria-pressed',String(el===selected));
      el.tabIndex=el===selected?0:-1;
    }
    if(film.contains(document.activeElement))selected.focus({preventScroll:true});
    const x=selected.offsetLeft+(selected.clientWidth-film.clientWidth)/2;
    film.scrollTo({left:x,behavior:motion()?'smooth':'instant'});
  }
  function schedule(){
    clearTimeout(timer);
    if(playing&&!document.hidden&&!drag&&frame.getAttribute('aria-busy')==='false')
      timer=setTimeout(()=>advance(1),1000*Number(part('delay').value));
  }
  function play(on){
    playing=on;
    const btn=control('play');
    btn.setAttribute('aria-pressed',String(on));
    btn.title=on?'Остановить показ':'Слайд-шоу';
    btn.setAttribute('aria-label',btn.title);
    btn.querySelector('path').setAttribute('d',on?'M8 4v16M16 4v16':'M6 4v16l13-8Z');
    part('count').setAttribute('aria-live',on?'off':'polite');
    schedule();
  }
  function warm(){
    const count=deck.items.length, keep=new Set();
    if(count>1&&!navigator.connection?.saveData&&!document.hidden){
      for(const delta of [-1,1])keep.add(deck.items[(current+delta+count)%count].src);
    }
    for(const key of neighbours.keys())if(!keep.has(key))neighbours.delete(key);
    for(const src of keep){
      if(neighbours.has(src))continue;
      const img=new Image();
      img.fetchPriority='low';img.decoding='async';img.src=src;
      neighbours.set(src,img);
    }
  }
  function clearScene(){
    swap?.cancel();
    drag=null;
    const ghost=part('peek');
    ghost.getAnimations().forEach(a=>a.cancel());
    ghost.hidden=true;
    ghost.style.transform='';
    ghost.removeAttribute('src');
    frame.style.transform='';
    part('stage').classList.remove('vm-arriving');
  }
  function moveFrom(el,from,to){
    if(!from?.width||!to.width||!motion())return;
    const dx=from.left+from.width/2-to.left-to.width/2;
    const dy=from.top+from.height/2-to.top-to.height/2;
    return el.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+from.width/to.width+','+from.height/to.height+')'},
      {transform:'none'}],{duration:340,easing:ease});
  }
  const slide=(el,from,to,ms)=>el.animate([from,to].map(dx=>({transform:'translateX('+dx+'px)'})),{duration:ms,easing:ease});
  function paintViewer(direction=0,offset=0,source=null) {
    const item=primary(), id=++generation;
    clearTimeout(timer);
    clearTimeout(hint);
    clearScene();
    clearTimeout(tap);
    lastTap=null;
    zoom(false,null,false);
    const old=frame.querySelector('img');
    const image=neighbours.get(item.src)||new Image();
    neighbours.delete(item.src);
    const start=source?.getBoundingClientRect();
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
    part('details').hidden=!item.title&&!item.caption;
    pointFilm();
    part('details').scrollTop=0;
    for (const key of ['prev','next']) control(key).hidden=count<2;
    control('zoom').disabled=true;
    image.alt=item.title||item.caption||photoName(item,current);
    image.draggable=false;
    image.decoding='async';
    const note=node('span','vm-shot-notice','Загрузка кадра…');
    note.setAttribute('role','status');
    frame.querySelector('.vm-shot-notice')?.remove();
    frame.setAttribute('aria-busy','true');
    hint=setTimeout(()=>{if(id===generation)frame.append(note)},420);
    // Снимок остаётся на экране до готовности хотя бы миниатюры следующего.
    // Не привязываем смену кадра к задержке сети или окончанию анимации.
    let presented=false,done=false;
    function present(img){
      if(id!==generation)return;
      img.draggable=false;
      if(img!==image){
        img.alt=image.alt;
        const ratio=Math.min(1,frame.clientWidth/item.width,frame.clientHeight/item.height);
        img.style.width=Math.round(item.width*ratio)+'px';
        img.style.height=Math.round(item.height*ratio)+'px';
      }
      frame.replaceChildren(img);
      if(presented)return;
      presented=true;
      part('glow').src=item.thumb;
      if(!motion())return;
      if(start){
        part('stage').classList.add('vm-arriving');
        swap=moveFrom(frame,start,img.getBoundingClientRect());
        if(swap)swap.onfinish=()=>part('stage').classList.remove('vm-arriving');
      }else if(direction&&old){
        const width=frame.clientWidth+10,peek=part('peek');
        peek.src=old.src;peek.hidden=false;
        const ms=Math.max(130,300*(1-Math.abs(offset)/width));
        slide(peek,offset,-direction*width,ms).onfinish=()=>{peek.hidden=true;};
        swap=slide(frame,direction*width+offset,0,ms);
      }
    }
    function ready(){
      if(id!==generation||done)return;
      done=true;
      clearTimeout(hint);
      present(image);
      frame.setAttribute('aria-busy','false');
      control('zoom').disabled=false;
      note.remove();
      warm();
      schedule();
      autoHide();
    }
    function failed(){
      if(id!==generation||done)return;
      done=true;
      clearTimeout(hint);
      play(false);
      clean(false);
      frame.setAttribute('aria-busy','false');
      if(!presented&&old)old.remove();
      note.textContent='Не удалось загрузить кадр.';
      const retry=node('button','','Повторить');
      retry.type='button';
      retry.onclick=()=>{control('close').focus({preventScroll:true});paintViewer();};
      note.append(retry);
      frame.append(note);
    }
    if(!image.src)image.src=item.src;
    if(!image.complete||!image.naturalWidth){
      const preview=new Image();
      preview.src=item.thumb;
      const show=()=>{if(!done&&id===generation){present(preview);if(note.isConnected)frame.append(note)}};
      if(preview.complete&&preview.naturalWidth)show();
      else preview.onload=show;
    }
    if(image.decode)image.decode().then(ready,failed);
    else if(image.complete&&image.naturalWidth)ready();
    else {image.onload=ready;image.onerror=failed;}
  }

  function gestures() {
    const zoomed=()=>frame.classList.contains('vm-zoomed');
    // Одно касание показывает или прячет подписи. Двойное увеличивает
    // область под пальцем, сохраняя исходные пропорции кадра.
    function point(e,pan,onImage){
      if(lastTap&&e.timeStamp-lastTap.time<320&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<32){
        clearTimeout(tap);
        lastTap=null;
        if(onImage&&!control('zoom').disabled)zoom(!pan,e);
        return;
      }
      clearTimeout(tap);
      lastTap={x:e.clientX,y:e.clientY,time:e.timeStamp};
      tap=setTimeout(()=>clean(!viewer.classList.contains('vm-clean')),320);
    }
    function start(e) {
      if (!e.isPrimary || e.button!==0 || !e.target.matches('img,.vm-shot-frame')) {
        drag=null;
        return;
      }
      clearTimeout(timer);
      clearTimeout(tap);
      focusMove?.cancel();
      clearScene();
      drag={x:e.clientX,y:e.clientY,left:frame.scrollLeft,top:frame.scrollTop,pan:zoomed(),onImage:e.target.tagName==='IMG',
        dx:0,velocity:0,time:e.timeStamp};
      frame.setPointerCapture(e.pointerId);
    }
    function move(e) {
      if(!drag||!e.isPrimary)return;
      if(drag.pan){
        frame.scrollLeft=drag.left+drag.x-e.clientX;
        frame.scrollTop=drag.top+drag.y-e.clientY;
        return;
      }
      const dx=e.clientX-drag.x, count=deck.items.length;
      if(count<2||(!drag.dx&&Math.abs(dx)<Math.max(6,Math.abs(e.clientY-drag.y))))return;
      drag.velocity=(dx-drag.dx)/Math.max(1,e.timeStamp-drag.time);
      drag.time=e.timeStamp;drag.dx=dx;
      if(!motion())return;
      const dir=dx<0?1:-1,peek=part('peek');
      if(dir!==drag.dir){
        drag.dir=dir;
        peek.src=deck.items[(current+dir+count)%count].thumb;
        peek.hidden=false;
      }
      peek.style.transform='translateX('+(dx+dir*(frame.clientWidth+10))+'px)';
      frame.style.transform='translateX('+dx+'px)';
    }
    function finish(e) {
      if (!drag) return;
      const {x,y,pan,onImage,time,velocity,dx:offset}=drag;
      drag=null;
      const dx=e.clientX-x,dy=e.clientY-y;
      const flick=e.timeStamp-time<90&&Math.abs(velocity)>.45&&Math.abs(dx)>15;
      if(e.type==='pointerup'&&!pan&&deck.items.length>1&&(Math.abs(dx)>44||flick)&&Math.abs(dx)>Math.abs(dy)*1.2){
        advance(dx<0?1:-1,offset);
        return;
      }
      clearScene();
      if(offset&&motion())swap=slide(frame,offset,0,175);
      else if(e.type==='pointerup'&&Math.hypot(dx,dy)<7)point(e,pan,onImage);
      autoHide();
      schedule();
    }
    frame.onpointerdown=start;
    frame.onpointermove=move;
    frame.onpointerup=finish;
    frame.onpointercancel=frame.onlostpointercapture=finish;
    control('zoom').onclick=()=>zoom(!zoomed());
    control('clean').onclick=()=>clean(!viewer.classList.contains('vm-clean'));
    viewer.addEventListener('pointermove',e=>{
      if(drag||e.pointerType!=='mouse'||lastTap)return;
      keyboard=false;
      if(viewer.classList.contains('vm-clean'))clean(false);
      else autoHide();
    });
    viewer.addEventListener('pointerdown',e=>{
      keyboard=false;
      if(!frame.contains(e.target)){clearTimeout(tap);lastTap=null;}
      autoHide();
    });
    viewer.onkeydown=e=>{
      keyboard=true;
      if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&e.code==='KeyH'&&!e.target.matches('select')){
        clean(!viewer.classList.contains('vm-clean'));
        e.preventDefault();
        return;
      }
      if(!['ArrowLeft','ArrowRight','+','=','-','0'].includes(e.key))clean(false);
      if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches('select')) return;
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
        icon('play','Слайд-шоу','M6 4v16l13-8Z')+
        '<select class="vm-shot-delay" aria-label="Интервал слайд-шоу">'+
          [2,4,6,10,15].map(t=>'<option value="'+t+'"'+(t===4?' selected':'')+'>'+t+' с</option>').join('')+
        '</select>'+
        icon('zoom','Увеличить','M10 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14M15 15l6 6M6 10h8m-4-4v8')+
        icon('clean','Скрыть управление · H','M3 9V4h5M16 4h5v5M3 15v5h5M16 20h5v-5')+
        icon('close','Закрыть','M5 5l14 14M19 5 5 19')+
      '</div>'+
      '<div class="vm-shot-stage"><img class="vm-shot-glow" alt=""><img class="vm-shot-peek" hidden alt="">'+
      '<div class="vm-shot-frame"></div></div>'+
      '<div class="vm-shot-bottom">'+
        '<div class="vm-shot-details" tabindex="0">'+
          '<h3 class="vm-shot-title" id="shot-title"></h3><p class="vm-shot-caption" id="shot-caption"></p>'+
        '</div>'+
        icon('prev','Предыдущий кадр','M20 12H4M11 5l-7 7 7 7')+
        '<div class="vm-shot-film" role="group" aria-label="Кинолента"></div>'+
        icon('next','Следующий кадр','M4 12h16M13 5l7 7-7 7')+
      '</div>';
    frame=part('frame');
    document.body.append(viewer);
    control('prev').onclick=()=>advance(-1);
    control('next').onclick=()=>advance(1);
    control('play').onclick=()=>{
      if(frame.classList.contains('vm-zoomed'))zoom(false);
      play(!playing);
    };
    part('delay').onchange=schedule;
    document.addEventListener('visibilitychange',()=>{schedule();autoHide();});
    control('close').onclick=dismiss;
    viewer.oncancel=e=>{e.preventDefault();dismiss();};
    gestures();
  }

  function setItems(items) {
    const seen=new Set();
    photos=[];
    crops?.disconnect();
    mosaic='natural';
    for (const item of Array.isArray(items)?items:[]) {
      const src=item?.src || item?.thumb;
      if (!item || typeof item.id!=='string' || !/^[a-zA-Z0-9_-]+$/.test(item.id) || seen.has(item.id)
          || !Number.isSafeInteger(item.width) || !Number.isSafeInteger(item.height)
          || item.width<1 || item.height<1 || !localImage(item.thumb) || !localImage(src)) continue;
      seen.add(item.id);
      if(item.galleryLayout==='dense'||item.galleryLayout==='wide')mosaic=item.galleryLayout;
      const focus=Array.isArray(item.focus)&&item.focus.length===2&&
        item.focus.every(n=>Number.isInteger(n)&&n>=0&&n<=100)?item.focus:null;
      photos.push({
        id:item.id, title:String(item.title||'').trim(),
        category:String(item.category||'').trim() || 'Без категории', caption:String(item.caption||'').trim(),
        featured:item.featured===true,series:String(item.series||'').trim(),seriesCover:item.seriesCover===true,
        published:item.published!==false,focus,galleryCover:item.galleryCover===true,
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
  window.addEventListener('resize',()=>{if(grid&&(shown.length===1||mode==='film'))arrange(grid,shown);});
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
