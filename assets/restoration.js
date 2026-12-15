(() => {
  'use strict';
  let serial = 0;
  const stages = [
    ['Находка', 'Ржавый пикап в высокой траве. Стекло разбито, кузов покрыт пятнами ржавчины.'],
    ['Ремонт', 'Пикап в мастерской. Капот поднят, переднее колесо снято, кузов зачищен.'],
    ['Готово', 'Восстановленный пикап на дороге. На красном кузове светлая полоса, фары включены.']
  ];
  const repeat = (n, fn) => Array.from({length: n}, (_, i) => fn(i)).join('');
  const gradient = (id, colors) => `<linearGradient id="${id}" x2="0" y2="1">${colors.map((c,i) =>
    `<stop offset="${i / (colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;

  // Контуры кузова служат одновременно маской для краски и коррозии.
  const body = 'M57 142H220V201H175L171 183Q162 158 134 158Q103 158 96 186L93 201H67L57 176Z ' +
    'M224 201V108Q224 95 235 95H286Q294 95 300 102L335 140L449 146L455 158V190L446 201H425L420 183Q412 158 384 158Q351 158 345 189L343 201Z';

  function wheel(x, uid, bare, worn) {
    const rim = worn ? '#58443d' : 'url(#' + uid + 'chrome)';
    return `<g transform="translate(${x} 199)">
      ${bare ? '' : `<circle r="36" fill="#121216" stroke="#525054" stroke-width="2"/>
        <circle r="34" fill="none" stroke="#353438" stroke-width="4" stroke-dasharray="4 2"/>
        <circle r="29" fill="none" stroke="#464549"/>
        <circle r="23" fill="${rim}" stroke="#08080a" stroke-width="2"/>
        <circle r="18" fill="#272529" stroke="#16161a" stroke-width="2"/>
        ${repeat(10, i=>`<path transform="rotate(${i*36})" d="M-3 -17L-2 -10H2L3 -17Z" fill="${rim}"/>`)}`}
      <circle r="${bare ? 16 : 12}" fill="${rim}" stroke="#18181a" stroke-width="1.5"/>
      <circle r="7" fill="${bare ? '#4a4240' : rim}" stroke="#19181a"/>
      ${repeat(6, i=>`<circle cy="-9" transform="rotate(${i*60})" r="1.5" fill="#17171a"/>`)}
    </g>`;
  }

  function forest(random) {
    return `<path d="M0 81L37 92L55 91L109 118L144 113L179 124L212 122L241 129L305 98L339 101L384 82L417 95L462 84L512 66V200H0Z" fill="#313338"/>
      <g fill="#202226">${repeat(43, i=>{
        const x=i*12+Math.round(random()*8), y=Math.round(28+46*Math.sin(i/15)+random()*63);
        return `<path transform="translate(${x} ${y})" d="M0 0L-8 29L-3 27L-14 54L-6 50L-20 87L-9 82L-24 112H24L9 82L20 87L6 50L14 54L3 27L8 29Z"/>`;
      })}</g>
      <g fill="none" stroke="#101114">
        <path d="M65 220L81 35M61 49L100 53M67 61L94 63M428 201L424 73M413 80H436" stroke-width="4"/>
        <path d="M-6 62Q21 61 63 48Q259 124 418 80L517 62M98 52Q246 138 435 80L517 72"/>
      </g>`;
  }

  function workshop() {
    return `<path d="M0 0H512V220H0Z" fill="#29292c"/>
      <g stroke="#19191c" stroke-width="2">${repeat(17, i=>`<path d="M0 ${i*13}h512"/>`)}</g>
      <path d="M38 0V220M473 0V220M206 0V220" stroke="#141418" stroke-width="17"/>
      <path d="M0 7H512M0 16H512" stroke="#121216" stroke-width="6"/>
      <path d="M97 32H192L264 237H19ZM318 32H415L501 237H230Z" fill="#ffeacb" opacity=".09"/>
      <path d="M97 32H192M318 32H415" stroke="#e8e5db" stroke-width="4"/>
      <path d="M83 29H205M304 29H428" stroke="#111115" stroke-width="6"/>`;
  }

  function reeds(random) {
    return `<g stroke-width="1.6" fill="none">${repeat(180, i=>{
      const x=Math.floor(random()*512), y=Math.round(237 + random()*36);
      const h=Math.round(10 + random() * (x<110 || x>410 ? 83 : 32));
      return `<path d="M${x} ${y}q0 -${h/2} ${Math.round(random()*42-21)} -${h}" stroke="${['#61514a','#433936','#19181a','#2e2a2a'][i%4]}"/>`;
    })}</g>`;
  }

  function scene(index, uid) {
    const found = index === 0, repair = index === 1, done = index === 2;
    let seed = 41;
    const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    const colors = [
      ['#b2a292','#70645a','#928075','#5b4840','#332a29'],
      ['#d3d0c8','#73767d','#96979c','#666a71','#393941'],
      ['#f28a85','#a83949','#d15965','#942839','#591e2a']
    ][index];
    const chrome = found ? '#78665b' : 'url(#'+uid+'chrome)';
    return `<defs>
      ${gradient(uid+'sky',['#0b0c0f','#63676c','#24262a'])}
      ${gradient(uid+'chrome',['#fcfcf6','#8b8d92','#37373b','#d4d7da'])}
      ${gradient(uid+'glass',['#5d6a71','#30363d','#181a1d'])}
      ${gradient(uid+'body',colors)}
      <clipPath id="${uid}panels"><path d="${body}"/></clipPath>
    </defs>
    <rect width="512" height="300" fill="url(#${uid}sky)"/>
    ${repair ? workshop() : forest(random)}
    <path d="M0 208H512V300H0Z" fill="#19191c"/>
    <path d="M0 258H115M180 258H343M408 258H512" stroke="#5b5753" stroke-width="4"/>
    <path d="M0 234H512M0 275H512" stroke="#353235"/>
    <ellipse cx="249" cy="233" rx="218" ry="11" fill="#09090b"/>
    <g stroke-linejoin="round" stroke-linecap="round">
      <path d="M63 150H448V192L404 208H93L63 191Z" fill="#08080b"/>
      <path d="M191 212H310" stroke="#343437" stroke-width="4"/>
      ${wheel(134,uid,false,found)}${wheel(384,uid,repair,found)}
      <path d="${body}" stroke="#111115" stroke-width="3" fill="url(#${uid}body)"/>
      <g clip-path="url(#${uid}panels)">
        <path d="M47 150H460M54 193H457" stroke="#1b1319" opacity=".6" stroke-width="2"/>
        <path d="M47 151H460" stroke="#fff9ee" opacity=".45"/>
        <path d="M44 159H469" stroke="${done ? '#e5d4bd':'#292526'}" stroke-width="${done ? 7 : 2}"/>
        <path d="M61 193L91 193L96 172L109 159L121 155H149L165 163L174 176L179 193H340L346 172L357 160L369 155H400L414 163L425 178L428 193H460" stroke="#131416" stroke-width="3" opacity=".44" fill="none"/>
        ${found ? `<path d="M51 157L92 151L89 165L71 168L65 193L58 196ZM154 202L160 162L178 175L184 187L224 174V220ZM222 117L253 117L246 149L237 152L241 165L228 172ZM268 194L285 188L291 170L304 176L310 167L324 178L373 166L367 197L355 211H271ZM405 164L425 148L440 167L459 169V206H421Z" fill="#643528"/>
          ${repeat(140, i=>`<ellipse cx="${Math.round(50+random()*408)}" cy="${Math.round(146+random()*57)}" rx="${Math.round(1+random()*6)}" ry="${Math.round(1+random()*3)}" opacity=".7" fill="${['#241e1b','#a55e39','#744331'][i%3]}"/>`)}` : ''}
        ${repair ? '<path d="M165 142L203 150L214 181L189 193L176 166ZM226 165L291 171L309 198L241 207ZM386 171L429 143L450 178L434 193Z" fill="#45494e" opacity=".7"/>' : ''}
      </g>
      <path d="M233 111Q233 100 243 100H285Q291 100 297 108L324 140V189L317 194H233Z" stroke="#211b1d" fill="none"/>
      <path d="M240 139V110Q240 105 245 105H283Q290 105 294 111L315 139Z" fill="url(#${uid}glass)" stroke="#141318" stroke-width="4"/>
      <path d="M243 109H260L243 131ZM278 107H285L258 137H252Z" fill="#bbc9d2" opacity=".21"/>
      <path d="M290 109L292 140" stroke="#0a0a0c" stroke-width="4"/>
      <path d="M240 141L318 141M227 95H291M59 141H217" stroke="${chrome}" stroke-width="3"/>
      <path d="M246 147H261" stroke="#131216" stroke-width="5"/><path d="M247 146H260" stroke="${chrome}" stroke-width="3"/>
      <path d="M242 186H317M84 147H208M335 143L444 149" stroke="#fff7ec" opacity=".38"/>
      <path d="M61 147V181" stroke="#201b20" stroke-width="3"/>
      <path d="M56 157H65V174H56Z" fill="${done?'#ff5256':'#652b32'}" stroke="#201b20"/>
      <path d="M448 152H456V166H448Z" fill="${done?'#fffbdc':'#8a7b68'}" stroke="#201b20"/>
      <path d="M440 174H455M440 178H455M440 182H455" stroke="#171617" stroke-width="2"/>
      <path d="M437 186H464V198H433ZM49 187H79V198H49Z" fill="${chrome}" stroke="#17181a" stroke-width="2"/>
      <path d="M338 147H352L349 151H338Z" fill="#121215"/>
      <path d="M353 148H367L364 152H351Z" fill="#121215"/>
      ${found ? `<path d="M259 108L267 119L248 132M268 119L284 114M268 119L279 135L286 139" stroke="#bdbbbc" stroke-width="1.2" fill="none"/>
        <path d="M268 112L278 119L270 122L264 131L262 118Z" fill="#141415"/>
        <path d="M137 139L162 121L191 126L216 139Z" fill="#4a4741"/>
        <path d="M76 140L85 122L119 105L148 139Z" fill="#373335"/>
        <path d="M82 139L118 109L135 140M163 127L180 140" stroke="#746150" stroke-width="2" fill="none"/>` :
        `<path d="M313 144L306 130" stroke="#0a0a0b" stroke-width="3"/><rect x="299" y="126" width="17" height="9" rx="3" fill="${chrome}" stroke="#161616" stroke-width="2"/>`}
      ${repair ? `<path d="M335 142L409 66L420 67L342 144Z" fill="#696970" stroke="#161619" stroke-width="2"/>
        <path d="M338 139L409 66" stroke="#d4d0cb" stroke-width="2"/>
        <path d="M413 76L442 144M359 138V120H385V127H401V141" stroke="#101013" stroke-width="3" fill="none"/>
        <path d="M337 140H354V128H381L392 137H425V144Z" fill="#25252b"/>
        <path d="M360 126H379M390 133H402" stroke="#db697a" stroke-width="3"/>
        <path d="M315 208H324L338 237H302Z" fill="#9d404d" stroke="#09090b" stroke-width="2"/>
        <path d="M311 225H330" stroke="#eb8282" stroke-width="2"/>
        <rect x="50" y="218" width="48" height="26" fill="#953843" stroke="#121216" stroke-width="2"/>
        <path d="M50 225H98M62 227V231M86 227V231M67 218V213H82V218" stroke="#101012" stroke-width="3" fill="none"/>` : ''}
      ${done ? `<path d="M453 153L512 136V198L453 165Z" fill="#fff3cd" opacity=".23"/>
        <path d="M59 159L0 152V181L59 172Z" fill="#fa3856" opacity=".18"/>
        <path d="M55 159V172" stroke="#ff7272" stroke-width="3"/>
        <path d="M454 154V165" stroke="#fffce1" stroke-width="5"/>` : ''}
      ${found ? reeds(random) : ''}
    </g>
    <path d="M18 42V18H42M470 18H494V42M18 258V282H42M470 282H494V258" fill="none" stroke="#cf7481" stroke-width="1.4"/>
    ${repeat(3, i=>`<rect x="${225+i*22}" y="270" width="18" height="4" fill="${i===index?'#ef93a1':'#70676a'}"/>`)}`;
  }

  window.mountRestorationDemo = container => {
    const uid = 'restoration-' + (++serial) + '-';
    const board = document.createElement('div');
    board.className = 'wd-board wd-restore';
    board.innerHTML = `<svg viewBox="0 0 512 300" role="img"></svg>
      <div class="wd-controls" role="group" aria-label="Этап восстановления">
        ${stages.map(([label]) => `<button type="button">${label}</button>`).join('')}
      </div>`;
    const svg = board.querySelector('svg');
    const buttons = [...board.querySelectorAll('button')];
    function show(index) {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
      svg.setAttribute('aria-label', stages[index][1]);
      svg.innerHTML = scene(index, uid);
    }
    buttons.forEach((button, i) => button.addEventListener('click', () => show(i)));
    show(0);
    container.replaceChildren(board);
  };
})();
