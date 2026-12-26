(() => {
  'use strict';
  let serial = 0;
  const accent = 'var(--accent)', edge = '#dfdbe0', ink = '#121216', muted = '#726d75';
  const path = (d, fill = 'none', stroke = edge, width = 1.25) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>`;
  const oval = (cx, cy, rx, ry, fill = ink, stroke = edge) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="1.25"/>`;
  const repeat = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join('');
  const gradient = (id, vertical) =>
    `<linearGradient id="${id}" x2="${vertical?0:1}" y2="${vertical?1:0}">
      <stop stop-color="#29282d"/><stop offset=".13" stop-color="#7e7b80"/>
      <stop offset=".28" stop-color="#bbbabe"/><stop offset=".48" stop-color="#5a585d"/>
      <stop offset=".78" stop-color="#232327"/><stop offset="1" stop-color="#414147"/>
    </linearGradient>`;

  // Вид фрезы с торца. Одна дуга шкалы и одна режущая кромка на зуб.
  function cutter(z, hundredths) {
    const point = (r, a) => {
      const t = Math.PI * 2 * a / z;
      return [r*Math.sin(t), -r*Math.cos(t)].map(v=>v.toFixed(2)).join(' ');
    };
    return `<g transform="translate(120 120)">
      ${repeat(60, i => `<path transform="rotate(${i * 6})" d="M0 -111v${i%5 ? 4:8}" stroke="${i%5?muted:edge}"/>`)}
      ${oval(0,0,96,96,'#141416','#474246')}
      <circle r="96" fill="none" stroke="${accent}" stroke-width="5" pathLength="100"
        stroke-dasharray="${z * hundredths / .8} 100" transform="rotate(-90)"/>
      <g class="eng-rotor">${repeat(z, i => `<g transform="rotate(${i * 360 / z})">
        ${path('M0 -82Q'+point(77,.4)+' '+point(49,.82)+'L0 0Z','#37363b',edge)}
        ${path('M0 -82Q'+point(75,.26)+' '+point(35,.49)+'L0 -47Z','#85828a',ink)}
        ${path('M0 -82L0 -39','none',accent,3)}
        ${path('M0 -81l-6 10v12l6 -3Z',accent,accent)}
      </g>`)}
      ${oval(0,0,37,37,'#1d1c20')}
      ${oval(0,0,29,29,'#49464d',muted)}
      ${oval(0,0,19,19,ink)}
      ${path('M-28 0H28M0 -28V28','none',accent,1)}
      </g>
    </g>`;
  }

  function kontur(board, uid, state) {
    const config=state.feed??={rpm:3000,z:3,fz:0.04};
    board.innerHTML = `<div class="eng-stage">
      <svg viewBox="0 0 240 240" aria-hidden="true"></svg>
      <div class="eng-result">
        <small>Минутная подача</small>
        <div role="status" aria-atomic="true"><strong></strong> <b>мм/мин</b></div>
        <div class="eng-formula">Vf = fz × z × n</div>
        <b data-substitution></b>
        <small data-per-turn></small>
      </div>
    </div>
    <div class="eng-rpm"></div>
    <div class="wd-controls eng-feed">
      <label for="${uid}-z"><span>Число зубьев</span><output for="${uid}-z"></output>
        <input id="${uid}-z" type="range" min="2" max="8" value="${config.z}" aria-label="Число зубьев"></label>
      <label for="${uid}-fz"><span>Подача на зуб</span><output for="${uid}-fz"></output>
        <input id="${uid}-fz" type="range" min="0.01" max="0.10" step="0.01" value="${config.fz}" aria-label="Подача на зуб"></label>
    </div>`;
    const [teeth, feed] = board.querySelectorAll('input');
    const [zOut, feedOut] = board.querySelectorAll('output');
    const graphic=board.querySelector('svg');
    const redraw = () => {
      const z = config.z = teeth.valueAsNumber, n = config.rpm;
      config.fz=feed.valueAsNumber;
      const hundredths = Math.round(feed.valueAsNumber * 100);
      const fz = (hundredths / 100).toFixed(2).replace('.', ',');
      zOut.value = String(z);
      feedOut.value = fz + ' мм/зуб';
      feed.setAttribute('aria-valuetext',feedOut.value);
      if(graphic.dataset.z!==String(z)){
        graphic.innerHTML=cutter(z,hundredths);
        graphic.dataset.z=String(z);
      }
      graphic.querySelector('circle').setAttribute('stroke-dasharray',z*hundredths/.8+' 100');
      // Замедленное вращение. Обновляем скорость без скачка текущего угла.
      const rotor=graphic.querySelector('.eng-rotor');
      const motion=rotor.getAnimations()[0];
      if(motion)motion.updatePlaybackRate(n/3000);
      else rotor.style.animationDuration=18000/n+'s';
      board.querySelector('[data-substitution]').textContent = fz + ' × ' + z + ' × ' + n;
      board.querySelector('[data-per-turn]').textContent = (z*hundredths/100).toFixed(2).replace('.',',')+' мм/об';
      board.querySelector('strong').textContent = (n*z*hundredths/100).toLocaleString('ru-RU',{maximumFractionDigits:2});
    };
    board.querySelector('.eng-feed').addEventListener('input', redraw);
    window.mountRpm(board.querySelector('.eng-rpm'),{label:'Обороты шпинделя',value:config.rpm},value=>{
      config.rpm=value;
      redraw();
    });
    redraw();
  }
  // Серые поверхности относятся к детали, розовые линии выделяют зону обработки.
  function turning(metal) {
    const shaft = (x, x2, r) =>
      path(`M${x} ${139-r}H${x2}V${139+r}H${x}Z`,metal,'none') +
      path(`M${x} ${139-r}H${x2}M${x} ${139+r}H${x2}`) +
      oval(x2,139,r*.24,r,'#29282d') +
      oval(x2,139,r*.21,r*.92,'none',muted);
    return shaft(34,109,108) + oval(34,139,14,108,metal) +
      oval(109,139,21,89,'none',muted) + oval(109,139,19,80,'none',muted) +
      repeat(13,i=>path(`M${43+i*4} 45v10`,'none',ink,1)) +
      path('M105 41H155L167 54V109H124L105 95Z','#56565d') +
      path('M105 41H155L167 54H118Z','#b3b0b6') +
      shaft(123,209,71) + shaft(209,293,51) + shaft(293,401,36) +
      oval(401,139,4,16) +
      repeat(4,i=>path(`M${349+i*8} 103q-13 36 0 72`,'none',ink,1)) +
      path('M121 190H178V226H121Z','#48484d') +
      path('M121 190L110 177H161L178 190Z','#b4b1b8') +
      path('M121 190L110 177V214L121 226Z','#343437') +
      path('M90 123H164V167H90Z','#4a494f') +
      path('M90 123L101 110H177L164 123Z','#b8b5bc') +
      path('M164 123L177 110V154L164 167Z','#232226') +
      repeat(4,i=>path(`M${98+i*8} 123v44`,'none',ink,1)) +
      '<path stroke="#e8e4ed" stroke-dasharray="14 5 2 5" d="M75 139H469"/>' +
      path('M318 79C357 68 358 198 317 196','none',accent,2.4) +
      path('M317 196L330 188L328 201Z',accent,accent) +
      path('M308 188L334 191L395 276H332L296 211Z','#413e45') +
      path('M309 204L350 276H332L296 211Z','#252328') +
      path('M295 175L338 194L306 216Z','color-mix(in srgb, var(--accent) 57%, #17191f)',accent,2) +
      oval(312,195,5,5,ink,accent) + oval(295,175,3,3,accent,accent) +
      path('M263 218H205M213 212L205 218L213 224','none',accent,2);
  }

  function milling(metal) {
    return path('M51 159L217 89L459 169L294 243Z','#77747b') +
      path('M51 159L294 243V281L51 197Z','#38363d') +
      path('M294 243L459 169V206L294 281Z','#201f24') +
      path('M51 164L294 248L459 174','none','#aaaaaf') +
      repeat(3,i=>path(`M65 ${172+i*7}l216 75`,'none',muted,.8)) +
      repeat(3,i=>path(`M303 ${253+i*7}l145 -66`,'none',muted,.8)) +
      [[114,157],[217,112],[299,219],[399,170]].map(([x,y])=>
        oval(x,y,15,7,ink) + oval(x,y+1,11,4,'#39373e',muted)).join('') +
      path('M173 162C137 148 169 132 208 145L315 181C355 194 316 211 280 199Z','#29282d') +
      path('M164 156Q180 149 206 157L309 192L322 197Q310 206 280 199L173 162Z','#514f58','none') +
      path('M184 151L302 191','none',accent,2.5) +
      path('M210 37H310V66L292 90H228L210 66Z',metal) +
      oval(260,37,50,13,'#49474c') +
      oval(260,37,35,8,'#2d2b31',muted) +
      path('M210 62Q260 88 310 62M210 56Q260 82 310 56','none',ink,2) +
      oval(260,89,32,8,'#29272a') +
      path('M237 89Q260 97 283 89V175Q260 187 237 175Z',metal) +
      repeat(3,i=>path(`M237 ${110+i*22}Q256 ${127+i*22} 283 ${115+i*22}v10Q248 ${136+i*22} 237 ${116+i*22}Z`,ink,muted,1)) +
      path('M237 175Q260 187 283 175','none',accent,3) +
      path('M308 98C354 119 189 132 203 102Q205 96 220 96M212 90L220 96L211 102','none',accent,2) +
      path('M306 142L357 159M350 149L357 159L345 163','none',accent,2);
  }

  function wire(metal) {
    const guide = path('M-25 0H25V27L12 42H-12L-25 27Z',metal) +
      oval(0,0,25,6,'#53525a') + oval(0,0,10,3) +
      path('M-25 21Q0 33 25 21M-25 26Q0 38 25 26','none',ink,2) +
      oval(0,42,12,4,'#232227');
    const outline='M289 152L313 141L294 132L264 144L214 126L175 143L218 159L202 169L223 177L246 166Z';
    return '<g transform="translate(289 303) scale(1 -1)">'+guide+'</g>' +
      path('M56 145L224 83L457 158L289 225Z','#64626a') +
      path('M56 145L289 225V251L56 171Z','#39363d') +
      path('M289 225L457 158V185L289 251Z','#252429') +
      path('M56 150L289 230L457 163','none',muted) +
      [[117,145],[221,104],[289,201],[401,160]].map(([x,y])=>
        oval(x,y,13,6,ink) + oval(x,y+1,9,3,'#36343a',muted)).join('') +
      path(outline,ink,accent,2.5) +
      path('M175 143L214 126L264 144L294 132L313 141L289 152L246 166L202 169L218 159Z','#24232a',muted,1) +
      path('M214 126V147M264 144V160M294 132V149','none',muted) +
      path('M197 151L214 144L260 161L246 166L223 177L202 169L218 159Z',ink,ink) +
      path(outline,'none',accent,2) +
      '<g transform="translate(289 22)">'+guide+'</g>' +
      '<path d="M289 154V251" stroke="var(--accent-light)" stroke-width="1.8" stroke-dasharray="4 5"/>' +
      path('M289 1V22M289 64V152M289 251V261','none','#fff6ed',2) +
      repeat(11,i=>`<path d="M289 143v-${i%2?7:13}" stroke="${i%2?edge:accent}" stroke-width="1.8" transform="rotate(${i*360/11} 289 152)"/>`) +
      oval(289,152,5,5,'#fff6ed',accent);
  }

  function cnc(board, uid) {
    const modes = [
      ['Токарная', 'Заготовка вращается, резец формирует ступени вала.', turning],
      ['Фрезерная', 'Вращающаяся фреза выбирает паз в плите.', milling],
      ['Электроэрозия', 'Разряды между проволокой и деталью вырезают внутренний контур.', wire],
    ];
    board.innerHTML = `<svg viewBox="0 0 512 300" role="img">
      <defs>
        ${gradient(uid+'-h', true)}${gradient(uid+'-v', false)}
        <pattern id="${uid}-grid" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M32 0H0V32" stroke="#313036" fill="none"/>
          <path d="M14 16h4M16 14v4" stroke="#414144"/>
        </pattern>
      </defs>
      <rect width="512" height="300" fill="url(#${uid}-grid)"/>
      <g data-layer></g></svg>
      <div class="eng-caption" role="status"></div>
      <div class="wd-controls eng-modes" role="group" aria-label="Вид обработки">
        ${modes.map(([title])=>`<button type="button">${title}</button>`).join('')}
      </div>`;
    const buttons = board.querySelectorAll('button');
    function show(i) {
      const [title, caption, draw] = modes[i];
      buttons.forEach((button,j) => button.setAttribute('aria-pressed',j===i));
      board.querySelector('[data-layer]').innerHTML = draw('url(#'+uid+(i ? '-v':'-h')+')');
      board.querySelector('svg').setAttribute('aria-label',title + '. ' + caption);
      board.querySelector('.eng-caption').textContent = caption;
    }
    buttons.forEach((button,i) => button.addEventListener('click',()=>show(i)));
    show(0);
  }

  window.mountEngineeringDemo = (container, id, state={}) => {
    const render = id === 'kontur' ? kontur : id === 'cnc' ? cnc : null;
    if (!render) return;
    const board = document.createElement('div');
    board.className = 'wd-board';
    container.replaceChildren(board);
    render(board, 'eng-'+(++serial),state);
  };
})();
