(() => {
  'use strict';
  const songs = [
    {name:'Ex Machina',source:'A. Popov',duration:172.321,url:'assets/audio/music/HTA_ExMachina.ogg'},
    {name:'Луна',source:'Плёнка 1987',duration:257.541,url:'assets/audio/music/YA_Plenka1987Luna.ogg'},
    {name:'Валет и Дама',source:'Король и Шут',duration:211.667,url:'assets/audio/music/YA_KiShValetIDama.ogg'}
  ];
  const effects = {
    open:'assets/audio/cassette/casseteextract.ogg',
    close:'assets/audio/cassette/casseteclose.ogg',
    tape:'assets/audio/cassette/casseteinout.ogg',
    button:'assets/audio/cassette/playerbuttons.ogg',
    stop:'assets/audio/cassette/cassetestop.ogg',
    adjust:'assets/audio/cassette/soundset.ogg'
  };
  const limit=(v,min,max)=>Math.min(max,Math.max(min,v));
  const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  // Доступен и на устройствах без WebGL. Все действия идут в один обработчик.
  function simpleDeck(stage) {
    const deck=document.createElement('div');
    deck.className='ct-simple';
    deck.innerHTML=`
      <div class="ct-case">
        <div class="ct-speaker"></div>
        <div class="ct-slot">
          <button type="button" class="ct-tape" data-act="change" aria-label="Вынуть кассету из отсека"><span></span><i></i><i></i></button>
          <button type="button" class="ct-hatch" data-act="eject" aria-label="Крышка плеера"></button>
        </div>
        <div class="ct-deck-keys">
          <button type="button" data-act="repeat" aria-label="На начало">R</button>
          <button type="button" data-act="stop" aria-label="Стоп на корпусе">■</button>
          <button type="button" data-act="pause" aria-label="Пауза на корпусе">II</button>
          <button type="button" data-act="play" aria-label="Пуск на корпусе">▶</button>
        </div>
      </div>`;
    stage.append(deck);
    const tape=deck.querySelector('.ct-tape'), name=deck.querySelector('.ct-tape span');
    const box=deck.querySelector('.ct-case');
    let angle=-9,pitch=11,drag;
    function center(){angle=-9;pitch=11;pose();}
    function pose(){box.style.transform='rotateX('+pitch+'deg) rotateY('+angle+'deg)';}
    center();
    deck.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0 || e.target.closest('button'))return;
      drag={x:e.clientX,y:e.clientY,a:angle,b:pitch};
      deck.setPointerCapture(e.pointerId);
    };
    deck.onpointermove=e=>{
      if(!drag||!deck.hasPointerCapture(e.pointerId))return;
      angle=limit(drag.a+(e.clientX-drag.x)*.5,-45,45);
      pitch=limit(drag.b-(e.clientY-drag.y)*.45,-22,44);
      pose();
    };
    deck.onlostpointercapture=()=>{drag=null;};
    return {
      center, destroy:()=>deck.remove(),
      update(s) {
        deck.classList.toggle('ct-open',s.open);
        deck.classList.toggle('ct-spin',s.playing||s.wind!==0);
        deck.classList.toggle('ct-wind',s.wind!==0);
        deck.classList.toggle('ct-rev',s.wind<0);
        tape.disabled=!s.open||!s.name;
        if(s.name)name.textContent=s.name;
        tape.classList.toggle('ct-out',!s.name);
      }
    };
  }

  const symbols={
    backward:'M10 3v14L1 10zm10 0v14l-9-7z',
    forward:'M1 3v14l9-7zm10 0v14l9-7z',
    play:'M4 2v16l14-8z',pause:'M4 3h4v14H4zm8 0h4v14h-4z',
    stop:'M3 3h14v14H3z', repeat:'M2 3h3v14H2zm16 0v14L6 10z'
  };
  const labels={backward:'Назад на 10 секунд',play:'Играть',pause:'Пауза',stop:'Стоп',forward:'Вперёд на 10 секунд',repeat:'Играть сначала'};
  const key=k=>`<button type="button" data-act="${k}" title="${labels[k]}" aria-label="${labels[k]}"><svg viewBox="0 0 21 20" aria-hidden="true"><path d="${symbols[k]}"/></svg></button>`;

  window.mountCassette=(host,_id,mediaTail)=>{
    const node=document.createElement('div');
    node.className='ct-player';
    node.innerHTML=`
      <div class="ct-body">
        <div class="ct-view">
          <canvas aria-label="Кассетный плеер. Потяни для поворота, нажми клавишу или крышку." tabindex="0"></canvas>
          <button type="button" data-act="center" title="Вернуть исходный ракурс">Сбросить вид</button>
        </div>
        <div class="ct-menu">
          <div class="ct-current">
            <span>Выбранная запись</span>
            <strong></strong>
          </div>
          <div class="ct-access">
            <button type="button" data-act="eject" aria-expanded="false"></button>
            <button type="button" data-act="change">Извлечь</button>
          </div>
          <div class="ct-inventory" role="group" aria-label="Доступные записи">
            ${songs.map((s,i)=>`<button type="button" data-track="${i}">${s.name}<small>${s.source} · ${clock(s.duration)}</small></button>`).join('')}
          </div>
          <p class="ct-note" role="status"></p>
        </div>
      </div>
      <div class="ct-console">
        <div class="ct-progress">
          <span class="ct-mode"></span>
          <span class="ct-now"></span>
          <progress aria-label="Позиция записи" max="1" value="0"></progress>
          <span class="ct-length"></span>
        </div>
        <div class="ct-keys">
          <div class="ct-transport">${['repeat','backward','play','pause','stop','forward'].map(key).join('')}</div>
          <div class="ct-volume">
            <button type="button" data-act="voldown" aria-label="Тише на 10 процентов">−</button>
            <output aria-label="Громкость"></output>
            <button type="button" data-act="volup" aria-label="Громче на 10 процентов">+</button>
          </div>
        </div>
        <p class="ct-alert" role="alert"></p>
      </div>`;
    host.replaceChildren(node);
    const $=q=>node.querySelector(q),btn=k=>$('[data-act="'+k+'"]');
    const canvas=$('canvas'),now=$('.ct-now'),progress=$('progress');
    const choices=[...node.querySelectorAll('[data-track]')];
    const state={open:false,playing:false,volume:.5,time:0,duration:songs[0].duration,name:songs[0].name,wind:0,action:'',seq:0};
    const fx=new Map();
    let media=null,frame=0,rewindTimer,swapTimer,insertTimer,model;
    let track=0,dead=false,swapping=false,fallback=false;
    let generation=0;
    function click(key){
      mediaTail?.stop();
      if(!state.volume||document.hidden)return;
      const id=key==='eject'?(state.open?'open':'close'):
        ['change','insert'].includes(key)?'tape':key==='stop'?'stop':
        ['volup','voldown','backward','forward'].includes(key)?'adjust':'button';
      if(!fx.has(id))fx.set(id,new Audio(effects[id]));
      const sound=fx.get(id);
      sound.volume=state.volume*.65;
      sound.currentTime=0;
      sound.play().catch(()=>{});
    }
    function readTime(){
      if(media&&media.readyState>=1)state.time=limit(media.currentTime,0,state.duration);
    }
    function pause(){
      generation++;
      if(media){readTime();media.pause();}
      state.playing=false;
      cancelAnimationFrame(frame);
    }
    function unmountTrack(){
      pause();
      if(!media)return;
      media.onended=media.onloadedmetadata=media.onerror=null;
      media.removeAttribute('src');media.load();
      media=null;
    }
    function audioError(){
      pause();
      $('.ct-alert').textContent='Не удалось включить запись. Проверь доступ к звуку и поддержку Ogg.';
      update();
    }
    function play(){
      if(document.hidden||state.playing||state.open||!state.name)return;
      $('.ct-alert').textContent='';
      if(media?.error)unmountTrack();
      if(!media){
        const song=songs[track];
        const player=new Audio();
        media=player;
        player.onloadedmetadata=()=>{
          if(dead||media!==player)return;
          if(Number.isFinite(player.duration)&&player.duration>0)state.duration=player.duration;
          if(state.time>0)player.currentTime=state.time;
          update();
        };
        player.onended=()=>{
          if(dead||media!==player)return;
          state.playing=false;state.time=state.duration;
          cancelAnimationFrame(frame);update();
        };
        player.onerror=()=>{if(!dead&&media===player)audioError();};
        player.src=song.url;
      }
      if(state.time>=state.duration-.01)state.time=0;
      media.volume=state.volume;
      if(media.readyState>=1)media.currentTime=state.time;
      const token=++generation;
      state.playing=true;
      media.play().catch(()=>{if(!dead&&token===generation)audioError();});
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(tick);
    }
    function wind(direction){
      const resume=state.playing;
      pause();
      state.time=limit(state.time+10*direction,0,state.duration);
      if(media&&media.readyState>=1)media.currentTime=state.time;
      if(resume&&state.time<state.duration)play();
      state.wind=direction;
      clearTimeout(rewindTimer);
      rewindTimer=setTimeout(()=>{state.wind=0;update();},800);
    }
    function clearWind(){
      clearTimeout(rewindTimer);state.wind=0;
    }
    function mark(k){
      state.action=k;state.seq++;
      click(k);
    }
    function setTrack(i){
      unmountTrack();
      $('.ct-alert').textContent='';
      track=i;
      state.name=songs[track]?.name||'';
      state.duration=songs[track]?.duration||0;
      state.time=0;
    }
    function swap(i){
      if(!state.open||swapping||i===track)return;
      pause();clearWind();
      swapping=true;
      const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?0:600;
      const done=()=>{swapping=false;update();};
      const insert=()=>{
        if(i<0){done();return;}
        setTrack(i);mark('insert');update();
        insertTimer=setTimeout(done,delay);
      };
      if(track<0){insert();return;}
      mark('change');setTrack(-1);update();
      swapTimer=setTimeout(insert,delay);
    }
    function act(k){
      if(!k||dead)return;
      if(k==='center'){model?.center();return;}
      if(k==='change'){swap(-1);return;}
      if(k==='volup'||k==='voldown'){
        state.volume=limit(Math.round(state.volume*10)+(k==='volup'?1:-1),0,10)/10;
        if(media)media.volume=state.volume;
      }else if(swapping)return;
      else if(k==='eject'){
        pause();clearWind();
        state.open=!state.open;
      }else{
        if(state.open||!state.name||!labels[k])return;
        if(k!=='forward'&&k!=='backward')clearWind();
        switch(k){
          case 'play': play();break;
          case 'pause': pause();break;
          case 'stop': pause();state.time=0;if(media)media.currentTime=0;break;
          case 'repeat': pause();state.time=0;play();break;
          case 'forward': wind(1);break;
          case 'backward': wind(-1);break;
        }
      }
      mark(k);update();
    }
    function position(){
      const value=clock(state.time);
      if(now.textContent!==value)now.textContent=value;
      progress.value=state.time;
    }
    function tick(){
      if(dead||!state.playing)return;
      readTime();position();
      frame=requestAnimationFrame(tick);
    }
    function update(){
      if(dead)return;
      const {playing,open,name,volume,time,duration,wind}=state;
      $('.ct-current strong').textContent=name||'Нет кассеты';
      $('.ct-inventory').hidden=!open;
      for(const [i,b] of choices.entries()){
        b.disabled=swapping||i===track;
        b.setAttribute('aria-pressed',String(i===track));
      }
      const eject=$('.ct-access [data-act="eject"]'),change=$('.ct-access [data-act="change"]');
      eject.textContent=open?'Закрыть крышку':'Открыть крышку';
      eject.setAttribute('aria-expanded',String(open));
      eject.disabled=swapping;
      change.hidden=!open;change.disabled=!name||swapping;
      $('.ct-note').textContent=swapping?(name?'Вставляю кассету…':'Извлекаю кассету…'):
        open?(name?'Закрой крышку для пуска.':'Выбери запись.'):'Для смены кассеты открой крышку.';
      for(const b of node.querySelectorAll('.ct-transport button')){
        b.disabled=open||!name||(b.dataset.act==='pause'&&!playing);
        b.classList.toggle('ct-lit',(b.dataset.act==='play'&&playing)||
          (b.dataset.act==='forward'&&wind>0)||(b.dataset.act==='backward'&&wind<0));
      }
      $('.ct-mode').textContent=open?'Открыто':!name?'Пусто':wind?'Перемотка':playing?'Играет':time>0&&time<duration?'Пауза':'Стоп';
      $('.ct-length').textContent=clock(duration);
      progress.max=duration||1;position();
      $('output').value=Math.round(volume*100)+'%';
      btn('voldown').disabled=volume<=0;btn('volup').disabled=volume>=1;
      model?.update({...state});
    }
    node.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      if(b.dataset.track!==undefined)swap(Number(b.dataset.track));
      else act(b.dataset.act);
    });
    function useSimple(){
      if(dead||fallback)return;
      fallback=true;
      canvas.hidden=true;
      model?.destroy();
      model=simpleDeck($('.ct-view'));
      update();
    }
    canvas.addEventListener('error',useSimple);
    try{
      const view=window.mountCassetteModel(canvas,act);
      if(fallback)view?.destroy();
      else if(view)model=view;
      else useSimple();
    }catch{useSimple();}
    function silence(){
      pause();clearWind();
      for(const effect of fx.values())effect.pause();
      update();
    }
    function hide(){if(document.hidden)silence();}
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',silence);
    update();
    return ()=>{
      dead=true;
      cancelAnimationFrame(frame);clearWind();
      clearTimeout(swapTimer);clearTimeout(insertTimer);
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',silence);
      canvas.removeEventListener('error',useSimple);
      if(mediaTail)mediaTail.leave(media,fx.values());
      else silence();
      media=null;
      fx.clear();model?.destroy();node.remove();
    };
  };
})();
