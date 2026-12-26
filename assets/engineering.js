(() => {
  'use strict';
  let serial = 0;
  const accent = 'var(--accent)', edge = '#dfdbe0', ink = '#121216', muted = '#726d75';
  const path = (d, fill = 'none', stroke = edge, width = 1.25) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>`;
  const oval = (cx, cy, rx, ry, fill = ink, stroke = edge) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="1.25"/>`;
  const repeat = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join('');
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
  window.mountEngineeringDemo = (container, id, state={}) => {
    if (id !== 'kontur') return;

    const board = document.createElement('div');
    board.className = 'wd-board';
    container.replaceChildren(board);
    kontur(board, 'eng-'+(++serial),state);
  };
})();
