(() => {
  'use strict';
  // Демонстрационные сценарии КОНТУРА. Расчёты и справка работают локально.
  const accent='var(--accent)', edge='#aaa9ab', white='#f4ecec';
  const num=(value,digits=0) => value.toLocaleString('ru-RU',{maximumFractionDigits:digits,minimumFractionDigits:digits});
  const rect=(x,y,w,h,fill,stroke='none')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}"/>`;
  const line=(d,stroke=edge,width=1,fill='none',dash='')=>
    `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="${fill}" stroke-dasharray="${dash}" stroke-linejoin="round"/>`;
  const circle=(x,y,r,stroke,fill='none')=>`<circle cx="${x}" cy="${y}" r="${r}" stroke="${stroke}" fill="${fill}"/>`;
  const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const svg=(label,w,h,content)=>`<svg role="img" aria-label="${label}" viewBox="0 0 ${w} ${h}">${content}</svg>`;
  const header=(name,tag)=>`<header><span>${name}</span><b>${tag}</b></header>`;
  const hint=text=>`<div class="kt-hint">${text}</div>`;
  function choices(root,label,names,onChange,initial=0){
    const choices=root.querySelector('.kt-choices');
    choices.setAttribute('role','group');
    choices.setAttribute('aria-label',label);
    choices.innerHTML=names.map(n=>`<button type="button">${n}</button>`).join('');
    const buttons=[...choices.children];
    function change(idx){
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',idx===i));
      onChange(idx);
    }
    buttons.forEach((b,i)=>b.addEventListener('click',()=>change(i)));
    change(initial);
  }

  // Контекст ограничен учебным подмножеством фрезерной системы FANUC.
  const sample=['N10 G21','N20 G17 G90 G94','N30 G01 X50. Y20. F200.','N40 X55. Y25.','N50 G91 X5.','N60 G90'].join('\n');
  const meanings={
    G21:'Миллиметры',G20:'Дюймы',G17:'Плоскость XY',
    G90:'Абсолютные координаты',G91:'Приращения координат',
    G94:'Подача в минуту',G95:'Подача на оборот',
    G00:'Быстрое позиционирование',G01:'Линейная интерполяция'
  };
  function parse(text){
    const context={};
    const rows=[];
    for(const [index,line] of text.split(/\r?\n/).entries()){
      // Не интерпретировать комментарии, выражения, циклы или неизвестные команды.
      const source=line.split(';')[0].replace(/\([^()]*\)/g,' ').toUpperCase().trim();
      if(!source)continue;
      const pattern=/([NGXYZF])([+-]?(?:\d+(?:\.\d*)?|\.\d+))/g;
      const words=[...source.matchAll(pattern)].map(([word,letter,n])=>{
        const key=letter==='G'?'G'+String(Number(n)).padStart(2,'0'):letter;
        return {word,key,n:Number(n),letter};
      });
      const groups={};
      let valid=!source.replace(pattern,'').trim() && words.length>0 &&
        words.every(w=>w.word.length<=16 && Number.isFinite(w.n) && (w.letter!=='G' || /^G\d+$/.test(w.word)));
      for(const {key,letter} of words){
        const group=letter!=='G'?key:
          !Object.hasOwn(meanings,key)?null:
          ['G90','G91'].includes(key)?'mode':['G20','G21'].includes(key)?'units':
          ['G94','G95'].includes(key)?'feed':['G00','G01'].includes(key)?'move':'plane';
        if(!group || groups[group])valid=false;
        groups[group]=key;
      }
      if(!valid){rows.push({index,error:true});break;}
      for(const key of ['mode','units','feed','move'])if(groups[key])context[key]=groups[key];
      rows.push({index,words,context:{...context}});
    }
    return rows;
  }
  function explain({letter,key,n},ctx){
    if(letter==='G')return [meanings[key],{
      G21:'Линейные размеры в следующих кадрах читаются в мм.',G20:'Линейные размеры в следующих кадрах читаются в дюймах.',
      G17:'Для плоской интерполяции выбрана плоскость XY.',
      G90:'Для осей X, Y, Z указывается конечная координата в рабочей системе.',
      G91:'Для X, Y, Z указывается смещение от текущего положения.',
      G94:'F выражает длину пути за минуту.',G95:'F выражает длину пути за один оборот шпинделя.',
      G00:'Быстрый ход. Его скорость не задаётся словом F.',
      G01:'Линейное перемещение с заданной подачей. Этот режим сохраняется до его смены.'
    }[key]];
    if(letter==='N')return ['Номер кадра','Метка строки программы. Она не задаёт перемещение.'];
    const unit=ctx.units==='G21'?' мм':ctx.units==='G20'?' дюйм':'';
    const value=String(n).replace('.',',');
    if(letter==='F'){
      const time=ctx.feed==='G94'?'/мин':ctx.feed==='G95'?'/об':'';
      return ['Подача',unit&&time?`${ctx.feed} и ${ctx.units} задают единицы. В этом кадре F = ${value}${unit}${time}.`:'В этом фрагменте недостаточно сведений о единицах подачи.'];
    }
    if(!ctx.mode)return ['Ось '+letter,'В этом фрагменте нет выбора G90 или G91.'];
    return [ctx.mode==='G90'?'Координата по '+letter:'Смещение по '+letter,
      `${ctx.mode} задаёт ${ctx.mode==='G90'?'конечную координату':'приращение'} ${value}${unit}. ${ctx.move?('Режим движения '+ctx.move+'.'):''}`];
  }
  // Черновик остаётся в памяти вкладки до перезагрузки. В хранилище не пишем.
  let draft=sample, editing=false;
  function analysis(root){
    root.innerHTML=header('Статический разбор','FANUC / MILL')+
      `<div class="kt-editor"><div class="kt-lines"></div><aside class="kt-side" aria-live="polite"></aside></div>
      <label class="kt-input" hidden>Учебный фрагмент<textarea spellcheck="false" maxlength="800" rows="6"></textarea></label>
      <footer><button type="button">Изменить</button><button type="button">Сбросить</button></footer>`+
      hint('Выбери слово в строке. Поддерживаются N, X, Y, Z, F и отдельные G-коды. Выполнения на станке нет.');
    const [edit,reset]=root.querySelectorAll('footer button'), editor=root.querySelector('.kt-editor');
    const label=root.querySelector('.kt-input'),area=label.querySelector('textarea');
    const lines=root.querySelector('.kt-lines'),side=root.querySelector('.kt-side');
    function display(){
      editor.hidden=false;label.hidden=true;edit.textContent='Изменить';
      const rows=parse(area.value);
      let active=null;
      function pick(tag){
        if(active){
          active.setAttribute('aria-pressed','false');
          active.parentElement.classList.remove('kt-current');
        }
        active=tag;
        active.setAttribute('aria-pressed','true');
        active.parentElement.classList.add('kt-current');
        const row=rows[Number(tag.dataset.row)], token=row.words[Number(tag.dataset.idx)];
        const [title,description]=explain(token,row.context);
        // word содержит только адрес и числовой литерал, полученные регулярным выражением.
        side.innerHTML=`<small>Строка ${row.index+1}</small><strong>${token.word}</strong><b>${title}</b><p>${description}</p>`;
      }
      lines.innerHTML=rows.map(({words,index,error},i)=>
        `<div class="kt-row"><small>${index+1}</small>${error?'<em>Вне примера. Разбор остановлен.</em>':
         words.map(({word,letter},j)=>`<button type="button" class="kt-${letter}" data-row="${i}" data-idx="${j}" aria-label="Строка ${index+1}, ${word}" aria-pressed="false">${word}</button>`).join('')}</div>`).join('');
      const buttons=[...lines.querySelectorAll('button')];
      buttons.forEach(el=>el.addEventListener('click',()=>pick(el)));
      if(buttons.length)pick(buttons.find(el=>el.classList.contains('kt-F'))||buttons[0]);
      else side.textContent='Введи строки учебного примера или нажми «Сбросить».';
      lines.scrollTop=0;
    }
    edit.addEventListener('click',()=>{
      if(!label.hidden)return display();
      editor.hidden=true;label.hidden=false;edit.textContent='Разобрать';area.focus();
    });
    reset.addEventListener('click',()=>{area.value=sample;display();});
    area.value=draft;
    if(editing) {
      editor.hidden=true;label.hidden=false;edit.textContent='Разобрать';
    } else display();
    return ()=>{ draft=area.value; editing=!label.hidden; };
  }

  function compare(root,state){
    const settings=state.compare??=[{rpm:3000,fz:3},{rpm:3000,fz:4}];
    root.innerHTML=header('Расчёт A / B','Прямой проход')+
      `<div class="kt-fixed">4 зуба · сечение 2 × 2 мм · путь 100 мм</div>
      <div class="kt-sliders">${['A','B'].map((letter,i)=>`<div class="kt-mode">
        <div class="kt-rpm"></div>
        <label>${letter} · fz <output></output>
        <input aria-label="Подача на зуб, вариант ${letter}" type="range" min="1" max="10" value="${settings[i].fz}"></label>
      </div>`).join('')}</div>
      <div class="kt-bars"></div><div class="kt-total" aria-live="polite"></div>`+
      hint('Vf = fz × z × n. Время t = 60 × L / Vf, с. Съём Q = ap × ae × Vf / 1000, см³/мин. Без учёта разгона и пауз.');
    const sliders=[...root.querySelectorAll('.kt-mode>label input')];
    const bars=root.querySelector('.kt-bars');
    root.querySelectorAll('.kt-rpm').forEach((el,i)=>{
      const variant=i?'B':'A';
      window.mountRpm(el,{label:variant+' · Обороты',name:'Обороты шпинделя, вариант '+variant,value:settings[i].rpm},value=>{
        settings[i].rpm=value;
        update();
      });
      sliders[i].oninput=update;
    });
    function update(){
      const numbers=sliders.map((slider,i)=>{
        settings[i].fz=slider.valueAsNumber;
        const fz=slider.valueAsNumber/100;
        const feed=settings[i].fz*4*settings[i].rpm/100;
        const label=num(fz,2)+' мм/зуб';
        slider.previousElementSibling.value=label;
        slider.setAttribute('aria-valuetext',label);
        return [feed,60*100/feed,feed*2*2/1000];
      });
      const [a,b]=numbers;
      const feedDigits=numbers.some(values=>!Number.isInteger(values[0]))?2:0;
      bars.innerHTML=[['Подача','мм/мин',feedDigits],['Время','с',2],['Съём','см³/мин',3]].map(([metric,unit,digits],i)=>
        `<div class="kt-metric"><span>${metric}<small>${unit}</small></span><div>${numbers.map((arr,index)=>
          `<div class="kt-bar"><b>${index?'B':'A'}</b><div><i style="width:${100*arr[i]/Math.max(a[i],b[i])}%"></i></div><output>${num(arr[i],digits)}</output></div>`).join('')}</div></div>`).join('');
      const delta=(i)=>`${b[i]>a[i]?'+':''}${num((b[i]/a[i]-1)*100,1)}%`;
      root.querySelector('.kt-total').textContent=a[0]===b[0]?'Показатели совпадают':`B к A · съём ${delta(2)} · время ${delta(1)}`;
    }
    update();
  }

  // Условное изометрическое изображение зоны фрезерования, без расчёта траектории.
  function workpiece(type,position){
    const p=(x,y,z=0)=>[240+x-y,156+.29*(x+y)-z];
    const point=(...args)=>p(...args).map(v=>v.toFixed(2)).join(' ');
    const face=(points,fill,stroke='#87858a')=>line('M'+points.map(pt=>point(...pt)).join('L')+'Z',stroke,.9,fill);
    const top=(l,r,b,t,z=0,c='#5e6067')=>face([[l,b,z],[r,b,z],[r,t,z],[l,t,z]],c);
    const front=(l,r,y,z,h,c='#383a40')=>face([[l,y,z],[r,y,z],[r,y,h],[l,y,h]],c);
    const right=(x,b,t,z,h,c='#24262b')=>face([[x,b,z],[x,t,z],[x,t,h],[x,b,h]],c);
    const base=front(-122,122,72,-42,-23)+right(122,-72,72,-42,-23)+top(-122,122,-72,72,-23,'#47474e');
    let body='', path='', lip='', cutterX=0,cutterY=0,z=-23;
    const t=position/100;
    const guide=(points)=>line('M'+points.map(pt=>point(...pt)).join('L'),accent,2.2,'none','4 3');
    if(type===0){
      body=front(-122,122,20,-23,0,'color-mix(in srgb, var(--accent) 44%, #242628)')+right(122,-72,20,-23,0)+top(-122,122,-72,20);
      cutterX=-93+186*t;cutterY=46;
      path=guide([[-122,46,z],[122,46,z]]);
    }else if(type===1){
      body=front(-122,122,-26,-23,0,'color-mix(in srgb, var(--accent) 44%, #242628)')+right(122,-72,-26,-23,0)+top(-122,122,-72,-26);
      path=guide([[-122,0,z],[122,0,z]]);
      body+=path;path='';
      body+=front(-122,122,72,-23,0)+right(122,26,72,-23,0)+top(-122,122,26,72);
      lip=top(-122,122,26,72);
      cutterX=-93+186*t;
    }else if(type===2){
      body=front(-122,122,72,-23,0)+right(122,-72,72,-23,0)+top(-122,122,-72,72);
      body+=top(-122,122,-24,24,0,'color-mix(in srgb, var(--accent) 44%, #242628)');
      cutterX=-93+186*t;z=0;
      path=guide([[-122,0,0],[122,0,0]]);
    }else{
      body=front(-122,122,72,-23,0)+right(122,-72,72,-23,0)+top(-122,122,-72,72);
      const transfer=23/.58;
      // Проецируем стык стенок с дном на верхнюю плоскость и скрываем фрезу за передним бортом.
      const u=-90+transfer,v=-49+transfer;
      body+=face([[-90,-49],[90,-49],[90,v],[u,v]],'color-mix(in srgb, var(--accent) 44%, #242628)');
      body+=face([[-90,-49],[-90,49],[u,49],[u,v]],'color-mix(in srgb, var(--accent) 20%, #28282d)');
      body+=top(u,90,v,49,0,'#4c4a51');
      path=guide([[-64,-23,z],[64,-23,z]]);
      lip=face([[-122,49],[90,49],[90,-49],[122,-49],[122,72],[-122,72]],'#5e6067','none')+
        line('M'+point(-122,72)+'L'+point(122,72)+'L'+point(122,-49),'#87858a',.9);
      cutterX=-64+128*t;cutterY=-23;
    }
    const [x,y]=p(cutterX,cutterY,z);
    const tool=`<g transform="translate(${x} ${y})">${line('M-37 -72H37V0A37 11 0 0 1 -37 0Z','#d4cfd2',1,'#28282d')}
      ${seq(4,i=>{
        const a=i*18-36;
        return line(`M${a} -55l14 3q5 30 -1 55l-11 -1q6 -24 -2 -57Z`,edge,.8,i===2?'#a2a3a6':'#606168');
      })}
      ${line('M-37 -76H37V-56Q0 -35 -37 -56Z',edge,1,'#56555b')}
      <ellipse cx="0" cy="-76" rx="37" ry="11" fill="#9a989e" stroke="#eeeeee"/>
      <ellipse cx="0" cy="-76" rx="14" ry="4.5" fill="#25252b" stroke="#c3bfc7"/>
      <ellipse cx="0" cy="0" rx="37" ry="11" stroke="${accent}" fill="color-mix(in srgb, var(--accent) 32%, transparent)" stroke-width="1.6"/>
      ${line('M0 -100V23',white,.8,'none','8 3 2 3')}</g>`;
    return svg('Обрабатываемая поверхность, инструмент и направление перемещения',480,265,
      base+body+path+tool+lip+line('M26 42V20M26 42L50 49M26 42L7 48',edge,1.3)+circle(26,42,2,accent,accent));
  }
  function milling(root){
    const notes=[
      'Стенка. Боковая поверхность фрезы формирует уступ. Контакт идёт с одной стороны.',
      'Паз. Ширина прохода равна диаметру фрезы. На схеме видны две боковые стенки.',
      'Плоскость. Торец фрезы проходит по верхней поверхности. Цветом выделена полоса прохода.',
      'Карман. Область окружена стенками. В КОНТУРЕ способ входа в карман рассматривается отдельно.'
    ];
    root.innerHTML=header('Фрезерование','Геометрия')+
      `<div class="kt-choices"></div><div class="kt-art"></div><label class="kt-scrub">Положение фрезы
      <input type="range" aria-label="Положение фрезы вдоль прохода" min="0" max="100" value="42"></label>`+hint('');
    const range=root.querySelector('input'), pic=root.querySelector('.kt-art');
    let operation=0;
    function draw(){pic.innerHTML=workpiece(operation,range.valueAsNumber);}
    range.addEventListener('input',draw);
    choices(root,'Фрезерование',['Стенка','Паз','Плоскость','Карман'],idx=>{
      operation=idx;draw();root.querySelector('.kt-hint').textContent=notes[idx];
    });
  }

  // Толщины справочника и условные пользовательские карты показаны раздельно.
  // В таблице DK77 (стр. 9) материал и проходы не указаны.
  const sourceRows=[30,60,80,100,150,300,400];
  const cards=[
    {name:'Сталь',rough:[30,60,80,100],finish:[60,80]},
    {name:'Алюминий',rough:[30,60,100],finish:[30,60]},
    {name:'Латунь',rough:[30,80,100],finish:[30,80]}
  ];
  const nearest=(values,h)=>values.filter(v=>Math.abs(v-h)===Math.min(...values.map(t=>Math.abs(t-h))));
  function spark(h,secondPass){
    const high=108-h*.53,guide='#72737c';
    const plate=rect(28,high,66,108-high,'#36383e',edge)+rect(108,high,66,108-high,'#36383e',edge);
    const sparks=seq(12,i=>{
      const side=i%2?1:-1,y=high+(108-high)*(i+1)/13;
      return line(`M101 ${y}l${side*3} -2 1 4 ${side*4-1} -2`,i%3?accent:white,1.3);
    });
    return svg('Сечение детали и проволоки, толщина условно в масштабе',200,154,
      plate+line(`M21 ${high}H7M21 108H7M13 ${high}V108`,guide)+
      line(`M10 ${high+4}l3 -4 3 4M10 104l3 4 3 -4`,white)+
      line('M80 8H122V20L107 27H95L80 20ZM80 143H122V131L107 124H95L80 131Z',edge,1,'#494c54')+
      line('M101 0V154',white,1.8)+sparks+
      (secondPass?line(`M91 ${high}V108M111 ${high}V108`,accent,2):''));
  }
  function edm(root){
    root.innerHTML=header('DK7755 / AutoCut','Учебные карты')+
      `<div class="kt-filter"><label>Материал<select>${cards.map(c=>`<option>${c.name}</option>`).join('')}</select></label>
      <label>Проход<select><option>Черновой</option><option>Чистовой</option></select></label></div>
      <label class="kt-scrub">Толщина <output></output><input type="range" min="30" max="150" value="80" step="5" aria-label="Толщина детали, мм"></label>
      <div class="kt-edm" aria-live="polite"></div><div class="kt-source"></div>`+
      hint('Учебные карты вымышлены. У строк справочника DK77, с. 9, не указаны материал и проход. Режимы генератора не показаны.');
    const [metal,pass]=root.querySelectorAll('select'),range=root.querySelector('input');
    const format=mm=>mm.join(' / ')+' мм';
    function update(){
      const h=range.valueAsNumber, second=pass.selectedIndex===1;
      const list=cards[metal.selectedIndex][second?'finish':'rough'];
      const found=list.includes(h),match=nearest(list,h);
      const label=h+' мм';
      root.querySelector('output').value=label;
      range.setAttribute('aria-valuetext',label);
      root.querySelector('.kt-edm').innerHTML=spark(h,second)+
        `<div><small>${found?'Точное совпадение':'Нет точного совпадения'}</small>
        <strong>${found?'':'≈ '}${format(match)}</strong>
        <p>${found?(second?'Черновой + чистовой проход':'Черновой проход'):'Ближайшие по толщине'}</p>
        <p>В списке · ${format(list)}</p></div>`;
      root.querySelector('.kt-source').textContent='DK77 · '+(sourceRows.includes(h)?'есть строка для '+label:'ближайшие строки по толщине · '+format(nearest(sourceRows,h)));
    }
    metal.addEventListener('change',update);pass.addEventListener('change',update);range.addEventListener('input',update);
    update();
  }

  function icon(type){
    const stock=line('M38 31H167V79H38Z','#92939a',1,'#37353a')+
      line('M10 55H201','#aaa4aa',1,'none','8 3 1 3')+
      rect(22,19,19,72,'#55525a',edge)+rect(38,23,20,12,'#85858a',edge)+rect(38,75,20,12,'#85858a',edge);
    const clock=circle(51,55,33,white,'#1b1b20')+seq(12,i=>{
      const a=i*Math.PI/6;
      return line(`M${51+25*Math.cos(a)} ${55+25*Math.sin(a)}l${5*Math.cos(a)} ${5*Math.sin(a)}`,edge,1.5);
    })+line('M51 33V55L66 59',accent,3)+circle(51,55,3,accent,accent);
    const advance=line('M104 55H191L183 50M191 55L183 60',accent,2)+seq(5,i=>line(`M${106+i*20} 69v8`));
    const drill=rect(39,73,125,18,'#45434a',edge)+rect(87,73,17,18,'#101016')+
      line('M86 10H105V48L95 55L86 48Z',white,1,'#4e4e53')+line('M86 20L105 13M86 33L105 26M86 46L105 39')+
      line('M26 13H178 M26 63H178',edge,1,'none','6 4');
    const views={
      origin:line('M32 13V84H185 M27 21L32 13L37 21 M177 79L185 84L177 89')+
        line('M32 84L148 25',accent,2)+line('M148 84V25H32',edge,1,'none','5 3')+circle(148,25,5,white,accent)+circle(32,84,3,white),
      turning:stock+line('M182 11V26H69L78 21M69 26L78 31',accent,2),
      facing:stock+line('M192 17H173V53L168 45M173 53L178 45',accent,2),
      minute:clock+advance,
      revolution:circle(51,55,33,edge,'#35353a')+circle(51,55,18,edge,'#101012')+
        line('M89 54A38 38 0 1 1 68 21L58 21M68 21L64 11',accent,2)+advance,
      initial:drill+line('M134 83V13L128 21M134 13L140 21',accent,2),
      plane:drill+line('M134 83V63L128 71M134 63L140 71',accent,2)
    };
    return views[type];
  }
  function guide(root){
    const records=[
      ['G90',['origin','Абсолютные координаты','Координата точки отсчитывается от нуля рабочей системы.'],['turning','Продольное точение','Простой токарный цикл с продольным проходом.']],
      ['G94',['minute','Подача в минуту','В метрическом режиме F выражает путь за минуту.'],['facing','Торцевое точение','Простой цикл с поперечным проходом по торцу.']],
      ['G98',['initial','Возврат к исходному уровню','В сверлильном цикле инструмент возвращается на исходную высоту.'],['minute','Подача в минуту','При G21 значение F задано в мм/мин.']],
      ['G99',['plane','Возврат к уровню R','В сверлильном цикле инструмент возвращается на уровень R.'],['revolution','Подача на оборот','При G21 значение F задано в мм/об.']]
    ];
    root.innerHTML=header('Справочник','FANUC / GSK')+
      '<div class="kt-choices"></div><div class="kt-guide" aria-live="polite"></div>'+
      hint('Фрезерный FANUC B-64694RU-2/01, раздел 2. Токарный GSK980TDi, РЭ, раздел 3.1. Значение зависит от типа системы ЧПУ.');
    choices(root,'Код команды',records.map(x=>x[0]),idx=>{
      root.querySelector('.kt-guide').innerHTML=records[idx].slice(1).map(([type,title,desc],i)=>
        `<section><small>${i?'GSK980TDi · токарный':'FANUC · фрезерный'}</small>
        ${svg(title,210,105,icon(type))}<div><b>${title}</b><p>${desc}</p></div></section>`).join('');
    });
  }

  const panels={analysis,compare,milling,edm,guide};
  window.mountKontur=(container,id,state={})=>{
    if(!Object.hasOwn(panels,id))return;
    const root=document.createElement('div');
    root.className='kt-panel kt-'+id;
    const cleanup=panels[id](root,state);
    container.replaceChildren(root);
    return cleanup;
  };
})();
