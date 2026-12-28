// Живые обложки проектов. У каждого столбца одна SVG-сцена.
// Геометрия взята из тех же символов, что и при открытии демонстраций.
'use strict';
window.mountPortfolioLoops=({cover,picture,dialog,reduced,motionAllowed})=>{
  if(!picture.animate)return null;
  const root=document.documentElement;
  const animations=[];
  const stages={
    kontur:['Контур','Сканирование','Дефект'],
    cad:['Подача','Разделение','Выход'],
    cnc:['Подвод','Выборка паза','Отвод'],
    docs:['Команда','Траектория','Проверка'],
    devices:['Питание','Загрузка','Связь'],
    systems:['Ангар','Выход','Патруль'],
    world:['Рельеф','Размещение','Освещение'],
    depth:['Поиск','Проекция','Диалог']
  };
  const sequence=document.createElement('span');
  sequence.className='st-sequence';sequence.setAttribute('aria-hidden','true');
  cover.append(sequence);
  function storyboard(key){
    const rail=document.createElement('i');
    sequence.append(rail);
    loop(rail,[[0,{transform:'scaleX(0)'}],[.96,{transform:'scaleX(1)',opacity:1}],[1,{opacity:0}]]);
    stages[key].forEach((name,i)=>{
      const step=document.createElement('span');
      step.textContent=name;sequence.append(step);
      const a=[0,.24,.72][i],b=[.24,.72,1][i];
      loop(step,[[0,{opacity:0}],[a,{opacity:0,translate:'-4px 0'}],[a+.04,{opacity:1,translate:'0px 0'}],
        [b-.04,{opacity:1,translate:'0px 0'}],[b,{opacity:0,translate:'4px 0'}],[1,{opacity:0}]]);
    });
  }
  let visible=!window.IntersectionObserver,playing=false,active=null;
  const find=s=>picture.querySelector(s);
  function group(parent,markup){
    const g=document.createElementNS(picture.namespaceURI,'g');
    g.classList.add('live-art');g.innerHTML=markup;
    parent.append(g);return g;
  }
  const move=(x,y)=>'translate('+x+'px,'+y+'px)';
  function loop(target,stops,ms=4800,easing='linear',phase=0){
    const el=typeof target==='string'?find(target):target;
    const frames=stops.map(([offset,props])=>({offset,...props}));
    const a=el.animate(frames,{duration:ms,iterations:Infinity,easing});
    a.pause();a.currentTime=phase;
    animations.push(a);
  }
  function rise(target,start,duration=.12,dy=-30){
    const from={transform:move(0,dy),opacity:0},to={transform:'none',opacity:1};
    loop(target,[[0,from],[start,{...from,easing:'cubic-bezier(.15,.83,.3,1)'}],
      [start+duration,to],[.9,to],[1,{opacity:0,transform:'none'}]]);
  }
  function pulse(target,start,end){
    loop(target,[[0,{opacity:0}],[start,{opacity:0}],[start+.06,{opacity:1}],
      [end,{opacity:1}],[end+.07,{opacity:0}],[1,{opacity:0}]]);
  }
  function trace(target,start,end){
    const el=typeof target==='string'?find(target):target;
    const length=el.getTotalLength();
    el.style.strokeDasharray=String(length);
    loop(el,[[0,{strokeDashoffset:length}],[start,{strokeDashoffset:length}],
      [end,{strokeDashoffset:0,opacity:1}],[.91,{strokeDashoffset:0,opacity:1}],
      [1,{strokeDashoffset:0,opacity:0}]]);
  }
  function kontur(){
    // Контроль поверхности. На втором участке остаётся царапина с выноской.
    find('.draft-code').remove();find('.draft-probe').remove();
    find('.draft-cut').setAttribute('opacity','.35');
    const flaw=group(picture,`
      <path d="M167 164l12-10 4 1 11-11m-18 17 7-5 3 1 10-10" stroke="#ffad8b" stroke-width="2.4"/>
      <path d="M167 165l12-10 4 1 11-11" stroke="#693b35" stroke-width="1"/>`);
    const scanner=group(picture,`
      <path d="M0 0l120 60 17-9L17-9Z" fill="#6efad5" opacity=".27" stroke="none"/>
      <path class="loop-glow" d="M0 0l120 60" stroke="currentColor" stroke-width="3"/>
      <circle r="4" fill="currentColor"/><circle cx="120" cy="60" r="4" fill="currentColor"/>`);
    scanner.style.color='var(--glass)';
    loop(scanner,[[0,{opacity:0,transform:move(29,134)}],[.1,{opacity:1,transform:move(29,134)}],
      [.43,{opacity:1,transform:move(149,74)}],[.49,{opacity:0,transform:move(149,74)}],[1,{opacity:0}]]);
    const callout=group(picture,`
      <ellipse cx="181" cy="154" rx="26" ry="15" stroke-width="3" class="loop-glow"/>
      <path d="M170 140l-37-72H18" stroke-width="2"/>
      <circle cx="170" cy="140" r="3" fill="currentColor"/>
      <text x="20" y="58" fill="currentColor" font-size="24" stroke="none">Царапина</text>
      <path d="M22 18h14m-7-7v14M45 18h26" opacity=".8"/>`);
    callout.setAttribute('stroke','currentColor');callout.style.color='var(--alarm)';
    pulse(flaw,.26,.91);pulse(callout,.36,.91);
  }
  function cad(){
    // Существующая лента из 24 фаз. Схематичный ряд ампул раздвигается к выходу.
    const strip=find('.auger-turn');
    strip.addEventListener('load',()=>{
      if(picture.contains(strip))picture.classList.add('spinning');
    },{once:true});
    strip.setAttribute('href',strip.dataset.src);
    loop(strip,[[0,{transform:'none'}],[1,{transform:move(0,-2496)}]],1000,'steps(24,end)');
    const line=group(find('.auger-art'),`
      <path d="M-126 43H125M-124 49H123M-117 43v6m223-6v6" stroke="var(--metal)"/>
      <path d="M-78 66H79l-9-5m9 5-9 5" stroke="currentColor" stroke-width="2"/>`);
    const pitch=[-116,-98,-80,-62,-43,-21,5,36,72,114];
    const path=pitch.map((x,i)=>[i/(pitch.length-1),{transform:move(x,0),opacity:i===0||i===pitch.length-1?0:1}]);
    for(let i=0;i<pitch.length-1;i++){
      const glass=group(line,`
        <path d="M-6 39V13Q-6 9-2 5V-4Q0-8 2-4V5Q6 9 6 13V39Q6 42 0 42T-6 39Z"
          fill="#19313e" stroke="currentColor" stroke-width="1.8"/>
        <path d="M-5 23q5 2 10 0v16h-10Z" fill="currentColor" stroke="none" opacity=".65"/>
        <path d="M-3 15v20M-2 5h4" stroke="#effffb" opacity=".9"/>`);
      glass.style.color=i===2?'var(--accent-light)':'var(--glass)';
      loop(glass,path,1000*(pitch.length-1),'linear',1000*i);
    }
  }
  function cnc(){
    const a=.16,b=.72;
    const cutter=find('.draft-cutter');
    loop(cutter,[[0,{transform:move(-56,0)}],[.07,{transform:move(-56,0)}],
      [a,{transform:move(-56,27.48)}],[b,{transform:move(0,3)}],[.82,{transform:move(0,-15)}],
      [.9,{transform:move(0,-15)}],[1,{transform:move(-56,0)}]]);
    loop('.draft-flutes',[[0,{transform:'none'}],[1,{transform:move(0,-288)}]],1050);
    const slots=picture.querySelectorAll('.draft-slot');
    slots[2].setAttribute('stroke','#73909f');
    for(const slot of slots){
      const size=slot.getTotalLength();
      loop(slot,[[0,{opacity:0,strokeDasharray:'0 '+size}],[a-.02,{opacity:0,strokeDasharray:'0 '+size}],
        [a,{opacity:1,strokeDasharray:'0 '+size}],[b,{opacity:1,strokeDasharray:size+' 0'}],
        [.91,{opacity:1,strokeDasharray:size+' 0'}],[1,{opacity:0,strokeDasharray:size+' 0'}]]);
    }
    const swarf=find('.draft-swarf');
    pulse(swarf,a-.04,b-.04);
    for(let i=0;i<8;i++){
      const side=i%2?1:-1;
      const chip=group(swarf,'<path d="M0 0q1 7 6 3t-3-7" stroke="'+(i%3?'#dcebf0':'currentColor')+'"/>');
      chip.setAttribute('transform','translate('+side*17+' -4)');
      const shape=chip.firstElementChild;
      loop(shape,[[0,{opacity:0,transform:'none'}],[.13,{opacity:1,transform:move(side*9,-11)}],
        [.55,{opacity:.95,transform:move(side*31,-19-i*2)+' rotate(170deg)'}],
        [1,{opacity:0,transform:move(side*51,4)+' rotate(325deg)'}]],350+i*47);
    }
    const mark=group(cutter,'<ellipse rx="17" ry="4" stroke="currentColor" stroke-width="2" class="loop-glow"/>');
    pulse(mark,a-.06,b-.03);
  }
  function docs(){
    find('.draft-leaf').remove();
    const card=group(picture,`
      <rect x="34" y="66" width="232" height="135" rx="5" fill="#0b1821" stroke="#89a4b9"/>
      <path d="M34 102h232" stroke="#678295"/>
      <text x="48" y="92" class="loop-status" style="font-size:25px">G01 X40 Y20</text>
      <path d="M79 115v65h155M74 121h10m-10 30h10m55 24v10m60-10v10" stroke="#acc2cd"/>
      <text x="44" y="129" font-size="19" stroke="none" fill="#bed5e0">20</text>
      <text x="209" y="170" font-size="19" stroke="none" fill="#bed5e0">40</text>
      <path d="M79 120H199V180" stroke="#8dadbc" stroke-dasharray="4 5"/>
      <path class="loop-toolpath" d="M79 180 199 120" stroke="var(--glass)" stroke-width="3"/>
      <g class="loop-tip" stroke="currentColor"><circle r="7" fill="#162435" stroke-width="3"/><path d="M-12 0H12M0-12V12"/></g>`);
    rise(card,.08,.14,18);trace('.loop-toolpath',.25,.74);
    loop('.loop-tip',[[0,{transform:move(79,180)}],[.25,{transform:move(79,180)}],
      [.74,{transform:move(199,120)}],[1,{transform:move(199,120)}]]);
  }
  function devices(){
    const plate=find('.draft-faceplate');
    const lights=group(plate,`
      <circle cx="60" cy="155" r="7" stroke="var(--glass)" stroke-width="2.5"/>
      <path d="M56 155h8m-4-4v8" stroke="#c1fff2" stroke-width="2"/>
      <path d="M22 30h77M22 128h77" stroke="var(--glass)" opacity=".55"/>`);
    pulse(lights,.02,.9);
    pulse('.draft-backlight',.06,.9);pulse('.draft-raster',.19,.88);
    loop('.draft-scan',[[0,{opacity:0,transform:'none'}],[.09,{opacity:1,transform:'none'}],
      [.28,{opacity:.9,transform:move(0,106)}],[.34,{opacity:0,transform:move(0,106)}],[1,{opacity:0}]]);
    const pixels=group(find('.draft-raster'),`
      <path d="M25 37h30l-5 17 10 5 7-14m5 56 19-17m-3 15-13 22h19m-66-1 19 6M44 69l-17-2" opacity=".65"/>
      <path d="M25 41h14v9H25zm42 72h6v12h-6zM84 62h11v9H84Z" fill="#509988" stroke="none"/>
      <circle cx="80" cy="49" r="4" fill="currentColor"/>`);
    pixels.style.color='var(--glass)';
    const signal=group(plate,'<circle r="5" class="loop-glow" fill="currentColor" stroke="#fff4c9" stroke-width="1.5"/>');
    loop(signal,[[0,{opacity:0,transform:move(42,101)}],[.29,{opacity:0,transform:move(42,101)}],
      [.32,{opacity:1,transform:move(42,101)}],[.45,{opacity:1,transform:move(61,85)}],
      [.56,{opacity:1,transform:move(51,71)}],[.73,{opacity:1,transform:move(80,49)}],
      [.88,{opacity:1,transform:move(80,49)}],[1,{opacity:0,transform:move(80,49)}]]);
    loop('.draft-ping',[[0,{opacity:1,transform:'scale(.4)'}],[1,{opacity:0,transform:'scale(1.7)'}]],910);
    loop('.draft-route',[[0,{strokeDashoffset:40}],[1,{strokeDashoffset:0}]],1900);
    for(const hub of picture.querySelectorAll('.tape-hub'))loop(hub,[[0,{transform:'none'}],[1,{transform:'rotate(360deg)'}]],4600);
  }
  function systems(){
    const walker=find('.draft-walker'),closed={transform:'scaleY(9)'},open={transform:'scaleY(1)'};
    find('.draft-slats').setAttribute('opacity','.8');
    loop('.draft-shutter',[[0,closed],[.04,closed],[.22,open],[.87,open],[1,closed]]);
    const interior=group(picture,`
      <path d="M136 43l136 68v55l-136-66Z" fill="#071219" stroke="#33485a"/>
      <path d="M139 46l130 65m-126-46 108 54" stroke="#e1ae6d" stroke-width="2"/>
      <path d="M142 49v50m123 13v49" stroke="#ffc46b" stroke-width="4"/>`);
    find('.draft-shutter').parentNode.before(interior);
    const scale0='translate(145px,24px) scale(.43)',scale1='translate(11px,-5px) scale(.94)';
    loop(walker,[[0,{transform:scale0,opacity:0}],[.11,{transform:scale0,opacity:0}],
      [.22,{transform:'translate(117px,18px) scale(.55)',opacity:1}],
      [.78,{transform:scale1,opacity:1}],[.9,{transform:scale1,opacity:1}],[1,{transform:scale1,opacity:0}]]);
    for(const leg of walker.querySelectorAll('.draft-tripod-a,.draft-tripod-b')){
      const phase=leg.matches('.draft-tripod-a')?0:4;
      const matrix=leg.parentNode.transform.baseVal.consolidate().matrix;
      const step=Array.from({length:25},(_,j)=>{
        const k=(j+phase)%8;
        const x=([0,5,10,5,0,-5,-10,-5][k]);
        const y=-x/2-(k>2&&k<6?Math.sin((k-2)*Math.PI/4)*11:0);
        return [.18+j*.025,{transform:move(x/matrix.a,y/matrix.d)}];
      });
      loop(leg,[[0,{transform:'none'}],...step,[1,{transform:'none'}]]);
    }
    const ride=Array.from({length:13},(_,i)=>[.18+i*.05,{transform:move(0,i%2?-4:0)}]);
    loop('.draft-carriage',[[0,{transform:'none'}],...ride,[1,{transform:'none'}]]);
    const beams=group(find('.draft-carriage'),`
      <path d="M55 143L-9 162l27 14 42-31Zm42 19-72 23 32 19 45-39Z" fill="#ffda88" fill-opacity=".29" stroke="none"/>
      <path d="M54 142l6 3m37 16 6 3" stroke="#fff6ce" stroke-width="5" class="loop-glow"/>`);
    pulse(beams,.25,.89);pulse('.draft-leaders',.76,.91);
  }
  function world(){
    const trees=group(picture,[0,1,2].map((i)=>`
      <g transform="translate(${236+17*i} ${115+13*i}) scale(${[.8,1,.65][i]})">
        <path d="M0-52v55" stroke="#bfa377" stroke-width="4"/>
        <path d="M0-68-15-40h7l-12 17h9L-25-3 0-7 24-3 11-23h9L8-40h7Z" stroke="#89a992" fill="#263e3a"/>
        <path d="M0-55V-7M0-11l14 3M0-26l9-1M0-39l7-1" stroke="#5c8c79"/>
      </g>`).join(''));
    find('.draft-depot').before(trees);
    const truck=group(picture,`
      <path d="M141 169l39 20 29-16-37-19Z" fill="#0b121a" stroke="none"/>
      <path d="M139 151l42 19v14l-42-21zm42 19 27-14v14l-27 14Z" fill="#825536"/>
      <path d="M139 151l28-15 41 20-27 14Z" fill="#a76b3d"/>
      <path d="M155 157l4-16 20-10 13 8 6 15-22 11Z" fill="#bd8353"/>
      <path d="M177 162l-3-10 17-9 3 10Zm-18-7 2-10 10 6 3 10Z" fill="#263c46"/>
      <path d="M183 174l21-10" stroke="#ffeca7" stroke-width="3"/>
      <g fill="#0c141b"><ellipse cx="149" cy="167" rx="5" ry="7"/><ellipse cx="172" cy="179" rx="5" ry="7"/></g>`);
    find('.draft-fence').before(truck);
    const light=group(picture,`
      <path d="M77 72 49 158 130 188 96 63Z" fill="#ffce78" fill-opacity=".25" stroke="none"/>
      <path class="loop-glow" d="M38 60 65 73M77 72l19-9M70 21v8" stroke="#fff2b0" stroke-width="4"/>
      <circle cx="70" cy="21" r="5" fill="#ffd281" stroke="none" class="loop-glow"/>`);
    ['.draft-plot','.draft-depot','.draft-watch','.draft-crates','.draft-fence',truck,trees,light]
      .forEach((el,i)=>rise(el,.02+i*.1,.15,i===0?13:i===7?0:-26));
    pulse('.draft-leaders',.68,.9);
  }
  function depth(){
    const plate=find('.draft-projector');
    const scanner=group(picture,`
      <ellipse cx="92" cy="204" rx="55" ry="15" stroke-width="3" stroke="currentColor" stroke-dasharray="53 25 15 37"/>
      <path d="M86 227h12M30 204h8m110 0h8M93 221v10" stroke="currentColor" stroke-width="2"/>`);
    loop(scanner.firstElementChild,[[0,{strokeDashoffset:130}],[1,{strokeDashoffset:0}]],2500);
    loop('.draft-trace',[[0,{strokeDashoffset:45}],[.14,{strokeDashoffset:45}],
      [.24,{strokeDashoffset:0}],[.9,{strokeDashoffset:0}],[1,{strokeDashoffset:45}]]);
    const hidden={transform:'translate(-61px,-28px) scale(.06,.02)',opacity:0};
    loop(plate,[[0,hidden],[.18,hidden],[.3,{transform:'scale(1,.08)',opacity:1}],
      [.4,{transform:'none',opacity:1}],[.62,{transform:move(0,-5),opacity:1}],
      [.84,{transform:'none',opacity:1}],[.98,hidden],[1,hidden]]);
    pulse('.draft-plate',.35,.8);
    const icon=group(plate,'<rect x="10" y="57" width="23" height="22" stroke="var(--glass)" stroke-width="2"/>');
    loop(icon,[[0,{opacity:0}],[.5,{opacity:1}],[1,{opacity:0}]],1100);
  }
  const builders={kontur,cad,cnc,docs,devices,systems,world,depth};
  function clear(){
    sequence.replaceChildren();
    for(const a of animations)a.cancel();
    animations.length=0;playing=false;active=null;
    picture.classList.remove('portfolio-loop','spinning');
  }
  function sync(){
    const run=!!active&&visible&&!document.hidden&&!dialog.open&&motionAllowed();
    if(run===playing)return;
    playing=run;
    for(const a of animations)run?a.play():a.pause();
  }
  function show(key){
    clear();
    const art=document.getElementById('draft-'+key).cloneNode(true);
    art.querySelectorAll('defs').forEach(el=>el.remove());
    art.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
    picture.replaceChildren(...art.children);
    picture.dataset.project=key;active=key;
    if(reduced.matches||!motionAllowed())return;
    picture.classList.add('portfolio-loop');
    builders[key]();storyboard(key);sync();
  }
  if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;sync();
  }).observe(cover);
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']});
  new MutationObserver(()=>{
    if(active&&motionAllowed()&&!animations.length)show(active);
    else sync();
  }).observe(root,{attributes:true,attributeFilter:['class']});
  reduced.addEventListener('change',()=>{if(active)show(active)});
  return {show,clear};
};
