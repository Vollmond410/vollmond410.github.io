// Один справочник для карточки «Документация» и раздела внутри КОНТУРа.
window.mountCommandLab=el=>{
  const book=window.commandBook;
  const root=document.createElement('div');
  root.className='cmd-lab';
  const icon=d=>'<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
  const magnifier=icon('M14 8a6 6 0 1 1-12 0 6 6 0 0 1 12 0M12 12l6 6');
  const restart=icon('M2 3v6h6M3 9a7 7 0 1 1 1 6');
  const play=icon('M5 3l11 7-11 7Z'),pause=icon('M7 3v14M13 3v14');
  const step=icon('M3 4l9 6-9 6ZM16 3v14');
  const center=icon('M2 7V2h5m6 0h5v5m0 6v5h-5m-6 0H2v-5M13 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0');
  root.innerHTML=`
    <div class="cmd-machines" role="group" aria-label="Стойка или панель станка">
      <button type="button" data-controller="fanuc"><b>FANUC <span>0i-MF Plus</span></b><small>Фрезерный · SINO V-10B</small></button>
      <button type="button" data-controller="gsk"><b>GSK<span>980TDi</span></b><small>Токарный · ТС1625Ф3</small></button>
      <button type="button" data-controller="panels">${icon('M1 4h18v12H1zM4 8h2m2 0h2m2 0h2m1 0h1M5 12h10')}Панели</button>
    </div>
    <div class="cmd-work">
      <div class="cmd-library">
        <div class="cmd-search">
          ${magnifier}<input type="search" aria-label="Поиск команды по коду или названию" placeholder="Код или название" autocomplete="off" spellcheck="false" maxlength="80" enterkeyhint="search">
          <button type="button" data-picker aria-controls="cmd-results" aria-expanded="false" aria-label="Список команд">${icon('M4 7l6 6 6-6')}</button>
        </div>
        <div id="cmd-results">
          <div class="cmd-filter" role="group" aria-label="Группа команд">
            <button type="button" data-filter="">Все</button><button type="button" data-filter="G">G</button><button type="button" data-filter="M">M</button>
            <span role="status"></span>
          </div>
          <div class="cmd-list" role="group" aria-label="Команды стойки"></div>
        </div>
      </div>
      <div class="cmd-detail">
        <div class="cmd-info" aria-live="polite" aria-atomic="true">
          <small hidden></small>
          <div><strong></strong><b></b></div>
          <p></p>
        </div>
        <div class="cmd-stage">
          <div class="cmd-view" role="img"></div>
          <span class="cmd-pos"></span>
          <div class="cmd-camera">
            <button type="button" data-flat aria-label="Плоская проекция">2D</button>
            <button type="button" data-center aria-label="Вернуть исходный ракурс" title="Вернуть исходный ракурс">${center}</button>
          </div>
          <span class="cmd-readout"></span>
        </div>
        <div class="cmd-program" role="group" aria-label="Последовательность кадров" hidden></div>
        <div class="cmd-phase"><span></span><b></b></div>
        <div class="cmd-playback">
          <button type="button" data-start title="В начало" aria-label="В начало">${restart}</button>
          <button type="button" data-play></button>
          <button type="button" data-step title="Следующий шаг" aria-label="Следующий шаг">${step}</button>
          <input type="range" min="0" max="1000" value="0" aria-label="Ход симуляции">
          <select aria-label="Скорость показа"><option value=".25">×0,25</option><option value=".5">×0,5</option><option value="1" selected>×1</option><option value="2">×2</option></select>
        </div>
        <div class="cmd-settings">
          <label class="cmd-optional" hidden><input type="checkbox" checked>Условная остановка M01</label>
          <label class="cmd-param" hidden><span></span><input type="range"><output></output></label>
          <div class="cmd-rpm"></div>
        </div>
        <div class="cmd-foot">
          <small></small>
          <button type="button" data-compare></button>
        </div>
      </div>
    </div>
    <div class="cmd-panels" hidden></div>`;
  el.replaceChildren(root);
  const q=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
  const work=q('.cmd-work'),panels=q('.cmd-panels'),list=q('.cmd-list'),search=q('.cmd-search input');
  const picker=q('[data-picker]'),scrub=q('.cmd-playback input'),speed=q('select');
  const run=q('[data-play]'),next=q('[data-step]'),compare=q('[data-compare]'),host=q('.cmd-view');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let unit='fanuc',record,filter='',plan,playing=false,t=0,rpm=900,raf,last,dead=false;
  const params={};
  const tuning=[
    [['cw','ccw','planeXY','planeZX','planeYZ','threePoint'],'radius','Радиус R','мм',9,20,18],
    [['dwell','drillDwell'],'delay','Выдержка','с',1,10,3],
    [['absolute','relative'],'xWord','Значение X','мм',4,28,20],
    [['drill'],'depth','Глубина','мм',3,10,10],
    [['peck','chipBreak'],'peckSize','Шаг Q','мм',2,6,4],
    [['initial','plane'],'clearance','Уровень R','мм',2,12,4],
    [['longitudinal'],'diameter','Диаметр','мм',24,32,28],
    [['facing'],'facingDepth','Припуск','мм',1,8,3],
    [['minute'],'perMinute','Подача F','мм/мин',90,360,180,10],
    [['revolution'],'perRev','Подача F','мм/об',.1,.4,.2,.01],
    [['css'],'velocity','Скорость резания','м/мин',30,120,60],
    [['limitRpm'],'cap','Предел','об/мин',800,1100,900,50]
  ];
  function configure(){
    const option=tuning.find(([types])=>types.includes(record.motion));
    const control=q('.cmd-param input'),output=q('.cmd-param output');
    q('.cmd-param').hidden=!option;
    if(!option)return;
    const [,key,label,unitText,min,max,base,step=1]=option;
    const format=value=>String(value).replace('.',',')+' '+unitText;
    q('.cmd-param span').textContent=label;
    Object.assign(control,{min,max,step,value:params[key]??base});
    control.setAttribute('aria-label',label+', '+unitText);
    output.textContent=format(control.value);
    control.oninput=()=>{
      params[key]=control.valueAsNumber;
      output.textContent=format(control.value);
      compile();
    };
  }
  const view=window.createCommandView(host,draw);
  const other=()=>unit==='fanuc'?'gsk':'fanuc';
  const name=k=>k==='fanuc'?'FANUC':'GSK';
  function pressed(buttons,attr,value){
    for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset[attr]===value));
  }
  function toggleList(open){
    root.classList.toggle('is-picking',open);
    picker.setAttribute('aria-expanded',String(open));
  }
  function switchUnit(key,preferred=record?.code){
    setPlaying(false);
    pressed(all('[data-controller]'),'controller',key);
    toggleList(false);
    panels.hidden=key!=='panels';work.hidden=!panels.hidden;
    if(!panels.hidden){
      if(!panels.childElementCount)window.mountExhibit(panels,'docs');
      return;
    }
    unit=key;
    const available=book[key].find(r=>r.code===preferred);
    if(!available||!matches(available))search.value=filter='';
    choose(available||book[key].find(r=>r.code==='G02'));
    if(!available){
      const notice=q('.cmd-info small');
      notice.textContent=preferred+' в подборке '+name(key)+' нет. Открыта команда '+record.code+'.';
      notice.hidden=false;
    }
    results(true);
  }
  function compile(){
    plan=window.createCommandPath(unit==='gsk',record.motion,rpm,params);
    view.select(unit==='gsk',plan);
    q('.cmd-rpm').hidden=!plan.usesRpm;
    q('.cmd-optional').hidden=plan.motion!=='optional';
    const blocks=q('.cmd-program');
    blocks.hidden=!plan.program;
    blocks.replaceChildren();
    if(plan.program)for(const step of plan.steps){
      const b=document.createElement('button');
      b.type='button';b.textContent=step.block;b.title=step.name;
      b.onclick=()=>seek(step.time/plan.duration);
      blocks.append(b);
    }
    draw();
  }
  function choose(row){
    record=row;t=0;
    q('.cmd-info small').hidden=true;
    q('.cmd-info strong').textContent=row.code;
    q('.cmd-info b').textContent=row.title;
    q('.cmd-info p').textContent=row.description;
    q('.cmd-foot small').textContent=row.source;
    const alt=book[other()].find(r=>r.code===row.code);
    compare.hidden=!alt;
    compare.textContent=alt?name(other())+' · '+(alt.title===row.title?row.code:alt.title)+' →':'';
    host.setAttribute('aria-label',name(unit)+' · '+row.code+' · '+row.title);
    pressed(all('[data-code]'),'code',row.code);
    configure();compile();
    setPlaying(!reduce.matches);
  }
  const clean=text=>text.trim().toLowerCase().replaceAll('ё','е');
  function matches(row){
    if(!row.code.startsWith(filter))return false;
    const query=clean(search.value).replace(/^г(?=\s*\d)/,'g').replace(/^м(?=\s*\d)/,'m');
    const code=query.match(/^([gm])\s*(\d{1,2})$/);
    if(code&&code[2]==='9')return row.code.startsWith(code[1].toUpperCase()+'9');
    if(code)return row.code===code[1].toUpperCase()+code[2].padStart(2,'0');
    if(/^[gm]$/.test(query))return row.code.startsWith(query.toUpperCase());
    const haystack=clean([row.code,row.title,row.description,row.keywords].join(' '));
    return query.split(/\s+/).every(word=>haystack.includes(word));
  }
  function results(centerActive=false){
    const hits=book[unit].filter(matches);
    list.replaceChildren();list.scrollTop=0;
    pressed(all('[data-filter]'),'filter',filter);
    q('.cmd-filter span').textContent=hits.length+' из '+book[unit].length;
    for(const row of hits){
      const b=document.createElement('button');
      b.type='button';b.dataset.code=row.code;
      b.innerHTML='<b></b><span></span>';b.firstChild.textContent=row.code;b.lastChild.textContent=row.title;
      b.setAttribute('aria-pressed',String(row===record));
      b.onclick=()=>{
        choose(row);toggleList(false);
        if(!b.getClientRects().length)picker.focus({preventScroll:true});
      };
      list.append(b);
      if(row===record&&centerActive)list.scrollTop=b.offsetTop-list.clientHeight/2+b.clientHeight/2;
    }
    if(!hits.length){
      const alt=book[other()].filter(matches);
      const note=document.createElement('p'),action=document.createElement('button');
      note.textContent='В подборке '+name(unit)+' совпадений нет.';
      action.type='button';
      action.textContent=alt.length?'Открыть на '+name(other())+' · '+alt[0].code:'Сбросить поиск';
      action.onclick=()=>{
        if(alt.length)switchUnit(other(),alt[0].code);
        else{search.value=filter='';results(true);search.focus()}
      };
      list.append(note,action);
    }
    return hits;
  }
  for(const button of all('[data-controller]'))button.onclick=()=>switchUnit(button.dataset.controller);
  for(const button of all('[data-filter]'))button.onclick=()=>{
    filter=button.dataset.filter;results();
  };
  compare.onclick=()=>switchUnit(other());
  picker.onclick=()=>toggleList(!root.classList.contains('is-picking'));
  search.onfocus=()=>toggleList(true);
  search.onclick=()=>toggleList(true);
  search.oninput=()=>{
    toggleList(true);
    if(/^[gmгм]\s*\d/i.test(search.value.trim()))filter='';
    const hits=results();
    if(hits.length===1&&hits[0]!==record)choose(hits[0]);
  };
  q('.cmd-library').onkeydown=e=>{
    const current=e.target.closest('[data-code]');
    if(e.key==='Escape'&&(search.value||root.classList.contains('is-picking'))){
      e.preventDefault();e.stopPropagation();
      search.value=filter='';results(true);toggleList(false);
    }else if(e.key==='Enter'&&e.target===search){
      e.preventDefault();list.querySelector('button')?.click();search.blur();
    }else if(['ArrowDown','ArrowUp'].includes(e.key)&&(current||e.target===search)){
      e.preventDefault();toggleList(true);
      const rows=all('.cmd-list button');
      const idx=rows.indexOf(current);
      if(e.key==='ArrowUp'&&idx===0)search.focus();
      else rows[(idx<0?(e.key==='ArrowDown'?0:rows.length-1):idx+(e.key==='ArrowDown'?1:-1))]?.focus();
    }
  };
  root.addEventListener('pointerdown',e=>{if(!e.target.closest('.cmd-library'))toggleList(false)});
  const fmt=n=>(Math.abs(n)<.05?0:n).toFixed(1);
  function draw(){
    if(!plan||dead||work.hidden)return;
    const frame=plan.sample(t),[x,y,z]=frame.point;
    view.draw(t,frame);
    const write=(selector,text)=>{
      const output=q(selector);
      if(output.textContent!==text)output.textContent=text;
    };
    write('.cmd-pos',unit==='gsk'?'XØ '+fmt(2*y)+'   Z '+fmt(x-28):'X '+fmt(x)+'   Y '+fmt(-z)+'   Z '+fmt(y));
    write('.cmd-readout',frame.readout);
    write('.cmd-phase span',(frame.index+1)+' / '+plan.steps.length);
    write('.cmd-phase b',frame.step.name);
    if(plan.program){
      const selected=q('.cmd-program').children[frame.index];
      if(!selected.hasAttribute('aria-current')){
        q('.cmd-program [aria-current]')?.removeAttribute('aria-current');
        selected.setAttribute('aria-current','step');
      }
    }
    scrub.value=Math.round(t*1000);
    scrub.setAttribute('aria-valuetext',frame.step.name+' · '+Math.round(t*100)+'%');
    next.disabled=t>=1;
  }
  function tick(now){
    if(!playing||dead||document.hidden)return;
    const previous=t;
    if(last!=null)t=Math.min(1,t+Math.min(150,now-last)*Number(speed.value)/(plan.duration*1000));
    if(plan.pauseAt!=null&&previous<plan.pauseAt&&t>=plan.pauseAt){
      seek(plan.pauseAt);
      return;
    }
    last=now;draw();
    if(t>=1)setPlaying(false);
    else raf=requestAnimationFrame(tick);
  }
  function setPlaying(on){
    cancelAnimationFrame(raf);playing=on;last=null;
    run.innerHTML=on?pause+'Пауза':play+(t>=1?'Повтор':'Пуск');
    if(on)raf=requestAnimationFrame(tick);
  }
  const seek=fraction=>{t=Math.min(1,fraction);setPlaying(false);draw()};
  q('.cmd-optional input').onchange=e=>{
    params.optionalStop=e.target.checked;
    t=0;compile();setPlaying(!reduce.matches);
  };
  run.onclick=()=>{if(t>=1)t=0;setPlaying(!playing)};
  q('[data-start]').onclick=()=>seek(0);
  next.onclick=()=>{
    const i=plan.sample(t).index;
    seek(i+1<plan.steps.length?plan.steps[i+1].time/plan.duration:1);
  };
  scrub.oninput=()=>seek(scrub.valueAsNumber/1000);
  window.mountRpm(q('.cmd-rpm'),{label:'Шпиндель',value:rpm,min:300,max:2400},n=>{rpm=n;compile()});
  function projection(flat){
    const toggle=q('[data-flat]');
    toggle.textContent=flat&&view.available?'3D':'2D';
    toggle.title=!view.available?'Плоская проекция без WebGL':flat?'Показать 3D-модель':'Показать плоскую проекцию';
    toggle.setAttribute('aria-label',toggle.title);
    q('[data-center]').hidden=flat;
    host.tabIndex=flat?-1:0;
    host.title=flat?'Плоская проекция':'Вращай сцену мышью, пальцем или стрелками';
    view.mode(flat);draw();
  }
  q('[data-flat]').disabled=!view.available;
  q('[data-flat]').onclick=()=>projection(!host.classList.contains('is-flat'));
  q('[data-center]').onclick=()=>{view.reset();draw()};
  host.onkeydown=e=>{
    const arrows={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]};
    if(Object.hasOwn(arrows,e.key)){e.preventDefault();view.rotate(...arrows[e.key])}
  };
  const visibility=()=>{if(playing)setPlaying(true)};
  document.addEventListener('visibilitychange',visibility);
  projection(!view.available);
  switchUnit('fanuc','G02');
  return ()=>{
    dead=true;cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange',visibility);
    view.dispose();
  };
};
