(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const root = document.documentElement;
  root.classList.remove('no-js');

  // Значок вкладки повторяет знак в шапке, включая цвет из редактора.
  const icon = $('.brand svg').cloneNode(true);
  icon.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  icon.setAttribute('viewBox', '0 0 48 48');
  icon.setAttribute('height', '48');
  icon.setAttribute('fill', '#efefef');
  icon.style.background = '#0a0a0a';
  icon.querySelector('.brand-stripe').setAttribute('fill', root.style.getPropertyValue('--accent'));
  $('link[rel=icon]').href = 'data:image/svg+xml,' + encodeURIComponent(icon.outerHTML);

  const make = (tag, cls, label) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (label !== undefined) el.textContent = label;
    return el;
  };

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motionAllowed = () => !reduced.matches && !root.classList.contains('paused');
  // Только декоративные эффекты страницы. Не трогаем проигрывание и управление 3D-моделями.
  const effects = new Map();
  function playEffect(node, frames, duration, delay=0, easing='cubic-bezier(.19,.8,.24,1)') {
    effects.get(node)?.cancel();
    if (!motionAllowed() || !node.animate) return;
    const effect=node.animate(frames,{duration,delay,easing,fill:'backwards'});
    effects.set(node,effect);
    effect.oncancel=effect.onfinish=()=>{
      if (effects.get(node)===effect) effects.delete(node);
    };
    return effect;
  }

  function millLogo() {
    const brand=$('.brand'), svg=brand.querySelector('svg');
    // Вторая линия с круглым торцом — точка на той же траектории, что и рез.
    const tracks=[...svg.querySelectorAll('path')].map(path=>{
      const tip=path.cloneNode();
      tip.setAttribute('class','tool-tip');
      svg.append(tip);
      return {path,tip,length:path.getTotalLength()};
    });
    function run() {
      if (!motionAllowed()) return;
      tracks.forEach(({path,tip,length},i)=>{
        const delay=i?615:0, duration=i?395:690;
        const tail=[{strokeDashoffset:length},{strokeDashoffset:0}];
        path.style.strokeDasharray=length;
        tip.style.strokeDasharray='0 '+length;
        playEffect(path,[
          {...tail[0],fillOpacity:.22,strokeOpacity:1},
          {fillOpacity:.22,strokeOpacity:1,offset:.7},
          {...tail[1],fillOpacity:1,strokeOpacity:0}
        ],duration,delay,'ease-in-out');
        playEffect(tip,[
          {...tail[0],opacity:0},{opacity:1,offset:.1},{opacity:1,offset:.85},
          {...tail[1],opacity:0}
        ],duration,delay,'ease-in-out');
      });
    }
    if (!location.hash || location.hash==='#top') run();
    brand.addEventListener('pointerenter',e=>{ if(e.pointerType==='mouse') run(); });
    brand.addEventListener('focus',()=>{ if(brand.matches(':focus-visible')) run(); });
  }

  function brandWireframe() {
    const brand=$('.brand'), svg=brand.querySelector('svg');
    // Два профиля логотипа, выдавленные на 5 единиц вдоль Z.
    const profiles=[[[6,9],[12,9],[21,32],[30,9],[36,9],[24,40],[18,40]],
      [[39,9],[43,9],[31,40],[27,40]]];
    const wire=document.createElementNS(svg.namespaceURI,'g');
    const edges=profiles.map(()=>{
      const path=document.createElementNS(svg.namespaceURI,'path');
      wire.append(path);
      return path;
    });
    svg.append(wire);
    let timer, frame, clicks=0, last=0;
    function leave() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      svg.classList.remove('wire');
    }
    function enter() {
      leave();
      timer=setTimeout(()=>{
        if(!motionAllowed()) return;
        const start=performance.now();
        svg.classList.add('wire');
        function rotate(now) {
          if(!motionAllowed() || document.hidden) return leave();
          const f=Math.min(1,(now-start)/1860);
          const angle=5.72*f*f*(3-2*f),tilt=.3*Math.sin(f*2.2);
          const point=([x,y],z)=>{
            x-=24;y-=24;
            const depth=z*Math.cos(angle)-x*Math.sin(angle);
            const k=68/(79-depth);
            return [24+k*(x*Math.cos(angle)+z*Math.sin(angle)),24+k*(y*Math.cos(tilt)-depth*Math.sin(tilt))];
          };
          profiles.forEach((shape,i)=>{
            const front=shape.map(p=>point(p,2.5)), rear=shape.map(p=>point(p,-2.5));
            edges[i].setAttribute('d','M'+front.join('L')+'ZM'+rear.join('L')+'Z'+front.map((p,j)=>'M'+p+'L'+rear[j]).join(''));
          });
          if(f<1) frame=requestAnimationFrame(rotate);
        }
        rotate(start);
      },1100);
    }
    brand.addEventListener('pointerenter',e=>{ if(e.pointerType==='mouse') enter(); });
    brand.addEventListener('pointerleave',leave);
    brand.addEventListener('focus',()=>{ if(brand.matches(':focus-visible')) enter(); });
    brand.addEventListener('blur',leave);
    brand.addEventListener('click',e=>{
      const t=performance.now();
      clicks=t-last<650?clicks+1:1;
      last=t;
      if(clicks===3) {
        e.preventDefault();
        clicks=0;
        leave();
        root.dispatchEvent(new Event('draftmode'));
      }
    });
    new MutationObserver(()=>{if(!motionAllowed())leave();}).observe(root,{attributes:true,attributeFilter:['class']});
  }

  function radioControl(hero,send) {
    const key=$('.radio-point'), note=$('.radio-status');
    window.vmChannel?.connect(send);
    let timer, presses=0;
    function locate() {
      const w=hero.clientWidth,h=hero.clientHeight;
      const scale=Math.max(w/1670,h/942);
      const [x,y]=getComputedStyle($('.scene')).objectPosition.split(' ').map(parseFloat);
      const left=1444*scale+(w-1670*scale)*x/100, top=579*scale+(h-942*scale)*y/100;
      const clipped=left>w-24 || left<24 || w<670;
      key.classList.toggle('clipped',clipped);
      key.style.left=(clipped?w-32:left)+'px';
      key.style.top=(clipped?h*.29:top)+'px';
      key.hidden=false;
    }
    if(window.ResizeObserver) new ResizeObserver(locate).observe(hero);
    window.addEventListener('resize',locate);
    locate();
    key.onclick=()=>{
      clearTimeout(timer);
      presses++;
      if(presses===3) {
        presses=0;
        if(window.vmChannel) {
          window.vmChannel.radio(true);
          return;
        }
        const heard=send();
        note.textContent=heard?'Канал 03 · Сигнал принят':'Канал 03 · Включи звук окружения';
        presses=0;
      } else if(window.vmChannel)window.vmChannel.showMessage('Рация · '+presses+' / 3',1350);
      else note.textContent='Рация · '+presses+' / 3';
      playEffect(key,[{boxShadow:'0 0 0 0 var(--accent-light)'},{boxShadow:'0 0 0 14px transparent'}],520);
      timer=setTimeout(()=>{note.textContent='';presses=0;},presses?1350:2600);
    };
  }

  function navigation() {
    const header = $('.masthead');
    const toggle = $('.menu-button');
    const setOpen = open => {
      header.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open);
      toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    };
    toggle.addEventListener('click', () => setOpen(!header.classList.contains('open')));
    document.addEventListener('click', e => {
      if (!header.contains(e.target) || e.target.closest('a')) setOpen(false);
    });
    header.addEventListener('focusout', e => {
      if (e.relatedTarget && !header.contains(e.relatedTarget)) setOpen(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && header.classList.contains('open')) {
        setOpen(false);
        toggle.focus();
      }
    });
    matchMedia('(max-width:820px)').addEventListener('change', () => setOpen(false));
  }

  // Фрагменты CC0. Фильтрация и нормализация, для петель — перекрытие концов.
  // Kresiek The Furry https://opengameart.org/content/amb-rain-loop-2
  // alxl https://opengameart.org/content/rain-on-window-loop
  // Thimras https://opengameart.org/content/park-ambiences
  // kindland https://opengameart.org/content/rain-and-thunders
  function makeAmbience() {
    const files={
      rain:'assets/audio/weather/rain.ogg', drops:'assets/audio/weather/drops.ogg',
      wind:'assets/audio/weather/wind.ogg', thunder:'assets/audio/weather/thunder.ogg'
    };
    let ctx, master, distance, tone, meter, rumble, roll, mode, timer, stormTimer;
    let active=false, ticket=0, lastThunder=-Infinity;
    const tracks=new Map();
    function loadingSound() {
      const busy=[...tracks.values()].some(t=>t.loading);
      for (const button of $$('.sound-toggle')) {
        button.setAttribute('aria-busy',String(active && busy));
      }
    }
    const spectrum=new Uint8Array(256);
    // Ветер, дождь вдалеке, капли рядом, гул подстанции.
    const levels={
      rain:  [.27, .65, .32, .004],
      fog:   [.56,   0,   0, .012],
      storm: [.61, .83, .51, .005],
      clear: [.15,   0,   0, .009],
      snow:  [.34,   0,   0, .006],
      blizzard:[.91, 0,   0, .003],
      sleet: [.48, .34, .18, .008]
    };

    function build() {
      ctx=new (window.AudioContext || window.webkitAudioContext)();
      master=ctx.createGain();
      master.gain.value=0;
      meter=ctx.createAnalyser();
      meter.fftSize=512;
      meter.smoothingTimeConstant=.54;
      master.connect(ctx.destination);
      master.connect(meter);
      distance=ctx.createGain();
      tone=ctx.createBiquadFilter();
      tone.Q.value=-3;
      tone.frequency.value=18000;
      tone.connect(distance).connect(master);
      tracks.clear();
      mode=roll=null;
      lastThunder=-Infinity;
      function input(src) {
        const amp=ctx.createGain();
        amp.gain.value=0;
        src.connect(amp).connect(tone);
        return amp.gain;
      }
      function oscillator(hz) {
        const osc=ctx.createOscillator();
        osc.frequency.value=hz;
        osc.start();
        return osc;
      }
      function loop(seconds, fill) {
        const src=ctx.createBufferSource();
        const buffer=ctx.createBuffer(2,24000*seconds,24000);
        for(let ch=0;ch<2;ch++) fill(buffer.getChannelData(ch));
        src.buffer=buffer;
        src.loop=true;
        src.start();
        return src;
      }
      const noise=loop(5, data=>{
        for(let i=0;i<data.length;i++) data[i]=Math.random()-.5;
      });
      function low(hz) {
        const filter=ctx.createBiquadFilter();
        filter.frequency.value=hz;
        noise.connect(filter);
        return filter;
      }
      // Порывы ветра, шорох осадков и удары отдельных капель.
      const wind=low(210), gust=ctx.createGain();
      gust.gain.value=96;
      oscillator(.083).connect(gust).connect(wind.frequency);
      const drops=loop(9, data=>{
        for(let i=0;i<700;i++) {
          const at=Math.floor(Math.random()*data.length), pitch=.17+Math.random()*.61;
          let a=.05+Math.random()**3*.32;
          for(let j=0;j<280;j++,a*=.983) {
            data[(at+j)%data.length]+=a*(Math.random()-.5+.23*Math.sin(pitch*j));
          }
        }
      });
      const motor=ctx.createGain();
      oscillator(58).connect(motor);
      oscillator(116.36).connect(motor);
      // Тихий синтетический слой звучит сразу и страхует при недоступности Ogg.
      for (const [name,src,scale] of [['wind',wind,2.1],['rain',low(3100),.57],
          ['drops',drops,1.3],['motor',motor,1]]) {
        tracks.set(name,{base:input(src),scale});
      }
      rumble=input(low(159));
      tracks.set('thunder',{});
    }

    function mix() {
      const t=ctx.currentTime;
      let i=0;
      for(const track of tracks.values()) {
        if(!track.base) continue;
        const level=levels[mode][i++];
        track.base.setTargetAtTime(level*track.scale*(track.audio ? .09 : 1),t,.38);
        track.audio?.setTargetAtTime(level,t,.38);
      }
    }
    async function load(name,context) {
      const track=tracks.get(name);
      if(track.loading || track.buffer) return;
      track.loading=true;
      loadingSound();
      try {
        const response=await fetch(files[name]);
        if(!response.ok) return;
        const buffer=await context.decodeAudioData(await response.arrayBuffer());
        if(ctx!==context || context.state==='closed') return;
        track.buffer=buffer;
        if(name==='thunder') return;
        const source=ctx.createBufferSource(), gain=ctx.createGain();
        source.buffer=buffer;
        source.loop=true;
        gain.gain.value=0;
        source.connect(gain).connect(tone);
        source.start(0,Math.random()*buffer.duration);
        track.audio=gain.gain;
        mix();
      } catch {
        // При следующем включении можно повторить загрузку.
      } finally { track.loading=false; loadingSound(); }
    }

    function hush() {
      clearTimeout(stormTimer);
      const t=ctx.currentTime;
      rumble.cancelScheduledValues(t);
      rumble.setTargetAtTime(0,t,.045);
      if(roll) {
        roll.gain.setTargetAtTime(0,t,.14);
        roll.source.stop(t+.8);
        roll=null;
      }
    }
    function thunder() {
      if(!active || mode!=='storm' || ctx.state!=='running') return;
      const t=ctx.currentTime;
      if(t-lastThunder<12) return;
      lastThunder=t;
      const {buffer}=tracks.get('thunder');
      if(buffer) {
        const source=ctx.createBufferSource(), amp=ctx.createGain();
        source.buffer=buffer;
        source.playbackRate.value=.87+Math.random()*.22;
        amp.gain.value=.5+Math.random()*.22;
        source.connect(amp).connect(tone);
        roll={source,gain:amp.gain};
        source.onended=()=>{ if(roll?.source===source) roll=null; };
        source.start();
      } else {
        const delay=.5+Math.random();
        rumble.setTargetAtTime(2.35,t+.04,.095);
        rumble.setTargetAtTime(.49,t+.34,.29);
        rumble.setTargetAtTime(1.56,t+delay,.21);
        rumble.setTargetAtTime(0,t+delay+.5,.67);
      }
    }
    // Вне обложки и при остановленной анимации у грозы свой ритм.
    function distantStorm() {
      stormTimer=setTimeout(()=>{
        thunder();
        distantStorm();
      },16000+Math.random()*14000);
    }
    function tune(next, volume, presence, animated) {
      if(!active) return;
      const t=ctx.currentTime;
      if(next!==mode) {
        mode=next;
        if(mode!=='storm') hush();
        mix();
        load('wind',ctx);
        if(levels[mode][1]) {
          load('rain',ctx);
          load('drops',ctx);
        }
        if(mode==='storm') load('thunder',ctx);
      }
      if(mode==='storm' && !animated) {
        if(!stormTimer) distantStorm();
      } else {
        clearTimeout(stormTimer);
        stormTimer=null;
      }
      distance.gain.setTargetAtTime(presence,t,.44);
      tone.frequency.setTargetAtTime(1100+16900*presence**3,t,.4);
      master.gain.setTargetAtTime(volume,t,.05);
    }
    function silence() {
      if(!active) return;
      active=false;
      ++ticket;
      hush();
      stormTimer=null;
      master.gain.setTargetAtTime(0,ctx.currentTime,.018);
      timer=setTimeout(()=>ctx.suspend().catch(()=>{}),180);
    }
    async function start(next, volume, presence, animated) {
      clearTimeout(timer);
      const id=++ticket;
      let timeout;
      try {
        if(!ctx || ctx.state==='closed') {
          active=false;
          try { build(); }
          catch(error) {
            ctx?.close().catch(()=>{});
            ctx=null;
            throw error;
          }
        }
        active=true;
        mode=null;
        tune(next,volume,presence,animated);
        await Promise.race([ctx.resume(),new Promise((_,reject)=>{
          timeout=setTimeout(()=>reject(new Error('Звук недоступен')),3000);
        })]);
        if(ctx.state!=='running') throw new Error('Воспроизведение приостановлено');
      } catch(error) {
        if(id===ticket) {
          silence();
          throw error;
        }
      } finally { clearTimeout(timeout); }
    }
    function readMeter() {
      meter.getByteFrequencyData(spectrum);
      return spectrum;
    }
    function signal() {
      if(!active || ctx.state!=='running') return false;
      const now=ctx.currentTime;
      const source=ctx.createBufferSource(), gain=ctx.createGain(), band=ctx.createBiquadFilter();
      const clip=ctx.createBuffer(1,24000,24000), samples=clip.getChannelData(0);
      for(let i=0;i<samples.length;i++){
        const t=i/24000;
        const chirp=t<.29 || t>.57 && t<.69;
        const noise=t<.09 || t>.77 ? .55 : .13;
        const wave=chirp?Math.sin(2*Math.PI*t*(t<.29?1130:1450))*.32:0;
        samples[i]=wave+(Math.random()-.5)*noise;
      }
      source.buffer=clip;
      band.type='bandpass';band.frequency.value=1400;band.Q.value=.78;
      gain.gain.setValueAtTime(0,now);
      gain.gain.linearRampToValueAtTime(.68,now+.03);
      gain.gain.setTargetAtTime(0,now+.82,.044);
      source.connect(band).connect(gain).connect(master);
      source.start();
      return true;
    }
    return {start,silence,tune,thunder,readMeter,signal};
  }

  function weatherScene(canvas, thunder) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};
    const image = $('.scene');
    const random = Math.random;
    const lamps = [[465,68],[262,239],[657,233],[699,224],[843,286],[1019,223],[645,444],[1536,345],[1443,579],
      [128,125],[408,266],[267,377],[939,325],[992,266],[748,489],[770,490],[1508,386],[1616,175]];
    const towers = [[706,229,1],[842,289,.7]];
    let fogMix=0, stormMix=0, rainMix=1, snowMix=0, sleetMix=0, blizzardMix=0;
    let blendFrom, blendTo, transition=1;
    let width, height, scale, left, top, drops, flakes, showGlass, watching;
    let mode, running = false, frame, last, elapsed = 0, steam = 0;
    let glowAt, rumbleAt, glowX;

    // Мягкие пятна рисуем один раз. В кадре меняются только размер, положение и прозрачность.
    function spot(rgb) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 128;
      const pen = tile.getContext('2d');
      const gradient = pen.createRadialGradient(64,64,0,64,64,64);
      for (const [radius,opacity] of [[0,1],[.28,.6],[.75,.09],[1,0]]) {
        gradient.addColorStop(radius,'rgba('+rgb+','+opacity+')');
      }
      pen.fillStyle = gradient;
      pen.fillRect(0,0,128,128);
      return tile;
    }
    const fog = spot('191,210,220'), light = spot('255,73,36'), sky = spot('194,218,255');
    const warm = spot('255,193,111');
    // У пара и приземного тумана разные масштабы вихрей. Две текстуры
    // строятся один раз, с плавным спадом плотности у краёв.
    function vapour(seed){
      const tile=document.createElement('canvas'),n=192;
      tile.width=n;tile.height=n;
      const p=tile.getContext('2d'),img=p.createImageData(n,n);
      const noise=Float32Array.from({length:4096},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
      const cell=(x,y)=>noise[(x&63)+64*(y&63)];
      const mix=(a,b,u)=>a+(b-a)*u*u*(3-2*u);
      function sample(x,y){
        const i=Math.floor(x),j=Math.floor(y);
        return mix(mix(cell(i,j),cell(i+1,j),x-i),mix(cell(i,j+1),cell(i+1,j+1),x-i),y-j);
      }
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const k=(x+n*y)*4;
        const f=.48*sample(x/37,y/37)+.27*sample(x/17,y/18)+.16*sample(x/9,y/8)+.09*sample(x/4,y/5);
        const edge=Math.max(0,1-(x/96-1)**2-(y/96-1)**2);
        img.data[k]=168+f*46;img.data[k+1]=189+f*45;img.data[k+2]=206+f*38;
        img.data[k+3]=255*edge**1.8*Math.max(0,(f-.2)*2);
      }
      p.putImageData(img,0,0);
      return tile;
    }
    const clouds=[vapour(417),vapour(821)];
    // У прожектора мягкие края и более плотная сердцевина. Градиент строим один раз.
    const beam = document.createElement('canvas');
    beam.width=448;
    beam.height=176;
    const pen=beam.getContext('2d');
    const cone=pen.createLinearGradient(0,0,beam.width,0);
    cone.addColorStop(0,'#e1f3ff');
    cone.addColorStop(.24,'#c7e1ff80');
    cone.addColorStop(.78,'#b7d3fa30');
    cone.addColorStop(1,'#b7d3fa00');
    pen.fillStyle=cone;
    pen.globalAlpha=.085;
    for(let i=1;i<=16;i++) {
      pen.beginPath();
      pen.moveTo(0,88);
      pen.lineTo(448,88-5*i);
      pen.lineTo(448,88+5*i);
      pen.fill();
    }

    // Слабый разряд в просвете между трубами. Геометрия не дрожит между кадрами.
    let bolt;
    function lightning() {
      const line=new Path2D();
      function branch(x,y,dx,n) {
        line.moveTo(x,y);
        for(let i=0;i<n;i++) {
          x+=dx+random()*15-7.5;
          y+=3+random()*6;
          line.lineTo(x,y);
          if(n>20 && (i===9 || i===16)) {
            branch(x,y,-dx*2,9);
            line.moveTo(x,y);
          }
        }
      }
      branch(0,-12,random()<.5?-1.8:1.8,31);
      return line;
    }

    // Вспышка выявляет уже освещённые кромки, капли и фактуру ткани.
    // Снимок считывается один раз только для грозы, вне анимации разряда.
    let reflection;
    function prepareReflection(){
      if(reflection!==undefined||!image.naturalWidth)return;
      const tile=document.createElement('canvas');
      tile.width=image.naturalWidth;tile.height=image.naturalHeight;
      const c=tile.getContext('2d',{willReadFrequently:true});
      if(!c)return;
      c.drawImage(image,0,0);
      let pixels;
      try{pixels=c.getImageData(0,0,tile.width,tile.height)}
      catch{reflection=null;return}
      const data=pixels.data,w=tile.width,h=tile.height;
      // Зелёный канал близок к яркости холодного исходника. Сравнение
      // с соседними участками сохраняет тонкие швы и гребни капель.
      const tone=new Uint8Array(w*h);
      for(let i=0;i<tone.length;i++)tone[i]=data[i*4+1];
      for(let y=0;y<h;y++){
        const above=Math.max(0,y-6)*w,below=Math.min(h-1,y+6)*w;
        for(let x=0;x<w;x++){
          const i=y*w+x,k=i*4,v=tone[i];
          const side=tone[y*w+Math.max(0,x-5)]+tone[y*w+Math.min(w-1,x+5)];
          const ridge=Math.max(0,v-(side+tone[above+x]+tone[below+x])*.25);
          const distant=x<970&&y<606;
          data[k]=184;data[k+1]=217;data[k+2]=255;
          data[k+3]=ridge*(distant?.9:1.35)+Math.max(0,v-31)*(distant?.11:.39);
        }
      }
      c.putImageData(pixels,0,0);
      c.globalCompositeOperation='destination-in';
      c.filter='blur(7px)';
      c.fillStyle='#fff';
      c.fill(new Path2D(
        // Перила и мокрый настил.
        'M107 942L958 623 941 661 897 680 897 942 848 942 853 817 686 942 648 942 853 777 855 697 649 789 649 942 581 942 585 813 292 942Z '+
        'M1463 494L1615 460 1669 467 1669 942 1502 942Z '+
        // Капюшон, плечи и складки куртки.
        'M917 942Q911 896 929 862L928 792 944 704 965 615Q974 490 1068 439L1127 386 1079 214 '+
        'Q1208 29 1312 135Q1355 160 1405 425L1454 482Q1511 553 1523 724L1531 942Z '+
        // Верхняя ферма, антенна и две эстакады.
        'M1316 0H1670V452L1563 462 1558 252 1441 132Z '+
        'M405 85L566 142 563 216 498 191 510 343 391 331Z '+
        'M371 446L666 471 666 543 971 556 962 584 646 570 612 600 610 486 371 479Z'
      ));
      reflection=tile;
    }

    function illuminate(power){
      if(!reflection||!image.classList.contains('is-current'))return;
      ctx.save();
      ctx.translate(left,top);ctx.scale(scale,scale);
      if(!projected){
        ctx.globalAlpha=.77*power;
        ctx.drawImage(reflection,0,0);
      }
      // Мягкий рассеянный свет на ткани и влажном воздухе вокруг поручня.
      stamp(sky,1083,498,435,373,.085*power);
      stamp(sky,1143,186,320,295,.083*power);
      stamp(sky,820,679,278,147,.085*power);
      stamp(sky,1595,692,127,470,.076*power);
      // Второй, отражённый свет от фасада. Плечо остаётся в тени капюшона.
      stamp(sky,glowX<800?990:499,344,358,510,.17*power);
      ctx.globalAlpha=.32*power;
      const shade=ctx.createRadialGradient(1310,480,22,1310,480,168);
      shade.addColorStop(0,'#000812');shade.addColorStop(1,'#00081200');
      ctx.fillStyle=shade;ctx.fillRect(1138,316,344,343);
      ctx.restore();
    }

    // Капли на нижней кромке поручня: собираются, вытягиваются и срываются.
    function runoff(t) {
      ctx.fillStyle='#bad9ec';
      for(let i=0;i<16;i++) {
        const anchor=298+((i*137)%595),near=(.82-.24*anchor/960)/scale;
        const x=anchor-(depthView?.x||0)*near;
        const y=1066-.435*anchor-(depthView?.y||0)*near;
        const period=2.3+(i%5)*.49;
        const age=(t+i*.86)%period;
        const fall=Math.max(0,age-period+.53);
        const r=Math.min(1,age/(period-.57));
        ctx.globalAlpha=(.28+.32*stormMix)*(1-fogMix)*r;
        ctx.beginPath();
        ctx.ellipse(x-44*fall*fall,y+2*r+740*fall*fall,1.35*r,2*r+fall*15,.08,0,Math.PI*2);
        ctx.fill();
      }
    }

    // Удалённые силуэты смягчаем один раз, в масштабе исходного арта.
    // В кадре остаётся обычная отрисовка готовых небольших спрайтов.
    function distantSprite(source,ratio) {
      const tile=document.createElement('canvas');
      tile.width=source.width/ratio;
      tile.height=source.height/ratio;
      const pen=tile.getContext('2d');
      pen.filter='blur(1px)';
      pen.drawImage(source,0,0,tile.width,tile.height);
      return tile;
    }

    // Тепловоз, две цистерны и крытый вагон. Полоса снизу отражается на мокром настиле.
    function trainSprite() {
      const tile=document.createElement('canvas');
      tile.width=456;
      tile.height=120;
      const p=tile.getContext('2d');
      p.scale(3,3);
      for(let i=0;i<4;i++){
        const x=6+35*i;
        p.fillStyle='#13222e';
        p.fillRect(x,21,35,2);
        for(const offset of [2,23])p.fillRect(x+offset,23,8,2);
        if(i===1||i===2) {
          const tank=p.createLinearGradient(0,10,0,22);
          tank.addColorStop(0,'#738089');
          tank.addColorStop(.35,'#415059');
          tank.addColorStop(1,'#0e1c23');
          p.fillStyle=tank;
          p.beginPath();
          p.roundRect(x,10,32,12,5);
          p.fill();
          p.fillStyle='#14222a';
          p.fillRect(x+12,8,7,2);
          for(const j of [7,21])p.fillRect(x+j,10,1,11);
        } else {
          p.fillStyle='#24303a';
          p.fillRect(x,12,32,10);
          p.fillStyle='#805043';
          p.fillRect(x,18,32,2);
          p.fillStyle='#627079';
          p.fillRect(x,11,32,1);
          p.fillStyle='#192832';
          for(let j=2;j<30;j+=5)p.fillRect(x+j,12,1,9);
        }
      }
      p.fillStyle='#192832';
      p.fillRect(127,7,13,15);
      p.fillRect(115,9,5,3);
      p.fillStyle='#738089';
      p.fillRect(126,7,15,1);
      p.fillStyle='#efcf94';
      p.fillRect(129,10,4,4);
      p.fillRect(134,10,5,4);
      p.drawImage(warm,121,3,26,21);
      p.drawImage(warm,125,26,19,14);
      p.drawImage(light,0,13,14,15);
      p.drawImage(light,0,26,12,12);
      return distantSprite(tile,3);
    }
    const train=trainSprite();
    function railway(pass,depth,lights) {
      if(pass>14 || !inFrame(656,520,971,575))return;
      ctx.save();
      ctx.translate(656,548);
      ctx.rotate(.034);
      ctx.beginPath();
      ctx.rect(0,-29,315,42);
      ctx.clip();
      const x=pass*34;
      ctx.globalAlpha=.54*depth;
      ctx.drawImage(train,0,0,152,26,x-126,-20,136,24);
      for(let j=0;j<5;j++){
        const px=x-118+4.4*j;
        ctx.fillStyle=j%3?'#ffc582':'#e6f4ff';ctx.globalAlpha=.85*lights;
        ctx.fillRect(px,-9,2.7,2.2);
        stamp(warm,px,-8,12,10,.39*lights);
        stamp(warm,px,6,6,12,.37*lights*(rainMix+sleetMix));
      }
      ctx.globalAlpha=.53*depth*(rainMix+sleetMix);
      ctx.drawImage(train,0,26,152,14,x-126,4,136,11);
      ctx.globalAlpha=.45*lights;
      ctx.drawImage(beam,x,-13,82,24);
      stamp(sky,x,-3,27,18,.61*lights);
      stamp(sky,x,-3,7,5,.9*lights);
      stamp(sky,x+8,5,36,5,.58*lights*(rainMix+sleetMix));
      ctx.restore();
    }

    // Вечером очередность задаёт освещённость. При просадке каждая линия
    // восстанавливает питание со своей задержкой, без мигания всей страницы.
    // Координаты привязаны к фасадам. Различаются ширина секций, шаг и температура света.
    const shops=[[194,411,3,7,9],[286,419,0,4,8],[738,446,4,7,6],
      [913,469,1,5,7],[578,411,2,4,6],[82,320,5,8,7]];
    const clamp01=v=>Math.max(0,Math.min(1,v));
    let outageAt=-20;
    const ramp=x=>{const f=clamp01(x);return f*f*(3-2*f)};
    const circuits=shops.map(()=>({on:false,since:-10}));
    function powerDrop(t,row,section=0){
      const age=t-outageAt;
      if(age<0||age>7)return 0;
      // Контакторы размыкаются один за другим. После пуска сначала
      // возвращаются дальние цеха, затем отдельные секции ближних.
      return ramp((age-.19*row-.028*section)/.13)*
        (1-ramp((age-2.7-.41*(5-row)-.11*section)/.48));
    }
    function workshops(t,depth,night) {
      const dusk=night+.15*fogMix+.25*stormMix+.12*blizzardMix;
      // Две независимые линии над технологическими переходами.
      for(const [x,y,delay,d] of [[333,484,.15,1],[706,506,.34,-1]]){
        for(let i=0;i<7;i++){
          const lit=ramp(clamp01((dusk-delay-i*.033)*8))*depth*(1-powerDrop(t,3,i));
          if(lit<.01)continue;
          const u=x+i*d*17,v=y+d*i*.64;
          stamp(warm,u,v,21,14,.41*lit);
          stamp(sky,u,v,5,3,.84*lit);
          stamp(warm,u,v+10,14,23,.18*lit);
        }
      }
      for(const [x,y,row,count,pitch] of shops) {
        const circuit=circuits[row],on=dusk>row*.11;
        if(on!==circuit.on){
          circuit.on=on;circuit.since=running?t:-10;
        }
        if(!inFrame(x-20,y-12,x+72,y+36))continue;
        const start=running?t-circuit.since-row*.34:10;
        const lit=clamp01((dusk-row*.11)*6)*ramp(start*1.6);
        const loss=powerDrop(t,row),reserve=loss*ramp((t-outageAt-1.15)*2);
        if(reserve>.01){
          const sx=x+pitch*(row%2?1:count-1),sy=y+10;
          stamp(warm,sx,sy,45,24,.33*reserve*depth);
          stamp(warm,sx,sy,7,5,.95*reserve*depth);
          stamp(light,sx,sy+7,16,19,.33*reserve*depth*(rainMix+sleetMix));
        }
        if(!lit && row>0)continue;
        const lamp=row===2 || row===4 ? sky : warm;
        stamp(lamp,x+count*pitch*.5,y+4,count*pitch+42,54,.085*lit*(1-loss)*depth);
        for(let i=0;i<count;i++) {
          if((row*3+i)%7===2) continue;
          const ignition=clamp01((dusk-row*.11-i*.012)*12)*ramp((start-.085*i)*3);
          const glow=depth*(row===0 ? .17+.56*ignition : .7*ignition)*
            (.72+.09*((3*i+row)%4))*
            (1-powerDrop(t,row,i));
          if(glow<.01)continue;
          const wx=x+pitch*i, wy=y+.36*i;
          ctx.fillStyle=lamp===warm?'#ffe1a0':'#c3d6e2';
          ctx.globalAlpha=.75*glow;
          ctx.fillRect(wx,wy,pitch-3,row%2?3:2);
          ctx.globalAlpha=.22*glow;
          ctx.fillRect(wx,wy+4,pitch-3,1.3);
          stamp(lamp,wx+2,wy+2,23,16,.47*glow);
          stamp(lamp,wx+2,wy+8,11,15,.2*glow*(rainMix+sleetMix));
        }
      }
    }

    // Границы в координатах исходной обложки, включая обрезку по высоте.
    function inFrame(x1,y1,x2,y2) {
      return left+x2*scale>0 && left+x1*scale<width && top+y2*scale>0 && top+y1*scale<height;
    }

    // Одна ферма для двух планов. Точка отсчёта — поворотный узел крана.
    function craneSprite() {
      const tile=document.createElement('canvas');
      tile.width=308;
      tile.height=548;
      const p=tile.getContext('2d');
      p.scale(2,2);
      p.translate(44,36);
      const truss=new Path2D('M-42 0H107V-6H-42Z M-5 0V238 M5 0V238 M-5 -6L0 -32L5 -6 M-39 -6L0 -32L48 -6 M0 -32L94 -6');
      for(let i=-42;i<102;i+=12) {
        truss.moveTo(i,0);
        truss.lineTo(i+6,-6);
        truss.lineTo(i+12,0);
      }
      for(let i=0;i<238;i+=14) {
        truss.moveTo(-5,i);
        truss.lineTo(5,i);
        truss.lineTo(-5,i+14);
      }
      // Низ башни скрыт паром за крышей цеха.
      const steel=p.createLinearGradient(0,0,0,238);
      steel.addColorStop(0,'#162329');
      steel.addColorStop(.82,'#162329b0');
      steel.addColorStop(1,'#16232900');
      p.strokeStyle=p.fillStyle=steel;
      p.lineWidth=1.35;
      p.stroke(truss);
      p.fillRect(-41,-5,18,11);
      p.fillRect(-12,0,26,4);
      p.fillRect(5,3,8,9);
      p.fillRect(-41,-1,148,1.8);
      return distantSprite(tile,2);
    }
    const tower=craneSprite();
    function crane(x,y,size,phase,depth,lights) {
      const s=Math.abs(size);
      if(!inFrame(x-118*s,y-48*s,x+118*s,y+238*s)) return;
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(size,s);
      const contrast=(.13+.28*s)*depth;
      ctx.strokeStyle=ctx.fillStyle='#17252b';
      ctx.globalAlpha=contrast;
      ctx.drawImage(tower,-44,-36);

      // На концах хода тележка замедляется и лебёдка опускает крюк.
      const travel=Math.sin(phase), carriage=58+35*travel;
      const drop=45+57*travel*travel;
      const hook=carriage+drop*(.023*travel+.018*Math.sin(phase*7)+.017*stormMix);
      ctx.globalAlpha=contrast*.62;
      ctx.fillRect(carriage-5,0,10,4);
      ctx.beginPath();
      ctx.moveTo(carriage-2,3);
      ctx.lineTo(hook-1,drop);
      ctx.moveTo(carriage+2,3);
      ctx.lineTo(hook+1,drop);
      ctx.lineWidth=.95;
      ctx.stroke();
      ctx.fillRect(hook-3,drop,6,6);
      ctx.beginPath();
      ctx.moveTo(hook,drop+5);
      ctx.bezierCurveTo(hook,drop+9,hook-5,drop+10,hook,drop+12);
      ctx.quadraticCurveTo(hook+3,drop+13,hook+3,drop+9);
      ctx.lineWidth=1.6;
      ctx.stroke();
      ctx.fillStyle='#ffe2ae';
      ctx.globalAlpha=.3*lights;
      ctx.fillRect(7,4,5,4);
      ctx.fillRect(hook-2,drop+2,4,1.4);
      stamp(warm,9,6,19,17,.38*lights);
      stamp(warm,carriage,4,11,9,.26*lights);
      const beacon=lights*(.15+.63*Math.max(0,Math.cos(phase*7))**3);
      stamp(light,106,-7,26,23,beacon);
      stamp(light,106,-7,6,6,beacon);
      stamp(light,0,-33,17,17,.57*lights);
      ctx.restore();
    }

    function truckSprite() {
      const tile=document.createElement('canvas');
      tile.width=120;
      tile.height=66;
      const p=tile.getContext('2d');
      p.scale(3,3);
      p.translate(36,18);
      p.fillStyle='#192832';
      p.fillRect(-32,-13,21,11);
      p.fillRect(-11,-5,11,3);
      p.fillRect(-10,-11,8,7);
      p.fillRect(-31,-3,31,1);
      for(const wheel of [-28,-23,-5]) {
        p.moveTo(wheel+2,-1);
        p.arc(wheel,-1,2,0,Math.PI*2);
      }
      p.fill();
      p.fillStyle='#82919b';
      p.fillRect(-32,-13,21,1);
      p.fillRect(-8,-10,6,4);
      p.fillStyle='#a97c5d';
      p.fillRect(-32,-5,21,1);
      return distantSprite(tile,3);
    }
    // В тумане у плеча продолжаем настил верхней эстакады под колёсами.
    function deckSprite() {
      const tile=document.createElement('canvas');
      tile.width=328;
      tile.height=128;
      const p=tile.getContext('2d');
      p.scale(2,2);
      p.translate(-832,-492);
      const metal=p.createLinearGradient(0,496,0,552);
      metal.addColorStop(0,'#1b2c37');
      metal.addColorStop(1,'#1b2c3700');
      p.strokeStyle=metal;
      p.lineWidth=2;
      p.stroke(new Path2D('M836 498.5L992 496 M836 502.5L991 500 M873 501V549 M879 501V549 M943 501V552 M949 501V552 M864 502L876 514L888 502 M934 501L946 513L958 501'));
      return distantSprite(tile,2);
    }
    const truck=truckSprite(), deck=deckSprite();
    function serviceRoad(t,depth,lights) {
      if(!inFrame(731,474,992,529)) return;
      ctx.globalAlpha=.18*depth;
      ctx.drawImage(deck,832,492);
      if(!running) return;
      const pass=(t+1.25)%18;
      const x=1000-35*pass;
      if(pass>8.8 || !inFrame(x-76,474,x+39,516)) return;
      const fade=Math.min(1,pass/1.8,8.8-pass);
      ctx.save();
      ctx.beginPath();
      ctx.rect(731,474,257,42);
      ctx.clip();
      ctx.translate(x,500-(x-731)*.015);
      ctx.scale(-.75,.75);
      ctx.globalAlpha=.42*depth*fade;
      ctx.drawImage(truck,-36,-18);
      const glow=lights*fade;
      ctx.globalAlpha=.4*glow;
      ctx.drawImage(beam,0,-12,68,18);
      stamp(sky,0,-4,30,22,.52*glow);
      stamp(sky,0,-4,8,5,.9*glow);
      stamp(sky,9,3,34,4,.34*glow*(rainMix+sleetMix));
      stamp(light,-32,-4,12,10,.85*glow);
      stamp(light,-32,4,7,10,.28*glow*(rainMix+sleetMix));
      stamp(warm,-6,-12,13,10,glow*(.21+.53*Math.max(0,Math.sin(t*4))**3));
      ctx.restore();
    }

    // Входной сигнал закрывается за локомотивом. Цикл совпадает с railway().
    const clearSignal=spot('114,239,189');
    function signal(pass,depth,lights) {
      if(!inFrame(691,513,729,552)) return;
      const go=clamp01(pass>28 ? pass-28 : 2.1-pass);
      ctx.globalAlpha=.31*depth;
      ctx.fillStyle='#12232d';
      ctx.fillRect(709,531,2,18);
      ctx.fillRect(707,523,6,11);
      const lamp=go>.5 ? clearSignal : light;
      const y=go>.5 ? 531 : 526;
      const power=lights*Math.abs(2*go-1);
      stamp(lamp,710,y,21,21,.78*power);
      stamp(lamp,710,y,6,6,power);
      ctx.fillStyle=go>.5 ? '#b5ffe4' : '#ffae87';
      ctx.fillRect(709,y-1,2,2);
    }

    // У верхнего края облака остаётся след предыдущего порыва.
    // Положительный gust у осадков соответствует движению влево.
    const gustAt=t=>.6*Math.sin(.47*t)+.26*Math.sin(1.17*t)+
      1.25*Math.max(0,Math.sin(.21*t-.65))**8-1.42*Math.max(0,Math.cos(.34*t+1.6))**12;
    function driftAt(t){
      return .32+.72*Math.sin(t*.19+1.4)-.58*gustAt(t)-.42*stormMix-.9*blizzardMix;
    }
    function towerSteam(t){
      const current=driftAt(t);
      for(const [x,y,s] of towers){
        if(!inFrame(x-260,y-294,x+300,y+55))continue;
        for(let i=0;i<10;i++){
          const age=(i/10+steam+(1-s)*.9)%1;
          const gust=.2*current+.48*driftAt(t-age*3)+.32*driftAt(t-age*6);
          const side=Math.sin(i*2.7+t*.74);
          const dx=age*(37+130*gust)+side*(13+11*age);
          const dy=age*(189-25*Math.abs(gust))+8*Math.sin(age*8+i*1.35);
          const size=(83+182*age)*s;
          const density=(.108+.043*snowMix)*ramp(age*9)*ramp((1-age)*1.8);
          stamp(clouds[i%2],x+dx*s,y-dy*s,size*1.23,size*.83,density);
        }
      }
    }
    // Низкие полосы проходят за ближней стеной, вдоль эстакады и под ней.
    // Кромки соответствуют исходному кадру 1670 × 942.
    const mistBanks=[
      [260,1080,356,112,8,new Path2D('M265 210H1072V408L978 460 867 442 717 422 544 378V346L265 303Z')],
      [366,1000,482,98,14,new Path2D('M369 355H1032L973 552 665 548V481L369 452Z')],
      [325,976,599,129,21,new Path2D('M369 505H983L961 620 540 780 518 636 375 628Z')]
    ];
    function lowFog(t,layer){
      const [x0,x1,y,h,speed,mask]=mistBanks[layer];
      if(!inFrame(x0,y-h,x1,y+h))return;
      const amount=(.035+.19*fogMix+.052*rainMix+.109*blizzardMix+.05*snowMix)*(1-.13*layer);
      const width=(x1-x0)*.62;
      ctx.save();ctx.clip(mask);
      for(let j=0;j<5;j++){
        const phase=(1+j*.2+layer*.13+t*speed/(x1-x0+width)+.042*Math.sin(t*.19+layer))%1;
        const x=x0-width*.5+(x1-x0+width)*phase;
        stamp(clouds[j%2],x,y+19*Math.sin(t*.32+3*j),width,h*(1+.29*(j%2)),amount);
      }
      ctx.restore();
    }
    // Струя пара быстро выходит из клапана, расширяется и поднимается.
    function vent(age,gust,x0,y0,pressure=1) {
      if(age<0 || age>4.7 || !inFrame(x0-120,y0-195,x0+189,y0+30))return;
      const cold=snowMix+sleetMix;
      for(let i=0;i<24;i++) {
        const s=age-i*.067;
        if(s<0 || s>3.1) continue;
        const drift=1-Math.exp(-s*2.7);
        const size=(10+(34+9*cold)*s)*pressure;
        const x=x0+32*drift/pressure+s*(10-14*gust-21*blizzardMix)+6*Math.sin(i*2.2)*s;
        const y=y0-12*drift*pressure-14*s*s*pressure+5*Math.cos(i*1.7)*s;
        stamp(clouds[i%2],x,y,size*1.25,size,(.17+.08*cold)*(1-s/3.1)**1.4*Math.min(1,s*14));
      }
    }

    // Стая над градирнями. Фазы взмаха и короткие отрезки планирования разные.
    function birds(t) {
      const flight=Math.floor((t+33)/46);
      const age=(t+33)%46;
      const visibility=(1-stormMix)*(1-snowMix)*(1-blizzardMix);
      if(age>13 || visibility<.01 || !inFrame(525,32,1110,207)) return;
      ctx.fillStyle='#121d25';
      for(let i=0;i<4+flight%4;i++) {
        const s=age-i*.31;
        if(s<0 || s>11.4) continue;
        const x=flight%2?1096-s*49:538+s*49, y=168-8*s+Math.sin(i*3.6+flight)*17+8*Math.sin(.82*s+i);
        const wing=Math.sin(15*s+i)*Math.max(0,Math.sin(2*s+i)) * 4 + 1;
        const span=5+i%3;
        ctx.globalAlpha=.83*Math.min(1,s,11.4-s)*visibility*(1-.55*fogMix);
        ctx.beginPath();
        ctx.moveTo(x-span,y-wing);
        ctx.quadraticCurveTo(x-3,y-wing-1,x,y);
        ctx.quadraticCurveTo(x+2,y-wing-1,x+span,y-wing);
        ctx.quadraticCurveTo(x+3,y-wing+.6,x,y+2);
        ctx.quadraticCurveTo(x-3,y-wing+.6,x-span,y-wing);
        ctx.closePath();
        ctx.fill();
      }
    }

    function searchlight(t,night,lights,power) {
      if(!inFrame(621,366,973,610))return;
      // Наводим луч на настил. В дымке виден конус, на мокрых рельсах — отражение.
      const sweep=Math.sin(t*.38+.29*Math.sin(t*.93));
      const targetX=812+137*sweep, targetY=548+(targetX-656)*.034;
      const dx=targetX-823,dy=targetY-405;
      const reach=Math.hypot(dx,dy);
      const intensity=power*clamp01(.12+.46*night+.63*fogMix+.25*stormMix+.15*snowMix);
      ctx.save();
      ctx.translate(823,405);
      ctx.rotate(Math.atan2(dy,dx));
      ctx.globalAlpha=intensity;
      ctx.drawImage(beam,0,-49,reach*1.36,98);
      ctx.globalAlpha=.44*intensity;
      ctx.drawImage(beam,0,-17,reach*1.3,34);
      ctx.restore();
      stamp(sky,823,405,50,45,.54*lights);
      stamp(sky,823,405,10,9,.92*lights);
      stamp(sky,targetX,targetY,84,21,.48*intensity);
      stamp(sky,targetX,targetY+5,57,4,.72*intensity*(rainMix+sleetMix));
    }

    let nextOutage=61+random()*63,nextRelease=118+random()*72,releaseAt=-20;
    function bridge(t,gust) {
      ctx.save();
      ctx.translate(left,top);
      ctx.scale(scale,scale);
      const night=Number(hero.style.getPropertyValue('--darkness')) || 0;
      // Контраст дальнего плана снижается в дымке. Днём свет фар слабее.
      const warmth=Number(hero.style.getPropertyValue('--sun-warm')) || 0;
      const depth=(1-.22*warmth)*(1-.52*fogMix-.22*snowMix-.28*blizzardMix-.15*sleetMix-.08*rainMix);
      if(running && t>=nextOutage) {
        if(night>.17||stormMix>.3)outageAt=t;
        nextOutage=t+143+random()*66;
      }
      if(running && t>=nextRelease){
        releaseAt=t;nextRelease=t+137+random()*92;
      }
      const loss=powerDrop(t,3);
      const lights=(.31+.57*night)*depth;
      const pass=(t+1.3)%31;
      air.sky(t,night,clamp01(1-fogMix-rainMix-snowMix-sleetMix),stamp);
      towerSteam(t);
      lowFog(t,0);
      crane(950,209,.85,t*Math.PI/12+.19,depth,lights*(1-.65*powerDrop(t,1)));
      crane(579,273,-.52,t*Math.PI/9+2.6,depth,lights*(1-.65*powerDrop(t,2)));
      if(running && rainMix+sleetMix>.05) runoff(t);
      workshops(t,depth,night);
      lowFog(t,1);
      signal(pass,depth,lights);
      serviceRoad(t,depth,lights);
      if(running) {
        railway(pass,depth,lights);
        vent((t+19)%23,gust,931,390);
        vent((t+20)%37,gust,588,471);
        // Редкий сброс из пары соседних клапанов, с короткой второй струёй.
        vent(t-releaseAt,gust,861,432,1.56);
        vent(t-releaseAt-1.6,gust,823,408,1.24);
        const release=t-releaseAt;
        if(release>0&&release<4)stamp(warm,854,430,45,19,.63*Math.sin(release*Math.PI/4)*depth);
        birds(t);
      }
      lowFog(t,2);
      if(loss>.01){
        const backup=loss*ramp((t-outageAt-1.2)*2)*depth;
        for(const x of [677,763,876,969]){
          const y=546+.034*(x-655);
          stamp(warm,x,y,19,14,.32*backup);
          stamp(light,x,y,6,5,.88*backup);
          stamp(warm,x,y+7,9,10,.33*backup*(rainMix+sleetMix));
        }
      }
      if(inFrame(650,520,960,574)){
        // Редкие проходы дежурного по настилу, подальше от переднего плана.
        const phase=(t+12)%81;
        if(phase<34){
          const x=657+phase*8.46,y=548+(x-656)*.034,step=Math.sin(phase*5.7);
          ctx.save();
          ctx.translate(x,y);
          ctx.globalAlpha=.78*depth*Math.min(1,phase,(34-phase)*.75);
          ctx.fillStyle=ctx.strokeStyle='#182127';ctx.lineWidth=1.35;
          ctx.beginPath();ctx.arc(.5,-11+.3*Math.abs(step),1.4,0,Math.PI*2);ctx.fill();
          ctx.fillRect(-1.45,-9.6,3,5.1);
          for(const d of [-1,1]){
            ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(step*2*d,-.5);
            ctx.moveTo(0,-9);ctx.lineTo(-step*2.15*d,-5.7);ctx.stroke();
          }
          ctx.fillStyle='#ffb268';ctx.fillRect(-1.45,-8,3,1);
          ctx.restore();
        }
      }
      searchlight(t,night,lights*(1-loss),1-loss);
      if(snowMix>.01) snowDrift(t,gust);

      // Первая дуга в просвете у труб видна и при портретном кадрировании.
      // Вторая — под настилом моста. У каждой свой местный свет и сноп искр.
      const phase=t%39;
      const far=phase<16, age=phase-(far ? 3.8 : 24.7);
      const x=far ? 1032 : 855, y=far ? 385 : 570;
      if (running && age>=0 && age<2.1 && inFrame(x-72,y-40,x+72,y+142)) {
        ctx.translate(x,y);
        if(far) ctx.scale(.6,.6);
        const arc=Math.sin(Math.PI*Math.min(1,age/1.26))**2*(.9+.08*Math.sin(age*12))*depth;
        stamp(sky,0,0,100,80,.59*arc);
        stamp(sky,0,1,93,9,.65*arc);
        stamp(sky,0,0,22,18,arc);
        ctx.fillStyle='#edffff';
        ctx.globalAlpha=arc;
        ctx.fillRect(-3,-2,6,4);
        ctx.lineWidth=1.55;
        ctx.strokeStyle='#ffc180';
        for(let i=0;i<42;i++) {
          const a=age-i*.026;
          if (a<0 || a>.84) continue;
          const vx=57*Math.sin(i*17)-(far?21:6)-9*gust, vy=-22-33*Math.cos(i*23);
          const px=vx*a, py=(vy+136*a)*a;
          ctx.globalAlpha=.94*depth*(1-a/.84);
          ctx.beginPath();
          ctx.moveTo(px,py);
          ctx.lineTo(px-vx*.034,py-(vy+272*a)*.034);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    // Вода отскакивает от кромки капюшона и плеча. При кадрировании на телефоне
    // эти точки остаются на ткани, даже когда мост уже за границей экрана.
    const seams=[[1110,174],[1146,137],[1182,112],[1215,102],[1248,103],[1284,118],
      [1005,493],[1034,467],[1066,448],[1092,423],[1119,404]];
    function snowDrift(t,gust){
      const wind=Math.abs(gust),strength=snowMix*clamp01((wind-.25)*1.6+.3*blizzardMix);
      if(strength<.01)return;
      ctx.save();
      for(const [x,y] of [[688,232],[742,230],[854,290],[507,359]]){
        const a=((t+.23*x)%4)/4;
        stamp(fog,x+gust*(22+112*a),y-a*29,78+a*113,13+a*38,strength*.52*Math.sin(a*Math.PI));
      }
      ctx.translate(-(depthView?.x||0)/scale,-(depthView?.y||0)/scale);
      ctx.fillStyle='#edf6ff';
      for(let i=0;i<32;i++){
        const a=(t+i*.69)%(3+i%4*.9);
        if(a>1.45)continue;
        const [x,y]=seams[i%seams.length],r=1+i%3*.65;
        ctx.globalAlpha=strength*.9*Math.sin(a*2.16);
        ctx.fillRect(x+gust*a*(44+i)+Math.sin(a*7+i)*4,y+a*(52*a-32-14*wind),r,r);
      }
      ctx.restore();
    }
    function splashes(t) {
      ctx.save();
      ctx.translate(left-(depthView?.x||0),top-(depthView?.y||0));
      ctx.scale(scale,scale);
      ctx.strokeStyle='#e2f5ff';
      ctx.lineWidth=1.4;
      ctx.lineCap='round';
      for (let i=0;i<seams.length;i++) {
        const age=(t+i*.491)%(1.12+.05*(i%4));
        if (age>.32) continue;
        const [x,y]=seams[i];
        ctx.globalAlpha=(.56+.25*stormMix)*(1-age/.32)*(rainMix+.48*sleetMix);
        ctx.beginPath();
        for(let j=0;j<4;j++) {
          const vx=(j-1.9)*36-18*stormMix;
          const vy=-85-39*Math.cos(i+4*j)-20*stormMix;
          const px=x+vx*age, py=y+(vy+388*age)*age;
          ctx.moveTo(px,py);
          ctx.lineTo(px-vx*.017,py-(vy+776*age)*.017);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    function stamp(tile,x,y,w,h,opacity) {
      ctx.globalAlpha = opacity;
      ctx.drawImage(tile,x-w/2,y-h/2,w,h);
    }

    // У крупной капли на стекле тёмная верхняя кромка и светлый нижний край.
    function lensSprite() {
      const tile=document.createElement('canvas');
      tile.width=40;
      tile.height=54;
      const p=tile.getContext('2d');
      const g=p.createLinearGradient(0,5,0,50);
      g.addColorStop(0,'#1c283107');
      g.addColorStop(.21,'#14212ab5');
      g.addColorStop(.65,'#53677827');
      g.addColorStop(.95,'#dbedffa0');
      g.addColorStop(1,'#36516b42');
      p.fillStyle=g;
      p.beginPath();
      p.moveTo(20,4);
      p.bezierCurveTo(10,4,3,22,3,33);
      p.bezierCurveTo(3,56,37,56,37,33);
      p.bezierCurveTo(37,18,27,4,20,4);
      p.fill();
      p.drawImage(sky,5,8,16,19);
      p.strokeStyle='#e2f5ffca';
      p.lineWidth=2.2;
      p.beginPath();
      p.arc(20,33,14,.62,1.74);
      p.stroke();
      return tile;
    }
    const bead=lensSprite(), pane=document.createElement('canvas'), film=pane.getContext('2d');
    const wiped=document.createElement('canvas'), cloth=wiped.getContext('2d');
    const rewetTime=6;
    let dew, brush, finger, paneWidth, paneHeight, dryFor=rewetTime;
    function resetGlass() {
      finger=null;
      if(dryFor<rewetTime) cloth.clearRect(0,0,width,height);
      dryFor=rewetTime;
    }
    function prepareGlass() {
      // Неравномерный конденсат и мягкий край следа готовим один раз.
      dew=document.createElement('canvas');
      dew.width=480;
      dew.height=270;
      const mist=dew.getContext('2d');
      mist.fillStyle='#cee3ee70';
      mist.fillRect(0,0,480,270);
      mist.globalAlpha=.52;
      for(let i=0;i<17;i++) mist.drawImage(fog,(i*157)%480-135,(i*73)%270-94,270,188);
      mist.fillStyle='#e6f4ff38';
      for(let i=0;i<9000;i++) mist.fillRect(random()*480,random()*270,1,1);
      brush=document.createElement('canvas');
      brush.width=brush.height=64;
      const tip=brush.getContext('2d'), edge=tip.createRadialGradient(32,32,0,32,32,32);
      edge.addColorStop(0,'#fff');
      edge.addColorStop(.51,'#fff');
      edge.addColorStop(1,'#fff0');
      tip.fillStyle=edge;
      tip.fillRect(0,0,64,64);

      const toggle=$('#wet-glass');
      function stop() { finger=null; }
      function wipe(e) {
        if(!e.isPrimary || !running || !motionAllowed() || mode==='clear' || toggle?.checked===false ||
           hero.classList.contains('dragging') || e.target.closest('button,a,input,label,.atmos,.split-grip,.drawing-links')) return stop();
        const box=canvas.getBoundingClientRect();
        if(!box.width || !box.height) return stop();
        const x=(e.clientX-box.left)*width/box.width, y=(e.clientY-box.top)*height/box.height;
        const split=parseFloat(hero.style.getPropertyValue('--split') || '100');
        if(!hero.classList.contains('observing') && x>width*split/100) return stop();
        // Соединяем быстрые движения, но не два разных касания или входа в кадр.
        const r=e.pointerType==='touch'?57:47;
        const from=finger?.id===e.pointerId && e.type==='pointermove' && e.timeStamp-finger.at<320 ? finger : {x,y};
        const steps=Math.max(1,Math.ceil(Math.hypot(x-from.x,y-from.y)/(r*.38)));
        for(let i=1;i<=steps;i++) {
          cloth.drawImage(brush,from.x+(x-from.x)*i/steps-r,from.y+(y-from.y)*i/steps-r,r*2,r*2);
        }
        finger={x,y,id:e.pointerId,at:e.timeStamp};
        dryFor=0;
      }
      for(const type of ['pointermove','pointerdown']) hero.addEventListener(type,wipe,{passive:true});
      for(const type of ['pointerup','pointercancel','pointerleave']) hero.addEventListener(type,stop);
      toggle?.addEventListener('change',resetGlass);
    }

    function glass(t,dt,rainMix,snowMix,sleetMix) {
      const wet=Math.min(1,rainMix+.74*sleetMix);
      const damp=Math.min(1,Math.max(wet,wetness)+fogMix+.78*snowMix);
      if(damp<.005) return resetGlass();
      if(!dew) prepareGlass();
      // Стираем только передний план. Слой стекла ограничен мегапикселем,
      // а для размытой маски достаточно одной пятой размера по каждой оси.
      if(paneWidth!==width || paneHeight!==height) {
        paneWidth=width;
        paneHeight=height;
        const ratio=Math.min(1,Math.sqrt(1000000/(width*height)));
        pane.width=Math.ceil(width*ratio);
        pane.height=Math.ceil(height*ratio);
        wiped.width=Math.ceil(width/5);
        wiped.height=Math.ceil(height/5);
        film.setTransform(pane.width/width,0,0,pane.height/height,0,0);
        cloth.setTransform(wiped.width/width,0,0,wiped.height/height,0,0);
        resetGlass();
      }
      film.clearRect(0,0,width,height);
      film.globalAlpha=damp*(.117+.045*fogMix+.026*stormMix);
      film.drawImage(dew,0,0,width,height);
      // Мелкие капли держатся на месте. Свет на них меняется с разной фазой.
      const beads=Math.min(310,Math.ceil(width*height/3900));
      for(let i=0;i<beads;i++) {
        const x=width*((i*.75487766+.33)%1), y=height*((i*.56984029+.11)%1);
        const size=1.6+4.4*((i*.3271)%1)**3;
        film.globalAlpha=damp*(.44+.18*Math.sin(t*1.6+i*2.39));
        film.drawImage(bead,x,y,size,size*1.14);
      }
      air.refraction(film,t,dt,wet,width,height,left,top,scale);
      const count=wet ? Math.floor(air.quality*Math.min(20,Math.ceil(width/90)+3)) : 0;
      for(let i=0;i<count;i++) {
        const age=(t+i*6.37+2.6)%(9+i*.31);
        if(age>6) continue;
        const fall=Math.max(0,age-1-.17*(i%4));
        const r=(3+i%4+stormMix)*Math.min(1,age*2.7);
        const travel=height*.049*fall*fall;
        const y=height*(.06+i%5*.091)+travel;
        const opacity=wet*Math.min(1,6-age);
        const length=Math.min(102,travel);
        if(y-length>height) continue;
        const origin=width*((.62+i*.618)%1);
        const x=origin-travel*.027+Math.sin(travel*.052+i)*1.6;
        if(length>1) {
          const back=travel-length;
          const end=origin-back*.027+Math.sin(back*.052+i)*1.6;
          film.beginPath();
          film.moveTo(x,y);
          film.quadraticCurveTo((x+end)*.5+Math.sin(i)*3,y-length*.6,end,y-length);
          film.lineWidth=r*.59;
          film.strokeStyle='#b9defa';
          film.globalAlpha=opacity*.135;
          film.stroke();
          film.globalAlpha=opacity*.39;
          film.drawImage(bead,end-r*.4,y-length,r*.8,r);
        }
        const stretch=r*(2.5+.34*fall);
        film.globalAlpha=opacity*(.73+.13*Math.cos(t*2+i));
        film.drawImage(bead,x-r,y-stretch*.5,r*2,stretch);
        film.globalAlpha=opacity*(.51+.31*Math.sin(t*2+i));
        film.drawImage(sky,x-r*.66,y-stretch*.33,r*.75,r*.8);
      }
      if(!running) finger=null;
      // След затягивается по времени сцены. В конце очищаем остаток маски,
      // чтобы округление 8-битной прозрачности не оставило старых следов.
      if(dryFor<rewetTime) {
        film.globalCompositeOperation='destination-out';
        film.globalAlpha=Math.min(1,rewetTime-dryFor);
        film.drawImage(wiped,0,0,width,height);
        film.globalCompositeOperation='source-over';
        if(dryFor+dt>=rewetTime) resetGlass();
        else if(dt>0) {
          dryFor+=dt;
          cloth.globalCompositeOperation='destination-out';
          cloth.globalAlpha=1-Math.exp(-dt*.68);
          cloth.fillRect(0,0,width,height);
          cloth.globalAlpha=1;
          cloth.globalCompositeOperation='source-over';
        }
      }
      ctx.globalAlpha=1;
      ctx.drawImage(pane,0,0,width,height);
    }

    // Лёгкое движение камеры в порыв ветра. Фото, дождь и чертёж смещаем
    // синхронно, а граница сравнения и элементы управления остаются на месте.
    const hero=canvas.closest('.hero'), planes=[$('.landscape'),canvas,$('.engraving')];
    const air=window.vmStudio.environment(hero,ctx,clouds);
    const depthView=window.mountHeroDepth?.(hero);
    let shifted=false,projected=false;
    function camera(t,gust,flash) {
      const active=running&&hero.dataset.view!=='draft'&&!hero.classList.contains('dragging');
      if(!active)depthView?.stop();
      projected=active&&depthView?.draw({t,gust,width,height,left,top,scale,reflection,flash,wet:wetness,
        force:stormMix+blizzardMix+.35*rainMix+.3*sleetMix,quality:air.quality});
      const power=(stormMix+blizzardMix*.7)*Math.max(0,Math.abs(gust)-.39);
      const moving=active&&power>0;
      if(!moving && !shifted) return;
      const x=1.55*power*Math.sin(t*2.6), y=.95*power*Math.cos(t*3.9);
      const move=moving ? 'translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px)' : '';
      for(const plane of planes) plane.style.transform=move;
      shifted=moving;
    }

    function fitScene() {
      // На телефоне при наблюдении в кадр попадает больше промзоны.
      // Источник координат для всех огней и объектов — та же обложка.
      const [x,y] = getComputedStyle(image).objectPosition.split(' ').map(parseFloat);
      const w = +image.getAttribute('width'), h = +image.getAttribute('height');
      scale = Math.max(width/w,height/h);
      left = (width-w*scale)*x/100;
      top = (height-h*scale)*y/100;
    }

    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.vmQuality?.resolution('hero',1.5) ?? Math.min(1.5,window.devicePixelRatio||1), Math.sqrt(2300000/(width*height)));
      canvas.width = Math.round(width*ratio);
      canvas.height = Math.round(height*ratio);
      ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
      fitScene();
      drops = Array.from({length:Math.min(1100,Math.round(width*height/1520))},()=>
        ({x:random()*width,y:random()*height,size:5+random()**2*24}));
      flakes=null;
      if (!running && mode) draw(0);
    }

    // Удалённая снежная пыль, резкие хлопья и мягкие блики перед объективом.
    // Замыкаем траектории за границей экрана, чтобы не было пауз на порывах.
    function snowfall(t,dt,gust) {
      if(!flakes) {
        const n=Math.min(1450,Math.ceil(width*height/970)+120);
        flakes=Array.from({length:n},()=>({
          x:random()*(width+56)-28,y:random()*(height+56)-28,
          z:.06+.94*random()**2.25,phase:random()*6.28,turn:.6+1.6*random(),
          streak:.18+.82*random()**2
        }));
      }
      const squall=blizzardMix, wet=sleetMix;
      const wind=22+gust*39+squall*(365+126*gust)+wet*86;
      if(squall>.005) {
        for(let i=0;i<6;i++) {
          const x=width*(1.55-((t*(.105+i*.016)+i*.371)%1)*2.1);
          stamp(fog,x,height*(.18+i*.149+gust*.063),width*1.38,height*(.17+.115*(i%3)),squall*.29);
        }
      }
      const amount=snowMix+.72*wet;
      const n=Math.floor(flakes.length*air.quality*(.77+.23*squall-.30*wet));
      ctx.save();
      ctx.lineCap='round';
      ctx.strokeStyle='#e7f2fe';
      for(let i=0;i<n;i++) {
        const flake=flakes[i], z=flake.z;
        const sway=Math.sin(t*flake.turn+flake.phase);
        const drift=(.42+z*1.34)*(wind+sway*(24+squall*74));
        const speed=(.45+z)*(83+wet*190+z*53+sway*17+squall*38);
        flake.x-=drift*dt;
        flake.y+=speed*dt;
        if(flake.x < -28)flake.x+=width+56;
        if(flake.x > width+28)flake.x-=width+56;
        if(flake.y > height+28)flake.y-=height+56;
        const opacity=amount*(.32+.57*z)*(.76+.24*sway);
        if(z>.84) {
          const size=(z-.79)*72+4;
          stamp(sky,flake.x,flake.y,size*(1+squall*.7),size,opacity*.69);
        } else {
          ctx.globalAlpha=opacity;
          ctx.lineWidth=.86+z*(2.92+sway*.7);
          ctx.beginPath();
          ctx.moveTo(flake.x,flake.y);
          const trail=(.004+.01*squall+.008*wet)*flake.streak;
          ctx.lineTo(flake.x+drift*trail,flake.y-speed*trail);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    let wetness=0;
    function draw(dt) {
      if (!width || !height) return;
      elapsed += dt;
      const storm = mode==='storm';
      const drying=mode==='clear';
      transition=running?Math.min(1,transition+dt/(drying?4.8:2.4)):1;
      const mix=transition*transition*(3-2*transition);
      const taper=clamp01(transition*1.9);
      const blend=i=>{
        const weight=!drying?mix:i===0?mix*mix:taper*taper*(3-2*taper);
        return blendFrom[i]+(blendTo[i]-blendFrom[i])*weight;
      };
      fogMix=blend(0);stormMix=blend(1);rainMix=blend(2);
      snowMix=blend(3);sleetMix=blend(4);blizzardMix=blend(5);
      const water=clamp01(rainMix+sleetMix+stormMix);
      wetness+= (water-wetness)*(running&&wetness>water?1-Math.exp(-dt*.62):1);
      steam=(steam+dt*(.089+.055*stormMix))%1;
      // Общий фронт ветра для осадков, пара, искр и тумана. Два неравных порыва за цикл.
      const t=elapsed;
      const gust=gustAt(t);
      ctx.clearRect(0,0,width,height);
      const flash=running&&storm?Math.sin(Math.PI*clamp01((t-glowAt-.37)/.76))**4:0;
      camera(t,gust,flash>.001?flash:0);
      bridge(t,gust);

      // Два плана дымки. Даже в портретной ориентации они остаются в кадре.
      for (let i=0;i<8;i++) {
        const pos = (i*.38197+t*(i%2 ? .014 : .023))%1;
        stamp(fog,(pos*1.9-.45-.025*gust)*width,height*(.46+.075*(i%4)+.036*Math.sin(i+t*.3)),
          width*.88,height*(i%2 ? .35 : .23),.052+.185*fogMix+.106*blizzardMix-.019*stormMix);
      }
      for (const [i,[x,y]] of lamps.entries()) {
        const pulse = Math.max(0,Math.cos(t*(1.72+(i%3)*.25)+i*1.7))**5;
        const size = (20+15*pulse)*scale;
        const intensity=(.07+.45*pulse)*(1-.27*fogMix)*(i<9?1:.7);
        const distance=x===1443?.98:x>1550?.36:y>375?.2:.06;
        const u=left+x*scale-distance*(depthView?.x||0),v=top+y*scale-distance*(depthView?.y||0);
        stamp(light,u,v,size,size,intensity);
        stamp(warm,u,v,4*scale,4*scale,intensity);
      }

      // Одна плавная зарница в облаках, затем запаздывающий раскат.
      if (running && storm) {
        const age = t-glowAt;
        if (age>=0 && age<1.6) {
          const x=left+glowX*scale;
          stamp(sky,x,top+90*scale,width*.96,height*.94,.28*Math.sin(Math.PI*age/1.6)**2);
          const power=flash;
          if(power>.001) {
            illuminate(power);
            ctx.save();
            ctx.translate(x,top);
            ctx.scale(scale,scale);
            ctx.strokeStyle='#d5ecff';
            ctx.lineJoin='round';
            for(const w of [9,3,1]) {
              ctx.globalAlpha=.7*power/w;
              ctx.lineWidth=w;
              ctx.stroke(bolt);
            }
            ctx.restore();
          }
        }
        if (t>=rumbleAt) {
          if(outageAt<0||t-outageAt>120){
            outageAt=t;nextOutage=t+143+random()*66;
          }
          thunder();
          scheduleGlow(15+random()*21);
        }
      }
      if (rainMix+sleetMix>.001) rainfall(t,dt,gust);
      if (snowMix+sleetMix>.001) snowfall(t,dt,gust);
      if (showGlass) glass(t,dt,rainMix,snowMix,sleetMix);
      air.frost(width,height,dt,blizzardMix,running);
    }

    function rainfall(t,dt,gust) {
      if (running) splashes(t);
      const slope=.17+.17*stormMix+(.12+.09*stormMix)*gust;
      const count=Math.floor(drops.length*air.quality*(.58+.42*stormMix-.25*sleetMix));
      ctx.globalAlpha = (.21+.08*stormMix)*(rainMix+.58*sleetMix);
      ctx.strokeStyle = '#d4e4f0';
      ctx.lineWidth = .74+.14*stormMix;
      ctx.beginPath();
      for (let i=0;i<count;i++) {
        const d = drops[i], length = d.size*(1+.38*stormMix);
        const travel = dt*(245+31*length);
        d.y += travel;
        d.x -= slope*travel;
        if (d.y>height+length) { d.y = -random()*30; d.x = random()*width; }
        if (d.x< -length) d.x += width+length;
        if (d.x>width+length) d.x -= width+length;
        ctx.moveTo(d.x,d.y);
        ctx.lineTo(d.x+length*slope,d.y-length);
      }
      ctx.stroke();
    }

    function scheduleGlow(delay) {
      glowAt = elapsed+delay;
      rumbleAt = glowAt+2.6+random()*1.7;
      if(mode==='storm' && running) {
        if(image.complete)prepareReflection();
        else image.addEventListener('load',prepareReflection,{once:true});
        glowX=(width>height*1.35 && random()<.5 ? 616 : 938)+random()*30;
        bolt=lightning();
      }
    }
    const weatherFrame=window.vmQuality?.gate('hero')??(()=>true);
    function tick(now) {
      frame = requestAnimationFrame(tick);
      if (now<last || !weatherFrame(now)) return;
      const dt = now-last;
      last = now;
      window.vmChannel?.advanceDay(now);
      draw(Math.min(dt,100)/1000);
    }
    window.addEventListener('vm-quality',e=>{if(e.detail?.scope!=='scene')resize()});
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    else {
      resize();
      window.addEventListener('resize',resize);
    }
    hero.addEventListener('lightchange',()=>{
      if(!running && mode && !document.hidden)draw(0);
    });
    return (weather,animate,wetGlass)=>{
      const observe=hero.classList.contains('observing');
      const reframe=watching!==observe;
      watching=observe;
      if(reframe && width && height)fitScene();
      if (weather===mode && running===animate) {
        if(reframe || showGlass!==wetGlass) {
          showGlass=wetGlass;
          draw(0);
        }
        return;
      }
      const freeze=weather===mode && !animate && !reframe && showGlass===wetGlass;
      showGlass=wetGlass;
      cancelAnimationFrame(frame);
      blendFrom=[fogMix,stormMix,rainMix,snowMix,sleetMix,blizzardMix];
      blendTo=[Number(weather==='fog'),Number(weather==='storm'),Number(['rain','storm'].includes(weather)),
        Number(['snow','blizzard'].includes(weather)),Number(weather==='sleet'),Number(weather==='blizzard')];
      transition=mode && weather!==mode && animate ? 0 : 1;
      mode = weather;
      running = animate;
      if(!running){
        depthView?.stop();
        window.vmChannel?.advanceDay(null);
      }
      scheduleGlow(2+random()*3);
      // При паузе оставляем последний кадр, включая состав, искры и струи пара.
      if(!freeze)draw(0);
      if (running) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
  }

  function atmosphere() {
    const hero = $('.hero'), work = $('#work'), canvas = $('#rain');
    const controls = $('.atmos'), toggle = $('.weather-toggle'), panel = $('#weather-panel');
    const sound = $('.sound-toggle'), motion = $('.motion'), note = $('.audio-note');
    const volume = $('#ambience-volume'), readout = $('#volume-value');
    const options = $$('.weather-options input'), wetGlass=$('#wet-glass');
    const media = reduced;
    const key = 'vollmond.atmosphere';
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
    const choice = options.find(input=>input.value===saved?.weather) || options[0];
    wetGlass.checked=saved?.glass!==false;
    let weather = choice.value;
    let manualPause = saved?.paused===true;
    let paused = media.matches || manualPause;
    let visible = !window.IntersectionObserver, away = false;
    let ambience, enabled = false, playing = false, attempt = 0, noteTimer;
    volume.value = Number.isInteger(saved?.volume) ? saved.volume : 35;
    radioControl(hero,()=>playing && ambience?.signal());
    const scene = weatherScene(canvas,()=>{
      ambience?.thunder();
      window.vmChannel?.blackout();
    });
    // После первого включения звук доступен и внизу страницы, и в модальном окне.
    const remote=sound.cloneNode(true), inside=sound.cloneNode(true);
    remote.classList.add('sound-remote');
    document.body.append(remote);
    $('#close-work').before(inside);
    let exposure=1, onCover=true, used=false, meterTimer;
    const buttons=[sound,remote,inside];
    const bars=buttons.map(button=>button.querySelectorAll('.sound-on path'));
    function showSound() {
      remote.hidden=!used || onCover || work.open;
      inside.hidden=!used;
      for(const button of buttons) {
        describe(button,enabled?'Выключить звук окружения':'Включить звук окружения');
        if(!enabled)button.removeAttribute('aria-busy');
        button.classList.toggle('audible',enabled);
      }
    }
    function meter() {
      const current=bars[work.open ? 2 : onCover ? 0 : 1];
      const data=ambience.readMeter();
      // Три полосы значка соответствуют низким, средним и высоким частотам.
      [1,9,37].forEach((start,i)=>{
        let peak=0;
        for(let k=start;k<start*4;k++) peak=Math.max(peak,data[k]);
        current[i].style.transform='scaleY('+Math.min(1,.17+peak/155)+')';
      });
    }

    // Сохраняем настройки на этом устройстве. После перезагрузки звук всегда выключен.
    function save() {
      try {
        localStorage.setItem(key,JSON.stringify({weather,volume:+volume.value,paused:manualPause,glass:wetGlass.checked}));
      } catch {}
    }
    function describe(button,text) {
      button.title = text;
      button.setAttribute('aria-label',text);
    }
    function openPanel(open) {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded',String(open));
      if(open)hint.hidden=true;
      if(observing) showToolbar();
    }
    // В наблюдении остаются те же настройки, холст и звуковой контекст.
    // После выхода возвращаем и раскладку, и место прокрутки страницы.
    const watch=$('.observe'), hint=$('.observe-hint');
    let observing=false, keyboardTools=false, hideTimer, returnY=0, fingerStart, inertNodes=[];
    function showToolbar() {
      if(!observing)return;
      clearTimeout(hideTimer);
      hero.classList.remove('idle-view');
      if(panel.hidden) {
        hideTimer=setTimeout(()=>{
          if(panel.hidden && !keyboardTools) {
            hero.classList.add('idle-view');
            hint.hidden=true;
          }
        },2500);
      }
    }
    function observe(on, restore=true) {
      if(on===observing || on && ($('dialog[open]') || hero.classList.contains('dragging'))) return;
      observing=on;
      keyboardTools=false;
      clearTimeout(hideTimer);
      hero.classList.remove('idle-view');
      if(on) {
        returnY=scrollY;
        inertNodes=$$('.masthead,main>section:not(.hero),body>footer,.sound-remote,.skip,.blueprint-notice')
          .filter(node=>!node.inert);
        for(const node of inertNodes) node.inert=true;
      } else {
        for(const node of inertNodes) node.inert=false;
        inertNodes=[];
      }
      root.classList.toggle('watching',on);
      hero.classList.toggle('observing',on);
      if(!on) window.vmChannel?.dayCycle(false);
      refresh();
      watch.setAttribute('aria-pressed',String(on));
      describe(watch,on?'Завершить наблюдение · Esc':'Режим наблюдения · O');
      hint.hidden=!on;
      openPanel(false);
      if(on||restore) {
        window.scrollTo({top:on?0:returnY,behavior:'instant'});
        watch.focus({preventScroll:true});
      }
      if(on)showToolbar();
    }
    watch.addEventListener('click',()=>observe(!observing));
    const dial=$('#day-clock');
    let tourResume=false;
    function toggleDay() {
      const start=dial.getAttribute('aria-pressed')!=='true';
      if(start && !observing) observe(true);
      if(!observing)return;
      // Явный запуск с паузы действует только на время просмотра.
      if(start && paused) {
        tourResume=true;
        paused=false;
        refresh();
      }
      window.vmChannel.dayCycle(start);
      openPanel(false);
      dial.focus({preventScroll:true});
    }
    hero.addEventListener('daycycleend',()=>{
      if(!tourResume)return;
      tourResume=false;
      paused=manualPause || media.matches;
      refresh();
    });
    $('#day-tour').addEventListener('click',toggleDay);
    dial.addEventListener('click',toggleDay);
    controls.addEventListener('focusin',showToolbar);
    controls.addEventListener('pointermove',showToolbar);
    hero.addEventListener('pointermove',e=>{
      if(observing && e.pointerType==='mouse' && e.clientY>innerHeight-100)showToolbar();
    });
    hero.addEventListener('pointerdown',e=>{
      if(!observing)return;
      if(keyboardTools) {
        keyboardTools=false;
        showToolbar();
      }
      if(controls.contains(e.target))return;
      fingerStart={x:e.clientX,y:e.clientY,id:e.pointerId};
    });
    hero.addEventListener('pointerup',e=>{
      if(!observing || fingerStart?.id!==e.pointerId)return;
      if(Math.hypot(e.clientX-fingerStart.x,e.clientY-fingerStart.y)<9)showToolbar();
      fingerStart=null;
    });
    document.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||$('dialog[open]'))return;
      if(observing) {
        if(e.key==='Escape'){
          e.preventDefault();
          e.stopImmediatePropagation();
          if(!panel.hidden){openPanel(false);toggle.focus({preventScroll:true});}
          else observe(false);
          return;
        }
        if(e.key==='Tab') {
          keyboardTools=true;
          showToolbar();
        }
        if(e.shiftKey && ['KeyB','KeyT'].includes(e.code)) {
          observe(false);
          return;
        }
      }
      if(e.code==='KeyO' && !e.shiftKey && (observing||onCover&&visible) &&
          !e.target.closest('input,textarea,select,[contenteditable=true]')){
        e.preventDefault();
        observe(!observing);
      }
    },true);
    window.addEventListener('hashchange',()=>observe(false,false));
    function refresh() {
      if(work.open && observing)observe(false,false);
      const active = visible && !away && !document.hidden && !work.open && !$('#shot-viewer[open]');
      if (!active) openPanel(false);
      root.classList.toggle('paused',paused);
      if (!motionAllowed()) {
        root.classList.remove('opening');
        for(const effect of effects.values()) effect.cancel();
      }
      describe(motion,paused?'Включить анимацию':'Остановить анимацию');
      scene(weather,active && !paused,wetGlass.checked);
      readout.value = volume.value+'%';
      volume.setAttribute('aria-valuetext',readout.value);
      used ||= enabled;
      showSound();
      const audible=enabled && !document.hidden && !away;
      const gain=volume.value/100;
      const presence=work.open ? (work.dataset.example==='cassette' ? .11 : .32) : .59+.41*exposure;
      const mix=[weather,gain,presence,active && !paused];
      if(audible && motionAllowed()) meterTimer ||= setInterval(meter,95);
      else if(meterTimer) {
        clearInterval(meterTimer);
        meterTimer=null;
        bars.forEach(group=>group.forEach(path=>path.style.removeProperty('transform')));
      }
      if (playing===audible) {
        if (playing) ambience.tune(...mix);
        return;
      }
      const ticket = ++attempt;
      playing = audible;
      if (!playing) return ambience.silence();
      ambience ||= makeAmbience();
      note.textContent = '';
      ambience.start(...mix).catch(()=>{
        if (ticket!==attempt) return;
        enabled = false;
        refresh();
        openPanel(false);
        note.textContent = 'Не удалось включить звук. Попробуй ещё раз.';
        clearTimeout(noteTimer);
        noteTimer = setTimeout(()=>{ note.textContent = ''; },4000);
      });
    }
    // У осадков и освещения свой слой. Загружаем новую обложку по запросу
    // и сохраняем предыдущий кадр до успешного декодирования следующего.
    const art={rain:'rain',storm:'rain',fog:'clear',clear:'clear',
      snow:'snow',sleet:'snow',blizzard:'snow'};
    const photos=$$('.landscape .scene');
    let artRequest=0;
    async function changeArt(name,initial) {
      const request=++artRequest;
      const current=photos.find(photo=>photo.classList.contains('is-current'));
      const next=photos.find(photo=>photo.dataset.art===name);
      if(!next || next===current)return;
      if(!next.hasAttribute('src'))next.src=next.dataset.src;
      try {
        await next.decode();
      } catch {
        // Если файл был временно недоступен, следующий выбор повторит загрузку.
        if(request===artRequest && next.dataset.src)next.removeAttribute('src');
        return;
      }
      if(request!==artRequest)return;
      for(const photo of photos)effects.get(photo)?.cancel();
      next.classList.add('is-current');
      current.classList.remove('is-current');
      // Под уходящим кадром всегда непрозрачный снимок, даже между снегом и солнцем.
      if(!initial)playEffect(current,[{opacity:1,zIndex:1},{opacity:0,zIndex:1}],name==='clear'?4800:2400,0,'ease-in-out');
      hero.dispatchEvent(new Event('scenechange'));
    }
    function select(input,initial=false) {
      input.checked = true;
      hero.dataset.weather = weather = input.value;
      changeArt(art[weather],initial);
      const label = input.nextElementSibling.textContent;
      toggle.querySelector('span').textContent = label;
      toggle.setAttribute('aria-label','Погода, освещение и звук. Сейчас '+label.toLowerCase());
      refresh();
    }
    toggle.addEventListener('click',()=>{
      note.textContent = '';
      openPanel(panel.hidden);
    });
    controls.addEventListener('keydown',event=>{
      if (event.key==='Escape' && !panel.hidden) {
        openPanel(false);
        toggle.focus({preventScroll:true});
      }
    });
    document.addEventListener('pointerdown',event=>{
      if (!controls.contains(event.target)) openPanel(false);
    });
    controls.addEventListener('focusout',event=>{
      if (event.relatedTarget && !controls.contains(event.relatedTarget)) openPanel(false);
    });
    for (const input of options) input.addEventListener('change',()=>{
      select(input);
      save();
    });
    wetGlass.addEventListener('change',()=>{refresh();save();});
    // Время фиксируем на момент сохранения. Самопроизвольного включения звука нет.
    const looks={
      shift:{weather:'fog',time:1140,split:86},
      winter:{weather:'snow',time:430,split:71},
      night:{weather:'rain',time:1380,split:93},
      storm:{weather:'storm',time:1060,split:66},
      quiet:{weather:'clear',time:530,split:100,paused:true,glass:false}
    };
    const lookKey='vollmond.scene.v1', list=$('#scene-look'), savedOption=list.querySelector('[value=user]');
    const notice=$('#scene-notice');
    let noticeTimeout;
    function sceneMessage(text) {
      notice.value=text;
      clearTimeout(noticeTimeout);
      noticeTimeout=setTimeout(()=>{notice.value='';},3500);
    }
    try {
      const v=JSON.parse(localStorage.getItem(lookKey));
      if(v && options.some(i=>i.value===v.weather) && Number.isInteger(v.time) && v.time>=0 && v.time<1440 &&
        Number.isInteger(v.split) && v.split>=0 && v.split<=100 && typeof v.paused==='boolean' && typeof v.glass==='boolean'){
        looks.user=v;
        savedOption.disabled=false;
      }
    }catch{}
    $('#scene-store').onclick=()=>{
      const view={weather,time:+$('#sun-time').value,paused:manualPause,glass:wetGlass.checked,
        split:Number($('.split-grip').getAttribute('aria-valuenow')??78)};
      try{
        localStorage.setItem(lookKey,JSON.stringify(view));
        looks.user=view;
        savedOption.disabled=false;
        sceneMessage('Сохранено в «Мой вид»');
      }catch{sceneMessage('Браузер не разрешил сохранить вид');}
    };
    list.onchange=()=>{
      const view=looks[list.value];
      if(!view)return;
      const text=list.selectedOptions[0].textContent;
      list.value='';
      window.vmChannel.setLight(view.time);
      wetGlass.checked=view.glass!==false;
      manualPause=view.paused===true;
      paused=manualPause||media.matches;
      if(view===looks.quiet)enabled=false;
      select(options.find(i=>i.value===view.weather));
      hero.dispatchEvent(new CustomEvent('scene-split',{detail:view.split}));
      save();
      sceneMessage(text+' · '+$('#sun-state').value);
    };
    volume.addEventListener('input',()=>{
      enabled = +volume.value>0;
      refresh();
    });
    volume.addEventListener('change',save);
    for(const button of buttons) button.addEventListener('click',()=>{
      enabled = !enabled;
      if (enabled && +volume.value===0) {
        volume.value = 35;
        save();
      }
      refresh();
    });
    motion.addEventListener('click',()=>{
      tourResume=false;
      manualPause = paused = !paused;
      save();
      refresh();
    });
    media.addEventListener('change',()=>{
      paused = media.matches || manualPause;
      refresh();
    });
    select(choice,true);
    if (window.IntersectionObserver) {
      new IntersectionObserver(entries=>{
        const entry=entries[entries.length-1];
        visible=entry.isIntersecting;
        exposure=entry.intersectionRatio;
        refresh();
      },{threshold:Array.from({length:13},(_,i)=>i/12)}).observe(canvas);
      new IntersectionObserver(entries=>{
        onCover=entries[entries.length-1].isIntersecting;
        showSound();
      }).observe(sound);
    }
    new MutationObserver(refresh).observe(work,{attributes:true,attributeFilter:['open','data-example']});
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('galleryvisibility',refresh);
    window.addEventListener('pagehide',()=>{ away = true; refresh(); });
    window.addEventListener('pageshow',()=>{ away = false; refresh(); });
  }

  // При смене арта пересчитываем штриховку в стороне от видимого холста.
  // Перетаскивание границы по-прежнему меняет только CSS-отсечение.
  async function engrave(canvas, image, signal) {
    const {width:w, height:h} = canvas;
    await image.decode();
    if(signal.aborted)return;
    const source=document.createElement('canvas');
    source.width=w;
    source.height=h;
    const sample=source.getContext('2d',{alpha:false,willReadFrequently:true});
    sample.drawImage(image,0,0,w,h);
    const pixels = sample.getImageData(0,0,w,h), ink = pixels.data;
    source.width=0;
    const luminance = new Uint8Array(w*h);
    for (let i=0;i<luminance.length;i++) luminance[i]=ink[4*i+1];
    const next = ()=>new Promise(resolve=>requestAnimationFrame(resolve));
    let start = performance.now();
    for (let y=0;y<h;y++) {
      if (!(y%32) && performance.now()-start>7) {
        await next();
        if(signal.aborted)return;
        start = performance.now();
      }
      for (let x=0,i=y*w;x<w;x++,i++) {
        const value = luminance[i];
        let edge=0;
        if (x>2 && y>2 && x<w-3 && y<h-3) {
          const fine = Math.abs(luminance[i+1]-luminance[i-1])+Math.abs(luminance[i+w]-luminance[i-w]);
          const wide = Math.abs(luminance[i+3]-luminance[i-3])+Math.abs(luminance[i+w*3]-luminance[i-w*3]);
          edge = Math.max(0,1.58*fine+.42*wide-14);
        }
        const hatch = (x+y)%7===0 ? .43 : (x-y)%7===0 && value>115 ? .24 : .055;
        const level = Math.min(196,edge+hatch*value);
        const k=i*4;
        ink[k]=10+level*.91;
        ink[k+1]=20+level;
        ink[k+2]=27+level*1.04;
      }
    }
    const ctx = canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    ctx.putImageData(pixels,0,0);
    // Деления и линии построения остаются совмещены с фоном при любом object-fit.
    ctx.lineWidth=1;
    ctx.strokeStyle='rgba(170,209,234,.145)';
    ctx.beginPath();
    for(let x=15.5;x<w;x+=50) { ctx.moveTo(x,0);ctx.lineTo(x,h); }
    for(let y=18.5;y<h;y+=50) { ctx.moveTo(0,y);ctx.lineTo(w,y); }
    ctx.stroke();
    ctx.strokeStyle='rgba(198,224,242,.48)';
    ctx.beginPath();
    for(let x=65.5;x<w;x+=150) for(let y=68.5;y<h;y+=150) {
      ctx.moveTo(x-3,y);ctx.lineTo(x+3,y);ctx.moveTo(x,y-3);ctx.lineTo(x,y+3);
    }
    ctx.stroke();
    const lines = (d,width)=>{ctx.lineWidth=width;ctx.stroke(new Path2D(d));};
    ctx.strokeStyle='#c8dce7';
    lines('M1078 217C1143 186 1150 92 1234 100S1358 159 1378 294L1401 407Q1400 431 1414 439L1442 470 1470 333M1441 470Q1487 519 1500 592L1534 725M1078 217Q1090 333 1125 365L1115 404Q1063 424 1054 447Q989 483 970 599L928 773M1413 558L1459 563 1450 666 1399 658Z',1.45);
    lines('M659 230Q670 323 613 422M779 232Q770 305 805 395M800 293Q809 333 790 401M882 293Q872 340 906 398M1014 327V222H1024V329M987 356V266H995V353M465 70V249M410 80L566 148V208L410 148Z',1.2);
    ctx.strokeStyle='rgba(212,230,242,.54)';
    ctx.setLineDash([12,5,2,5]);
    lines('M1254 55V316M1052 222H1433M1412 646L1489 239M717 168V488M841 247V423M550 417H934M598 231H814M465 30V462M36 564H1030M1361 575H1594',1);
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(1254,222,124,3.54,6.51);
    ctx.moveTo(778,232);ctx.ellipse(718,232,60,8,0,0,Math.PI*2);
    ctx.moveTo(882,293);ctx.ellipse(841,293,41,6,0,0,Math.PI*2);
    ctx.stroke();
    // Отдельный слой с цветом редактора, без повторного анализа пикселей.
    const traces = new Path2D('M1198 377L1306 301H1496M1266 109L1352 54H1492M1444 579L1530 525H1637M721 230L796 155H923M843 286L898 248H969M467 68L522 40H626M1452 439L1539 370H1606M1055 444L982 391H915M268 374L313 332H416M1083 217H1014V383H1081M1009 223L1019 213M1009 388L1019 378M1314 286L1354 407 1401 407M662 216V168M780 216V168M648 181H794M654 188L667 175M773 188L786 175');
    for (const [x,y] of [[1198,377],[1266,109],[1444,579],[721,230],[843,286],[467,68],[1452,439],[1055,444],[268,374]]) {
      traces.moveTo(x+5,y);traces.arc(x,y,5,0,2*Math.PI);
      traces.rect(x-1,y-1,2,2);
    }
    const highlight = ()=>{
      ctx.strokeStyle = getComputedStyle(canvas).color;
      ctx.lineWidth = 1.4;
      ctx.stroke(traces);
    };
    if (window.frameElement) {
      const base = ctx.getImageData(0,0,w,h);
      const palette=new MutationObserver(()=>{
        ctx.putImageData(base,0,0);
        highlight();
      });
      palette.observe(root,{attributes:true,attributeFilter:['style']});
      signal.addEventListener('abort',()=>palette.disconnect(),{once:true});
    }
    highlight();
  }

  // Отдельная координата прокрутки сохраняет выбранную вручную границу.
  function scrollDrawing(hero, grip) {
    const portfolio=$('#portfolio'), bridge=portfolio.querySelector('.draft-bridge');
    const rows=[...portfolio.querySelectorAll('.role')];
    let frame=0, previous=-1, enabled=false;
    const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
    function render() {
      frame=0;
      const active=motionAllowed() && !root.matches('.watching,.blueprint');
      if(!active) {
        if(enabled) {
          hero.classList.remove('travelling');
          hero.style.removeProperty('--travel');
          bridge.style.removeProperty('--stroke');
          for(const row of rows)row.style.removeProperty('--enter');
          enabled=false;previous=-1;
        }
        return;
      }
      const rect=hero.getBoundingClientRect(), h=window.innerHeight;
      const y=-rect.top/Math.max(1,rect.height);
      const travel=grip.hidden || hero.matches('.dragging,.marked,[data-view],.camera-in') || grip.matches(':focus-visible')
        ? 0 : smooth((y-.035)/.52);
      const stroke=smooth((y-.17)/.54);
      const values=rows.map(row=>smooth((h-row.getBoundingClientRect().top)/Math.min(h*.35,260)));
      enabled=true;
      if(previous!==travel) {
        previous=travel;
        hero.classList.toggle('travelling',travel>0);
        if(travel) hero.style.setProperty('--travel',travel.toFixed(4));
        else hero.style.removeProperty('--travel');
      }
      const apply=(el,key,value)=>{
        const n=value.toFixed(4);
        if(el.style.getPropertyValue(key)!==n)el.style.setProperty(key,n);
      };
      apply(bridge,'--stroke',stroke);
      rows.forEach((row,i)=>apply(row,'--enter',values[i]));
    }
    const update=()=>{frame ||= requestAnimationFrame(render)};
    window.addEventListener('scroll',update,{passive:true});
    window.addEventListener('resize',update);
    reduced.addEventListener('change',update);
    const watch=new MutationObserver(update);
    for(const node of [hero,root,grip])
      watch.observe(node,{attributes:true,attributeFilter:['class','data-view','hidden']});
    grip.addEventListener('focus',update);
    grip.addEventListener('blur',update);
    if(window.ResizeObserver) {
      const observer=new ResizeObserver(update);
      for(const node of [hero,portfolio]) observer.observe(node);
    }
    render();
  }

  function revealDrawing(markProjects) {
    const hero=$('.hero'), grip=$('.split-grip');
    const section=make('div','survey');
    section.setAttribute('aria-hidden','true');
    section.innerHTML='<svg viewBox="0 0 1670 942" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor"><g><path d="M624 433h193m-173-12v32m154-32v32m-155-11 13-16m129 15 13-16 M464 74v351l-57 52H267 M796 433l92-105h71"/><path stroke-dasharray="14 5 2 5" d="M719 147v369 M418 260h617 M955 553H1604"/></g><g><path d="M1383 256l84-78h132 M1476 339l89-31h57 M979 530l-52 57H824 M1468 676l80 64h70"/><circle cx="1383" cy="256" r="4"/><circle cx="979" cy="530" r="4"/><path stroke-dasharray="7 6" d="M1133 292A133 133 0 1 1 1375 265 M1433 462l-62 240"/></g></svg><span></span>';
    $('.drawing').append(section);
    const stencil=section.firstChild;
    for (const [x,y,text] of [[704,425,'А–А'],[860,315,'Б–Б'],[1472,168,'В–В'],[833,577,'Г–Г']]){
      const label=document.createElementNS(stencil.namespaceURI,'text');
      label.setAttribute('x',x);
      label.setAttribute('y',y);
      label.textContent=text;
      stencil.append(label);
    }
    function fitSurvey(){
      const width=hero.clientWidth,height=hero.clientHeight;
      const [x,y]=getComputedStyle($('.engraving')).objectPosition.split(' ').map(parseFloat);
      const z=Math.max(width/1670,height/942);
      Object.assign(stencil.style,{width:1670*z+'px',height:942*z+'px',
        left:(width-1670*z)*x/100+'px',top:(height-942*z)*y/100+'px'});
    }
    if(window.ResizeObserver)new ResizeObserver(fitSurvey).observe(hero);
    fitSurvey();
    const readout=section.querySelector('span');
    scrollDrawing(hero,grip);
    const start=78;
    let value=start, drag=null;
    function set(valueIn, animate=false) {
      value=Math.max(0,Math.min(100,Math.round(valueIn)));
      hero.classList.toggle('switch-view',animate && !root.classList.contains('paused'));
      hero.style.setProperty('--split',value+'%');
      readout.textContent='X '+String(value).padStart(3,'0')+'%';
      section.classList.toggle('through',value<58);
      markProjects?.(value);
      if (value===100 || !value) hero.dataset.view=value?'photo':'draft';
      else delete hero.dataset.view;
      grip.setAttribute('aria-valuenow',value);
      grip.title=value===0?'Нажми, чтобы вернуться к фото':'Потяни влево или нажми, чтобы открыть проекты на чертеже';
      grip.setAttribute('aria-valuetext',!value?'Чертёж':value===100?'Фото':'Фото '+value+'%, чертёж '+(100-value)+'%');
    }
    let stored=start;
    const notice=$('.blueprint-notice');
    function blueprint() {
      const on=root.classList.toggle('blueprint');
      if(on) stored=value;
      set(on?0:stored,true);
      notice.hidden=!on;
      if(!on && notice.contains(document.activeElement)) $('.brand').focus({preventScroll:true});
    }
    notice.querySelector('button').onclick=blueprint;
    root.addEventListener('draftmode',blueprint);
    hero.addEventListener('scene-split',e=>{
      if(root.classList.contains('blueprint'))blueprint();
      set(e.detail,motionAllowed());
    });
    document.addEventListener('keydown',e=>{
      if(e.repeat || e.altKey || e.ctrlKey || e.metaKey || $('dialog[open]') ||
        e.target.closest('input,textarea,select,[contenteditable=true]')) return;
      if(e.shiftKey && e.code==='KeyB' || e.key==='Escape' && root.classList.contains('blueprint')) {
        e.preventDefault();
        blueprint();
      }
    });
    function cycle() {
      set(value===0?100:value===100?start:0,true);
    }
    grip.addEventListener('pointerdown',e=>{
      if (e.button!==0 || !e.isPrimary || drag) return;
      effects.get($('.engraving'))?.cancel();
      const box=hero.getBoundingClientRect();
      drag={id:e.pointerId,x:e.clientX,origin:grip.getBoundingClientRect().left+grip.offsetWidth/2-box.left,width:box.width,moved:false};
      grip.setPointerCapture(e.pointerId);
      hero.classList.add('dragging');
    });
    grip.addEventListener('pointermove',e=>{
      if (e.pointerId!==drag?.id) return;
      const dx=e.clientX-drag.x;
      if (!drag.moved && Math.abs(dx)<4) return;
      drag.moved=true;
      const x=drag.origin+dx;
      set(x<=30 ? 0 : x>=drag.width-30 ? 100 : x/drag.width*100);
    });
    function stop(e) {
      if (e.pointerId!==drag?.id) return;
      const press=e.type==='pointerup' && !drag.moved;
      drag=null;
      hero.classList.remove('dragging');
      if (press) cycle();
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture']) grip.addEventListener(type,stop);
    grip.addEventListener('click',e=>{ if (!e.detail) cycle(); });
    grip.addEventListener('keydown',e=>{
      const steps={ArrowLeft:-2,ArrowRight:2,ArrowUp:2,ArrowDown:-2,PageUp:10,PageDown:-10};
      if (Object.hasOwn(steps,e.key)) set(value+steps[e.key]);
      else if (e.key==='Home') set(0,true);
      else if (e.key==='End') set(100,true);
      else if (e.key==='Escape') set(start,true);
      else if (e.key==='Enter'||e.key===' ') cycle();
      else return;
      e.preventDefault();
    });
    let drawingJob;
    async function updateDrawing() {
      drawingJob?.abort();
      drawingJob=new AbortController();
      const {signal}=drawingJob;
      try {
        await engrave($('.engraving'),$('.scene.is-current'),signal);
      } catch {
        // Некоторые локальные просмотрщики блокируют чтение пикселей с диска.
        return;
      }
      if(signal.aborted || !grip.hidden)return;
      set(root.classList.contains('blueprint')?0:value);
      $('.drawing').hidden=false;
      grip.hidden=false;
      playEffect($('.engraving'),[{clipPath:'inset(0 '+(100-start)+'% 0 0)'},{clipPath:'inset(0)'}],640,0,'ease-out');
      playEffect(grip,[{opacity:0,scale:.82},{opacity:1,scale:1}],330);
    }
    whenNear(hero,0,()=>{
      hero.addEventListener('scenechange',updateDrawing);
      updateDrawing();
    });
  }

  function whenNear(element, margin, prepare) {
    if(!window.IntersectionObserver) return prepare();
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)) start();
    },{rootMargin:margin+'px 0px'});
    function start() {
      observer.disconnect();
      element.removeEventListener('focusin',start);
      prepare();
    }
    element.addEventListener('focusin',start);
    observer.observe(element);
  }

  // В живом эскизе анимируем детали по отдельности. Общие определения остаются в SVG.
  function drawProject(picture,key) {
    for(const node of picture.querySelectorAll('*')) effects.get(node)?.cancel();
    const art=$('#draft-'+key).cloneNode(true);
    art.querySelectorAll('defs').forEach(node=>node.remove());
    art.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
    picture.replaceChildren(...art.children);
    picture.dataset.project=key;
    if(!motionAllowed()) return;
    const animate=(selector,frames,ms,delay=0,ease)=>picture.querySelectorAll(selector).forEach(
      (part,i)=>playEffect(part,frames,ms,delay+80*i,ease)
    );
    function assemble(selector,y,delay) {
      animate(selector,[{transform:'translateY('+y+'px)',opacity:0},{transform:'none',opacity:1}],640,delay);
    }
    switch(key) {
      case 'kontur': {
        // Равные отрезки одного контура задают положение фрезы и подсветку кадра.
        const path=picture.querySelector('.draft-cut');
        const length=path.getTotalLength(), start=780, step=780;
        const rows=picture.querySelectorAll('.draft-code text');
        const span=rows.length*step;
        const origin=path.getPointAtLength(0);
        const route=Array.from({length:rows.length+1},(_,i)=>{
          const point=path.getPointAtLength(length*i/rows.length);
          return {transform:`translate(${point.x-origin.x}px,${point.y-origin.y}px)`};
        });
        animate('.draft-probe',route,span,start,'linear');
        animate('.draft-head',[
          {transform:'none'},{transform:'translateY(22px)',offset:.08},
          {transform:'translateY(22px)',offset:.92},{transform:'none'}
        ],span/.84,start-span*.08/.84,'linear');
        playEffect(path,[{strokeDasharray:length,strokeDashoffset:length},{strokeDasharray:length,strokeDashoffset:0}],span,start,'linear');
        rows.forEach((row,i)=>playEffect(row,[
          {opacity:.5},{opacity:1,fill:'#fff',offset:.08},{opacity:1,fill:'#fff',offset:.9},{opacity:1}
        ],step,start+step*i,'linear'));
        animate('.draft-cursor',[{transform:'translateY(-57px)'},{transform:'none'}],step*3,start,'steps(3,end)');
        break;
      }
      case 'cad': {
        animate('.auger-art',[{transform:'translateX(26px)',opacity:0},{transform:'none',opacity:1}],540,60);
        animate('.auger-dim',[{opacity:0},{opacity:.9}],390,390);
        // Рендер 24 фаз реальной сборки. Загружаем его только при показе эскиза.
        const strip=picture.querySelector('.auger-turn');
        strip.addEventListener('load',()=>{
          if(!picture.contains(strip) || picture.dataset.project!=='cad' || !motionAllowed() || $('#work').open)return;
          const turn=playEffect(strip,[{transform:'none'},{transform:'translateY(-2496px)'}],1200,0,'steps(24, end)');
          if(!turn)return;
          turn.effect.updateTiming({iterations:3});
          const fade=[{opacity:0},{opacity:1,offset:.06},{opacity:1,offset:.94},{opacity:0}];
          animate('.auger-window',fade,3600,0,'linear');
          animate('.auger-still',fade.map(f=>({...f,opacity:1-f.opacity})),3600,0,'linear');
        },{once:true});
        strip.setAttribute('href',strip.dataset.src);
        break;
      }
      case 'cnc': {
        // Темп выборки и подачи совпадает. Винтовые кромки проходят под обрезом цилиндра.
        const entry=720, plunge=420, feed=2500, lift=300;
        const span=plunge+feed+lift;
        animate('.draft-cutter',[
          {transform:'translate(-56px,0)'},{transform:'translate(-56px,27.48px)',offset:plunge/span},
          {transform:'translate(0,3px)',offset:(plunge+feed)/span},{transform:'none'}
        ],span,entry,'linear');
        animate('.draft-flutes',[{transform:'none'},{transform:'translateY(-288px)'}],span,entry,'linear');
        picture.querySelectorAll('.draft-slot').forEach(slot=>{
          const length=slot.getTotalLength();
          playEffect(slot,[
            {opacity:0,strokeDasharray:'0 '+length},
            {opacity:1,strokeDasharray:'0 '+length,offset:.06},
            {opacity:1,strokeDasharray:length+' 0'}
          ],feed/.94,entry+plunge-feed*.06/.94,'linear');
        });
        animate('.draft-swarf',[{opacity:0},{opacity:1,offset:.1},{opacity:1,offset:.9},{opacity:0}],feed,entry+plunge,'linear');
        picture.querySelectorAll('.draft-swarf path').forEach((chip,i)=>{
          const side=i===1 ? 1 : -1;
          const ejections=Array.from({length:6},(_,n)=>[
            {opacity:0,transform:'none'},
            {opacity:1,transform:`translate(${side*9}px,-10px)`},
            {opacity:0,transform:`translate(${side*(17+n*2)}px,-6px)`}
          ]).flat();
          playEffect(chip,ejections,feed-160,entry+plunge+80*i,'linear');
        });
        break;
      }
      case 'docs':
        // Корешок остаётся неподвижным, а внешний край листа поднимается при перевороте.
        animate('.draft-leaf',[
          {opacity:1,transform:'matrix(1,0,0,1,0,0)'},
          {opacity:1,transform:'matrix(.76,-.13,0,1,0,0)',offset:.22},
          {opacity:1,transform:'matrix(0,-.24,0,1,0,0)',offset:.45},
          {opacity:1,transform:'matrix(-.85,-.1,0,1,0,0)',offset:.68},
          {opacity:1,transform:'matrix(-1,0,0,1,0,0)',offset:.8},
          {opacity:0,transform:'matrix(-1,0,0,1,0,0)'}
        ],1700,530,'linear');
        animate('.draft-plan',[{opacity:0},{opacity:1}],410,1960);
        animate('.draft-section path',[{strokeDasharray:'0 350'},{strokeDasharray:'350 0'}],1080,1100);
        animate('.draft-plan circle,.draft-plan path',[{strokeDasharray:'0 350'},{strokeDasharray:'350 0'}],1120,1970);
        break;
      case 'devices':
        animate('.draft-handset',[
          {transform:'scaleX(.46) skewY(-11deg)'},
          {transform:'scaleX(1.05) skewY(8deg)',offset:.62},{transform:'none'}
        ],1630,80,'ease-in-out');
        animate('.draft-faceplate',[{transform:'translateX(24px)'},{transform:'translateX(-11px)',offset:.62},{transform:'none'}],1630,80,'ease-in-out');
        animate('.draft-backlight',[{opacity:0,transform:'scaleY(.01)'},{opacity:.6,offset:.55},{opacity:.14,transform:'none'}],550,820);
        animate('.draft-scan',[{opacity:0},{opacity:1,offset:.2},{opacity:0,transform:'translateY(108px)'}],910,970,'linear');
        animate('.draft-raster',[{opacity:0},{opacity:1}],690,1310);
        animate('.draft-route',[{strokeDashoffset:40},{strokeDashoffset:0}],1600,1510,'linear');
        animate('.draft-ping',[{opacity:1,transform:'scale(.3)'},{opacity:0,transform:'scale(1.65)'}],1220,2140,'ease-out');
        assemble('.draft-tape',62,1350);
        animate('.tape-hub',[{transform:'rotate(0deg)'},{transform:'rotate(240deg)'}],1840,1720,'linear');
        animate('.tape-track',[{strokeDashoffset:64},{strokeDashoffset:0}],1840,1720,'linear');
        animate('.draft-leaders',[{opacity:0},{opacity:1}],510,1800);
        break;
      case 'systems': {
        animate('.draft-shutter',[{transform:'scaleY(8)'},{transform:'none'}],970,110,'ease-in-out');
        animate('.draft-slats',[{opacity:.9},{opacity:0}],970,110,'ease-in-out');
        animate('.draft-lamps',[{opacity:0},{opacity:1}],470,670);
        const duration=2560, delay=800;
        animate('.draft-walker',[{transform:'translate(32px,-16px)'},{transform:'none'}],duration,delay,'linear');
        // Две тройки опор поочерёдно держат корпус. При опоре компенсируем ход шасси.
        for(const leg of picture.querySelectorAll('.draft-tripod-a,.draft-tripod-b')){
          const a=leg.classList.contains('draft-tripod-a');
          const {a:sx,d:sy}=leg.parentNode.transform.baseVal.consolidate().matrix;
          const frames=Array.from({length:9},(_,i)=>{
            const dx=(a?1:-1)*[0,4,8,4][i%4];
            const lift=i%4===(a?3:1)?8:0;
            return {transform:'translate('+dx/sx+'px,'+(-dx/2-lift)/sy+'px)'};
          });
          playEffect(leg,frames,duration,delay,'linear');
        }
        animate('.draft-carriage',Array.from({length:9},(_,i)=>({
          transform:'translateY('+(i%2?-2:0)+'px)'
        })),duration,delay,'linear');
        animate('.draft-leaders',[{opacity:0},{opacity:1}],450,3260);
        break;
      }
      case 'world':
        ['.draft-plot','.draft-depot','.draft-watch','.draft-crates','.draft-fence'].forEach(
          (selector,i)=>assemble(selector,i===0?18:-62,150+440*i));
        animate('.draft-leaders',[{strokeDasharray:'0 160'},{strokeDasharray:'160 0'}],670,2240);
        break;
      case 'depth':
        animate('.draft-trace',[{strokeDashoffset:45},{strokeDashoffset:0}],360,530,'linear');
        animate('.draft-projector',[
          {opacity:0,transform:'translate(-68px,-32px) scale(.05,.01)'},
          {opacity:1,transform:'scale(1,.08)',offset:.42},{opacity:1,transform:'none'}
        ],920,760,'ease-in-out');
        animate('.draft-plate',[{opacity:0,transform:'translateX(-7px)'},{opacity:1,transform:'none'}],530,1480);
        break;
    }
  }

  function projectSketches(role) {
    const cover=role.querySelector('.role-cover');
    const cards=[...role.querySelectorAll('[data-work]')];
    const label=cover.querySelector('.sketch-label');
    const picture=document.createElementNS('http://www.w3.org/2000/svg','g');
    picture.classList.add('draft-lines');
    cover.querySelector('.sketch use').replaceWith(picture);
    const loops=window.mountPortfolioLoops?.({cover,picture,dialog:$('#work'),reduced,motionAllowed});
    cover.append($('#draft-controls').content.cloneNode(true));
    const counter=cover.querySelector('.sketch-count');
    const launch=make('button','sketch-open');
    launch.type='button';
    launch.hidden=true;
    launch.setAttribute('aria-haspopup','dialog');
    launch.append(make('span','','Открыть →'));
    cover.append(launch);
    const sweep=make('span','section-plane');
    cover.querySelector('.sketch').append(sweep);
    whenNear(cover,0,()=>{
      playEffect(cover.querySelector('.art'),[
        {clipPath:'polygon(0 0,38% 0,25% 100%,0 100%)',opacity:.25},
        {clipPath:'polygon(0 0,100% 0,87% 100%,0 100%)',opacity:1}
      ],760);
      cards.forEach((card,i)=>playEffect(card.querySelector('svg'),[
        {strokeDasharray:'1 160',opacity:.3},{strokeDasharray:'160 0',opacity:1}
      ],530,80*i,'ease-out'));
    });
    // Обложка и четыре эскиза. Подсветка мышью не сбрасывает ручной выбор.
    let pinned=0, shown=0, hoverTimer;
    launch.onclick=()=>{
      pinned=shown;
      cards[pinned-1]?.click();
    };
    function show(index) {
      clearTimeout(hoverTimer);
      if (shown===index) return;
      const switching=shown!==0;
      const sign=index<shown ? -1 : 1;
      shown=index;
      playEffect(counter,[{transform:'translateY('+sign*9+'px)',opacity:.25},{transform:'none',opacity:1}],220);
      const card=cards[index-1];
      if (card) {
        if(loops)loops.show(card.dataset.work);
        else drawProject(picture,card.dataset.work);
        playEffect(sweep,[
          {transform:'translateX('+(-sign*155)+'%)',opacity:0},
          {opacity:.85,offset:.21},{opacity:.6,offset:.74},
          {transform:'translateX('+(sign*155)+'%)',opacity:0}
        ],switching?270:650,0,'ease-in-out');
        // Линии эскиза наследуют длину штриха. Оси со своим пунктиром остаются на месте.
        playEffect(picture,[
          {strokeDasharray:'4 1400', stroke:'currentColor', opacity:.65},
          {strokeDasharray:'68 1400', opacity:1, offset:.36},
          {strokeDasharray:'280 1400', offset:.69},
          {strokeDasharray:'1400 0'}
        ],switching?210:510,switching?0:50,'linear');
      } else {
        loops?.clear();
        effects.get(picture)?.cancel();
        for(const node of picture.querySelectorAll('*')) effects.get(node)?.cancel();
        delete picture.dataset.project;
      }
      cover.classList.toggle('show-sketch',!!card);
      label.textContent=card?card.querySelector('strong').textContent:'';
      if(!card && document.activeElement===launch) cover.querySelector('.sketch-next').focus({preventScroll:true});
      launch.hidden=!card;
      launch.setAttribute('aria-label','Открыть '+label.textContent);
      counter.textContent=card?index+' / '+cards.length:'Эскизы';
      for (const item of cards) item.classList.toggle('preview',item===card);
    }
    function step(direction) {
      pinned=(shown+direction+cards.length+1)%(cards.length+1);
      show(pinned);
    }
    cover.querySelector('.sketch-next').onclick=()=>step(1);
    cover.querySelector('.sketch-back').onclick=()=>step(-1);
    cover.addEventListener('keydown',e=>{
      if (e.key==='ArrowRight') step(1);
      else if (e.key==='ArrowLeft') step(-1);
      else if (e.key==='Escape') show(pinned=0);
      else return;
      e.preventDefault();
    });
    cards.forEach((card,i)=>{
      card.addEventListener('pointerenter',e=>{
        clearTimeout(hoverTimer);
        if(e.pointerType==='mouse')hoverTimer=setTimeout(()=>show(i+1),85);
      });
      card.addEventListener('pointerleave',()=>clearTimeout(hoverTimer));
      card.addEventListener('pointerdown',()=>show(i+1));
      card.addEventListener('focus',()=>{
        if (card.matches(':focus-visible')) show(i+1);
      });
      card.addEventListener('blur',e=>{ if(!$('#work').open && e.relatedTarget!==launch) show(pinned); });
    });
    function restore() {
      clearTimeout(hoverTimer);
      if($('#work').open) return;
      const focus=cards.findIndex(card=>card.matches(':focus-visible'));
      show(focus>=0?focus+1:pinned);
    }
    // Даём перейти с названия на рисунок, не сбрасывая эскиз на полпути.
    role.addEventListener('pointerleave',restore);
    $('#work').addEventListener('close',()=>{
      if(!role.querySelector('.project-list:hover')) requestAnimationFrame(restore);
      // Возврат к якорю после Escape может сбросить фокус, уже возвращённый диалогом.
      if(document.activeElement===launch && history.state?.gallery && location.hash.startsWith('#demo-')) {
        window.addEventListener('hashchange',()=>{
          if(document.activeElement===document.body && !launch.hidden) launch.focus({preventScroll:true});
        },{once:true});
      }
    });
  }

  // Веса двух крупных планов. При смене цели стартуем с текущего положения камеры.
  function inspectModel(stage,choices,move) {
    const strip=make('div','detail-strip'), info=make('p','detail-info');
    const pin=make('span','detail-pin');
    pin.setAttribute('aria-hidden','true');
    strip.setAttribute('role','group');
    strip.setAttribute('aria-label','Крупный план');
    info.setAttribute('aria-live','polite');
    let position=[0,0], frame, selected=0;
    const buttons=[['Общий вид',''],...choices].map(([label,caption],index)=>{
      const button=make('button','',label);
      button.type='button';
      button.dataset.detail=index;
      button.setAttribute('aria-pressed',String(index===0));
      button.onclick=()=>select(index);
      strip.append(button);
      return button;
    });
    function select(index) {
      cancelAnimationFrame(frame);
      selected=index;
      choose(buttons,buttons[index]);
      pin.hidden=info.hidden=!index;
      pin.textContent=index?'0'+index:'';
      info.textContent=index?choices[index-1][1]:'';
      info.dataset.mark=pin.textContent;
      const from=position, begin=performance.now();
      if(index) {
        playEffect(pin,[{opacity:0},{opacity:1,boxShadow:'0 0 15px var(--accent)'},{opacity:1,boxShadow:'none'}],440,180);
        const deck=stage.matches('.ct-view') && stage.querySelector('canvas');
        if(deck)playEffect(deck,[{filter:'blur(0)'},{filter:'blur(1.65px)',offset:.38},{filter:'blur(0)'}],490);
      }
      function tick(now) {
        const f=motionAllowed()?Math.min(1,Math.max(0,(now-begin)/560)):1;
        const k=f*f*(3-2*f);
        position=from.map((v,i)=>v+(Number(index===i+1)-v)*k);
        move(...position);
        if(f<1) frame=requestAnimationFrame(tick);
      }
      tick(begin);
    }
    pin.hidden=info.hidden=true;
    stage.append(pin);
    stage.after(strip);
    strip.append(info);
    return {
      reset(){ if(selected) select(0); },
      dispose(){ cancelAnimationFrame(frame); }
    };
  }

  // Прицел только для мыши над активным холстом. Координата клика не меняется.
  function modelPointer(dialog,demo) {
    const pointer=make('div','model-pointer'), label=make('span');
    const fine=matchMedia('(any-pointer:fine) and (forced-colors:none)');
    pointer.hidden=true;
    pointer.setAttribute('aria-hidden','true');
    pointer.append(label);
    dialog.append(pointer);
    let target,title,frame,x,y,drag;
    function clear() {
      if(!target)return;
      cancelAnimationFrame(frame);
      frame=0;
      target.classList.remove('model-tracked');
      if(title)target.title=title;
      target=null;
      pointer.hidden=true;
    }
    function paint() {
      frame=0;
      if(!target?.isConnected || !dialog.open)return clear();
      const bounds=target.getBoundingClientRect();
      if(x<bounds.left||y<bounds.top||x>bounds.right||y>bounds.bottom)return clear();
      const tape=target.closest('.ct-view')?.querySelector('.ct-hint:not([hidden])');
      const hint=!drag && target.hitHint?.(x,y);
      const sign=target.closest('.af-stage') && target.style.cursor==='pointer';
      const message=tape?'':hint || (sign?'Подробнее':target.classList.contains('vm-flat')?'':drag?'Поворот':'Потяни для поворота');
      if(label.textContent!==message)label.textContent=message;
      pointer.classList.toggle('picked',Boolean(hint||sign||tape||drag));
      pointer.hidden=false;
      pointer.style.transform='translate3d('+x+'px,'+y+'px,0)';
      label.style.left=x+label.offsetWidth+20>bounds.right?(-16-label.offsetWidth)+'px':'16px';
      label.style.top=y+44>bounds.bottom?'-40px':'12px';
    }
    function point(e) {
      const canvas=e.target;
      if(e.pointerType!=='mouse' || !fine.matches ||
        !canvas.matches('.vm-stage canvas,canvas.sp-canvas,.ct-view canvas,.af-stage canvas'))return clear();
      if(target!==canvas) {
        clear();
        target=canvas;
        title=canvas.title;
        canvas.removeAttribute('title');
        canvas.classList.add('model-tracked');
      }
      x=e.clientX;y=e.clientY;drag=!!e.buttons;
      if(!frame)frame=requestAnimationFrame(paint);
    }
    for(const type of ['pointermove','pointerdown','pointerup'])demo.addEventListener(type,point);
    for(const type of ['pointerout','pointercancel'])demo.addEventListener(type,clear);
    dialog.addEventListener('close',clear);
    dialog.addEventListener('scroll',clear);
    window.addEventListener('blur',clear);
    window.addEventListener('resize',clear);
    return clear;
  }

  // Загрузка файлов и появление модели независимы. Пока нет геометрии,
  // показываем эскиз. После загрузки рисуем тот же ракурс реальными полигонами.
  function loadingSketch(group) {
    const node=make('div','scene-sketch');
    node.setAttribute('aria-hidden','true');
    node.innerHTML='<svg viewBox="0 0 300 260" stroke="currentColor" fill="none" stroke-width="1.6"><use/></svg>';
    node.querySelector('use').setAttribute('href','#draft-'+group);
    // Первый слой — силуэт. Поверх него по очереди проступают узлы и мелкие детали.
    const symbol=document.getElementById('draft-'+group);
    if(symbol&&motionAllowed()){
      const svg=node.firstChild;
      svg.firstChild.setAttribute('opacity','.17');
      const parts=[...symbol.children].filter(part=>part.localName!=='defs');
      parts.forEach((source,index)=>{
        const part=source.cloneNode(true);
        part.removeAttribute('id');
        part.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
        const layer=document.createElementNS(svg.namespaceURI,'g');
        layer.classList.add('trace-part');
        layer.style.setProperty('--build-delay',Math.round(index*720/parts.length)+'ms');
        layer.append(part);
        svg.append(layer);
      });
    }
    return node;
  }
  const builds=new WeakMap();
  window.vmRenderModel=(renderer,scene,camera,redraw,model=renderer)=>{
    let entry=builds.get(renderer);
    if(entry?.done && entry.model===model)return renderer.render(scene,camera);
    const canvas=renderer.domElement, T=window.THREE;
    if(!entry || entry.model!==model) {
      entry?.stop();
      let timer;
      const events=new AbortController();
      const host=canvas.closest('.work-demo') || canvas;
      function stop() {
        clearTimeout(timer);
        events.abort();
        entry.material?.dispose();
        entry.material=null;
        entry.done=true;
        effects.get(canvas)?.cancel();
        delete canvas.dataset.build;
      }
      function advance() {
        if(!canvas.isConnected || renderer.getContext().isContextLost())return stop();
        entry.material.dispose();
        entry.material=null;
        entry.phase++;
        if(entry.phase===1 && motionAllowed()) {
          entry.material=new T.MeshMatcapMaterial({color:0x9caab2,side:T.DoubleSide});
          canvas.dataset.build='surface';
          timer=setTimeout(advance,180);
        } else {
          stop();
          playEffect(canvas,[
            {filter:'saturate(.25) brightness(.77)'},{filter:'saturate(.85) brightness(1.09)',offset:.65},
            {filter:'saturate(1) brightness(1)'}
          ],380);
        }
        redraw?.();
      }
      entry={model,stop,phase:0,done:false};
      builds.set(renderer,entry);
      if(!motionAllowed() || document.hidden || !canvas.isConnected)stop();
      else {
        canvas.dataset.build='wire';
        playEffect(canvas,[{clipPath:'inset(0 0 90% 0)'},{clipPath:'inset(0)'}],240,0,'ease-out');
        entry.material=new T.MeshBasicMaterial({wireframe:true,color:0x8db4c5,transparent:true,opacity:.36});
        timer=setTimeout(advance,260);
        const skip=()=>{stop();redraw?.()};
        reduced.addEventListener('change',skip,{signal:events.signal});
        for(const type of ['pointerdown','keydown','wheel'])
          host.addEventListener(type,skip,{capture:true,passive:true,signal:events.signal});
        canvas.addEventListener('webglcontextlost',stop,{signal:events.signal});
      }
    }
    if(!motionAllowed())entry.stop();
    if(!entry.material)return renderer.render(scene,camera);
    const saved=scene.overrideMaterial;
    try {
      scene.overrideMaterial=entry.material;
      renderer.render(scene,camera);
    } finally {scene.overrideMaterial=saved}
  };

  function portfolio() {
    $$('.role').forEach(projectSketches);
    whenNear($('#portfolio .wrap'), 70, ()=>$('#portfolio').classList.add('with-art'));
    const dialog = $('#work');
    const mobileWork = window.mountMobileWork?.(dialog);
    const demo = $('.work-demo');
    const modes = $('.work-modes');
    // [id, tab, title, description, prompt, note]
    const work = JSON.parse($('#project-info').textContent);
    const byId = new Map(), cards = $$('[data-work]');
    const sections = new Map();
    for(const card of cards) {
      const group = card.dataset.work;
      const section = card.closest('.role').id;
      if(!sections.has(section)) sections.set(section,[]);
      for(const row of work[group]) {
        const [id,tab,title,text,task,note] = row;
        const entry={id,tab,title,text,task,note,group,section,card};
        byId.set(id,entry);
        sections.get(section).push(entry);
      }
    }
    const countLabel = (n, variants) => number(n) + ' ' + variants[plural.select(n)];
    $('#portfolio-totals').replaceChildren(
      make('span', '', countLabel(cards.length, {one:'проект',few:'проекта',many:'проектов'})),
      make('span', '', countLabel(byId.size, {one:'пример',few:'примера',many:'примеров'}))
    );
    // Файлы и версии объявлены в инертном шаблоне index.html. В автономном
    // HTML шаблона нет: стили и скрипты уже встроены при сборке.
    const template=$('#demo-assets');
    const urls=new Map();
    const cache=new Map();
    for(const node of template?.content.children || []) {
      const url=node.getAttribute('src') || node.getAttribute('href');
      urls.set(url.split('/').pop().split('?')[0],url);
    }
    function load(name,lowPriority=false) {
      if(cache.has(name)) return cache.get(name);
      const url=urls.get(name);
      if(!url) throw new Error('В списке ресурсов нет '+name);
      const css=name.endsWith('.css');
      const tag=document.createElement(css?'link':'script');
      if(lowPriority) tag.fetchPriority='low';
      if(css) { tag.rel='stylesheet'; tag.href=url; }
      else tag.src=url;
      const task=new Promise((resolve,reject)=>{
        tag.onload=()=>resolve();
        tag.onerror=()=>{
          cache.delete(name);
          tag.remove();
          reject(new Error('Не удалось загрузить '+name));
        };
        document.head.append(tag);
      });
      // Одновременные переходы используют один и тот же запрос.
      cache.set(name,task);
      return task;
    }
    // Верстак использует тот же кэш, что и отдельные демонстрации.
    window.vmBenchAssets=part=>{
      const files=part==='pda'?['devices.js']:['deck.js','deck-model.js'];
      return template?Promise.all(files.map(name=>load(name))):Promise.resolve();
    };
    const modules=new Map();
    function register(ids, assets, mount) {
      const files=assets.split(' ');
      for(const id of ids.split(' ')) modules.set(id,{files,mount});
    }
    register('analysis milling edm','kt-workspace.css kontur.css kontur.js','mountKontur');
    register('compare','kt-workspace.css kontur.css rpm.css rpm.js kontur.js','mountKontur');
    register('kontur products defects production','kt-workspace.css kt-workspace.js','mountKtWorkspace');
    register('diagnostics','kt-workspace.css kt-check.css kt-check.js','mountKtCheck');
    register('simulation','kt-workspace.css kt-sim.css kt-sim.js','mountKtSim');
    register('feed','kt-workspace.css demos.css engineering.css rpm.css rpm.js engineering.js','mountEngineeringDemo');
    register('cnc','cnc.css rpm.css rpm.js three.min.js cnc-stage.js cnc-lathe.js cnc-mill.js cnc-wire.js cnc.js inspection.js inspection.css','mountCnc');
    register('camp brush ui hideouts shelter','world-editor.css three.min.js world-kit.js world-stage.js world-editor.js scene-effects.js','mountWorldEditor');
    register('world','world-editor.css three.min.js world-kit.js world-bridge.js world-stage.js world-editor.js scene-effects.js','mountWorldEditor');
    register('auger labelroll pitch','auger.css rpm.css rpm.js three.min.js auger.js inspection.js inspection.css','mountAuger');
    register('rollcad','auger.css auger.js','mountAuger');
    register('docs guide','kt-workspace.css exhibits.css exhibits.js rpm.css rpm.js three.min.js cnc-stage.js command-book.js command-path.js command-tools.js command-view.js command-lab.css command-lab.js','mountCommandLab');
    register('pda shells','devices.css three.min.js devices.js inspection.js inspection-bench.js inspection.css','mountDevice');
    register('radio','radio.css three.min.js spectr.js radio.js inspection.js inspection-bench.js inspection.css','mountRadio');
    register('veles','veles.css veles.js','mountVeles');
    register('mech','mech.css three.min.js dread.js mech.js scene-effects.js','mountMech');
    register('cassette','cassette.css three.min.js deck.js deck-model.js cassette.js inspection.js inspection-bench.js inspection.css','mountCassette');
    register('depth','airfield.css three.min.js hangar.js mechanic.js airfield.js scene-effects.js','mountAirfield');

    // Указатель должен задержаться на конкретном проекте. Загрузка идёт
    // через тот же кэш, что и при клике. Модели не декодируем и не рисуем.
    if(template){
      const hints='[data-work],.sketch-open,.work-modes [data-mode],.kt-submodes [data-mode],a[href^="#demo-"],.vm-shells [data-do],#work [data-model="kain"]';
      const allowed=()=>{
        const c=navigator.connection;
        return !document.hidden&&navigator.onLine!==false&&!c?.saveData&&!['slow-2g','2g','3g'].includes(c?.effectiveType);
      };
      async function prepare(node){
        if(!allowed()||!node.isConnected)return;
        if(node.dataset.model==='kain')return load('mech-kain.js',true);
        if(node.matches('.vm-shells [data-do]'))return window.vmWarmPda?.(true,Number(node.dataset.do));
        const group=node.dataset.work||node.closest('.role-cover')?.querySelector('.draft-lines')?.dataset.project;
        const id=node.dataset.mode||node.hash?.slice(6)||work[group]?.[0]?.[0];
        const files=modules.get(id)?.files;
        if(!files?.includes('three.min.js')&&id!=='veles')return;
        if(id===dialog.dataset.example&&dialog.open)return;
        const tasks=files.filter(name=>name.endsWith('.js')).map(name=>load(name,true));
        if(id==='pda'||id==='shells'){
          tasks.push(load('devices.js',true).then(()=>allowed()&&window.vmWarmPda(id==='shells')));
        }
        await Promise.all(tasks);
      }
      let candidate,timer;
      function cancel(){
        clearTimeout(timer);
        candidate=null;
      }
      function watch(e){
        if(e.pointerType&&e.pointerType!=='mouse'&&e.pointerType!=='pen')return;
        const node=e.target.closest?.(hints);
        if(!node||node===candidate||!allowed())return;
        if(e.type==='focusin'&&!node.matches(':focus-visible'))return;
        cancel();candidate=node;
        // Сбой фоновой загрузки не блокирует обычную попытку открытия.
        timer=setTimeout(()=>prepare(node).catch(()=>{}),360);
      }
      for(const type of ['pointerover','focusin'])document.addEventListener(type,watch);
      for(const type of ['pointerout','focusout'])document.addEventListener(type,e=>{
        if(candidate?.contains(e.target)&&!candidate.contains(e.relatedTarget))cancel();
      });
      document.addEventListener('pointerdown',cancel,true);
      document.addEventListener('visibilitychange',cancel);
    }

    // Отделяем уже звучащие записи от демо только на время затухания.
    const mediaTail=(()=>{
      let pending=[],timer;
      function release(clip){
        clip.pause();
        clip.removeAttribute('src');
        clip.load();
      }
      function stop(){
        clearTimeout(timer);
        for(const {clip} of pending)release(clip);
        pending=[];
      }
      document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
      window.addEventListener('pagehide',stop);
      function leave(track,effects){
        const next=[];
        for(const clip of [track,...effects]){
          if(!clip)continue;
          clip.onended=clip.onerror=clip.onloadedmetadata=null;
          if(document.hidden||clip.paused||clip.ended||clip.error||clip.readyState<2||!clip.volume||!clip.currentTime){
            release(clip);
            continue;
          }
          // Щелчки успевают прозвучать целиком. У музыки спад начинается сразу.
          const song=clip===track;
          next.push({clip,volume:clip.volume,hold:song?0:160,end:song?620:460});
        }
        if(!next.length)return;
        stop();
        pending=next;
        const start=performance.now();
        function step(){
          const ms=performance.now()-start;
          pending=pending.filter(({clip,volume,hold,end})=>{
            if(ms<end&&!clip.paused&&!clip.ended&&!document.hidden){
              if(ms<hold)return true;
              const gain=volume*((end-ms)/(end-hold))**2;
              try{
                clip.volume=gain;
                if(Math.abs(clip.volume-gain)<.02)return true;
              }catch{} // Браузер может разрешать только системную регулировку.
            }
            release(clip);
            return false;
          });
          if(pending.length)timer=setTimeout(step,16);
        }
        timer=setTimeout(step,16);
      }
      return {leave,stop};
    })();

    const resetPointer=modelPointer(dialog,demo);
    const expand=$('#expand-work'), nextButton=$('#next-work');
    let ownsFullscreen=false, flight, sourceCard, lastView, skillOrigin;
    dialog.addEventListener('beforetoggle',e=>{ if(e.newState==='closed') lastView=demo.getBoundingClientRect(); });
    function expanded(on) {
      dialog.classList.toggle('expanded',on);
      expand.setAttribute('aria-pressed',String(on));
      expand.title=on?'Свернуть':'На весь экран';
      expand.setAttribute('aria-label',expand.title);
      dialog.scrollTop=0;
      if(!on && ownsFullscreen && document.fullscreenElement===root)
        document.exitFullscreen().catch(()=>{});
      if(!on) ownsFullscreen=false;
    }
    expand.onclick=()=>{
      const on=!dialog.classList.contains('expanded');
      expanded(on);
      // В редакторе и на устройствах без Fullscreen API занимаем область окна.
      if(on && window===window.top && document.fullscreenEnabled && !document.fullscreenElement) {
        ownsFullscreen=true;
        root.requestFullscreen().then(()=>{
          if(!dialog.open || !dialog.classList.contains('expanded')) document.exitFullscreen().catch(()=>{});
        }).catch(()=>{ownsFullscreen=false;});
      }
    };
    document.addEventListener('fullscreenchange',()=>{
      if(ownsFullscreen && document.fullscreenElement!==root) expanded(false);
    });
    dialog.addEventListener('cancel',e=>{
      if(dialog.classList.contains('expanded')) {
        e.preventDefault();
        expanded(false);
      }else if(!e.defaultPrevented&&sourceCard&&motionAllowed()){
        e.preventDefault();
        dismiss();
      }
    });
    // На чертеже цель задаёт точка выноски, включая её мобильную раскладку.
    const hero=$('.hero'), backdrop=hero.querySelector('.backdrop');
    function resetCamera() {
      hero.classList.remove('camera-in');
      backdrop.style.removeProperty('transform-origin');
      dialog.classList.remove('camera-in');
    }
    function approach(item) {
      resetCamera();
      if(!motionAllowed() || !sourceCard) return;
      const dot=sourceCard.querySelector('.drawing-links i');
      if(dot) {
        const rect=hero.getBoundingClientRect(), point=dot.getBoundingClientRect();
        const x=(point.left+point.width/2-rect.left)/rect.width;
        const y=(point.top+point.height/2-rect.top)/rect.height;
        backdrop.style.transformOrigin=x*100+'% '+y*100+'%';
        hero.classList.add('camera-in');
        dialog.classList.add('camera-in');
      }
    }
    // Отсекаем окно по реальному прямоугольнику обложки, не масштабируя
    // WebGL-холст и не меняя координаты мыши внутри сцены.
    function unfold(item,back=false){
      if(!motionAllowed()||!sourceCard||sourceCard.closest('.drawing-links'))return;
      const box=dialog.getBoundingClientRect();
      const cover=item.card.closest('.role').querySelector('.role-cover');
      let rect=cover.getBoundingClientRect();
      if(rect.top>=box.bottom||rect.bottom<=box.top)rect=sourceCard.getBoundingClientRect();
      if(!box.width||rect.bottom<=box.top||rect.top>=box.bottom)return;
      const pct=v=>Math.min(100,Math.max(0,v*100)).toFixed(2)+'%';
      const top=pct((rect.top-box.top)/box.height),bottom=pct((rect.bottom-box.top)/box.height);
      const left=pct((rect.left-box.left)/box.width),right=pct((rect.right-box.left)/box.width);
      const bevel=pct((rect.right-box.left-.13*rect.width)/box.width);
      const outline='polygon('+[left+' '+top,right+' '+top,bevel+' '+bottom,left+' '+bottom].join(',')+')';
      const keys=[{clipPath:outline,opacity:.23},{clipPath:'polygon(0% 0%,100% 0%,100% 100%,0% 100%)',opacity:1}];
      return playEffect(dialog,back?keys.reverse():keys,back?365:385,0,'cubic-bezier(.36,.03,.19,1)');
    }
    let closing=false;
    function dismiss(){
      if(closing)return;
      closing=true;
      requestId++;
      const out=unfold(current,true);
      if(!out)return dialog.close();
      lastView=demo.getBoundingClientRect();
      fly(current,true);
      const finish=()=>{if(closing&&dialog.open)dialog.close()};
      out.finished.then(finish,finish);
    }
    function stopFlight() {
      if(!flight) return;
      effects.get(flight)?.cancel();
      flight.remove();
      flight=null;
    }
    reduced.addEventListener('change',()=>{
      if(reduced.matches) {
        resetCamera();
        stopFlight();
      }
    });
    // Летит только копия линий. Исходный холст и контролы сохраняют свои координаты.
    function fly(item,back=false,tab=null) {
      stopFlight();
      if(!motionAllowed() || !(sourceCard||tab)) return;
      const radio=item.id==='radio';
      const cover=item.card.closest('.role').querySelector('.role-cover');
      const sketch=cover.querySelector('.draft-lines')?.dataset.project===item.group && cover.classList.contains('show-sketch')
        ? cover.querySelector('.sketch svg') : null;
      const dot=sourceCard?.querySelector('.drawing-links i');
      const radioOrigin=radio&&(sketch?.querySelector('.draft-radio-part')||tab);
      const target=dot||radioOrigin||sketch||(back?cover.querySelector('.sketch'):null)||item.card.querySelector('svg');
      let from=target.getBoundingClientRect();
      if((from.bottom<0 || from.top>innerHeight)&&sourceCard) from=sourceCard.getBoundingClientRect();
      if(from.bottom<0 || from.top>innerHeight) return;
      const surface=demo.querySelector('.sp-view,.vr-stage,.vm-stage,.kw-feature,.cmd-view,.we-scene,.af-stage,.cn-view,.mx-stage,canvas')||demo;
      const bounds=back?lastView:surface.getBoundingClientRect();
      if(!bounds?.width || bounds.top>innerHeight || bounds.bottom<0) return;
      const size=radio?Math.min(bounds.width*2.35,bounds.height*1.08):Math.min(bounds.width*(item.group==='cad'?.82:.8),bounds.height*(item.group==='cad'?1.65:1.04),innerHeight*.64);
      if(!size) return;
      // Переносим видимый эскиз в его текущей фазе, не сдвигая саму интерактивную сцену.
      const thumb=document.createElementNS('http://www.w3.org/2000/svg','svg');
      thumb.setAttribute('viewBox','0 0 300 260');
      thumb.setAttribute('aria-hidden','true');
      thumb.setAttribute('stroke','#dae4eb');
      thumb.setAttribute('fill','none');
      thumb.setAttribute('stroke-width','1.4');
      if(sketch&&!dot&&!radio){
        const clone=sketch.firstElementChild.cloneNode(true);
        const originals=sketch.firstElementChild.querySelectorAll('*');
        clone.querySelectorAll('*').forEach((el,i)=>{
          el.removeAttribute('id');
          const part=originals[i];
          if(!part.getAnimations().length)return;
          const {transform,opacity,transformOrigin}=getComputedStyle(part);
          Object.assign(el.style,{transform,opacity,transformOrigin});
        });
        thumb.append(clone);
      }else{
        const use=document.createElementNS(thumb.namespaceURI,'use');
        use.setAttribute('href','#draft-'+(radio?'radio':item.group));
        thumb.append(use);
      }
      thumb.classList.add('draft-flight');
      thumb.style.width=size+'px';
      thumb.style.height=size+'px';
      (back&&!dialog.open?document.body:dialog).append(thumb);
      flight=thumb;
      const start=(radio?from.height*300/260:Math.min(from.width,from.height*300/260))/size;
      const frame=(box,scale,opacity,angle=0,cut=0)=>({
        transform:'translate('+(box.left+(box.width-size)/2)+'px,'+(box.top+(box.height-size)/2)+'px) scale('+scale+') rotate('+angle+'deg)',
        opacity,clipPath:'inset(0 0 0 '+cut+'%)'
      });
      const turn=radio?0:item.group==='cad'?8:item.group==='devices'?6:0;
      const frames=back?[frame(bounds,1,.6,turn,42),{...frame(bounds,.95,.94,turn),offset:.18},frame(from,start,.15)]
        :[frame(from,start,1),{...frame(bounds,1,1,turn),offset:.54},frame(bounds,1.02,0,turn,100)];
      const move=playEffect(thumb,frames,back?340:665,0,'cubic-bezier(.43,.06,.24,1)');
      if(!back){
        if(item.group==='cad')surface.dispatchEvent(new Event('sketch-arrival'));
        lastView=bounds;
      }
      function done(){ if(flight===thumb) stopFlight(); }
      if(move)move.finished.then(done,done);
      else done();
    }
    // У каждого примера остаётся собственная ссылка #demo-… и место в навигации.
    // В КОНТУРЕ родственные примеры сгруппированы в общем боковом меню.
    const submodes=$('.kt-submodes');
    const topics=[
      ['kontur','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
      ['products','M2 5h8l2 3h10v12H2zM3 11h18'],
      ['diagnostics analysis','M4 3h12v5M4 3v18h7M7 8h5M7 12h3M20 15a4 4 0 1 1-8 0 4 4 0 0 1 8 0zm-1 3 4 4'],
      ['defects','M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6M12 7v6m0 2v2'],
      ['simulation','M3 14v6h6M21 10V4h-6M4 4h3v3H4zM17 17h3v3h-3zM7 6h3q2 0 2 3v6q0 3 3 3h2'],
      ['compare milling edm feed','M4 2h16v20H4zM7 5h10v4H7zM7 13h2m2 0h2m2 0h2M7 17h2m2 0h2m2 0h2','Калькулятор технолога'],
      ['production','M2 21V10l7-4v5l7-4v4l2-8h3l1 18zM6 16h2m3 0h2m3 0h2'],
      ['guide','M12 6Q8 3 2 4v15q7-1 10 2 3-3 10-2V4q-6-1-10 2v15']
    ].map(([keys,icon,title])=>({keys:keys.split(' '),icon,title}));
    const ktState={check:{},sim:{},work:{},calc:{}};
    let worldState={};
    function modeButton(key,label,icon){
      const b=make('button');
      b.type='button';
      b.dataset.mode=key;
      if(icon)b.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="'+icon+'"/></svg>';
      b.append(document.createTextNode(label));
      b.onclick=()=>open(key,true);
      return b;
    }
    function selectMode(item){
      const kt=item.group==='kontur';
      dialog.classList.toggle('is-kontur',kt);
      const topic=kt&&topics.find(t=>t.keys.includes(item.id));
      const keys=topic?.keys;
      if(current?.group!==item.group){
        const group=work[item.group];
        modes.replaceChildren();
        modes.hidden=group.length<2;
        if(kt){
          const brand=make('div','kt-brand');
          brand.innerHTML='<svg width="25" height="25" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><path d="M3 4H12V13L22 4H29L17 16L29 28H21L12 19V28H3Z"/><path d="M7.5 9V23"/></svg><strong>КОНТУР</strong><small>1.26.0</small>';
          const menu=make('button','kt-menu');
          menu.type='button';
          menu.onclick=()=>menu.setAttribute('aria-expanded',menu.getAttribute('aria-expanded')!=='true');
          modes.append(brand,menu);
          for(const t of topics){
            const key=t.keys[0];
            modes.append(modeButton(key,t.title||byId.get(key).tab,t.icon));
          }
        }else for(const [key,label] of group)modes.append(modeButton(key,label));
      }
      const primary=modes.querySelector('[data-mode="'+(kt?keys[0]:item.id)+'"]');
      choose([...modes.querySelectorAll('[data-mode]')],primary);
      submodes.hidden=!kt||keys.length===1;
      const sameSubmenu=kt&&keys.includes(current?.id)&&submodes.childElementCount===keys.length;
      if(!sameSubmenu) submodes.replaceChildren();
      if(!kt)return primary;
      const menu=modes.querySelector('.kt-menu');
      menu.textContent=primary.textContent;
      menu.setAttribute('aria-expanded','false');
      if(!submodes.hidden){
        if(!sameSubmenu)submodes.append(...keys.map(k=>modeButton(k,k==='diagnostics'?'Проверка':byId.get(k).tab)));
        const selected=submodes.querySelector('[data-mode="'+item.id+'"]');
        choose([...submodes.children],selected);
        if(keys.includes(current?.id))return selected;
      }
      return dialog.classList.contains('mobile-work')?menu:primary;
    }
    let current, cleanup, generation=0;
    // Учитываем реальный отступ. Во время анимации мобильный диалог
    // не должен на один кадр становиться шире окна.
    function shift(dir,limit){
      const box=dialog.getBoundingClientRect(),area=demo.getBoundingClientRect();
      const room=dir>0?box.right-area.right:area.left-box.left;
      return dir*Math.max(0,Math.min(limit,room-3))+'px 0';
    }
    async function showDemo(id,entering=false,direction=0) {
      const ticket=++generation;
      if(direction&&current.group==='devices'&&motionAllowed())demo.dataset.swap=direction;
      else delete demo.dataset.swap;
      const active=()=>ticket===generation && dialog.open;
      const state=make('div','demo-state');
      const model=current.group==='world'||['cnc','docs','guide','cassette','radio','mech','pda','shells','veles','auger','labelroll','pitch','depth'].includes(id);
      const label=make('span','',model?'Загрузка 3D-сцены…':'Загрузка примера…');
      const progress=make('progress','vm-progress');
      progress.setAttribute('aria-label','Загружено ресурсов');
      if(model) {
        state.classList.add('scene-loading');
        state.append(loadingSketch(id==='radio'?'radio':current.group));
      }
      state.append(label,progress);
      state.setAttribute('role','status');
      demo.setAttribute('aria-busy','true');
      demo.replaceChildren(state);
      try {
        const {files,mount}=modules.get(id);
        if(template) {
          let done=0;
          progress.max=files.length;progress.value=0;
          await Promise.all(files.map(async name=>{
            await load(name);
            if(!active() || !state.contains(progress)) return;
            progress.value=++done;
            label.textContent=(model?'Ресурсы 3D-сцены':'Пример')+' · '+done+' из '+files.length;
          }));
        }
        if(!active()) return;
        demo.replaceChildren();
        if(mount==='mountKtWorkspace'){
          const overview=id==='kontur'?topics.slice(1).map(({keys,title})=>{
            const entry=byId.get(keys[0]);
            return {key:entry.id,label:title||entry.tab,description:entry.text};
          }):[];
          cleanup=window[mount](demo,id,ktState.work,key=>open(key,true),overview);
        }
        else if(mount==='mountKtCheck')cleanup=window[mount](demo,ktState.check);
        else if(mount==='mountKtSim')cleanup=window[mount](demo,ktState.sim);
        else if(mount==='mountWorldEditor')cleanup=window[mount](demo,id,worldState);
        else if(id==='edm'||id==='cnc')cleanup=window[mount](demo,id,ktState.calc,key=>open(key,true));
        else if(id==='feed'||id==='compare')cleanup=window[mount](demo,id==='feed'?'kontur':id,ktState.calc);
        else cleanup=window[mount](demo,id,mediaTail,inspectModel,template?load:null,loadingSketch);
        lastView=demo.getBoundingClientRect();
        // Линия переходит от выбранной вкладки к области примера.
        // Не трансформируем всю сцену: координаты попадания остаются точными.
        const tab=modes.querySelector('[aria-pressed=true]');
        if(id==='radio'){
          const stage=demo.querySelector('.vr-stage');
          stage?.addEventListener('radio-ready',()=>{
            if(!active())return;
            lastView=stage.getBoundingClientRect();
            fly(current,false,entering?null:tab);
          },{once:true});
        }else if(entering)fly(current);
        const from=tab&&modes.clientWidth ? (tab.getBoundingClientRect().left+tab.offsetWidth/2-modes.getBoundingClientRect().left)/modes.clientWidth : .5;
        demo.style.setProperty('--tab-x',100*from+'%');
        demo.classList.remove('draft-in');
        if(motionAllowed()) {
          void demo.offsetWidth;
          demo.classList.add('draft-in');
        }
        if(direction) {
          playEffect(demo,[
            {opacity:.22,translate:shift(direction,32),clipPath:direction>0?'inset(0 12% 0 0)':'inset(0 0 0 12%)'},
            {opacity:1,translate:'0px 0',clipPath:'inset(0)'}
          ],255);
        } else if(entering&&flight) {
          playEffect(demo,[{clipPath:'inset(0 100% 0 0)',opacity:.4},{clipPath:'inset(0 0 0 0)',opacity:1}],390,245);
        } else playEffect(demo,[{opacity:.3},{opacity:1}],420);
      } catch(error) {
        if(!active()) return;
        console.error(error);
        state.setAttribute('role','alert');
        const retry=make('button','','Повторить');
        retry.type='button';
        retry.onclick=()=>showDemo(id);
        state.replaceChildren('Не удалось открыть пример.',retry);
        demo.replaceChildren(state);
      } finally {
        if(active()) {
          demo.removeAttribute('aria-busy');
          mobileWork?.ready();
        }
      }
    }
    function linkToExample(id) {
      const hash='#demo-'+id;
      if(location.hash===hash) return;
      // One history entry for the whole gallery, including changes of tab.
      try {
        // При переходе со старой ссылки заменяем её, чтобы закрытие не открыло пример заново.
        if(dialog.open || location.hash.startsWith('#demo-')) history.replaceState(history.state,'',hash);
        else history.pushState({gallery:true},'',hash);
      } catch {
        // Some offline viewers do not support history updates.
      }
    }
    function teardown() {
      resetPointer();
      generation++;
      effects.get(demo)?.cancel();
      effects.get($('.work-copy'))?.cancel();
      demo.removeAttribute('aria-busy');
      if(typeof cleanup==='function') cleanup();
      cleanup=null;
      demo.replaceChildren();
    }
    let requestId=0,pending=null;
    function open(id,focusTab=false,arriving=false,direction=0) {
      const item=byId.get(id);
      if(!item||closing)return;
      const request=++requestId;
      pending=null;
      if(dialog.open && current===item){
        effects.get(demo)?.cancel();
        modes.querySelector('.kt-menu')?.setAttribute('aria-expanded','false');
        return;
      }
      if(!arriving&&motionAllowed()&&dialog.open&&current?.group==='devices'&&item.group==='devices'){
        const group=sections.get(item.section);
        const flight=window.leaveDevice?.(demo,direction||(group.indexOf(item)<group.indexOf(current)?-1:1));
        if(flight){
          pending=item;
          flight.then(()=>{if(request===requestId&&dialog.open)open(id,focusTab,true,direction)});
          return;
        }
      }
      if(!arriving&&direction&&motionAllowed()&&dialog.open){
        const out=playEffect(demo,[{opacity:1,translate:'0px 0'},{opacity:.04,translate:shift(-direction,40)}],115,0,'ease-in');
        if(out){
          pending=item;
          const next=()=>{if(request===requestId&&dialog.open)open(id,focusTab,true,direction)};
          out.finished.then(next,next);
          return;
        }
      }
      stopFlight();
      mobileWork?.enter(id);
      dialog.dataset.example=id;
      linkToExample(id);
      teardown();
      const seq=sections.get(item.section);
      const n=seq.indexOf(item);
      $('#work-label').textContent=item.card.closest('.role').querySelector('h3').textContent+' / '+item.card.querySelector('strong').textContent;
      $('#work-title').textContent=item.title;
      $('#work-text').textContent=item.text;
      $('#work-task').textContent=item.task;
      $('#work-note').textContent=item.note;
      $('#work-note').hidden=!item.note;
      $('#work-number').textContent=[n+1,seq.length].map(x=>String(x).padStart(2,'0')).join(' / ');
      $('.work-nav').style.setProperty('--progress',(n+1)/seq.length);
      const following=seq[(n+1)%seq.length];
      nextButton.querySelector('use').setAttribute('href','#draft-'+following.group);
      nextButton.querySelector('.next-title').textContent=following.title;
      nextButton.title='Далее · '+following.title;
      const active=selectMode(item);
      const step=direction||(dialog.open && n<seq.indexOf(current) ? -1 : 1);
      const related=dialog.open && current?.group===item.group;
      playEffect($('#work-number'),[
        {transform:'translateY('+step*12+'px)',opacity:.25},{transform:'none',opacity:1}
      ],260);
      current=item;
      const entering=!dialog.open;
      if(entering) {
        approach(item);
        dialog.showModal();
        unfold(item);
      }
      playEffect($('.work-copy'),[{opacity:.4,transform:'translateX('+step*(dialog.clientWidth<760?6:15)+'px)'},{opacity:1,transform:'none'}],300);
      (focusTab ? active : $('#close-work')).focus({preventScroll:true});
      dialog.scrollTop=0;
      showDemo(id,entering,related||direction?step:0);
    }
    function cycle(dir) {
      const seq=sections.get(current.section);
      open(seq[(seq.indexOf(pending||current)+dir+seq.length)%seq.length].id,false,false,dir);
    }
    for(const card of cards) card.onclick=()=>{
      sourceCard=card;
      lastView=null;
      open(work[card.dataset.work][0][0]);
    };
    $('#prev-work').onclick=()=>cycle(-1);
    $('#next-work').onclick=()=>cycle(1);
    window.addEventListener('vm-device',e=>{
      if(dialog.open&&current?.group==='devices'&&byId.get(e.detail)?.group==='devices')open(e.detail,true);
    });
    $('#close-work').onclick=dismiss;
    dialog.addEventListener('click',e=>{
      if(e.target!==dialog)return;
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();
    });
    dialog.addEventListener('close',()=>{
      if(dialog.open)return;
      const returned=closing&&sourceCard&&!sourceCard.closest('.drawing-links');
      closing=false;
      pending=null;
      requestId++;
      effects.get(dialog)?.cancel();
      resetCamera();
      if(returned)stopFlight();
      else fly(current,true);
      sourceCard=null;
      expanded(false);
      teardown();
      // Текст введённых для проверки программ и отметки хранятся только в открытом портфолио.
      ktState.check={};ktState.sim={};ktState.work={};ktState.calc={};
      worldState={};
      // При возврате к #about браузер может снова прокрутить к началу раздела.
      // Сохраняем положение ссылки и при смене размера окна в полноэкранном режиме.
      if(skillOrigin){
        const {link,top,hash}=skillOrigin;
        skillOrigin=null;
        const restore=()=>requestAnimationFrame(()=>{
          if(dialog.open||location.hash!==hash||!link.isConnected)return;
          const box=link.getBoundingClientRect();
          const target=Math.max(0,Math.min(top,innerHeight-box.height));
          window.scrollBy({top:box.top-target,behavior:'instant'});
          link.focus({preventScroll:true});
        });
        if(history.state?.gallery&&location.hash.startsWith('#demo-')){
          window.addEventListener('hashchange',restore,{once:true});
        }else restore();
      }
      if(!location.hash.startsWith('#demo-'))return;
      if(history.state?.gallery) history.back();
      else location.hash='portfolio';
    });
    function linkedExample() {
      const key=location.hash.slice(6);
      const aliases={paper:'docs',sprocket:'auger',gallery:'rollcad',cam:'labelroll',cad:'pitch'};
      const id=Object.hasOwn(aliases,key)?aliases[key]:key;
      if(location.hash.startsWith('#demo-') && byId.has(id)) {
        if(!dialog.open || current?.id!==id) open(id);
      }
      else if(dialog.open) dialog.close();
    }
    window.mountSkills?.(byId,(id,link)=>{
      skillOrigin={link,top:link.getBoundingClientRect().top,hash:location.hash};
      sourceCard=link;
      lastView=null;
      open(id);
    });
    window.addEventListener('hashchange',linkedExample);
    // При входе по прямой ссылке надписи на 3D-текстурах рисуются один раз.
    const startHash=location.hash;
    if(startHash.startsWith('#demo-') && document.fonts && !document.fonts.check('16px Terminus')) {
      const ready=()=>{if(location.hash===startHash && !dialog.open) linkedExample();};
      document.fonts.load('16px Terminus').then(ready,ready);
    } else linkedExample();
    return window.mountDrawingLinks?.(byId,(id,link)=>{
      sourceCard=link;
      lastView=null;
      open(id);
    });
  }
  const number = new Intl.NumberFormat('ru-RU', {useGrouping:'always'}).format;
  const dayFormat = new Intl.DateTimeFormat('ru-RU', {timeZone:'UTC'});
  const date = stamp => dayFormat.format(new Date(stamp));
  const sum = (items, field) => items.reduce((v, item) => v + item[field], 0);
  const plural = new Intl.PluralRules('ru');
  const commits = value => number(value) + ' ' + ({
    one:'коммит', few:'коммита', many:'коммитов'
  })[plural.select(value)];
  function choose(buttons, selected) {
    for (const button of buttons) button.setAttribute('aria-pressed', button === selected);
  }

  const countAll = values => values.reduce((a,b) => a+b, 0);

  const activeDays = value => number(value) + ' ' + ({
    one:'активный день', few:'активных дня', many:'активных дней'
  })[plural.select(value)];

  // Тот же массив дней питает и календарь, и помесячную шкалу. Последний
  // неполный месяц заканчивается датой снимка, пропущенные дни не дописываем.
  function byMonth(entries) {
    const months=[];
    for (const {year,days} of [...entries].sort((a,b)=>a.year-b.year)) {
      for (let n=0, i=0; n<12 && i<days.length; n++) {
        const size=new Date(Date.UTC(year,n+1,0)).getUTCDate();
        const values=days.slice(i,i+size);
        const key=year+'-'+String(n+1).padStart(2,'0');
        const day=Math.max(0,values.findIndex(Boolean))+1;
        months.push({key,year,first:key+'-'+String(day).padStart(2,'0'),
          count:countAll(values),active:values.filter(Boolean).length});
        i+=size;
      }
    }
    return months;
  }

  function monthTimeline(onSelect, formatCommits, siteTotals) {
    const section=make('div','month-timeline');
    const chart=make('div','month-chart'), track=make('div','month-bars');
    const range=make('input'), summary=make('div','month-summary');
    const name=make('strong'), detail=make('span');
    const format=new Intl.DateTimeFormat('ru-RU',{month:'long',timeZone:'UTC'});
    range.type='range';
    range.id='month-range';
    range.min='0';
    range.setAttribute('aria-label','Выбор месяца в календаре');
    range.setAttribute('aria-controls','calendar');
    track.setAttribute('aria-hidden','true');
    let months=[], index=-1;
    function step(sign,label) {
      const b=make('button','',sign<0?'←':'→');
      b.type='button';
      b.title=label;
      b.setAttribute('aria-label',label);
      b.onclick=()=>{ if(months[index+sign]) onSelect(months[index+sign].first); };
      return b;
    }
    const back=step(-1,'Предыдущий месяц'), next=step(1,'Следующий месяц');
    range.oninput=()=>onSelect(months[range.valueAsNumber].first);
    const compact=make('span','month-compact');
    detail.className='month-full';
    summary.append(name,detail,compact);
    chart.append(track,range);
    section.append(back,summary,next,chart);
    $('#activity .chart-top').after(section);
    function populate(entries) {
      months=byMonth(entries);
      index=-1;
      range.max=String(months.length-1);
      range.disabled=months.length<2;
      const peak=Math.max(1,...months.map(m=>m.count));
      chart.style.setProperty('--n',months.length);
      track.replaceChildren(...months.map((m,i)=>{
        const bar=make('i');
        bar.classList.toggle('st-record',m.count===peak);
        bar.style.setProperty('--height',m.count/peak*100+'%');
        if(!i || months[i-1].year!==m.year) {
          bar.dataset.year=m.year;
          if(i && i+3>months.length) bar.classList.add('at-end');
        }
        return bar;
      }));
    }
    function point(stamp) {
      const i=months.findIndex(m=>m.key===stamp.slice(0,7));
      if(i<0 || index===i) return;
      if(index>=0) track.children[index].classList.remove('current');
      index=i;
      track.children[i].classList.add('current');
      range.value=String(i);
      const m=months[i];
      name.textContent=format.format(new Date(m.first))+' '+m.year;
      detail.textContent=formatCommits(m.count,m.key)+' · '+activeDays(m.active);
      compact.textContent=commits(m.count)+' · '+activeDays(m.active);
      if(m.count && siteTotals)compact.textContent+=' · сайт '+Math.round(100*(siteTotals[m.key]||0)/m.count)+'%';
      range.setAttribute('aria-valuetext',name.textContent+', '+detail.textContent);
      back.setAttribute('aria-disabled',String(i===0));
      next.setAttribute('aria-disabled',String(i===months.length-1));
    }
    return {populate,point};
  }

  function yearRow({year, days:values}, reserve, formatCommits) {
    const total = countAll(values);
    const row = make('div', 'cal-row');
    const heading = make('div', 'cal-year');
    heading.append(make('strong', '', year), make('span', '', number(total)));
    const pane = make('div','cal-pane');
    const span = (Date.UTC(year+1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
    pane.style.setProperty('--weeks', Math.ceil((span + new Date(Date.UTC(year, 0, 1)).getUTCDay()) / 7));
    const months = make('div', 'months');
    const grid = make('div', 'heat');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', year + ' год. Выбор дня стрелками');
    const offset = new Date(Date.UTC(year, 0, 1)).getUTCDay();
    const names = ['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
    pane.append(months, grid);
    row.append(heading, pane);
    if(reserve) {
      // Одна пустая неделя задаёт точную высоту семи строк до отрисовки дней.
      months.append(make('span','',names[0]));
      for(let i=0;i<7;i++) grid.append(make('i'));
      return row;
    }
    let first = true;
    for (let i = 0; i < offset + values.length; i++) {
      if (i < offset) {
        grid.append(make('i'));
        continue;
      }
      const day = new Date(Date.UTC(year, 0, 1 + i - offset));
      if (day.getUTCDate() === 1) {
        const name = make('span', '', names[day.getUTCMonth()]);
        name.dataset.month=day.toISOString().slice(0,7);
        name.style.gridColumn = (1 + Math.floor(i / 7)) + ' / span 3';
        months.append(name);
      }
      const cell = make('button');
      cell.type = 'button';
      cell.tabIndex = first ? 0 : -1;
      first = false;
      cell.dataset.date = day.toISOString().slice(0, 10);
      const value = values[i-offset];
      cell.dataset.level = value >= 10 ? 4 : value >= 6 ? 3 : value >= 3 ? 2 : value > 0 ? 1 : 0;
      cell.title = date(day) + ' · ' + formatCommits(value, cell.dataset.date);
      cell.setAttribute('aria-label', cell.title);
      grid.append(cell);
    }
    return row;
  }

  function calendar({years, asOf, siteCommits}) {
    // Коммиты сайта уже входят в years.days. Для подписей группируем их
    // по дню, месяцу, году и за всё время (пустой ключ).
    const siteTotals = {...siteCommits};
    let through = asOf;
    for (const [stamp, count] of Object.entries(siteCommits ?? {})) {
      if (stamp > through) through = stamp;
      for (const key of [stamp.slice(0,7), stamp.slice(0,4), '']) {
        siteTotals[key] = (siteTotals[key] ?? 0) + count;
      }
    }
    function formatCommits(value, key) {
      if (!siteCommits) return commits(value);
      return commits(value) + ', из\u00a0них ' + number(siteTotals[key] ?? 0) + '\u00a0по\u00a0сайту';
    }
    const grid = $('#calendar');
    const output = $('#day-focus');
    if (siteCommits) output.classList.add('with-site');
    const picker = $('#pick-date');
    const group = $('#years');
    const timeline=monthTimeline(stamp=>{
      if(pending) render(years);
      finishReveal();
      select(grid.querySelector('[data-date="'+stamp+'"]'));
    }, formatCommits, siteCommits&&siteTotals);
    const filters = [null, ...years].map(entry => {
      const button = make('button', '', entry ? entry.year : 'Все');
      button.type = 'button';
      group.append(button);
      button.addEventListener('click', () => {
        if(!pending && button.getAttribute('aria-pressed')==='true') return;
        choose(filters, button);
        render(entry ? [entry] : years);
      });
      return button;
    });
    let pending=true;
    // Сверху остаётся свежий год, но свет проходит от первой недели 2023-го
    // к последней дате снимка. Одна маска на год, клики доступны сразу.
    function finishReveal() {
      for (const heat of grid.querySelectorAll('.heat')) effects.get(heat)?.cancel();
    }
    function reveal() {
      if(pending || !motionAllowed()) return;
      const rows=[...grid.querySelectorAll('.heat')].sort((a,b)=>
        a.lastElementChild.dataset.date.localeCompare(b.lastElementChild.dataset.date));
      const sweep={maskImage:'linear-gradient(90deg,black 48%,#0004 52%)',maskSize:'210% 100%'};
      const duration=Math.min(560,1600/rows.length);
      let delay=0;
      for(const row of rows) {
        const weeks=Number(row.parentElement.style.getPropertyValue('--weeks'));
        const fraction=Math.ceil(row.childElementCount/7)/weeks;
        const elapsed=Math.max(110,duration*fraction);
        playEffect(row,[{...sweep,maskPosition:'100% 0'},
          {...sweep,maskPosition:(88*(1-fraction))+'% 0'}],elapsed,delay,'linear');
        delay+=elapsed;
      }
    }
    grid.addEventListener('pointerdown',finishReveal);
    picker.addEventListener('input',finishReveal);
    for(const name of ['animationend','animationcancel']){
      $('.month-bars').addEventListener(name,event=>event.target.classList.remove('month-rescale'));
    }
    function render(entries, reserve=false) {
      pending=reserve;
      const all = entries.flatMap(entry => entry.days);
      const active = all.filter(Boolean).length;
      const period = entries.length === 1 ? entries[0].year : '';
      $('#period').textContent = formatCommits(countAll(all), period) + ' · ' + activeDays(active);
      $('#period').classList.toggle('all-years',!period);
      const previous=!reserve && grid.classList.contains('in-view') && motionAllowed()
        ? $$('.month-bars i').map(bar=>getComputedStyle(bar,'::before').height) : [];
      timeline.populate(entries);
      if(previous.length) {
        const next=$$('.month-bars i');
        // Выбор года растягивает шкалу. Берём высоту в той же точке старой шкалы.
        next.forEach((bar,i)=>{
          const index=Math.floor((i+.5)*previous.length/next.length);
          bar.style.setProperty('--from-height',previous[index]);
          bar.classList.add('month-rescale');
        });
      }
      finishReveal();
      grid.replaceChildren(...entries.map(entry=>yearRow(entry,reserve,formatCommits)));
      picker.min = Math.min(...entries.map(y => y.year)) + '-01-01';
      const last = Math.max(...entries.map(y => y.year)) + '-12-31';
      picker.max = last < through ? last : through;
      const stamp = picker.value && picker.validity.valid ? picker.value : picker.max;
      if(reserve) {
        picker.value=stamp;
        timeline.point(stamp);
        output.textContent=date(stamp);
      } else select(grid.querySelector('[data-date="' + stamp + '"]'));
      if(grid.classList.contains('in-view')) reveal();
      $('#snapshot').textContent = date(picker.min) + ' — ' + date(picker.max) +
        '. Под «Коммитами» здесь собрана вся активность из календаря профиля GitHub.' +
        (picker.max > asOf ? ' После ' + date(asOf) + ' учтены только коммиты сайта.' : '') +
        ' Выбери день, чтобы увидеть точное число.';
    }
    function select(cell) {
      if(!cell) return;
      const tabStop = cell.parentElement.querySelector('[tabindex="0"]');
      if (tabStop) tabStop.tabIndex = -1;
      cell.tabIndex = 0;
      const prev = grid.querySelector('.chosen');
      if (prev) prev.classList.remove('chosen');
      cell.classList.add('chosen');
      picker.value = cell.dataset.date;
      timeline.point(picker.value);
      const month=picker.value.slice(0,7);
      const marker=grid.querySelector('[data-month].current');
      if(marker?.dataset.month!==month) {
        marker?.classList.remove('current');
        grid.querySelector('[data-month="'+month+'"]')?.classList.add('current');
      }
      output.textContent = cell.title;
    }
    picker.addEventListener('change', () => {
      if (!picker.value || !picker.validity.valid) {
        output.textContent = 'Доступно с ' + date(picker.min) + ' по ' + date(picker.max);
        return;
      }
      const cell = grid.querySelector('[data-date="' + picker.value + '"]');
      if (cell) select(cell);
    });
    grid.addEventListener('pointerover', e => {
      if (e.target.matches('button')) output.textContent = e.target.title;
    });
    grid.addEventListener('pointerleave', () => {
      const selected = grid.querySelector('.chosen');
      output.textContent = selected ? selected.title : 'Выбери день в календаре';
    });
    grid.addEventListener('focusin', e => {
      if(e.target.matches('button')) {
        finishReveal();
        select(e.target);
      }
    });
    grid.addEventListener('click', e => { if (e.target.matches('button')) select(e.target); });
    grid.addEventListener('keydown', e => {
      const step = {ArrowUp:-1, ArrowDown:1, ArrowLeft:-7, ArrowRight:7}[e.key];
      if (!step || !e.target.matches('button')) return;
      e.preventDefault();
      const cells = e.target.parentElement.children;
      const next = cells[Array.prototype.indexOf.call(cells, e.target) + step];
      if (next && next.matches('button')) next.focus();
    });
    choose(filters, filters[0]);
    if(['#stats','#about','#contacts'].includes(location.hash)) render(years);
    else {
      render(years,true);
      whenNear($('#stats'),480,()=>{if(pending) render(years);});
    }
    whenNear(grid,0,()=>{
      grid.classList.add('in-view');
      reveal();
    });
  }

  const percent = new Intl.NumberFormat('ru-RU', {style:'percent', maximumFractionDigits:1});

  function languageChart(values) {
    const total=sum(values,'count'), maximum=Math.max(0,...values.map(v=>v.count));
    const target=$('#language-bars'), scale=make('p','language-scale');
    target.before(scale);
    // У снимка общие итоги выбранных ресурсов Ashes World. Связи с демо
    // указаны по исходникам, без распределения чисел между проектами.
    const uses=new Map([
      ['Lua', ['Логика устройств и игровых систем','radio','mech','world','depth']],
      ['JavaScript', ['Управление и отрисовка интерфейсов','cassette','mech','ui','depth']],
      ['CSS / SCSS', ['Стили экранов и панелей','pda','mech','ui','depth']],
      ['HTML', ['Разметка экранов и панелей','radio','mech','ui','depth']],
      ['Python', ['Подготовка моделей и графики','shells','camp']],
      ['PowerShell', ['Сборка и проверка ресурсов','pda','ui','depth']],
      ['SQL', ['Хранение данных КПК','pda']],
      ['C#', ['Анализ файлов моделей для редактора мира','camp']],
      ['Vue', ['Гонки и голосовая связь. Эти примеры пока не представлены в портфолио.']],
      ['TypeScript', ['Гонки и меню паузы. Эти примеры пока не представлены в портфолио.']]
    ]);
    const tab=$('#languages'),cards=$$('#hobby [data-work]');
    const work=JSON.parse($('#project-info').textContent);
    const matches=new Set();
    const markCards=()=>cards.forEach(card=>card.classList.toggle('language-match',!tab.hidden&&matches.has(card)));
    new MutationObserver(markCards).observe(tab,{attributeFilter:['hidden']});
    const related=make('div','language-projects'),summary=make('p'),examples=make('div');
    related.id='language-projects';
    summary.setAttribute('role','status');
    related.append(summary,examples);
    target.after(related);
    let active;
    function showProjects(i) {
      if(i===active)return;
      active=i;
      const name=values[i]?.name;
      const [detail,...ids]=uses.get(name)??[name?'Связанных примеров пока нет.':'Выбери язык, чтобы увидеть связанные проекты.'];
      summary.replaceChildren(make('strong','',name||'Ashes World'),' '+detail);
      examples.replaceChildren();
      matches.clear();
      for(const card of cards){
        const demo=work[card.dataset.work].find(([id])=>ids.includes(id));
        if(!demo)continue;
        matches.add(card);
        const link=make('a','',demo[1]+' ↗');
        link.href='#demo-'+demo[0];
        link.setAttribute('aria-haspopup','dialog');
        examples.append(link);
      }
      markCards();
    }
    examples.addEventListener('click',event=>{
      // Обычная ссылка поддерживает новую вкладку. Возвращаемся к диаграмме
      // при закрытии открытого здесь примера, как после клика по карточке.
      if(event.target.tagName!=='A'||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      location.hash=event.target.hash;
      try {history.replaceState({gallery:true},'',location.href);} catch {}
    });
    let pinned=-1;
    // В количестве верхняя граница — самый большой набор, в долях — вся база.
    // При смене масштаба оставляем строки в DOM и меняем только длину и подпись.
    const bars=values.map(({name,count},i)=>{
      const row=make('button','bar'),track=make('span','bar-track');
      row.type='button';
      row.setAttribute('aria-controls',related.id);
      row.setAttribute('aria-pressed','false');
      row.addEventListener('pointerenter',event=>{
        if(event.pointerType!=='touch'&&pinned===-1)showProjects(i);
      });
      row.addEventListener('focus',()=>{if(pinned===-1)showProjects(i);});
      row.onclick=()=>{
        pinned=pinned===i?-1:i;
        choose([...target.children],target.children[pinned]);
        // После выбора Tab ведёт к примерам. Стрелки остаются внутри диаграммы.
        [...target.children].forEach((el,k)=>el.tabIndex=pinned===-1||k===pinned?0:-1);
        showProjects(pinned);
      };
      const fill=make('i'),label=make('b');
      track.append(fill);
      row.append(make('span','',name),track,label);
      target.append(row);
      return {fill,label,count};
    });
    target.addEventListener('keydown',event=>{
      const i=[...target.children].indexOf(event.target);
      const steps={ArrowDown:(i+1)%bars.length,ArrowUp:(i+bars.length-1)%bars.length,Home:0,End:bars.length-1};
      if(event.key==='Escape'&&pinned!==-1)target.children[pinned].click();
      if(steps[event.key]!==undefined){
        event.preventDefault();
        const next=target.children[steps[event.key]];
        if(pinned!==-1 && pinned!==steps[event.key])next.click();
        next.focus();
      }
    });
    showProjects(-1);
    const units=$$('#languages [data-unit]');
    function update(button,animate) {
      const share=button.dataset.unit==='share';
      choose(units,button);
      scale.textContent='Шкала от 0 до '+(share?'100 %':number(maximum))+' · Всего файлов '+number(total);
      const max=share?total:maximum;
      bars.forEach(({fill,label,count},i)=>{
        const ratio=max?count/max:0;
        label.textContent=share?percent.format(ratio):number(count);
        fill.style.transform='scaleX('+ratio+')';
        if(animate) playEffect(label,[{opacity:.42,transform:'translateY(4px)'},{opacity:1,transform:'none'}],230,i*12);
      });
    }
    units.forEach(button=>button.onclick=()=>{
      if(button.getAttribute('aria-pressed')!=='true') update(button,true);
    });
    update(units[0],false);
    window.mountMetalChart?.({values,target,scale,units,number,percent,make,choose,motionAllowed,reduced,
      showProjects,barSelection:()=>pinned});
  }

  // Карта строится по числу файлов. Режем вдоль длинной стороны,
  // разделяя группы максимально близко к половине общей площади.
  function tileFiles(items,x,y,w,h) {
    if(!items.length) return;
    if(items.length===1) {
      const tile=items[0].tile;
      Object.assign(tile.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
      tile.classList.toggle('compact',w<63 || h<78 || (w<89 && h<98));
      tile.classList.toggle('narrow',w<116 || h<95);
      return;
    }
    const total=sum(items,'count');
    let mid=1, part=items[0].count;
    while(mid<items.length-1 && Math.abs(2*(part+items[mid].count)-total)<Math.abs(2*part-total)) {
      part+=items[mid++].count;
    }
    const along=w>=h;
    const cut=(along?w:h)*part/total;
    const a=along?cut:0,b=along?0:cut;
    tileFiles(items.slice(0,mid),x,y,along?a:w,along?h:b);
    tileFiles(items.slice(mid),x+a,y+b,w-a,h-b);
  }

  function fileMap(files,total,rows) {
    if(!total || !window.ResizeObserver) return;
    const list=$('#file-bars'),note=$('#file-chart .note');
    const toggles=make('div','years file-views');
    toggles.setAttribute('role','group');
    toggles.setAttribute('aria-label','Вид статистики файлов');
    const map=make('div','file-map'), tiles=make('div','file-tiles');
    const legend=make('div','file-legend'), details=make('div','file-focus');
    details.setAttribute('aria-live','polite');
    const caption=make('p','note','Площадь блока соответствует числу файлов. Выбери блок или название категории, чтобы увидеть её состав.');
    tiles.setAttribute('aria-label','Карта файлов');
    tiles.setAttribute('role','group');
    legend.setAttribute('aria-label','Категории файлов');
    legend.setAttribute('role','group');
    map.append(tiles,legend,details);
    list.before(toggles,map,caption);
    const views=['Карта','Список'].map((title,i)=>{
      const button=make('button','',title);
      button.type='button';
      button.dataset.view=i?'list':'map';
      button.onclick=()=>{
        map.hidden=caption.hidden=!!i;
        list.hidden=note.hidden=!i;
        choose(views,button);
      };
      toggles.append(button);
      return button;
    });
    choose(views,views[0]);
    list.hidden=note.hidden=true;
    const items=files.map((f,i)=>({...f,row:rows[i]})).sort((a,b)=>b.count-a.count);
    const tag=i=>String(i+1).padStart(2,'0');
    items.forEach((item,i)=>{
      const {label,id,count}=item;
      const tile=make('button','file-tile'), key=make('button','file-key');
      const share=percent.format(count/total);
      item.tile=tile;
      item.key=key;
      tile.tabIndex=-1; // Каждой области соответствует крупная кнопка в легенде.
      for(const button of [tile,key]) {
        button.type='button';
        button.dataset.file=id;
        button.setAttribute('aria-label',label+' · '+number(count)+' · '+share);
        button.onclick=()=>select(item);
        button.append(make('span','file-index',tag(i)),make('span','file-name',label),
          make('span','file-amount',button===key?share:number(count)));
      }
      if(count) tiles.append(tile);
      legend.append(key);
    });
    function select(item) {
      choose(items.map(f=>f.tile),item.tile);
      choose(items.map(f=>f.key),item.key);
      details.replaceChildren(item.row.cloneNode(true));
    }
    select(items[0]);
    const present=items.filter(f=>f.count>0);
    new ResizeObserver(([entry])=>{
      const {width,height}=entry.contentRect;
      if(width && height) tileFiles(present,0,0,width,height);
    }).observe(tiles);
  }

  function fileChart({files, asOf}) {
    const total = sum(files, 'count');
    $('#file-stamp').textContent = 'Всего ' + number(total) + ' · ' + date(asOf);
    const description = {gsk:'Токарные программы · .cnc', fanuc:'Фрезерные программы · без расширения'};
    const rows = files.map(({id, label, count, details}) => {
      const row = make('article','file-row');
      const heading = make('h4','', id === 'md' ? 'Markdown · .md' : label);
      heading.append(make('strong','',number(count)));
      const track = make('div','bar-track');
      const fill = make('i');
      fill.style.setProperty('--value', (total ? 100*count/total : 0) + '%');
      track.append(fill);
      const list = make('ul');
      if (description[id]) list.append(make('li','',description[id]));
      else for (const detail of details) {
        const part = make('li','',detail.label);
        if (details.length > 1) part.append(make('b','',number(detail.count)));
        list.append(part);
      }
      row.append(heading,track,list);
      return row;
    });
    $('#file-bars').replaceChildren(...rows);
    fileMap(files,total,rows);
  }

  function heroActivity(days, total, firstYear) {
    const heading = $('#headline-data');
    heading.replaceChildren(commits(total), ' ', make('small', '', 'с ' + firstYear + ' года'));

    // Каждый столбец — семь дней, последний заканчивается датой снимка.
    const weeks = [];
    for (let end = days.length; end > 0 && weeks.length < 20; end -= 7) {
      weeks.unshift(countAll(days.slice(Math.max(0, end - 7), end)));
    }
    const peak = Math.max(1, ...weeks);
    const chart = $('.pulse-chart');
    chart.replaceChildren(...weeks.map(n => {
      const bar = make('i');
      bar.style.setProperty('--amount', (100 * n / peak) + '%');
      bar.style.setProperty('--intensity', .45 + .55 * n / peak);
      return bar;
    }));
    [...chart.children].forEach((bar,i)=>{
      playEffect(bar,[{transform:'scaleY(.08)'},{transform:'scaleY(1)'}],360,150+i*24);
    });
    const unit = {one:'неделю', few:'недели', many:'недель'}[plural.select(weeks.length)];
    $('.hero-stats').title = 'Активность за ' + weeks.length + ' ' + unit + ' · Вся статистика';
  }

  function animatePortrait() {
    const portrait=$('.portrait'), canvas=portrait.querySelector('canvas'), ctx=canvas.getContext('2d');
    const modes=$('.portrait-modes'), keys=[...modes.children];
    const image=new Image(), size=canvas.width, glyphs=' .,:;!+ox*%#$@';
    const base=make('canvas'), ink=base.getContext('2d',{willReadFrequently:true});
    if(!ctx || !ink) return;
    base.width=base.height=size;

    const fine=make('canvas');
    fine.width=fine.height=size;
    const pointCloud=[],letters=make('canvas');
    letters.width=letters.height=size;
    let reverse=false;
    function assemble(c,progress){
      c.fillStyle='#141519';c.fillRect(0,0,size,size);
      if(progress<.7){
        c.globalAlpha=1-progress/.7;
        c.drawImage(letters,0,0);
      }
      c.fillStyle='#fff';
      for(const p of pointCloud){
        const u=Math.min(1,Math.max(0,progress*1.35-p.delay));
        const t=u*u*(3-2*u),f=1-t;
        const arc=4*t*f,scale=1/(1+p.z*arc),r=p.r*scale;
        const x=(t*p.x+f*p.column+p.dx*arc)*scale;
        const y=(t*p.y+f*p.row+p.dy*arc)*scale;
        c.globalAlpha=p.alpha*Math.min(1,u*2.7);
        c.fillRect(size/2+x-r/2,size/2+y-r/2,r,r);
      }
      c.globalAlpha=1;
    }

    // Два отпечатка ASCII используют разные сетки яркости исходной фотографии.
    // При движении указателя перерисовываются только символы внутри пятна.
    function compose(mode,ink=base.getContext('2d'),dense=false) {
      if(mode==='original') {
        ink.drawImage(image,0,0,size,size);
        return;
      }
      const cols=dense?96:mode==='cloud'?84:mode==='edges'?120:48, rows=mode==='ascii'?(dense?60:30):cols;
      const w=size/cols, h=size/rows;
      ink.imageSmoothingQuality='high';
      ink.drawImage(image,0,0,cols,rows);
      const data=ink.getImageData(0,0,cols,rows).data;
      const light=Float32Array.from({length:cols*rows},(_,i)=>
        (data[i*4]*.21+data[i*4+1]*.72+data[i*4+2]*.07)/255);
      if(mode==='cloud'){
        if(!pointCloud.length)for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
          const v=light[y*cols+x];
          if(v<.05)continue;
          // У каждой точки есть свой символ-источник. Обратный ход повторяет те же траектории.
          const px=(x+.5)*w,py=(y+.5)*h;
          pointCloud.push({x:px-size/2,y:py-size/2,r:w*(.32+.67*Math.sqrt(v)),
            column:Math.floor(px/10)*10+5-size/2,row:Math.floor(py/16)*16+8-size/2,
            alpha:Math.min(1,.19+v*1.43),dx:Math.sin(x*11+y)*6,dy:Math.cos(x+7*y)*10,
            z:(.45-v)*.18,delay:.2*y/rows+.15*x/cols});
        }
        assemble(ink,1);
        return;
      }
      ink.fillStyle='#141519';
      ink.fillRect(0,0,size,size);
      ink.fillStyle='#fff';
      ink.font=(dense?'10':'20')+'px Terminus, monospace';
      for(let y=0;y<rows;y++) for(let x=0;x<cols;x++) {
        const i=y*cols+x, v=light[i];
        if(mode==='ascii') {
          ink.globalAlpha=v*.21;
          ink.fillRect(x*w,y*h,w,h);
          ink.globalAlpha=Math.min(1,.25+v*1.7);
          const glyph=glyphs[Math.round(Math.pow(v,.65)*(glyphs.length-1))];
          ink.fillText(glyph,x*w,(y+1)*h-(dense?1:2),w);
          ink.fillText(glyph,x*w+(dense?.5:1),(y+1)*h-(dense?1:2),w);
        } else if(mode==='dots') {
          ink.beginPath();
          ink.arc((x+.5)*w,(y+.5)*h,w*.5*Math.sqrt(v),0,2*Math.PI);
          ink.fill();
        } else if(x && x+1<cols && y && y+1<rows) {
          const slope=Math.hypot(light[i+1]-light[i-1],light[i+cols]-light[i-cols]);
          ink.globalAlpha=Math.min(1,Math.max(0,(slope-.065)*2.8));
          ink.fillRect(x*w,y*h,w,h);
        }
      }
      ink.globalAlpha=1;
    }
    let spotX=0,spotY=0,detail=0,inside=false,cloudStart=-Infinity;
    function focusLetters(){
      const w=size/96,h=size/60,radius=size*.27,animate=motionAllowed();
      const top=Math.max(0,Math.floor((spotY-radius)/h)),bottom=Math.min(60,Math.ceil((spotY+radius)/h));
      const left=Math.max(0,Math.floor((spotX-radius)/w)),right=Math.min(96,Math.ceil((spotX+radius)/w));
      for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
        const x=i*w,y=j*h,dx=x+w/2-spotX,dy=y+h/2-spotY;
        const d=Math.hypot(dx,dy)/radius;
        if(d>1)continue;
        const f=detail*Math.min(1,(1-d)*2.8);
        const spread=animate?.21*(1-d)*f:0;
        ctx.globalAlpha=f;
        ctx.drawImage(fine,x,y,w,h,x+dx*spread,y+dy*spread,w,h);
      }
      ctx.globalAlpha=1;
    }

    let visible=!window.IntersectionObserver, frame, timer, origin=0, last=0, sweep=-Infinity, ripple=-Infinity;
    const enlarge=$('.portrait-expand'),viewer=make('dialog','portrait-viewer');
    const close=make('button','portrait-close','Закрыть ×');
    viewer.setAttribute('aria-label','Портрет Vollmond');
    const anchor=document.createComment('portrait'),switches=document.createComment('portrait modes');
    close.type='button';
    close.onclick=()=>viewer.close();
    viewer.append(close);
    document.body.append(viewer);
    enlarge.onclick=()=>{
      portrait.replaceWith(anchor);
      modes.replaceWith(switches);
      viewer.append(portrait,modes);
      viewer.showModal();
      sync();
    };
    viewer.addEventListener('click',e=>{
      if(e.target!==viewer)return;
      const box=viewer.getBoundingClientRect();
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)viewer.close();
    });
    viewer.addEventListener('close',()=>{
      anchor.replaceWith(portrait);
      switches.replaceWith(modes);
      enlarge.focus({preventScroll:true});
      sync();
    });
    const active=()=>(visible||viewer.open) && !document.hidden && motionAllowed();
    const wake=()=>{if(!frame) frame=requestAnimationFrame(draw);};
    function draw(now) {
      frame=0;
      if(!active()) return sync();
      if(now-last<32) return wake();
      last=now;
      if(portrait.dataset.mode==='cloud'||reverse){
        const progress=Math.min(1,(now-cloudStart)/1120);
        assemble(ctx,reverse?1-progress:progress);
        if(progress<1)wake();
        else reverse=false;
        return;
      }
      if(portrait.dataset.mode==='ascii'&&(inside||detail)){
        detail=inside?Math.min(1,detail+.32):Math.max(0,detail-.18);
        ctx.drawImage(base,0,0);
        if(detail)focusLetters();
        if(detail!==Number(inside))wake();
        return;
      }
      const t=(now-sweep)/1250, age=(now-ripple)/780;
      ctx.drawImage(base,0,0);
      if(t>=1 && age>=1) return;
      const scan=t*(size+128)-64;
      for(let y=0;y<size;y+=8) {
        const d=(y-scan)/60;
        const pulse=age<1 ? (1-age)*Math.sin((y-origin)/17-age*9)*Math.exp(-Math.abs(y-origin)/110):0;
        const shift=Math.round(pulse*21+(Math.abs(d)<1?Math.sin(d*5)*(1-Math.abs(d))*25:0));
        if(shift) ctx.drawImage(base,0,y,size,8,shift,y,size,8);
      }
      if(t<1 && portrait.dataset.mode==='ascii') {
        ctx.font=ink.font;
        for(let y=Math.floor(scan/16)*16-16;y<=scan+16;y+=16) {
          ctx.fillStyle='#141519';
          ctx.fillRect(0,y,size,16);
          ctx.fillStyle='#fff';
          for(let x=0;x<size;x+=10) {
            ctx.globalAlpha=.25+.75*Math.random();
            ctx.fillText(glyphs[Math.floor(Math.random()*glyphs.length)],x,y+14,10);
          }
          ctx.globalAlpha=1;
        }
      }
      wake();
    }
    function sync(back=false) {
      reverse=back===true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      frame=0;
      sweep=ripple=-Infinity;
      inside=false;detail=0;leave();
      ctx.drawImage(base,0,0);
      if(!active()) return;
      if(reverse){
        cloudStart=performance.now();
        wake();
      }else if(portrait.dataset.mode==='ascii') {
        sweep=performance.now();
        wake();
        timer=setTimeout(()=>{if(!inside)sync()},13000);
      }else if(portrait.dataset.mode==='cloud'){
        cloudStart=performance.now();
        wake();
      }
    }
    function leave() {
      portrait.style.removeProperty('--spot-x');
      portrait.style.removeProperty('--spot-y');
      inside=false;
      if(!detail)return;
      if(active())wake();
      else{detail=0;ctx.drawImage(base,0,0)}
    }
    function select(key) {
      const mode=key.dataset.portraitMode;
      if(mode===portrait.dataset.mode){
        if(mode==='cloud')sync();
        return;
      }
      const back=mode==='ascii'&&portrait.dataset.mode==='cloud';
      portrait.querySelector('.st-dissolve')?.remove();
      if(!canvas.hidden&&active()&&!back&&mode!=='cloud'){
        const veil=make('canvas','st-dissolve');
        veil.width=veil.height=size;
        veil.getContext('2d').drawImage(canvas,0,0);
        veil.setAttribute('aria-hidden','true');
        portrait.append(veil);
        const tween=playEffect(veil,[{opacity:1,filter:'blur(0)'},{opacity:0,filter:'blur(2px)'}],460);
        if(tween)tween.finished.then(()=>veil.remove(),()=>veil.remove());
        else veil.remove();
      }
      compose(mode);
      portrait.dataset.mode=mode;
      for(const button of keys) button.setAttribute('aria-pressed',String(key===button));
      portrait.setAttribute('aria-label','Портрет Vollmond · '+key.textContent+'. Следующий вид');
      portrait.title=mode==='ascii'?'Наведи или удерживай палец для детализации. Нажми для смены вида.':'Следующий вид портрета';
      sync(back);
    }
    whenNear(portrait,200,async()=>{
      image.src=canvas.dataset.src;
      try {
        await Promise.all([image.decode(),document.fonts.ready]);
        compose('ascii',fine.getContext('2d',{willReadFrequently:true}),true);
        compose('ascii',letters.getContext('2d',{willReadFrequently:true}));
        select(keys.find(key=>key.dataset.portraitMode==='original'));
      } catch {
        // При отсутствии картинки или запрете чтения canvas остаётся встроенный SVG.
        return;
      }
      portrait.querySelector('svg').setAttribute('hidden','');
      portrait.disabled=false;
      canvas.hidden=modes.hidden=enlarge.hidden=false;
      keys.forEach(key=>key.addEventListener('click',()=>select(key)));
      let touchStart=0,ignoreTap=false;
      portrait.addEventListener('click',e=>{
        if(e.detail&&ignoreTap){ignoreTap=false;return}
        const index=keys.findIndex(key=>key.dataset.portraitMode===portrait.dataset.mode);
        select(keys[(index+1)%keys.length]);
      });
      function touchPortrait(e){
        if(!e.isPrimary||!visible||document.hidden)return;
        const box=portrait.getBoundingClientRect();
        spotX=(e.clientX-box.left)/box.width*size;
        origin=spotY=(e.clientY-box.top)/box.height*size;
        portrait.style.setProperty('--spot-x',spotX/size*100+'%');
        portrait.style.setProperty('--spot-y',origin/size*100+'%');
        if(portrait.dataset.mode==='ascii'){
          inside=true;sweep=-Infinity;
          if(active())wake();
          else{detail=1;ctx.drawImage(base,0,0);focusLetters()}
          return;
        }
        if(!active())return;
        if(performance.now()-ripple<350) return;
        ripple=performance.now();
        wake();
      }
      portrait.addEventListener('pointerdown',e=>{
        ignoreTap=false;
        if(e.pointerType==='touch'){touchStart=performance.now();touchPortrait(e)}
      });
      portrait.addEventListener('pointermove',touchPortrait);
      portrait.addEventListener('pointerup',e=>{
        if(e.pointerType!=='touch')return;
        ignoreTap=inside&&performance.now()-touchStart>180;
        leave();
      });
      portrait.addEventListener('pointerleave',leave);
      portrait.addEventListener('pointercancel',leave);
      if(window.IntersectionObserver) new IntersectionObserver(([entry])=>{
        visible=entry.isIntersecting;
        sync();
      }).observe(portrait);
      document.addEventListener('visibilitychange',sync);
      reduced.addEventListener('change',sync);
      let paused=root.classList.contains('paused');
      new MutationObserver(()=>{
        if(paused===root.classList.contains('paused')) return;
        paused=!paused;
        sync();
      }).observe(root,{attributes:true,attributeFilter:['class']});
    });
  }

  // Вращаем отдельно разряды счётчика. Настоящее значение всегда остаётся в тексте.
  function rollCounters() {
    if(!motionAllowed()) return;
    $$('.counters dd').forEach((value,i)=>{
      const total=value.textContent;
      let digit=0, last;
      const reels=[...total].map(char=>{
        if(!/\d/.test(char)) return char;
        const reel=make('span','reel'), strip=make('span','digits',char);
        const previous=make('span','previous-digits');
        previous.setAttribute('aria-hidden','true');
        previous.dataset.strip=Array.from({length:4},(_,j)=>(Number(char)+6+j)%10).join('\n');
        strip.prepend(previous);
        reel.append(strip);
        last=playEffect(strip,[{transform:'translateY(400%)'},{transform:'none'}],
          490+digit++*73,i*68,'cubic-bezier(.15,.55,.18,1)');
        return reel;
      });
      value.replaceChildren(...reels);
      const done=()=>value.replaceChildren(total);
      if(last) last.finished.then(done,done);
      else done();
    });
  }

  function statistics(data) {
    if (!data || !data.years?.length) {
      $('.no-data').hidden = false;
      return;
    }
    const {years, languages, files} = data;
    const days = [...years].sort((a,b) => a.year - b.year).flatMap(entry => entry.days);
    const total = countAll(days);
    heroActivity(days, total, Math.min(...years.map(y => y.year)));
    $('#total').textContent = number(total);
    $('#active-days').textContent = number(days.filter(Boolean).length);
    $('#files').textContent = number(sum(languages, 'count'));
    $('#base-files').textContent = number(sum(files, 'count'));
    const info=$('#stats-info'), help=$('#stats-help');
    help.onclick=()=>{
      info.hidden=!info.hidden;
      help.setAttribute('aria-expanded',String(!info.hidden));
    };
    $('#scan-base').textContent=$('#scan-code').textContent=date(data.asOf);
    const latest=Object.keys(data.siteCommits||{}).sort().at(-1);
    const stamp=data.siteCommitAt;
    const timeLabel=latest&&stamp?.startsWith(latest+'T')?' · '+stamp.slice(11,16)+' UTC'+stamp.slice(19).replace(/:00$/,''):'';
    $('#scan-commit').textContent=latest?date(latest)+timeLabel:'Нет данных';
    $('#stat-content').hidden = false;
    whenNear($('.counters'),0,rollCounters);
    window.mountMetrics?.(data);
    const tabs = $$('[data-tab]');
    const line=make('span','selection-line');
    tabs[0].append(line);
    calendar(data);
    window.vmStudio.stats(data);
    tabs.forEach(tab => tab.addEventListener('click', () => {
      const old=tabs.find(t=>t.getAttribute('aria-pressed')==='true');
      if(tab===old) return;
      choose(tabs, tab);
      for (const t of tabs) document.getElementById(t.dataset.tab).hidden = t !== tab;
      const section=document.getElementById(tab.dataset.tab);
      const shift=tabs.indexOf(old)<tabs.indexOf(tab) ? 12 : -12;
      playEffect(section,[{opacity:.55,transform:'translateX('+shift+'px)'},{opacity:1,transform:'none'}],290);
      // Подчёркивание переезжает между вкладками с учётом разной длины надписей.
      tab.append(line);
      if(!motionAllowed()) return;
      const from=old.getBoundingClientRect(), to=tab.getBoundingClientRect();
      playEffect(line,[
        {transform:'translateX('+(from.x-to.x)+'px) scaleX('+from.width/to.width+')'},
        {transform:'none'}
      ],325);
    }));
    languageChart(languages);
    window.vmActivityInsights?.(data);
    fileChart(data);
  }

  function sectionNavigation(){
    const rail=make('nav','page-gauge');
    rail.setAttribute('aria-label','Позиция на странице');
    const points=[$('.hero'),$('#portfolio'),$('#gallery'),$('#stats'),$('#about')];
    const links=points.map(section=>{
      const link=make('a');
      link.href='#'+(section.id||'top');
      link.setAttribute('aria-label',section.id?$('#navigation a[href="#'+section.id+'"]').textContent:'Наверх');
      rail.append(link);
      return link;
    });
    document.body.append(rail);
    let frame=0;
    function render(){
      frame=0;
      const pos=points.map(el=>el.hidden?null:el.getBoundingClientRect().top);
      const h=innerHeight,atEnd=scrollY+h>=document.documentElement.scrollHeight-3;
      const fixed=atEnd?points.length-1:pos.reduce((i,y,k)=>y!==null&&y<h*.4?k:i,0);
      const visible=pos.flatMap((y,i)=>y===null?[]:[i]);
      const active=visible.indexOf(fixed),next=visible[active+1];
      const between=next===undefined?0:Math.min(1,Math.max(0,(h*.4-pos[fixed])/Math.max(1,pos[next]-pos[fixed])));
      rail.hidden=scrollY<Math.min(h*.42,344)&&!rail.contains(document.activeElement);
      rail.style.setProperty('--read',(active+between)/(visible.length-1));
      links.forEach((link,i)=>{
        link.hidden=pos[i]===null;
        if(fixed===i)link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
        if(!i||link.hidden)return;
        const progress=motionAllowed()?Math.min(1,Math.max(0,(h-pos[i])/(h*.58))):1;
        points[i].style.setProperty('--trace',progress.toFixed(3));
      });
    }
    const queue=()=>{if(!frame)frame=requestAnimationFrame(render)};
    for(const event of ['scroll','resize','pageshow'])window.addEventListener(event,queue,{passive:true});
    rail.addEventListener('focusout',queue);
    new MutationObserver(queue).observe(root,{attributes:true,attributeFilter:['class']});
    if(window.ResizeObserver)new ResizeObserver(queue).observe($('main'));
    render();

    const fine=matchMedia('(pointer:fine)');
    for(const key of $$('.action,.project-list button,#next-work,.contacts a')){
      key.addEventListener('pointermove',e=>{
        if(!fine.matches||e.pointerType!=='mouse'||!motionAllowed())return;
        const r=key.getBoundingClientRect();
        key.style.setProperty('--mx',((e.clientX-r.left)/r.width*8-4).toFixed(2)+'px');
        key.style.setProperty('--my',((e.clientY-r.top)/r.height*5-2.5).toFixed(2)+'px');
      },{passive:true});
      key.addEventListener('pointerleave',()=>{
        key.style.removeProperty('--mx'); key.style.removeProperty('--my');
      });
    }
    const footer=$('footer'),logo=$('.brand svg').cloneNode(true);
    logo.classList.add('maker-mark');
    logo.querySelectorAll('path').forEach(path=>path.setAttribute('pathLength','1'));
    const link=footer.querySelector('a');
    link.before(logo);
    whenNear(footer,0,()=>{
      const marks=logo.querySelectorAll('path');
      marks.forEach((path,i)=>playEffect(path,[
        {strokeDasharray:'0 1',fillOpacity:0},
        {strokeDasharray:'1 1',fillOpacity:0,offset:.71},
        {strokeDasharray:'1 1',fillOpacity:1}
      ],840,i*165,'ease-in-out'));
      playEffect(link,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}],590,235);
    });
  }
  atmosphere();
  animatePortrait();
  if(motionAllowed() && (!location.hash || location.hash==='#top')) root.classList.add('opening');
  sectionNavigation();
  millLogo();
  brandWireframe();
  navigation();
  const markProjects=portfolio();
  statistics(window.VOLLMOND_STATS);
  revealDrawing(markProjects);
})();
