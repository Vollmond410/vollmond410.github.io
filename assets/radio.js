// РС-07С работает в своей сцене. Обмен с сайтом ограничен органами управления
// и снимком показаний. Сообщения из сети или других окон не принимаются.
window.mountRadio=function mountRadio(host,id,mediaTail,inspectModel,loadAsset,loadingSketch){
  const node=document.createElement('section');
  node.className='vm-spectrum';
  node.setAttribute('aria-label','Радиостанция Волна');
  node.innerHTML='<div class="vr-board">'+
    '<div class="vr-display">'+
      '<div class="vr-stage">'+
        '<iframe class="vm-radio-frame" title="Рация Спектр. Поверни корпус мышью. М — меню, F — переворот, Z — дисплей, пробел — передача." allow="microphone \'none\'; camera \'none\'; geolocation \'none\'"></iframe>'+
        '<div class="vr-wait" role="status">Подготовка рации…<progress class="vm-progress" aria-label="Загрузка"></progress></div>'+
        '<span class="vr-mark">РС–07С</span>'+
      '</div>'+
      '<div class="vr-view"><button data-cmd="home" title="Home">Общий вид</button><button data-cmd="focus" title="Z">Дисплей</button><button data-cmd="flip" title="F">Оборот</button></div>'+
    '</div>'+
    '<div class="vr-panel">'+
      '<div class="vr-top"><span class="vr-state">ПРИЁМ</span><span class="vr-strength"></span></div>'+
      '<form class="vr-freq"><label><input aria-label="Частота в мегагерцах" inputmode="decimal" autocomplete="off" maxlength="6" placeholder="000,00"><span>МГц</span></label><button type="submit">Ввод</button></form>'+
      '<div class="vr-memory" role="group" aria-label="Каналы в памяти"></div>'+
      '<div class="vr-monitor" role="status"><span></span><a hidden></a></div>'+
      '<div class="vr-tools">'+
        '<button data-cmd="power" aria-label="Питание" title="Питание"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2v10M7 5a9 9 0 1 0 10 0"/></svg></button>'+
        '<button data-cmd="mast">Антенна</button><button data-cmd="МЕНЮ">Меню</button>'+
      '</div>'+
      '<label class="vr-volume">Звук <input type="range" min="0" max="100" step="5" aria-label="Громкость рации"><output></output></label>'+
      '<button class="vr-ptt" title="Удерживай во время передачи. Пробел в окне рации" aria-label="Удерживать для передачи">Зажми для вызова</button>'+
    '</div></div>';
  host.replaceChildren(node);
  const $=q=>node.querySelector(q);
  const iframe=$('iframe'),display=$('.vr-monitor span'),link=$('.vr-monitor a');
  const dial=$('.vr-freq input'),volume=$('.vr-volume input'),ptt=$('.vr-ptt');
  const wait=$('.vr-wait'),abort=new AbortController(),{signal}=abort;
  const openLinks={barn:'К поиску пикапа',cassette:'К кассетам',restoration:'К ремонту'};
  let live=true,ready=false,timeout,holding=false;
  function handset(){return live&&iframe.contentWindow?.vmHandset}
  function send(key,value){if(ready)handset()?.command(key,value)}
  function setText(el,text){if(el.textContent!==text)el.textContent=text}
  function paint(s){
    if(!ready){
      clearTimeout(timeout);wait.hidden=true;ready=true;
      node.classList.toggle('vr-flat',s.flat);
      $('.vr-mark').textContent=s.flat?'2D · WebGL недоступен':'РС–07С';
    }
    node.classList.toggle('vr-writing',s.panel);
    const tx=s.tx||holding;
    node.classList.toggle('vr-active',tx||s.rx);
    const mode=!s.power?'ОТКЛЮЧЕНО':tx?'ПЕРЕДАЧА':s.rx?'ОТВЕТ':s.locked?'БЛОКИРОВКА':s.busy||s.heading||(s.editing?'НАСТРОЙКА':s.staticOn?'МОНИТОР':'ПРИЁМ');
    setText($('.vr-state'),mode);
    setText($('.vr-strength'),s.power&&s.channel?'Сигнал '+s.level+'%':'');
    if(document.activeElement!==dial)dial.value=s.power?s.freq.replace('.',','):'';
    dial.disabled=!s.power||s.panel;
    $('.vr-freq button').disabled=dial.disabled;
    volume.value=s.volume;
    volume.disabled=!s.power||s.panel;
    setText($('.vr-volume output'),s.volume+'%');
    setText($('[data-cmd=home]'),s.panel?'К корпусу':'Общий вид');
    setText($('[data-cmd=flip]'),s.back?'Лицевая':'Оборот');
    setText($('[data-cmd=mast]'),'Антенна '+s.antennaStep);
    $('[data-cmd=power]').setAttribute('aria-pressed',String(s.power));
    $('[data-cmd=focus]').setAttribute('aria-pressed',String(s.focus));
    $('[data-cmd=flip]').setAttribute('aria-pressed',String(s.back));
    for(const b of node.querySelectorAll('[data-cmd]'))b.disabled=s.panel&&b.dataset.cmd!=='home';
    const item=s.names.find(([,n])=>n===s.freq);
    for(let i=0;i<4;i++){
      const b=buttons[i],[name,f]=s.names[i];
      setText(b.firstChild,'M'+(i+1)+' · '+name);
      setText(b.lastChild,f.replace('.',','));
      b.disabled=!s.power||s.panel;
      b.setAttribute('aria-pressed',String(s.power&&f===s.freq&&!s.editing));
    }
    const note=s.panel?'Рисуй на бумаге. Для отмены нажми Ctrl + Z.':
      !s.cell?'Вставь аккумулятор на задней панели.':
      !s.power?'Поверни левую ручку или нажми кнопку питания.':
      tx?'Отпусти кнопку для приёма ответа.':s.rx?'Входящее сообщение…':
      s.hint||s.notice||(s.mode!=='radio'?'Выбор стрелками. Ввод — открыть, СБР — назад.':
      s.locked?'Переключи «БЛОК» на корпусе.':
      s.editing?'Введи частоту и нажми «Ввод».':
      s.staticOn?'Отключи монитор на боковой панели.':
      item?'На связи «'+item[0]+'». Удерживай кнопку вызова или пробел.':
      'Канал открыт. Удерживай кнопку вызова.');
    setText(display,note);
    link.hidden=!s.link||!Object.hasOwn(openLinks,s.link)||note!==s.notice;
    if(!link.hidden){
      link.href='#demo-'+s.link;
      setText(link,openLinks[s.link]+' →');
    }
    ptt.disabled=!s.power||s.panel;
    ptt.setAttribute('aria-pressed',String(tx));
    setText(ptt,tx?'Передача…':'Зажми для вызова');
  }
  const buttons=Array.from({length:4},(_,i)=>{
    const b=document.createElement('button');
    b.append(document.createElement('span'),document.createElement('small'));
    b.onclick=()=>send('memory',i);
    $('.vr-memory').append(b);
    return b;
  });
  for(const b of node.querySelectorAll('[data-cmd]')){
    b.onclick=()=>{
      send(b.dataset.cmd);
      if(b.dataset.cmd==='МЕНЮ')handset()?.focus();
    };
  }
  volume.oninput=()=>send('volume',Number(volume.value));
  dial.onfocus=()=>dial.select();
  dial.oninput=()=>dial.setCustomValidity('');
  $('.vr-freq').onsubmit=e=>{
    e.preventDefault();
    const str=dial.value.trim().replace(',','.');
    const value=/^\d{4,5}$/.test(str)?Number(str):/^\d{1,3}([.]\d{1,2})?$/.test(str)?Math.round(Number(str)*100):0;
    if(!value||value>99999){
      dial.setCustomValidity('Введи частоту от 0,01 до 999,99 МГц.');dial.reportValidity();return;
    }
    dial.blur();
    send('dial',String(value).padStart(5,'0'));
  };
  function begin(){
    if(!ready||holding||ptt.disabled)return;
    holding=true;send('ptt',true);
  }
  function end(){
    if(!holding)return;
    holding=false;send('ptt',false);
  }
  ptt.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    ptt.setPointerCapture(e.pointerId);begin();
  };
  ptt.onpointerup=ptt.onpointercancel=ptt.onlostpointercapture=end;
  ptt.oncontextmenu=e=>e.preventDefault();
  ptt.onkeydown=e=>{if(['Space','Enter'].includes(e.code)){e.preventDefault();begin()}};
  ptt.onkeyup=ptt.onblur=end;
  window.addEventListener('blur',end,{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)end()},{signal});
  function fault(){
    if(!live)return;
    ready=false;wait.hidden=false;
    const retry=document.createElement('button');retry.type='button';
    retry.textContent='Повторить';retry.onclick=load;
    wait.replaceChildren('Не удалось запустить рацию.',retry);
  }
  iframe.vmEvent=(event,data)=>{
    if(!live)return;
    if(event==='state')paint(data);
    else if(event==='fault')fault();
    else if(event==='close')host.closest('dialog')?.close();
    else if(event==='reply'&&data.link==='cassette'&&!window.vmChannel?.hasTape())window.vmChannel?.radio(true);
  };
  function load(){
    clearTimeout(timeout);ready=false;
    const meter=document.createElement('progress');
    meter.className='vm-progress';
    meter.setAttribute('aria-label','Загрузка рации');
    wait.hidden=false;
    wait.replaceChildren(loadingSketch('devices'),'Подготовка рации…',meter);
    iframe.srcdoc=window.vmSpectrPage;
    timeout=setTimeout(fault,22000);
  }
  load();
  return ()=>{
    clearTimeout(timeout);abort.abort();end();
    const radio=handset();
    live=false;iframe.vmEvent=null;
    radio?.stop();iframe.remove();
  };
};
