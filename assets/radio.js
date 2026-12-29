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
      '<div class="vr-top"><span class="vr-state">ПРИЁМ</span><canvas class="vr-scope" width="216" height="46" aria-hidden="true"></canvas><span class="vr-strength"></span></div>'+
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
  const openLinks={cassette:'К кассетам'};
  let live=true,ready=false,timeout,holding=false;
  let view,cleanupB,clearLighting;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  // Индикатор канала веб-симулятора. При PTT показывается модуляция
  // демонстрационной передачи, доступ к микрофону не запрашивается.
  const scope=$('.vr-scope').getContext('2d');
  let packet,scopeFrame=0;
  const scopeReady=window.vmQuality?.gate(scope.canvas,false)??(()=>true);
  function drawSignal(now){
    scopeFrame=0;
    if(!live||!packet)return;
    const {power,tx,rx,level,channel}=packet;
    const still=reduced.matches||document.documentElement.classList.contains('paused');
    const active=power&&(tx||rx||holding);
    if(active&&!still)scopeFrame=requestAnimationFrame(drawSignal);
    if(active&&!still&&!scopeReady(now))return;
    scope.clearRect(0,0,216,46);
    if(!power)return;
    const t=still?0:now/1000;
    const strength=channel?Math.min(1,Math.max(0,level/100)):0;
    if(active){
      scope.strokeStyle=rx?'#9ae6cb':'#ffc675';
      scope.lineWidth=2.7;
      scope.beginPath();
      for(let x=0;x<=216;x++){
        const u=x*.031-t*8;
        const envelope=.17+.83*Math.pow(Math.sin(u*.87)*Math.cos(.57*u),2);
        const wave=.6*Math.sin(13*u)+.31*Math.sin(23*u)+.09*Math.sin(49*u);
        scope.lineTo(x,23+wave*21*envelope*(rx?.48+.52*strength:1));
      }
      scope.stroke();
    }else{
      for(let i=0;i<18;i++){
        const h=7+i*2;
        scope.fillStyle=i<Math.round(strength*18)?'#9edaca':'#445154';
        scope.fillRect(2+i*12,45-h,8,h);
      }
    }
  }
  function handset(){return live&&iframe.contentWindow?.vmHandset}
  function send(key,value){if(ready)handset()?.command(key,value)}
  function setText(el,text){if(el.textContent!==text)el.textContent=text}
  // Встроенная РС-07С работает со своим Three r128. Берём узлы непосредственно
  // из её документа, без второй копии модели и без изменения пакета с рацией.
  function lightKeys({T,root,renderer,scene,keys,sideKeys,redraw,down}){
    const keyLight=scene.children.find(o=>o.isDirectionalLight);
    const previous=scene.onBeforeRender;
    const after=scene.onAfterRender;
    const covers=[];
    if(window.vmOpticalGlass){
      for(const o of [...root.children]){
        if(!o.isMesh||Math.abs(o.position.z-28.16)>.01||o.geometry.parameters?.width!==89.8)continue;
        const pane=new T.Mesh(o.geometry,window.vmOpticalGlass(T));
        pane.position.copy(o.position);pane.position.z+=.88;
        pane.quaternion.copy(o.quaternion);pane.renderOrder=5;pane.raycast=()=>{};
        root.add(pane);covers.push(pane);
      }
    }
    const glow=new T.PointLight(0xff9a55,0,44);
    root.add(glow);
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;
    keyLight.position.setLength(425);
    keyLight.castShadow=true;
    keyLight.shadow.normalBias=.12;
    keyLight.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?512:1024);
    Object.assign(keyLight.shadow.camera,{left:-175,right:175,top:175,bottom:-175,near:140,far:720});
    keyLight.shadow.camera.updateProjectionMatrix();
    for(const part of root.children){
      if(part.isMesh&&!part.material.transparent&&part.position.z>20)part.receiveShadow=true;
    }
    for(const part of keys.values())part.castShadow=true;
    for(const group of sideKeys)for(const [part] of group)part.castShadow=true;
    const pose=new T.Quaternion(),depths=new Map();
    const rest=new T.Quaternion();
    let rocked=false;
    function moved(part,value){
      if(depths.get(part)===value)return false;
      depths.set(part,value);return true;
    }
    scene.onBeforeRender=function(...args){
      previous?.apply(this,args);
      let dirty=!pose.equals(root.quaternion);
      pose.copy(root.quaternion);
      glow.intensity=0;
      const instant=reduced.matches||document.documentElement.classList.contains('paused');
      let pressure=0;
      for(const [name,part] of keys){
        if(instant){
          part.position.z=down(name)?24.63:26.5;
          part.rotation.x=part.rotation.y=0;
          part.updateMatrixWorld();
        }
        dirty=moved(part,part.position.z)||dirty;
        const depth=(26.5-part.position.z)/1.87;
        pressure=Math.max(pressure,depth);
        if(depth>.01){
          glow.position.copy(part.position);glow.position.z+=11;
          glow.intensity=.92*depth;
        }
      }
      for(const [[part,x]] of sideKeys){
        dirty=moved(part,part.position.x)||dirty;
        const depth=Math.abs(part.position.x-x)*.42;
        pressure=Math.max(pressure,depth);
        if(depth>.01){
          glow.position.copy(part.position);glow.position.x+=Math.sign(x)*9;
          glow.position.z+=15;glow.intensity=.82*depth;
        }
      }
      if(glow.intensity)glow.updateMatrixWorld();
      if(!instant&&pressure>.005){
        rest.copy(root.quaternion);rocked=true;
        root.rotateX(.013*pressure);root.rotateZ(-.008*pressure);root.updateMatrixWorld(true);
      }
      if(dirty)renderer.shadowMap.needsUpdate=true;
    };
    scene.onAfterRender=function(...args){
      if(rocked){root.quaternion.copy(rest);root.updateMatrixWorld(true);rocked=false}
      after?.apply(this,args);
    };
    function scaleBuffer(){
      const scale=window.vmQuality?.resolution(renderer.domElement,2);
      if(scale && scale!==renderer.getPixelRatio())renderer.setPixelRatio(scale);
      redraw();
    }
    scaleBuffer();
    window.addEventListener('vm-quality',scaleBuffer);
    return ()=>{
      window.removeEventListener('vm-quality',scaleBuffer);
      scene.onBeforeRender=previous;
      scene.onAfterRender=after;
      for(const pane of covers){root.remove(pane);pane.material.dispose()}
      keyLight.shadow.map?.dispose();
      root.remove(glow);
    };
  }
  function leaveModel(){
    cleanupB?.();cleanupB=null;clearLighting?.();clearLighting=null;view=null;
  }
  function inspection(panel){
    // В автономной копии первое состояние может прийти до выполнения
    // последнего скрипта srcdoc, который отдаёт объекты Three.js.
    if(!view&&ready&&!node.classList.contains('vr-flat')){
      view=handset()?.model;
      if(view)clearLighting=lightKeys(view);
    }
    if(panel){cleanupB?.();cleanupB=null;return}
    if(!view||cleanupB||!window.vollmondInspect)return;
    const {T,root,renderer,camera,redraw}=view;
    cleanupB=window.vollmondInspect({T,root,renderer,camera,redraw,host:$('.vr-stage'),kind:'device'})||(()=>{});
  }
  function paint(s){
    if(!ready){
      clearTimeout(timeout);wait.hidden=true;ready=true;
      node.classList.toggle('vr-flat',s.flat);
      if(!s.flat)requestAnimationFrame(()=>{
        if(live&&ready)$('.vr-stage').dispatchEvent(new Event('radio-ready'));
      });
      $('.vr-mark').textContent=s.flat?'2D · WebGL недоступен':'РС–07С';
    }
    inspection(s.panel);
    node.classList.toggle('vr-writing',s.panel);
    const tx=s.tx||holding;
    packet=s;
    if(!scopeFrame)drawSignal(performance.now());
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
  function depress(e){
    const button=e.target.closest('button');
    if(!view||!button||button.disabled)return;
    const key=button.matches('.vr-memory button')?'ПАМ':button.matches('.vr-freq button')?'ВВОД':button.dataset.cmd;
    if(view.keys.has(key)){
      view.keyboardKeys.set('panel',key);
      view.pressKey(key);
    }
  }
  function releasePanel(){
    if(view?.keyboardKeys.delete('panel'))view.redraw();
  }
  node.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0)depress(e)});
  node.addEventListener('keydown',e=>{if(!e.repeat&&[' ','Enter'].includes(e.key))depress(e)});
  for(const name of ['pointerup','pointercancel','keyup','blur'])window.addEventListener(name,releasePanel,{signal});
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
    leaveModel();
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
    leaveModel();
    const meter=document.createElement('progress');
    meter.className='vm-progress';
    meter.setAttribute('aria-label','Загрузка рации');
    wait.hidden=false;
    wait.replaceChildren(loadingSketch('radio'),'Подготовка рации…',meter);
    const bridge=document.createElement('script');
    // Ограничиваем только цикл нашей модели в srcdoc, без подмены requestAnimationFrame.
    iframe.vmFrameReady=window.vmQuality?.gate(iframe);
    bridge.textContent=`if(!station.flat&&window.frameElement?.vmFrameReady){
      const renderHandset=frame;
      frame=time=>{
        if(window.frameElement?.vmFrameReady(time)===false){queued=false;request();return}
        renderHandset(time);
      };
    }
    if(!station.flat)window.vmHandset.model={
      T,root,renderer,scene,camera,redraw:request,keys:pressed,sideKeys,keyboardKeys,pressKey,
      down:key=>pointer?.key===key&&!pointer.moved||(keyTimes.get(key)||0)>performance.now()||
        Array.from(keyboardKeys.values()).includes(key)
    }`;
    iframe.srcdoc=window.vmSpectrPage+bridge.outerHTML;
    timeout=setTimeout(fault,22000);
  }
  iframe.addEventListener('load',()=>{
    if(ready)inspection(node.classList.contains('vr-writing'));
  },{signal});
  load();
  return ()=>{
    clearTimeout(timeout);abort.abort();end();leaveModel();
    cancelAnimationFrame(scopeFrame);packet=null;
    const radio=handset();
    live=false;iframe.vmEvent=null;
    radio?.stop();iframe.remove();
  };
};
