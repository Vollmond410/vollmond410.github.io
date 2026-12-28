// Публичные учебные примеры. Используем только состояние открытого окна.
(() => {
  'use strict';
  const picture='assets/img/kt-bracket.webp';
  const product='МП-02 · Монтажная планка';
  const photo=()=>'<img src="'+picture+'" alt="Алюминиевая планка с продольным пазом и двумя отверстиями" width="1536" height="1024">';
  const link=(key,label,extra='')=>'<button type="button" class="kw-link" data-go="'+key+'">'+label+(extra?'<small>'+extra+'</small>':'')+'<i aria-hidden="true">↗</i></button>';

  function home(el,s,overview){
    el.innerHTML=`
      <div class="kw-feature">
        ${photo()}
        <div><small>Проверка детали · МП-02</small>
          <h3>Найди два дефекта</h3>
          <p>Осмотри поверхность и кромки планки. Сравни находки с журналом предыдущих партий.</p>
          ${link('defects','Осмотреть деталь')}
        </div>
      </div>
      <div class="kw-start">
        ${link('diagnostics','Проверить УП','Три задачи с ошибками в тексте')}
        ${link('simulation','Запустить симулятор','От первого прохода до сверления')}
        ${link('products','Открыть изделие','Файлы, операции и контроль')}
      </div>
      <details class="kw-overview">
        <summary>Что умеет КОНТУР для Windows</summary>
      </details>`;
    // У обзора и примеров общий источник описаний в редакторе сайта.
    const details=el.querySelector('details');
    for(const {key,label,description} of overview){
      const row=document.createElement('div'),action=document.createElement('button'),text=document.createElement('p');
      action.type='button';
      action.dataset.go=key;
      action.textContent=label;
      text.textContent=description;
      row.append(action,text);
      details.append(row);
    }
  }

  function products(el,s){
    const files=[
      ['01','Карта изделия','МП-02','Монтажная планка','Алюминий · два крепёжных отверстия и продольный паз. Снимок привязан к этой редакции карточки.','defects','Осмотреть снимок'],
      ['02','Технологическая карта','Две операции','Маршрут изготовления','010 · Фрезерование паза. 020 · Обработка отверстий. У каждой операции своя запись о выполнении. Выпуск партии учитывается отдельно.','production','Перейти к партии'],
      ['03','Программа обработки','УП · R2','История редакций','Для партии 06 выдавали R1. В текущей редакции R2 изменён комментарий к операции 020. Ранее выданная версия остаётся в истории.','diagnostics','Проверить учебный фрагмент'],
      ['04','Журнал замечаний','Контроль','Замечания по партиям','На осмотре планки можно сопоставить замечание с операцией и посмотреть, как закончилась проверка в прошлой партии.','defects','Начать осмотр']
    ];
    s.file??=0;
    el.innerHTML=`
      <div class="kw-top"><strong>${product}</strong><small>Учебная карточка</small></div>
      <div class="kw-files">
        <div class="kw-list" role="group" aria-label="Записи изделия">
          ${files.map(([n,name],i)=>'<button type="button" data-file="'+i+'"><small>'+n+'</small>'+name+'</button>').join('')}
        </div>
        <div class="kw-file"><figure>${photo()}</figure><div aria-live="polite"></div></div>
      </div>`;
    const buttons=el.querySelectorAll('[data-file]');
    function view(){
      const [,,label,title,body,id,action]=files[s.file];
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===s.file)));
      el.querySelector('.kw-file div').innerHTML='<small>'+label+'</small><h3>'+title+'</h3><p>'+body+'</p>'+link(id,action);
    }
    buttons.forEach((b,i)=>b.onclick=()=>{s.file=i;view()});
    view();
  }

  // Контрольные зоны учебного снимка в долях кадра. Зоны доступны и с клавиатуры.
  const cases=[
    {area:'Левое отверстие',op:'020 · Обработка отверстий',type:'Заусенец',x:.096,y:.613,
     clue:'Сравни ободок с правым отверстием. Есть ли металл, выступающий за кромку?',
     sign:'На ободке видна рваная выступающая кромка.',
     prev:'Партия 04',story:'Похожую кромку обнаружили на двух планках. После доработки обе детали прошли повторный осмотр.',
     result:'Замечание закрыто',
     causes:[
       ['Износ инструмента','Снимок не показывает состояние инструмента. Нужны данные о его осмотре и соседних деталях.'],
       ['Образование заусенца при обработке отверстия','Выступ идёт по ободку отверстия. Версия объясняет расположение следа, но по фото нельзя установить, на каком этапе он появился.'],
       ['Удар при переносе','Вмятина или след контакта могли бы поддержать эту версию. На учебном снимке отмечена только выступающая кромка.']
     ],
     missing:'Нужны снимки кромки до и после операции 020, отметка о доработке и осмотр других отверстий этой партии.'},
    {area:'Лицевая поверхность',op:'010 · Фрезерование паза',type:'Царапина',x:.702,y:.516,
     clue:'Ниже паза видна одна длинная линия. Её направление отличается от следов фрезы.',
     sign:'Тонкая борозда пересекает следы фрезерования.',
     prev:'Партия 06',story:'Риску заметили после перемещения заготовок. Для следующей партии добавили разделители. При повторном осмотре новых рисок не нашли.',
     result:'Повтор не отмечен',
     causes:[
       ['Контакт деталей при переносе','Одиночная риска поперёк следов обработки и история партии 06 дают повод проверить перенос. Партия другая, совпадение ещё ничего не доказывает.'],
       ['След прохода фрезы','Направление борозды отличается от остальных следов. Для сравнения нужна траектория именно этой операции.'],
       ['Повреждение исходной заготовки','По итоговому снимку нельзя установить, была ли риска видна до фрезерования. Нужны результаты входного осмотра.']
     ],
     missing:'Нужны снимки той же поверхности до обработки, сразу после неё и после переноса, а также сведения об укладке деталей.'}
  ];
  function defects(el,s){
    const d=s.inspection??={found:[],which:null,hints:false,reasons:[]};
    d.light??=true;d.lamp??=42;
    const base=()=>d.which==null?null:cases[d.which];
    el.innerHTML=`
      <div class="kw-top"><strong>${product}</strong><small role="status"></small></div>
      <div class="kw-inspect">
        <div class="kw-view">
          <div class="kw-photo">
            ${photo()}
            <svg class="kw-filter" aria-hidden="true" width="0" height="0">
              <filter id="kw-raking" color-interpolation-filters="sRGB">
                <feConvolveMatrix order="3" kernelMatrix="0 -2 -1 0 4 0 0 0 0" divisor="1" preserveAlpha="true"/>
              </filter>
            </svg>
            <div class="kw-beam" aria-hidden="true"></div>
            ${cases.map((c,i)=>'<button type="button" class="kw-spot" style="left:'+c.x*100+'%;top:'+c.y*100+'%" aria-label="Зона '+(i+1)+' · '+c.area+'">'+(i+1)+'</button>').join('')}
          </div>
          <div class="kw-light">
            <button type="button" data-lamp title="Включить или выключить боковой свет">
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
                <path d="M1 4h6l6-3v14l-6-3H1zM7 4v8m9-7 3-2m-3 5h4m-4 3 3 2M4 13v5h5"/>
              </svg>Боковой свет
            </button>
            <input type="range" min="0" max="100" step="1" aria-label="Положение бокового света" title="Перемещай луч ползунком или перетащи его на снимке">
            <output aria-hidden="true"></output>
          </div>
          <div class="kw-controls">
            <button type="button" data-hints>Показать зоны</button>
            <button type="button" data-zoom>Приблизить</button>
            <button type="button" data-clear>Сначала</button>
          </div>
        </div>
        <div class="kw-info">
          <div aria-live="polite" class="kw-evidence"></div>
          <div class="kw-types" role="group" aria-label="Вид дефекта">
            ${['Заусенец','Царапина','Вмятина'].map(t=>'<button type="button" data-type="'+t+'">'+t+'</button>').join('')}
          </div>
          <div class="kw-msg" role="status"></div>
          <div class="kw-regions" role="group" aria-label="Выбор зоны осмотра"></div>
        </div>
      </div>
      <div class="kw-cause" hidden>
        <div><small>Разбор причины · учебный пример</small><h3></h3>
          <div class="kw-versions" role="group" aria-label="Возможные причины"></div>
        </div>
        <div class="kw-reason" role="status" aria-atomic="true"></div>
      </div>`;
    const q=v=>el.querySelector(v), area=q('.kw-photo'), img=q('img'), spots=[...el.querySelectorAll('.kw-spot')];
    // Направленное усиление микрорельефа исходного снимка. Обе копии
    // масштабируются вместе, луч остаётся в системе координат окна осмотра.
    const lit=img.cloneNode(),lamp=q('[data-lamp]'),beam=q('.kw-light input');
    lit.className='kw-lit';lit.alt='';lit.setAttribute('aria-hidden','true');
    const gleam=document.createElement('div');
    gleam.className='kw-gleam';gleam.append(lit);
    img.after(gleam);img.draggable=false;
    function illuminate(){
      area.classList.toggle('is-lit',d.light);
      area.style.setProperty('--beam',d.lamp+'%');
      lamp.setAttribute('aria-pressed',String(d.light));
      beam.value=d.lamp;
      beam.setAttribute('aria-valuetext',d.lamp+'% слева направо');
      q('.kw-light output').textContent=d.light?d.lamp+'%':'Выкл.';
    }
    lamp.onclick=()=>{d.light=!d.light;illuminate()};
    beam.oninput=()=>{d.light=true;d.lamp=beam.valueAsNumber;illuminate()};
    let start=null,dragged=false;
    img.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      dragged=false;start=e.clientX;
      img.setPointerCapture(e.pointerId);
    };
    img.onpointermove=e=>{
      if(start==null||!img.hasPointerCapture(e.pointerId)||(!dragged&&Math.abs(e.clientX-start)<5))return;
      const rect=area.getBoundingClientRect();
      dragged=d.light=true;
      d.lamp=Math.min(100,Math.max(0,Math.round((e.clientX-rect.left)*100/rect.width)));
      illuminate();
    };
    img.onlostpointercapture=()=>{start=null};
    illuminate();
    function reason(c){
      const selected=d.reasons[d.which];
      const options=q('.kw-versions');
      [...options.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
      const note=q('.kw-reason');
      note.innerHTML=selected==null
        ?'<small>Что известно</small><p>'+c.sign+'</p><p>Выбери версию. Сравни, какие наблюдения её поддерживают и чего не хватает для вывода.</p>'
        :'<small>Проверка версии</small><p>'+c.causes[selected][1]+'</p><small>Чего не хватает</small><p>'+c.missing+'</p><strong>Причина не установлена.</strong>';
    }
    function explain(c,known){
      q('.kw-cause').hidden=!known;
      if(!known)return;
      q('.kw-cause h3').textContent=c.type+' · что могло произойти?';
      q('.kw-versions').replaceChildren(...c.causes.map(([name],i)=>{
        const b=document.createElement('button');
        b.type='button';b.textContent=name;
        b.onclick=()=>{d.reasons[d.which]=i;reason(c)};
        return b;
      }));
      reason(c);
    }
    const regions=cases.map((c,i)=>{
      const b=document.createElement('button');
      b.type='button';b.onclick=()=>pick(i);q('.kw-regions').append(b);
      return b;
    });
    let zoom=false;
    function magnify(on){
      zoom=on;
      const c=base();
      const x=c?.x??.5,y=c?.y??.5;
      const dx=Math.max(-100,Math.min(100,(.5-x)*300));
      const dy=Math.max(-100,Math.min(100,(.5-y)*300));
      img.style.transform=on?'translate('+dx+'%,'+dy+'%) scale(3)':'';
      lit.style.transform=img.style.transform;
      area.classList.toggle('is-zoom',on);
      q('[data-zoom]').textContent=on?'Общий вид':'Приблизить';
      q('[data-zoom]').setAttribute('aria-pressed',String(on));
    }
    function draw(){
      const c=base(),complete=d.found.length,known=d.found.includes(d.which);
      explain(c,known);
      q('.kw-top small').textContent='Найдено '+complete+' из 2';
      q('.kw-msg').textContent='';
      q('[data-hints]').textContent=d.hints?'Скрыть зоны':'Показать зоны';
      q('[data-hints]').setAttribute('aria-pressed',String(d.hints));
      q('[data-zoom]').disabled=!c;
      q('.kw-types').hidden=!c||known;
      regions.forEach((b,i)=>{
        const found=d.found.includes(i);
        b.textContent=(found?'✓ ':'0'+(i+1)+' ')+(found?cases[i].type:cases[i].area);
        b.setAttribute('aria-pressed',String(d.which===i));
        spots[i].hidden=!found&&!d.hints&&i!==d.which;
        spots[i].textContent=found?'✓':i+1;
        spots[i].setAttribute('aria-pressed',String(d.which===i));
      });
      const evidence=q('.kw-evidence');
      if(!c){
        evidence.innerHTML='<small>Учебный снимок</small><h3>Два дефекта</h3><p>Проведи лучом по детали. При боковом освещении лучше видны риски на металле. Нажми на подозрительное место или выбери область в списке.</p>';
      }else if(!known){
        evidence.innerHTML='<small>'+c.op+'</small><h3>'+c.area+'</h3><p>'+c.clue+'</p>';
      }else{
        evidence.innerHTML='<small>'+c.op+'</small><h3>'+c.type+'</h3><p>'+c.sign+'</p>'+
          '<div class="kw-history"><small>Похожий случай · '+c.prev+'</small><p>'+c.story+'</p><strong>'+c.result+'</strong></div>';
        q('.kw-msg').textContent=complete===2?'Оба дефекта найдены.':'Остался ещё один дефект.';
      }
    }
    function pick(i){
      d.which=i;draw();magnify(true);
    }
    spots.forEach((b,i)=>b.onclick=()=>pick(i));
    img.onclick=e=>{
      if(dragged)return;
      const r=img.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
      if(Math.hypot((x-.096)*1.5,y-.613)<.088)pick(0);
      else if(x>.49&&x<.9&&Math.abs(y-(1.14-.886*x))<.052)pick(1);
      else q('.kw-msg').textContent=zoom?'Попробуй общий вид или выбери другую зону.':'В этой точке нет отметки. Осмотри кромку и плоскость под пазом.';
    };
    q('[data-hints]').onclick=()=>{d.hints=!d.hints;magnify(false);draw()};
    q('[data-zoom]').onclick=()=>magnify(!zoom);
    q('[data-clear]').onclick=()=>{d.which=null;d.found=[];d.reasons=[];d.hints=false;d.light=true;d.lamp=42;illuminate();magnify(false);draw()};
    for(const b of el.querySelectorAll('[data-type]'))b.onclick=()=>{
      if(!base()||d.found.includes(d.which))return;
      if(base().type!==b.dataset.type){
        q('.kw-msg').textContent='Не совпало с учебной отметкой. Сравни с описанием ещё раз.';
        return;
      }
      d.found.push(d.which);draw();magnify(false);
      q('.kw-versions button').focus({preventScroll:true});
    };
    draw();magnify(false);
  }

  function production(el,s){
    const batch=s.batch??={step:0,norm:true};
    const labels=['Записать фрезерование','Записать обработку отверстий','Учесть выпуск 20 шт.','Начать заново'];
    el.innerHTML=`
      <div class="kw-top"><strong>МП-02 · Партия 08</strong><small>Заказ · 30 шт.</small></div>
      <div class="kw-batch">
        <div class="kw-ledger">
          ${['010 · Фрезерование паза','020 · Обработка отверстий','Выпуск готовых планок'].map(label=>'<div class="kw-line"><div>'+label+'<strong></strong></div><div class="kw-track" aria-hidden="true"></div></div>').join('')}
          <button type="button" class="kw-action"></button>
        </div>
        <div class="kw-counts">
          <div aria-live="polite"></div>
          <label><input type="checkbox"> Указана норма операции 020</label>
        </div>
      </div>`;
    const box=el.querySelector('input'),action=el.querySelector('.kw-action');
    function view(){
      const stage=batch.step, processed=Math.min(2,stage)*20,made=stage===3?20:0;
      const rest=30-made;
      box.checked=batch.norm;
      action.textContent=labels[stage];
      el.querySelectorAll('.kw-line').forEach((row,i)=>{
        const count=i<stage?20:0;
        row.querySelector('strong').textContent=count+' / 30';
        row.querySelector('.kw-track').style.setProperty('--done',100*count/30+'%');
      });
      el.querySelector('.kw-counts div').innerHTML=
        '<small>Сумма по операциям</small><h3>'+processed+' шт.</h3>'+
        '<p>Готово '+made+' из 30. Осталось изготовить '+rest+' шт.</p>'+
        '<p>'+(stage===2?'Те же 20 планок прошли вторую операцию. Выпуск ещё не записан.':stage===3?'Каждая планка учтена в двух операциях, а в выпуске один раз.':'Сначала заносим работу по каждой операции. Выпуск учитывается отдельно.')+'</p>'+
        '<div class="kw-history"><small>Оценка остатка</small><p>'+(batch.norm?rest+' шт. × (4 + 2) мин/шт. = '+(rest*6)+' мин':'Нет нормы для операции 020. Оценка недоступна.')+'</p><p>Для каждой незавершённой детали учитывается весь маршрут.</p></div>';
    }
    box.onchange=()=>{batch.norm=box.checked;view()};
    action.onclick=()=>{batch.step=(batch.step+1)%4;view()};
    view();
  }
  window.mountKtWorkspace=(root,id,state,open,overview)=>{
    const el=document.createElement('div');
    el.className='kw';
    el.addEventListener('click',event=>{
      const button=event.target.closest('button[data-go]');
      if(button)open(button.dataset.go);
    });
    root.replaceChildren(el);
    ({kontur:home,products,defects,production})[id](el,state,overview);
  };
})();
