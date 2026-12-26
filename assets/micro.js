(() => {
  'use strict';
  const root=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const contrast=matchMedia('(forced-colors: active)');
  const fine=matchMedia('(any-pointer: fine)');
  const moving=()=>!reduced.matches&&!contrast.matches&&!root.classList.contains('paused')&&!document.hidden;

  // Обычный системный курсор с собственной растровой пиктограммой. Точка
  // попадания совпадает с кончиком стрелки. На движении мыши нет кода.
  const cursorStyle=document.createElement('style');
  document.head.append(cursorStyle);
  let cursorColor;
  function cursor(){
    const color=fine.matches&&!contrast.matches?getComputedStyle(root).getPropertyValue('--accent').trim():'';
    if(color===cursorColor)return;
    cursorColor=color;
    cursorStyle.textContent='';
    if(!color)return;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=28;
    const c=canvas.getContext('2d');
    if(!c||!window.Path2D)return;
    const arrow=new Path2D('M3 2L5 21L10 15L15 24L19 22L14 13L22 12Z');
    c.lineJoin='round';c.lineWidth=3;c.strokeStyle='#090c0e';c.stroke(arrow);
    c.fillStyle=color;c.fill(arrow);
    c.lineWidth=1;c.strokeStyle='#fffffff0';c.stroke(arrow);
    cursorStyle.textContent=':root{--micro-cursor:url('+canvas.toDataURL()+') 3 2,pointer}';
  }

  // Одна полоса на группу, без вставок в кнопки. Координаты относительно
  // группы сохраняются при прокрутке окна и при замене её дочерних узлов.
  function followTabs(group){
    let frame=0,last=null,previous=null;
    const refresh=()=>{
      frame=0;
      const button=group.querySelector(':scope > button[aria-pressed=true]');
      if(!button||!group.clientWidth||!button.offsetWidth){
        group.classList.remove('micro-tabs');last=null;return;
      }
      const style=getComputedStyle(group);
      const vertical=group.matches('.work-modes')&&style.display==='flex'&&style.flexDirection==='column';
      const box=button.getBoundingClientRect(),base=group.getBoundingClientRect();
      const x=box.left-base.left-group.clientLeft+group.scrollLeft;
      const y=box.top-base.top-group.clientTop+group.scrollTop;
      const first=last===null;
      const id=button.dataset.mode||button.dataset.detail||button.dataset.portraitMode||button.textContent;
      group.style.setProperty('--micro-x',x+'px');
      group.style.setProperty('--micro-y',(vertical?y:y+box.height-2)+'px');
      group.style.setProperty('--micro-w',(vertical?2:box.width)+'px');
      group.style.setProperty('--micro-h',(vertical?box.height:2)+'px');
      group.classList.add('micro-tabs');
      if(!first&&last!==id&&moving()){
        previous?.classList.remove('micro-wave');
        button.classList.add('micro-wave');
      }
      last=id;previous=button;
    };
    const queue=()=>{if(!frame)frame=requestAnimationFrame(refresh)};
    const changes=new MutationObserver(queue);
    changes.observe(group,{attributeFilter:['aria-pressed','aria-expanded','hidden'],childList:true,subtree:true});
    const bounds=window.ResizeObserver&&new ResizeObserver(queue);
    bounds?.observe(group);
    queue();
    return ()=>{
      changes.disconnect();bounds?.disconnect();cancelAnimationFrame(frame);
      previous?.classList.remove('micro-wave');group.classList.remove('micro-tabs');
    };
  }

  // Рисуем только копию значения, разряды сопоставляем справа налево.
  // Число и его элемент остаются в DOM даже во время смены показаний.
  const rolling=new Set();
  function rollValue(el){
    const host=el.parentElement;
    let last=el.textContent,stamp=-Infinity,layer,timer;
    function finish(){
      clearTimeout(timer);
      layer?.remove();layer=null;
      el.classList.remove('micro-rolling');
      rolling.delete(finish);
    }
    function change(){
      const value=el.textContent,old=last;
      if(old===value)return;
      finish();last=value;
      const now=performance.now(),rapid=now-stamp<90;
      stamp=now;
      // При непрерывном вводе сразу показываем актуальный результат.
      if(rapid||!moving()||!old||!el.isConnected||value.length>12||
         !/^[\d\s,.-]+$/.test(value)||el.childElementCount)return;
      const range=document.createRange();range.selectNodeContents(el);
      const rect=range.getBoundingClientRect();
      if(!rect.width||rect.bottom<=0||rect.top>=innerHeight||range.getClientRects().length!==1)return;
      const base=host.getBoundingClientRect(),font=getComputedStyle(el);
      layer=document.createElement('i');
      layer.className='micro-reels';
      layer.setAttribute('aria-hidden','true');
      Object.assign(layer.style,{
        left:rect.left-base.left-host.clientLeft+'px',top:rect.top-base.top-host.clientTop+'px',
        fontSize:font.fontSize,fontFamily:font.fontFamily,fontWeight:font.fontWeight,
        color:font.color,width:rect.width+'px',height:rect.height+'px',lineHeight:rect.height+'px'
      });
      const digits=old.replace(/\D/g,'').split('');
      let rank=0;
      for(let j=value.length-1;j>=0;j--){
        const slot=document.createElement('i'),next=value[j];
        const from=/\d/.test(next)?digits.pop()||'0':next;
        slot.dataset.next=next;
        if(from!==next){
          slot.dataset.from=from;
          slot.style.setProperty('--micro-delay',rank++*21+'ms');
        }
        layer.prepend(slot);
      }
      if(!rank){layer=null;return}
      host.append(layer);
      el.classList.add('micro-rolling');
      rolling.add(finish);
      timer=setTimeout(finish,230+rank*21);
    }
    const observer=new MutationObserver(change);
    observer.observe(el,{childList:true,characterData:true,subtree:true});
    return ()=>{observer.disconnect();finish()};
  }
  function stopRolls(){for(const finish of rolling)finish()}

  function setup(){
    cursor();
    const dialog=document.getElementById('work');
    document.querySelectorAll('.years,.kt-submodes,.portrait-modes').forEach(followTabs);
    const finishWave=e=>{
      if(e.animationName==='micro-lap')e.target.classList.remove('micro-wave');
    };
    document.addEventListener('animationend',finishWave);
    document.addEventListener('animationcancel',finishWave);
    document.querySelectorAll('.mx-counts strong').forEach(rollValue);
    const demo=dialog?.querySelector('.work-demo');
    if(!demo)return;
    let detach=[],pending=0;
    function detachDemo(){
      cancelAnimationFrame(pending);pending=0;
      for(const remove of detach)remove();
      detach=[];
    }
    function mountDemo(){
      pending=0;
      if(!dialog.open)return;
      for(const group of demo.querySelectorAll('.cn-tabs,.detail-strip,.mx-switch,.sp-choose')){
        detach.push(followTabs(group));
      }
      for(const value of demo.querySelectorAll('.eng-result strong'))detach.push(rollValue(value));
    }
    // Наблюдаем только замену самого примера. Внутренние кадры 3D,
    // измерения, таймеры и изменения элементов управления не обходятся.
    new MutationObserver(()=>{
      detachDemo();
      pending=requestAnimationFrame(mountDemo);
    }).observe(demo,{childList:true});
    dialog.addEventListener('close',detachDemo);
    if(dialog.open)mountDemo();
  }
  const settings=()=>{if(!moving())stopRolls();cursor()};
  new MutationObserver(settings).observe(root,{attributeFilter:['class','style']});
  reduced.addEventListener('change',settings);
  contrast.addEventListener('change',settings);
  fine.addEventListener('change',cursor);
  document.addEventListener('visibilitychange',settings);
  window.addEventListener('resize',stopRolls,{passive:true});
  if(document.readyState==='complete')setup();
  else document.addEventListener('DOMContentLoaded',setup,{once:true});
})();
