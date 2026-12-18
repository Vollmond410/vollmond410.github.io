(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const root = document.documentElement, hero = $('.hero');
  const box = $('#channel'), input = $('#channel-input'), log = $('.ch-log');
  const motion = () => !root.classList.contains('paused') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const onCover = () => !document.hidden && !$('#work').open && !box.open &&
    hero.getBoundingClientRect().bottom > Math.min(290, innerHeight * .42);
  const codeKey = 'vollmond.signal03';
  let unlocked = false, signal, manualLight = false, transmission = -1;
  try { unlocked = localStorage.getItem(codeKey)==='received'; } catch {}
  const night = $('#night-shift');
  function setLight() {
    const hour = new Date().getHours();
    if (!manualLight) night.checked = hour >= 22 || hour < 6;
    hero.classList.toggle('after-hours', night.checked);
  }
  setLight();
  night.onchange = () => { manualLight = true; setLight(); };
  setInterval(setLight, 60000);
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
    weather:'Дождь, туман или гроза', night:'Дневной или ночной свет',
    radio:'Послушать канал 03', music:'Открыть кассетный плеер',
    blueprint:'Режим чертежа', clear:'Очистить экран', exit:'Закрыть терминал'
  };
  const weatherNames={rain:'rain',fog:'fog',storm:'storm','дождь':'rain','туман':'fog','гроза':'storm'};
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
    if(box.open || $('dialog[open]')) return;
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
        const name=weatherNames[arg];
        if(!name){print('weather rain  /  weather fog  /  weather storm'); break;}
        const radio=$('.weather-options input[value="'+name+'"]');
        radio.click();
        print('Сейчас — '+radio.nextElementSibling.textContent.toLowerCase()+'.');
        break;
      }
      case 'night':
        night.click();
        print(night.checked?'Ночная смена включена.':'Дневной свет включён.'); break;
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
  for(const cmd of ['help','projects','stats','weather rain','weather fog','weather storm','night','radio','music','blueprint','about','clear']){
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
    connect(fn){signal=fn;},
    radio,showMessage,blackout,
    hasTape:()=>unlocked
  };
})();
