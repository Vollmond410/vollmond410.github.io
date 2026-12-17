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
    const spectrum=new Uint8Array(256);
    // Ветер, дождь вдалеке, капли рядом, гул подстанции.
    const levels={
      rain:  [.27, .65, .32, .004],
      fog:   [.56,   0,   0, .012],
      storm: [.61, .83, .51, .005]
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
      } finally { track.loading=false; }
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
        if(mode!=='fog') {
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
    return {start,silence,tune,thunder,readMeter};
  }

  function weatherScene(canvas, thunder) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};
    const image = $('.scene');
    const random = Math.random;
    const lamps = [[465,68],[262,253],[654,233],[699,223],[843,286],[1019,223],[645,444],[1536,345],[1443,579]];
    const towers = [[706,225],[842,289]];
    let fogMix=0, stormMix=0, fromFog=0, fromStorm=0, transition=1;
    let width, height, scale, left, top, drops;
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

    // Капли на нижней кромке поручня: собираются, вытягиваются и срываются.
    function runoff(t) {
      ctx.fillStyle='#bad9ec';
      for(let i=0;i<16;i++) {
        const x=298+((i*137)%595);
        const y=1066-.435*x;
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

    function bridge(t) {
      // Светильник на ферме и сварка на дальнем переходе в координатах фотографии.
      ctx.save();
      ctx.translate(left,top);
      ctx.scale(scale,scale);
      if(running && fogMix<1) runoff(t);
      // Огни вагонетки движутся вдоль дальней эстакады, уходя за опоры.
      const pass=(t+1.6)%18;
      if(running && pass<10 && left+665*scale>0) {
        const x=382+pass*26, y=450+(x-382)*.034;
        const alpha=Math.min(1,pass,10-pass)*(.9-.35*fogMix);
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(.034);
        ctx.fillStyle='#263641';
        ctx.globalAlpha=.66*alpha;
        ctx.fillRect(-28,-7,28,10);
        ctx.globalAlpha=.51*alpha;
        ctx.drawImage(beam,0,-12,85,27);
        stamp(sky,0,0,37,22,.55*alpha);
        stamp(sky,0,0,7,5,alpha);
        stamp(light,-27,-1,12,10,.81*alpha);
        ctx.restore();
      }
      const angle=1.69+.67*Math.sin(t*.53)+.07*Math.sin(t*1.12);
      ctx.save();
      ctx.translate(823,405);
      ctx.rotate(angle);
      ctx.globalAlpha=.68+.22*fogMix;
      ctx.drawImage(beam,0,-59,267,118);
      ctx.restore();
      stamp(sky,823,405,50,45,.54);
      stamp(sky,823,405,10,9,.92);

      // Две короткие дуги за цикл, без мигания всей сцены. Частицы движутся по параболе.
      const phase=t%13;
      const age=phase<6 ? phase-.65 : phase-8.3;
      if (age>=0 && age<2.1) {
        const x=phase<6 ? 873 : 750;
        const y=phase<6 ? 555 : 548;
        const arc=Math.sin(Math.PI*Math.min(1,age/1.26))**2;
        stamp(sky,x,y,96,79,.62*arc);
        stamp(sky,x,y,20,16,arc);
        ctx.lineWidth=1.6;
        ctx.strokeStyle='#ffc180';
        for(let i=0;i<42;i++) {
          const a=age-i*.026;
          if (a<0 || a>.94) continue;
          const vx=57*Math.sin(i*17), vy=-22-33*Math.cos(i*23);
          const px=x+vx*a, py=y+(vy+136*a)*a;
          ctx.globalAlpha=.94*(1-a/.94);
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
    function splashes(t) {
      ctx.save();
      ctx.translate(left,top);
      ctx.scale(scale,scale);
      ctx.strokeStyle='#e2f5ff';
      ctx.lineWidth=1.4;
      ctx.lineCap='round';
      for (let i=0;i<seams.length;i++) {
        const age=(t+i*.491)%(1.12+.05*(i%4));
        if (age>.32) continue;
        const [x,y]=seams[i];
        ctx.globalAlpha=(.56+.25*stormMix)*(1-age/.32)*(1-fogMix);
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

    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(2300000/(width*height)));
      canvas.width = Math.round(width*ratio);
      canvas.height = Math.round(height*ratio);
      ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
      // Сопоставляем координаты на исходной обложке с областью object-fit: cover.
      const [x,y] = getComputedStyle(image).objectPosition.split(' ').map(parseFloat);
      const w = +image.getAttribute('width'), h = +image.getAttribute('height');
      scale = Math.max(width/w,height/h);
      left = (width-w*scale)*x/100;
      top = (height-h*scale)*y/100;
      drops = Array.from({length:Math.min(1100,Math.round(width*height/1520))},()=>
        ({x:random()*width,y:random()*height,size:5+random()**2*24}));
      if (!running && mode) draw(0);
    }

    function draw(dt) {
      if (!width || !height) return;
      elapsed += dt;
      const storm = mode==='storm';
      transition=running?Math.min(1,transition+dt/1.2):1;
      const mix=transition*transition*(3-2*transition);
      fogMix=fromFog+(Number(mode==='fog')-fromFog)*mix;
      stormMix=fromStorm+(Number(storm)-fromStorm)*mix;
      steam=(steam+dt*(.089+.055*stormMix))%1;
      const t = elapsed, gust = Math.sin(.47*t)+.45*Math.sin(1.17*t);
      ctx.clearRect(0,0,width,height);
      bridge(t);

      // Пар от градирен поднимается и сносится ветром в верхних слоях.
      for (const [x,y] of towers) {
        for (let i=0;i<6;i++) {
          const age = (i/6+steam)%1;
          const size = scale*(106+age*195);
          stamp(fog,left+(x+age*(132+14*gust))*scale,top+(y-173*age)*scale,
            size,size*.73,.084*Math.sin(Math.PI*age));
        }
      }
      // Два плана дымки. Даже в портретной ориентации они остаются в кадре.
      for (let i=0;i<8;i++) {
        const pos = (i*.38197+t*(i%2 ? .014 : .023))%1;
        stamp(fog,(pos*1.9-.45)*width,height*(.46+.075*(i%4)+.036*Math.sin(i+t*.3)),
          width*.88,height*(i%2 ? .35 : .23),.064+.226*fogMix-.019*stormMix);
      }
      for (const [i,[x,y]] of lamps.entries()) {
        const pulse = Math.max(0,Math.cos(t*2.15+i*1.7))**5;
        const size = (22+16*pulse)*scale;
        stamp(light,left+x*scale,top+y*scale,size,size,.09+.49*pulse);
      }

      // Одна плавная зарница в облаках, затем запаздывающий раскат.
      if (running && storm) {
        const age = t-glowAt;
        if (age>=0 && age<1.6) {
          const x=left+glowX*scale;
          stamp(sky,x,top+90*scale,width*.96,height*.94,.28*Math.sin(Math.PI*age/1.6)**2);
          const power=Math.sin(Math.PI*Math.min(1,Math.max(0,age-.37)/.76))**4;
          if(power>0) {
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
          thunder();
          scheduleGlow(15+random()*21);
        }
      }
      if (fogMix>=1) return;
      if (running) splashes(t);
      const slope=.17+.17*stormMix+(.036+.043*stormMix)*gust;
      const count=Math.floor(drops.length*(.58+.42*stormMix));
      ctx.globalAlpha = (.21+.08*stormMix)*(1-fogMix);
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
        ctx.moveTo(d.x,d.y);
        ctx.lineTo(d.x+length*slope,d.y-length);
      }
      ctx.stroke();
    }

    function scheduleGlow(delay) {
      glowAt = elapsed+delay;
      rumbleAt = glowAt+2.6+random()*1.7;
      if(mode==='storm' && running) {
        glowX=(width>height*1.35 && random()<.5 ? 616 : 938)+random()*30;
        bolt=lightning();
      }
    }
    function tick(now) {
      frame = requestAnimationFrame(tick);
      const dt = now-last;
      if (dt<(fogMix===1 && mode==='fog'?62:32)) return;
      last = now;
      draw(Math.min(dt,100)/1000);
    }
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    else {
      resize();
      window.addEventListener('resize',resize);
    }
    return (weather,animate)=>{
      if (weather===mode && running===animate) return;
      cancelAnimationFrame(frame);
      fromFog=fogMix;
      fromStorm=stormMix;
      transition=mode && weather!==mode && animate ? 0 : 1;
      mode = weather;
      running = animate;
      scheduleGlow(2+random()*3);
      draw(0);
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
    const options = $$('.weather-options input');
    const media = reduced;
    const key = 'vollmond.atmosphere';
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
    const choice = options.find(input=>input.value===saved?.weather) || options[0];
    let weather = choice.value;
    let manualPause = saved?.paused===true;
    let paused = media.matches || manualPause;
    let visible = !window.IntersectionObserver, away = false;
    let ambience, enabled = false, playing = false, attempt = 0, noteTimer;
    volume.value = Number.isInteger(saved?.volume) ? saved.volume : 35;
    const scene = weatherScene(canvas,()=>ambience?.thunder());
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
        localStorage.setItem(key,JSON.stringify({weather,volume:+volume.value,paused:manualPause}));
      } catch {}
    }
    function describe(button,text) {
      button.title = text;
      button.setAttribute('aria-label',text);
    }
    function openPanel(open) {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded',String(open));
    }
    function refresh() {
      const active = visible && !away && !document.hidden && !work.open;
      if (!active) openPanel(false);
      root.classList.toggle('paused',paused);
      if (!motionAllowed()) {
        root.classList.remove('opening');
        for(const effect of effects.values()) effect.cancel();
      }
      describe(motion,paused?'Включить анимацию':'Остановить анимацию');
      scene(weather,active && !paused);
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
    function select(input) {
      input.checked = true;
      hero.dataset.weather = weather = input.value;
      const label = input.nextElementSibling.textContent;
      toggle.querySelector('span').textContent = label;
      toggle.setAttribute('aria-label','Погода и громкость. Сейчас '+label.toLowerCase());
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
      manualPause = paused = !paused;
      save();
      refresh();
    });
    media.addEventListener('change',()=>{
      paused = media.matches || manualPause;
      refresh();
    });
    select(choice);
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
    window.addEventListener('pagehide',()=>{ away = true; refresh(); });
    window.addEventListener('pageshow',()=>{ away = false; refresh(); });
  }

  // Полутоновая гравюра в координатах исходной сцены. Сам снимок не меняется.
  // Обрабатываем полосами только один раз, при перетаскивании меняется CSS-отсечение.
  async function engrave(canvas, image) {
    const ctx = canvas.getContext('2d',{alpha:false});
    const {width:w, height:h} = canvas;
    await image.decode();
    ctx.drawImage(image,0,0,w,h);
    const pixels = ctx.getImageData(0,0,w,h), ink = pixels.data;
    const luminance = new Uint8Array(w*h);
    for (let i=0;i<luminance.length;i++) luminance[i]=ink[4*i+1];
    const next = ()=>new Promise(resolve=>requestAnimationFrame(resolve));
    let start = performance.now();
    for (let y=0;y<h;y++) {
      if (!(y%32) && performance.now()-start>7) {
        await next();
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
    ctx.putImageData(pixels,0,0);
    // Деления и линии построения остаются совмещены с фоном при любом object-fit.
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
      new MutationObserver(()=>{
        ctx.putImageData(base,0,0);
        highlight();
      }).observe(root,{attributes:true,attributeFilter:['style']});
    }
    highlight();
  }

  function revealDrawing() {
    const hero=$('.hero'), image=$('.scene'), grip=$('.split-grip');
    const start=78;
    let value=start, drag=null;
    function set(valueIn, animate=false) {
      value=Math.max(0,Math.min(100,Math.round(valueIn)));
      hero.classList.toggle('switch-view',animate && !root.classList.contains('paused'));
      hero.style.setProperty('--split',value+'%');
      if (value===100 || !value) hero.dataset.view=value?'photo':'draft';
      else delete hero.dataset.view;
      grip.setAttribute('aria-valuenow',value);
      grip.setAttribute('aria-valuetext',!value?'Чертёж':value===100?'Фото':'Фото '+value+'%, чертёж '+(100-value)+'%');
    }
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
    whenNear(hero,0,async()=>{
      try {
        await engrave($('.engraving'),image);
      } catch {
        // Некоторые локальные просмотрщики блокируют чтение пикселей с диска.
        return;
      }
      set(start);
      $('.drawing').hidden=false;
      grip.hidden=false;
      playEffect($('.engraving'),[{clipPath:'inset(0 '+(100-start)+'% 0 0)'},{clipPath:'inset(0)'}],640,0,'ease-out');
      playEffect(grip,[{opacity:0,scale:.82},{opacity:1,scale:1}],330);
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

  function projectSketches(role) {
    const cover=role.querySelector('.role-cover');
    const cards=[...role.querySelectorAll('[data-work]')];
    const label=cover.querySelector('.sketch-label');
    const picture=cover.querySelector('.sketch use');
    cover.append($('#draft-controls').content.cloneNode(true));
    const counter=cover.querySelector('.sketch-count');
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
    let pinned=0, shown=0;
    function show(index) {
      if (shown===index) return;
      const sign=index<shown ? -1 : 1;
      shown=index;
      playEffect(counter,[{transform:'translateY('+sign*9+'px)',opacity:.25},{transform:'none',opacity:1}],220);
      const card=cards[index-1];
      if (card) {
        picture.setAttribute('href','#draft-'+card.dataset.work);
        playEffect(sweep,[
          {transform:'translateX('+(-sign*155)+'%)',opacity:0},
          {opacity:.85,offset:.21},{opacity:.6,offset:.74},
          {transform:'translateX('+(sign*155)+'%)',opacity:0}
        ],780,0,'ease-in-out');
        // Линии эскиза наследуют длину штриха. Оси со своим пунктиром остаются на месте.
        playEffect(picture,[
          {strokeDasharray:'4 1400', stroke:'currentColor', opacity:.65},
          {strokeDasharray:'68 1400', opacity:1, offset:.36},
          {strokeDasharray:'280 1400', offset:.69},
          {strokeDasharray:'1400 0'}
        ],680,cover.classList.contains('show-sketch')?0:80,'linear');
      } else effects.get(picture)?.cancel();
      cover.classList.toggle('show-sketch',!!card);
      label.textContent=card?card.querySelector('strong').textContent:'';
      counter.textContent=card?index+' / '+cards.length:'Эскизы';
      for (const item of cards) item.classList.toggle('preview',item===card);
    }
    function step(direction) {
      pinned=(pinned+direction+cards.length+1)%(cards.length+1);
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
        if(e.pointerType==='mouse') show(i+1);
      });
      card.addEventListener('focus',()=>{
        if (card.matches(':focus-visible')) show(i+1);
      });
      card.addEventListener('blur',()=>show(pinned));
    });
    role.querySelector('.project-list').addEventListener('pointerleave',()=>{
      const focus=cards.findIndex(card=>card.matches(':focus-visible'));
      show(focus>=0?focus+1:pinned);
    });
  }

  function portfolio() {
    $$('.role').forEach(projectSketches);
    whenNear($('#portfolio .wrap'), 70, ()=>$('#portfolio').classList.add('with-art'));
    const dialog = $('#work');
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
    function load(name) {
      if(cache.has(name)) return cache.get(name);
      const url=urls.get(name);
      if(!url) throw new Error('В списке ресурсов нет '+name);
      const css=name.endsWith('.css');
      const tag=document.createElement(css?'link':'script');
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
    const modules=new Map();
    function register(ids, assets, mount) {
      const files=assets.split(' ');
      for(const id of ids.split(' ')) modules.set(id,{files,mount});
    }
    register('analysis compare milling edm guide','kontur.css kontur.js','mountKontur');
    register('cnc feed','demos.css engineering.css engineering.js','mountEngineeringDemo');
    register('cad world ui','demos.css demos.js','mountWorkDemo');
    register('sprocket','exhibits.css three.min.js exhibits.js','mountExhibit');
    register('gallery cam docs','exhibits.css exhibits.js','mountExhibit');
    register('pda shells','devices.css three.min.js devices.js','mountDevice');
    register('cassette','cassette.css three.min.js deck.js deck-model.js cassette.js','mountCassette');
    register('depth','airfield.css three.min.js hangar.js mechanic.js airfield.js','mountAirfield');
    register('shelter','demos.css shelter.js','mountShelterDemo');
    register('restoration','demos.css restoration.css restoration.js','mountRestorationDemo');
    // После находки в амбаре можно перейти к восстановлению, не меняя вкладку.
    register('barn','demos.css restoration.css ash.css restoration.js ash.js','mountAsh');
    register('race gather camp brush hideouts','ash.css ash.js','mountAsh');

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

    let current, cleanup, generation=0;
    async function showDemo(id) {
      const ticket=++generation;
      const active=()=>ticket===generation && dialog.open;
      const state=make('div','demo-state','Загружаю пример…');
      state.setAttribute('role','status');
      demo.setAttribute('aria-busy','true');
      demo.replaceChildren(state);
      try {
        const {files,mount}=modules.get(id);
        if(template) await Promise.all(files.map(load));
        if(!active()) return;
        demo.replaceChildren();
        cleanup=window[mount](demo,id==='feed'?'kontur':id,mediaTail);
        playEffect(demo,[{opacity:.42},{opacity:1}],265);
      } catch(error) {
        if(!active()) return;
        console.error(error);
        const retry=make('button','','Повторить');
        retry.type='button';
        retry.onclick=()=>showDemo(id);
        state.replaceChildren('Не удалось открыть пример.',retry);
        demo.replaceChildren(state);
      } finally {
        if(active()) demo.removeAttribute('aria-busy');
      }
    }
    function linkToExample(id) {
      const hash='#demo-'+id;
      if(location.hash===hash) return;
      // One history entry for the whole gallery, including changes of tab.
      try {
        if(dialog.open) history.replaceState(history.state,'',hash);
        else history.pushState({gallery:true},'',hash);
      } catch {
        // Some offline viewers do not support history updates.
      }
    }
    function teardown() {
      generation++;
      effects.get(demo)?.cancel();
      effects.get($('.work-copy'))?.cancel();
      demo.removeAttribute('aria-busy');
      if(typeof cleanup==='function') cleanup();
      cleanup=null;
      demo.replaceChildren();
    }
    function open(id, focusTab=false) {
      const item=byId.get(id);
      if(!item) return;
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
      const group=work[item.group];
      if(current?.group!==item.group) {
        modes.replaceChildren();
        modes.hidden=group.length<2;
        for (const [key,label] of group) {
          const button=make('button','',label);
          button.type='button';
          button.dataset.mode=key;
          button.onclick=()=>open(key,true);
          modes.append(button);
        }
      }
      const step=dialog.open && n<seq.indexOf(current) ? -1 : 1;
      playEffect($('#work-number'),[
        {transform:'translateY('+step*12+'px)',opacity:.25},{transform:'none',opacity:1}
      ],260);
      current=item;
      const active=modes.querySelector('[data-mode="'+id+'"]');
      choose([...modes.children],active);
      if(!dialog.open) dialog.showModal();
      playEffect($('.work-copy'),[{opacity:.4,transform:'translateX('+step*15+'px)'},{opacity:1,transform:'none'}],300);
      (focusTab ? active : $('#close-work')).focus({preventScroll:true});
      dialog.scrollTop=0;
      showDemo(id);
    }
    function cycle(dir) {
      const seq=sections.get(current.section);
      open(seq[(seq.indexOf(current)+dir+seq.length)%seq.length].id);
    }
    for(const card of cards) card.onclick=()=>open(work[card.dataset.work][0][0]);
    $('#prev-work').onclick=()=>cycle(-1);
    $('#next-work').onclick=()=>cycle(1);
    $('#close-work').onclick=()=>dialog.close();
    dialog.addEventListener('click',e=>{
      if(e.target!==dialog)return;
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    });
    dialog.addEventListener('close',()=>{
      if(dialog.open)return;
      teardown();
      if(!location.hash.startsWith('#demo-'))return;
      if(history.state?.gallery) history.back();
      else location.hash='portfolio';
    });
    function linkedExample() {
      const id=location.hash === '#demo-paper' ? 'docs' : location.hash.slice(6);
      if(location.hash.startsWith('#demo-') && byId.has(id)) open(id);
      else if(dialog.open) dialog.close();
    }
    window.addEventListener('hashchange',linkedExample);
    // При входе по прямой ссылке надписи на 3D-текстурах рисуются один раз.
    const startHash=location.hash;
    if(startHash.startsWith('#demo-') && document.fonts && !document.fonts.check('16px Terminus')) {
      const ready=()=>{if(location.hash===startHash && !dialog.open) linkedExample();};
      document.fonts.load('16px Terminus').then(ready,ready);
    } else linkedExample();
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

  function yearRow({year, days:values}, reserve) {
    const total = countAll(values);
    const row = make('div', 'cal-row');
    const heading = make('div', 'cal-year');
    heading.append(make('strong', '', year), make('span', '', number(total)));
    const pane = make('div');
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
      cell.title = date(day) + ' · ' + commits(value);
      cell.setAttribute('aria-label', cell.title);
      grid.append(cell);
    }
    return row;
  }

  function calendar({years, asOf}) {
    const grid = $('#calendar');
    const output = $('#day-focus');
    const picker = $('#pick-date');
    const group = $('#years');
    const filters = [null, ...years].map(entry => {
      const button = make('button', '', entry ? entry.year : 'Все');
      button.type = 'button';
      group.append(button);
      button.addEventListener('click', () => {
        choose(filters, button);
        render(entry ? [entry] : years);
      });
      return button;
    });
    let pending=true;
    function render(entries, reserve=false) {
      pending=reserve;
      const all = entries.flatMap(entry => entry.days);
      const active = all.filter(Boolean).length;
      const days = {one:'активный день', few:'активных дня', many:'активных дней'};
      $('#period').textContent = commits(countAll(all)) + ' · ' + number(active) + ' ' + days[plural.select(active)];
      grid.replaceChildren(...entries.map(entry=>yearRow(entry,reserve)));
      picker.min = Math.min(...entries.map(y => y.year)) + '-01-01';
      const last = Math.max(...entries.map(y => y.year)) + '-12-31';
      picker.max = last < asOf ? last : asOf;
      const stamp = picker.value && picker.validity.valid ? picker.value : picker.max;
      if(reserve) {
        picker.value=stamp;
        output.textContent=date(stamp);
      } else select(grid.querySelector('[data-date="' + stamp + '"]'));
      $('#snapshot').textContent = date(picker.min) + ' — ' + date(picker.max) +
        '. Под «Коммитами» здесь собрана вся активность из календаря профиля GitHub. Выбери день, чтобы увидеть точное число.';
    }
    function select(cell) {
      const tabStop = cell.parentElement.querySelector('[tabindex="0"]');
      if (tabStop) tabStop.tabIndex = -1;
      cell.tabIndex = 0;
      const prev = grid.querySelector('.chosen');
      if (prev) prev.classList.remove('chosen');
      cell.classList.add('chosen');
      picker.value = cell.dataset.date;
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
    grid.addEventListener('focusin', e => { if (e.target.matches('button')) select(e.target); });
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
  }

  function bars(target, values, unit) {
    const total = sum(values, 'count');
    const percent = new Intl.NumberFormat('ru-RU', {style:'percent', maximumFractionDigits:1});
    const rows = values.map(({name, count}) => {
      const fraction = total ? count / total : 0;
      const share = percent.format(fraction);
      const text = unit === 'share' ? share : number(count);
      const row = make('div', 'bar');
      const track = make('div', 'bar-track');
      const fill = make('i');
      fill.style.setProperty('--value', (100 * fraction) + '%');
      track.append(fill);
      row.append(make('span', '', name), track, make('b', '', text));
      return row;
    });
    target.replaceChildren(...rows);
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
    const portrait=$('.portrait');
    const sweep=make('span','portrait-scan');
    sweep.setAttribute('aria-hidden','true');
    portrait.append(sweep);
    function scan(first) {
      if (!motionAllowed() || sweep.getAnimations?.().length) return;
      // В круге помещается 31 строка ASCII. При наведении подсвечиваем их без затемнения.
      sweep.classList.toggle('develop',first);
      playEffect(sweep,[
        {transform:'translateY(0)',opacity:first ? .92 : 0},
        {opacity:1,offset:.12},
        {opacity:1,offset:.84},
        {transform:'translateY(100%)',opacity:0}
      ],first?970:680,0,'steps(31,end)');
    }
    whenNear(portrait,0,()=>scan(true));
    portrait.addEventListener('pointerenter',e=>{ if(e.pointerType==='mouse') scan(false); });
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
    $('#stat-content').hidden = false;
    whenNear($('.counters'),0,rollCounters);
    const tabs = $$('[data-tab]');
    const units = $$('[data-unit]');
    const line=make('span','selection-line');
    tabs[0].append(line);
    calendar(data);
    whenNear($('#calendar'),0,()=>$('#calendar').classList.add('in-view'));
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
    units.forEach(button => button.addEventListener('click', () => {
      choose(units, button);
      bars($('#language-bars'), languages, button.dataset.unit);
    }));
    bars($('#language-bars'), languages, 'count');
    fileChart(data);
  }

  atmosphere();
  animatePortrait();
  if(motionAllowed() && (!location.hash || location.hash==='#top')) root.classList.add('opening');
  millLogo();
  navigation();
  portfolio();
  statistics(window.VOLLMOND_STATS);
  revealDrawing();
})();
