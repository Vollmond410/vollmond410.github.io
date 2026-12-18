(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const root = document.documentElement, hero = $('.hero');
  const box = $('#channel'), input = $('#channel-input'), log = $('.ch-log');
  const motion = () => !root.classList.contains('paused') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const onCover = () => !document.hidden && !$('#work').open && !box.open &&
    hero.getBoundingClientRect().bottom > Math.min(290, innerHeight * .42);
  const codeKey = 'vollmond.signal03';
  let unlocked = false, signal, manualLight = false, lastInput = performance.now(), transmission = -1;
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
  function resetIdle(){lastInput=performance.now();}
  for(const ev of ['pointermove','pointerdown','keydown','scroll','visibilitychange'])
    document.addEventListener(ev,resetIdle,{passive:true});
  window.vmChannel={
    connect(fn){signal=fn;},
    radio,showMessage,blackout,
    hasTape:()=>unlocked,
    draw(ctx,left,top,scale){
      const seconds=(performance.now()-lastInput)/1000;
      if(seconds<38 || !motion() || !onCover())return;
      if(seconds>41){resetIdle();return;}
      adjustHood(ctx,left,top,scale,seconds-38);
    }
  };
  // Рука поднимается со стороны, закрытой плечом. Координаты в системе обложки.
  // Лучезапястный сустав ведёт движение, пальцы смыкаются только у края ткани.
  function adjustHood(c,left,top,k,t) {
    const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
    const lift=ease(t/1.23)*(1-ease((t-1.78)/1.22));
    const grip=ease((t-1.06)/.25)*(1-ease((t-1.72)/.18));
    const tug=grip*Math.sin(Math.PI*ease((t-1.31)/.5));
    const x=1051-24*lift-56*Math.sin(lift*Math.PI)-9*tug;
    const y=653-355*lift+7*tug;
    c.save();
    c.translate(left,top);c.scale(k,k);
    c.globalAlpha=1;
    // Маска плечевого ремня и воротника.
    c.clip(new Path2D('M810 40 H1180 V360 L1116 399 Q1091 412 1060 433 C1000 473 973 536 966 618 L917 804 H810 Z'));
    function leather(x1,y1,x2,y2,r0,r1,lit) {
      const length=Math.hypot(x2-x1,y2-y1);
      c.save(); c.translate(x1,y1); c.rotate(Math.atan2(y2-y1,x2-x1));
      const grad=c.createLinearGradient(0,-r1,0,r1);
      ['#435463','#1c252d','#0e161c','#18232c','#070c10'].forEach((col,i)=>grad.addColorStop([0,.14,.45,.69,1][i],col));
      c.fillStyle=grad;c.beginPath();c.moveTo(0,-r0);
      c.lineTo(length,-r1);c.arc(length,0,r1,-Math.PI/2,Math.PI/2);
      c.lineTo(0,r0);c.arc(0,0,r0,Math.PI/2,Math.PI*1.5);c.fill();
      c.clip();
      if(length>100){
        // Складки расходятся от согнутого локтя, шов тянется до манжеты.
        for(let i=0;i<9;i++){
          const a=9+i*24+9*Math.sin(i*9), fold=14*Math.cos(i*23);
          c.beginPath();
          c.moveTo(a,-r0);
          c.bezierCurveTo(a-fold,-14,a+fold*2,8,a+fold,r0);
          for(const [w,col] of [[15,'#070d1344'],[8,'#02050966'],[3,'#05080baa']]){
            c.strokeStyle=col;c.lineWidth=w;c.stroke();
          }
          c.translate(5,0);c.lineWidth=1.5;c.strokeStyle='#91b3c442';c.stroke();c.translate(-5,0);
        }
        c.fillStyle='#18202a77';c.fillRect(0,-29,length,9);
        c.fillStyle='#04080d99';c.fillRect(0,-25,length,2);
      }
      let seed=127;
      const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      for(let f=0;f<lit;f++){
        const a=rnd()*(length+r1*2)-r1, b=(rnd()*2-1)*r0;
        c.fillStyle=f%3?'#01030770':'#afc9d643';c.fillRect(a,b,1.3,1.1);
        if(f%8===0){
          c.fillStyle='#0007';c.fillRect(a,b,3,2);
          c.fillStyle='#e2f5ff77';c.fillRect(a+2,b,1,1);
        }
      }
      c.restore();
    }
    const ex=1045-lift*50,ey=y+235;
    leather(ex,ey,x,y+11,72,48,1750);
    leather(x-7,y+28,x,y+11,44,40,130);
    // Влажный край капюшона вытягивается и опускается в захвате.
    if(grip){
      c.save();c.globalAlpha=grip;
      c.beginPath();c.moveTo(1107,185);c.quadraticCurveTo(1078,206,1078-10*tug,216+8*tug);
      c.quadraticCurveTo(1098,270,1112,309);c.lineTo(1105,238);
      const fold=c.createLinearGradient(1070,220,1110,220);
      fold.addColorStop(0,'#2f424e');fold.addColorStop(.55,'#121c23');fold.addColorStop(1,'#10192200');
      c.fillStyle=fold;c.fill();c.restore();
    }
    c.translate(x,y);
    c.rotate(-.8*(1-lift)-.09*tug);
    leather(0,0,20,-42,33,39,410);
    for(let i=0;i<4;i++){
      const a=i*13-6, b=-47-i*5;
      const jx=a+11+grip*12,jy=b-23+4*i;
      leather(a,b,jx,jy,10,9,65);
      leather(jx,jy,jx+12+grip*7,jy-12+grip*21,9,8,55);
    }
    leather(34,-17,58,-34-grip*10,13,10,62);
    c.restore();
  }
})();
