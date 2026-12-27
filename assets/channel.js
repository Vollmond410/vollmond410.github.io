(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const root = document.documentElement, hero = $('.hero');
  const box = $('#channel'), input = $('#channel-input'), log = $('.ch-log');
  const motion = () => !root.classList.contains('paused') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const onCover = () => !document.hidden && !$('#work').open && !box.open &&
    hero.getBoundingClientRect().bottom > Math.min(290, innerHeight * .42);
  const codeKey = 'vollmond.signal03';
  let unlocked = false, signal, transmission = -1;
  try { unlocked = localStorage.getItem(codeKey)==='received'; } catch {}
  // Время местное. Утром и вечером яркость и цвет меняются постепенно.
  const clock=$('#sun-time'), auto=$('#local-time'), state=$('#sun-state');
  const presets=hero.querySelectorAll('[data-time]'), clockKey='vollmond.lightMinute';
  const tour=$('#day-tour'), watch=$('#day-clock'), dial=watch.querySelector('span');
  let climate;
  window.getSiteWeather=()=>climate;
  window.setSiteNight=on=>setLight(on?1380:720);
  let cycle=null;
  try {
    const stored=localStorage.getItem(clockKey);
    if(stored!==null && /^\d{1,4}$/.test(stored) && +stored<=1439) {
      auto.checked=false;
      clock.value=stored;
    }
  } catch {}
  function lightNow() {
    const now=new Date();
    if(auto.checked) clock.value=now.getHours()*60+now.getMinutes();
    const mins=+clock.value, h=mins/60;
    const smooth=(a,b)=>{
      const t=Math.max(0,Math.min(1,(h-a)/(b-a)));
      return t*t*(3-2*t);
    };
    const dawn=smooth(5.3,6.6)*(1-smooth(6.6,9.25));
    const sunset=smooth(16.6,19)*(1-smooth(19,20.8));
    const dark=1-smooth(5.35,8.35)+smooth(18.7,22);
    const hhmm=[Math.floor(h),mins%60].map(n=>String(n).padStart(2,'0')).join(':');
    const phase=h<5.5||h>=22?'Ночь':h<7?'Рассвет':h<11?'Утро':h<17?'День':
      h<18.5?'Вечер':h<19.8?'Закат':'Сумерки';
    const text=hhmm+' · '+phase;
    if(state.value!==text) state.value=text;
    if(cycle) dial.textContent=hhmm;
    clock.setAttribute('aria-valuetext',text);
    const variables={
      darkness:dark, dawn, sunset,
      'sun-bright':1-.43*dark+.11*dawn-.075*sunset,
      'sun-warm':.46*dawn+.78*sunset,
      'sun-cold':.2*dark,
      'sky-top':(24-15*smooth(6,11)+17*smooth(16,19))+'%'
    };
    for (const [key,v] of Object.entries(variables)) {
      hero.style.setProperty('--'+key,typeof v==='number'?v.toFixed(4):v);
    }
    hero.classList.toggle('after-hours',dark>.6);
    const weather=hero.dataset.weather;
    if(climate?.weather!==weather||climate.night!==dark){
      const snow=weather==='sleet'?.4:Number(weather==='snow'||weather==='blizzard');
      const wet=weather==='rain'?.8:Number(weather==='storm'||weather==='sleet');
      climate=Object.freeze({weather,night:dark,snow,wet});
      window.dispatchEvent(new CustomEvent('site-weather',{detail:climate}));
    }
    if(root.classList.contains('paused')) hero.dispatchEvent(new Event('lightchange'));
    for(const button of presets) {
      const selected=!cycle && !auto.checked && mins===+button.dataset.time &&
        (!button.dataset.sky||button.dataset.sky===hero.dataset.weather);
      button.setAttribute('aria-pressed',String(selected));
    }
  }
  // Виртуальные часы не перезаписывают сохранённое время. Один оборот — три минуты.
  function dayCycle(on) {
    if(on===Boolean(cycle))return;
    if(on) {
      cycle={auto:auto.checked,minute:clock.value,elapsed:0,last:null};
      auto.checked=false;
      clock.value=330;
      state.setAttribute('aria-live','off');
    } else {
      auto.checked=cycle.auto;
      clock.value=cycle.minute;
      cycle=null;
      dial.textContent='Сутки';
      state.removeAttribute('aria-live');
    }
    const label=on?'Остановить цикл суток':'Сутки за 3 минуты';
    tour.querySelector('span').textContent=label;
    watch.title=label;
    watch.setAttribute('aria-label',label);
    for(const button of [watch,tour]) button.setAttribute('aria-pressed',String(on));
    lightNow();
    if(!on) hero.dispatchEvent(new Event('daycycleend'));
  }
  function advanceDay(now) {
    if(!cycle)return;
    if(now===null || cycle.last===null) {cycle.last=now;return;}
    cycle.elapsed=(cycle.elapsed+now-cycle.last)%180000;
    cycle.last=now;
    const minute=(330+Math.floor(cycle.elapsed/125))%1440;
    if(minute===+clock.value)return;
    clock.value=minute;
    lightNow();
  }
  function setLight(mins) {
    dayCycle(false);
    auto.checked=mins===null;
    if(!auto.checked) clock.value=mins;
    try {
      if(auto.checked) localStorage.removeItem(clockKey);
      else localStorage.setItem(clockKey,clock.value);
    } catch {}
    lightNow();
  }
  clock.addEventListener('input',()=>{
    hero.classList.add('scrub-light');
    setLight(+clock.value);
  });
  for(const type of ['change','blur','pointercancel']) clock.addEventListener(type,()=>hero.classList.remove('scrub-light'));
  auto.addEventListener('change',()=>setLight(auto.checked?null:+clock.value));
  for(const button of presets) button.addEventListener('click',()=>{
    if(button.dataset.sky) $('.weather-options input[value="'+button.dataset.sky+'"]').click();
    setLight(+button.dataset.time);
  });
  lightNow();
  new MutationObserver(lightNow).observe(hero,{attributes:true,attributeFilter:['data-weather']});
  const syncClock=()=>{if(auto.checked && !document.hidden) lightNow();};
  document.addEventListener('visibilitychange',syncClock);
  window.addEventListener('pageshow',syncClock);
  setInterval(syncClock,30000);
  const messages = [
    'Пост 03. Вижу огни у старого ангара. Приём.',
    'Северный мост открыт. До рассвета идём без фар.',
    'Механик вышел на связь. Пикап уже в мастерской.',
    'Нашёл кассету в кабине. На коробке только цифры 03.',
    'Туман у градирен. Ориентир — красный огонь на вышке.'
  ];
  let radioTimer, autoTimer;
  function showMessage(label, delay) {
    clearTimeout(radioTimer);
    $('.radio-status').textContent=label;
    radioTimer=setTimeout(()=>{$('.radio-status').textContent='';},delay);
  }
  function radio(discover) {
    const heard = signal?.();
    transmission = (transmission+1)%messages.length;
    const message = messages[transmission];
    if(discover) {
      unlocked=true;
      try { localStorage.setItem(codeKey,'received'); } catch {}
      showMessage('Канал 03 · В плеере открыта кассета «После смены»',5200);
    } else showMessage('03 / '+message,5900);
    return message+(heard?'':'  ·  Звук выключен');
  }
  function listen() {
    clearTimeout(autoTimer);
    autoTimer=setTimeout(()=>{
      if (onCover() && motion() && $('.sound-toggle').classList.contains('audible') &&
        !$('.radio-status').textContent && $('#weather-panel').hidden) radio(false);
      listen();
    },55000+Math.random()*35000);
  }
  listen();

  // Спрятанный штамп доступен и в полном чертеже, и при ручном сдвиге шторки.
  const stamp=document.createElement('button');
  stamp.type='button';
  stamp.className='channel-stamp';
  stamp.textContent='ЛИСТ 03  /  SHIFT + T';
  stamp.title='Вызвать полевой терминал';
  hero.append(stamp);
  function reveal() {
    stamp.hidden = !root.classList.contains('blueprint') && hero.dataset.view!=='draft';
  }
  new MutationObserver(reveal).observe(hero,{attributes:true,attributeFilter:['data-view']});
  new MutationObserver(reveal).observe(root,{attributes:true,attributeFilter:['class']});
  reveal();

  const history=[], commands = {
    help:'Список команд', about:'Об авторе', projects:'Портфолио', stats:'Статистика',
    weather:'Сменить погоду', night:'День, ночь или night auto для местного времени',
    radio:'Послушать канал 03', music:'Открыть кассетный плеер',
    blueprint:'Режим чертежа', clear:'Очистить экран', exit:'Закрыть терминал'
  };
  const weatherNames=new Map();
  for(const option of hero.querySelectorAll('.weather-options input')){
    weatherNames.set(option.value,option);
    weatherNames.set(option.nextElementSibling.textContent.toLowerCase(),option);
  }
  function print(text,style='') {
    const row=document.createElement('div');
    row.className=style;
    row.textContent=text;
    log.append(row);
    while(log.children.length>70) log.firstElementChild.remove();
    log.scrollTop=log.scrollHeight;
  }
  let cursor=0;
  function show() {
    if(box.open || $('dialog[open]') || hero.classList.contains('observing')) return;
    if(!log.childElementCount) {
      print('ASHES WORLD   /   РАДИОУЗЕЛ 03','ch-mark');
      print('Связь установлена. Выбери команду или введи help.');
    }
    box.showModal();
    input.focus({preventScroll:true});
  }
  function execute(raw) {
    const line=raw.trim().toLowerCase();
    input.value='';
    if(!line)return;
    history.push(line);
    if(history.length>25) history.shift();
    cursor=history.length;
    print('> '+line,'ch-mark');
    const [cmd,arg]=line.split(/\s+/);
    switch(cmd) {
      case 'help':
        for(const [key,value] of Object.entries(commands)) print(key.padEnd(11)+value);
        break;
      case 'clear': log.replaceChildren();break;
      case 'exit': box.close();return;
      case 'weather': {
        const radio=weatherNames.get(line.slice(cmd.length).trim());
        if(!radio){print('weather rain / fog / storm / clear / snow / blizzard / sleet');break;}
        radio.click();
        print('Сейчас — '+radio.nextElementSibling.textContent.toLowerCase()+'.');
        break;
      }
      case 'night':
        setLight(arg==='auto'?null:hero.classList.contains('after-hours')?720:1380);
        print((auto.checked?'По часам · ':'')+state.value);break;
      case 'radio': print(radio(true)); print('Кассета «После смены» доступна в плеере. Введи music.');break;
      case 'music': box.close();location.hash='demo-cassette';return;
      case 'blueprint': box.close();root.dispatchEvent(new Event('draftmode'));location.hash='top';return;
      case 'projects': case 'about': case 'stats': {
        box.close();
        const key=cmd==='projects'?'portfolio':cmd;
        if(location.hash==='#'+key)$('#'+key).scrollIntoView(); else location.hash=key;
        return;
      }
      default: print('Команда не найдена. Введи help.');
    }
    input.focus({preventScroll:true});
  }
  for(const cmd of ['help','projects','stats','weather rain','weather fog','weather storm','weather clear','weather snow','weather blizzard','weather sleet','night','night auto','radio','music','blueprint','about','clear']){
    const b=document.createElement('button');
    b.type='button'; b.textContent=cmd; b.title=commands[cmd.split(' ')[0]];
    b.onclick=()=>execute(cmd);box.querySelector('nav').append(b);
  }
  box.querySelector('form').onsubmit=e=>{e.preventDefault();execute(input.value);};
  input.addEventListener('keydown',e=>{
    if(!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    cursor=Math.max(0, Math.min(history.length,cursor+(e.key==='ArrowUp'?-1:1)));
    input.value=history[cursor]||'';
  });
  box.querySelector('[data-dismiss]').onclick=()=>box.close();
  stamp.onclick=$('.command-key').onclick=show;
  document.addEventListener('keydown',e=>{
    if(e.code!=='KeyT'||!e.shiftKey||e.ctrlKey||e.metaKey||e.altKey||e.repeat||
      e.target.closest('input,textarea,select,[contenteditable=true]')||$('dialog[open]'))return;
    e.preventDefault(); show();
  });
  let surge;
  function blackout() {
    if(!onCover() || !motion())return;
    clearTimeout(surge);
    hero.classList.add('voltage-drop');
    surge=setTimeout(()=>hero.classList.remove('voltage-drop'),950);
  }
  window.vmChannel={
    connect(fn){signal=fn;}, dayCycle,advanceDay,setLight,
    radio,showMessage,blackout,
    hasTape:()=>unlocked
  };
})();
