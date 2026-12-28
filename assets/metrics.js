// Производные показатели календаря и реальные замеры из локального сканера.
(() => {
  'use strict';
  const num = new Intl.NumberFormat('ru-RU',{useGrouping:'always', maximumFractionDigits:1}).format;
  const delta = n => (n>0?'+':'')+num(n);
  const sum = counts => Object.values(counts).reduce((a,b)=>a+b,0);
  const date = iso => iso.split('-').reverse().join('.');
  const monthNames = 'Янв Фев Мар Апр Май Июн Июл Авг Сен Окт Ноя Дек'.split(' ');
  const weekdays = 'Пн Вт Ср Чт Пт Сб Вс'.split(' ');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const node = (tag, cls, text) => {
    const n=document.createElement(tag);
    if(cls) n.className=cls;
    if(text!==undefined) n.textContent=text;
    return n;
  };
  function options(select,labels,selected){
    select.replaceChildren(...labels.map((text,i)=>new Option(text,i)));
    select.selectedIndex=selected;
  }
  function activity(years) {
    // Календарь хранит один элемент на день. Серии непрерывны на стыках лет.
    const months=[], annual=[];
    let total=0,streak=0,record=0;
    const week=weekdays.map(()=>0);
    function period(label,year) {
      return {label,year,commits:0,active:0};
    }
    for (const {year,days} of [...years].sort((a,b)=>a.year-b.year)){
      const y=period(String(year),year);
      annual.push(y);
      let m;
      days.forEach((v,i)=>{
        const d=new Date(Date.UTC(year,0,i+1));
        const day=d.getUTCDate(),month=d.getUTCMonth();
        if(day===1) {
          m=period(monthNames[month]+' '+year,year);
          months.push(m);
        }
        total+=v;
        week[(d.getUTCDay()+6)%7]+=v;
        streak=v?streak+1:0;
        record=Math.max(streak,record);
        for (const p of [y,m]){
          p.commits+=v;
          p.active+=v>0?1:0;
          p.end=d.toISOString().slice(0,10);
          p.total=total;
          p.streak=streak;
          p.record=record;
          p.week=[...week];
        }
      });
      if(m && !m.end.endsWith('-12-31')){
        y.label+='*';
        if(new Date(Date.UTC(year,0,days.length+1)).getUTCDate()!==1)m.label+='*';
      }
    }
    return {months,annual};
  }

  function buildActivity(panel,data){
    const periods=activity(data.years);
    const $=s=>panel.querySelector(s);
    const axis=$('.mx-axis'), bars=$('.mx-bars'),week=$('.mx-week');
    const slider=$('.mx-slider'),play=$('.mx-play');
    const mode=$('.mx-mode'),from=$('.mx-from'),to=$('.mx-to');
    const live=$('.mx-live');
    let series, timer;
    function stop() {
      clearInterval(timer);
      timer=null;
      play.textContent='▷ История';
      play.setAttribute('aria-pressed','false');
    }
    function render(){
      const a=from.selectedIndex,b=to.selectedIndex;
      const first=series[a],last=series[b];
      // Подложка отмечает интервал, даже если период Б раньше периода А.
      bars.style.setProperty('--start',100*Math.min(a,b)/series.length+'%');
      bars.style.setProperty('--span',100*(1+Math.abs(a-b))/series.length+'%');
      slider.value=b;
      slider.setAttribute('aria-valuetext',last.label+' · '+num(last.commits));
      [...bars.children].forEach((el,i)=>{
        el.classList.toggle('mx-first',i===a);
        el.classList.toggle('mx-current',i===b);
      });
      const diff=last.commits-first.commits;
      $('.mx-values').textContent=num(first.commits)+' → '+num(last.commits);
      $('.mx-change').textContent=delta(diff)+(first.commits?'  ('+delta(100*diff/first.commits)+' %)':'');
      $('.mx-days').textContent=num(first.active)+' → '+num(last.active);
      $('.mx-days-diff').textContent=delta(last.active-first.active);
      $('.mx-end').textContent=date(last.end);
      $('.mx-total').textContent=num(last.total);
      $('.mx-streak').textContent=num(last.streak);
      $('.mx-record').textContent=num(last.record);
      const max=Math.max(1,...last.week);
      [...week.children].forEach((el,i)=>{
        el.firstChild.textContent=num(last.week[i]);
        el.style.setProperty('--level',100*last.week[i]/max+'%');
        el.classList.toggle('mx-high',last.week[i]===max);
      });
      if(!timer)live.textContent=first.label+' → '+last.label+'. Коммиты '+delta(diff)+'.';
    }
    function choose(i){
      stop();
      to.selectedIndex=i;
      render();
    }
    function setup(){
      stop();
      // При укрупнении шкалы отталкиваемся от видимой вершины каждого года.
      // При обратном переходе все его месяцы стартуют с одной высоты.
      const previous=new Map();
      if(!panel.hidden && !reduced.matches && !document.documentElement.classList.contains('paused')){
        [...bars.children].forEach((el,i)=>{
          const year=series[i].year;
          const height=parseFloat(getComputedStyle(el,'::before').height);
          previous.set(year,Math.max(previous.get(year)||0,height));
        });
      }
      series=periods[mode.value];
      const labels=series.map(p=>p.label);
      $('.mx-partial').textContent=labels.at(-1).endsWith('*')?'* По '+date(series.at(-1).end)+' включительно.':'';
      options(from,labels,Math.max(0,series.length-2));
      options(to,labels,series.length-1);
      slider.max=series.length-1;
      slider.disabled=series.length===1;
      play.disabled=slider.disabled;
      const peak=Math.max(1,...series.map(p=>p.commits));
      bars.replaceChildren(...series.map((p,i)=>{
        const bar=node('button','mx-point');
        bar.type='button';
        bar.tabIndex=-1; // Пошаговый выбор клавиатурой доступен на ползунке.
        bar.title=p.label+' · '+num(p.commits);
        bar.setAttribute('aria-label',bar.title);
        bar.style.setProperty('--level',100*p.commits/peak+'%');
        if(previous.has(p.year)){
          bar.style.setProperty('--previous',previous.get(p.year)+'px');
          bar.classList.add('mx-rescale');
        }
        bar.onclick=()=>choose(i);
        return bar;
      }));
      axis.replaceChildren();
      series.forEach((p,i)=>{
        if(i && p.year===series[i-1].year)return;
        const year=node('span','',p.year);
        year.style.left=100*i/series.length+'%';
        // Не выводим подпись, которая налезает на правую кромку.
        if(!i || i/series.length<=.89)axis.append(year);
      });
      $('.mx-peak').textContent=num(peak);
      render();
    }
    for (const name of weekdays) {
      const col=node('div');
      col.append(node('span'),node('i'),node('span','',name));
      week.append(col);
    }
    mode.onchange=setup;
    from.onchange=to.onchange=()=>{stop();render();};
    slider.oninput=()=>choose(+slider.value);
    play.onclick=()=>{
      if(timer){stop();render();return;}
      if(slider.disabled)return;
      if(to.selectedIndex===series.length-1)to.selectedIndex=0;
      from.selectedIndex=Math.max(0,to.selectedIndex-1);
      play.textContent='Ⅱ Пауза';
      play.setAttribute('aria-pressed','true');
      timer=setInterval(()=>{
        if(document.hidden||panel.hidden||document.documentElement.classList.contains('paused')){
          stop();return;
        }
        from.selectedIndex=to.selectedIndex;
        to.selectedIndex+=1;
        if(to.selectedIndex===series.length-1)stop();
        render();
      }, mode.value==='annual'?1450:490);
      render();
    };
    function allowMotion(){
      play.hidden=reduced.matches||document.documentElement.classList.contains('paused');
      if(play.hidden)stop();
    }
    reduced.addEventListener('change',allowMotion);
    new MutationObserver(allowMotion).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    new MutationObserver(()=>{if(panel.hidden)stop();}).observe(panel,{attributes:true,attributeFilter:['hidden']});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
    window.addEventListener('pagehide',stop);
    setup();
    allowMotion();
  }
  function buildHistory(panel,data){
    const $=s=>panel.querySelector(s);
    const history=data.metrics;
    if(!history?.length){
      $('.mx-snapshots').hidden=true;
      return;
    }
    const labels=history.map(r=>date(r.date));
    const from=$('.mx-old'),to=$('.mx-new'),pick=$('.mx-select');
    const compare=history.length>1;
    $('.mx-dates').hidden=!compare;
    $('.mx-empty').hidden=compare;
    $('.mx-stamp').textContent=labels.at(-1);
    options(from,labels,Math.max(0,labels.length-2));
    options(to,labels,labels.length-1);
    function draw(){
      const a=history[from.selectedIndex],b=history[to.selectedIndex];
      const key=pick.value;
      const source=key==='languages';
      const total=sum(b[key]),was=sum(a[key]);
      const rows=source?Array.from(new Set([...Object.keys(a.languages),...Object.keys(b.languages)]))
        .map(id=>[id,id]):data.files.map(({id,label})=>[id,label]);
      rows.sort(([j],[k])=>(b[key][k]||0)-(b[key][j]||0));
      const table=$('.mx-table'),head=node('tr');
      const oldShares=new Map([...table.tBodies[0].rows].map(tr=>[
        tr.dataset.id,tr.cells[0].style.getPropertyValue('--share')
      ]));
      for(const txt of [source?'Язык':'Категория','Файлы','Доля',...(source?['Строки']:[])]){
        const cell=node('th','',txt);
        cell.scope='col';
        head.append(cell);
      }
      table.tHead.replaceChildren(head);
      function field(tr,n,diff,unit=''){
        const el=node('td','',n===null?'—':num(n)+unit);
        if(compare)el.append(node('small',diff?'mx-diff':'',diff===null?'—':diff?delta(diff)+(unit?' п. п.':''):'='));
        tr.append(el);
      }
      function row(id,label) {
        const tr=node('tr');
        const n=id?(b[key][id]||0):total,old=id?(a[key][id]||0):was;
        const title=node('th','',label);
        title.scope='row';
        tr.append(title);
        field(tr,n,n-old);
        if(id){
          tr.dataset.id=id;
          const score=total?100*n/total:0;
          const previous=was?100*old/was:0;
          title.style.setProperty('--share',score+'%');
          if(!panel.hidden && !reduced.matches && !document.documentElement.classList.contains('paused') &&
              oldShares.size && oldShares.get(id)!==score+'%'){
            title.style.setProperty('--previous',oldShares.get(id)||'0%');
            title.classList.add('mx-rescale');
          }
          field(tr,score,Math.round((score-previous)*10)/10,' %');
        }else tr.append(node('td','','—'));
        if(source){
          const lineCount=record=>record.lines===null?null:id?(record.lines[id]||0):sum(record.lines);
          const count=lineCount(b),previous=lineCount(a);
          field(tr,count,count===null||previous===null?null:count-previous);
        }
        return tr;
      }
      table.tBodies[0].replaceChildren(...rows.map(([id,label])=>row(id,label)));
      table.tFoot.replaceChildren(row(null,'Всего'));
      $('.mx-lines-note').hidden=!source;
      const chart=$('.mx-history-chart');
      chart.hidden=!compare;
      if(compare){
        const peak=Math.max(1,...history.map(r=>sum(r[key])));
        // Равный шаг по замерам, без интерполяции между днями.
        if (!chart.childElementCount) {
          chart.append(...labels.map((label,i)=>{
            const bar=node('button','mx-sample');
            bar.type='button';
            bar.tabIndex=-1;
            bar.append(node('b'),node('i'),node('small','',label.slice(0,5)));
            bar.onclick=()=>{to.selectedIndex=i;draw();};
            return bar;
          }));
        }
        chart.dataset.key=key;
        [...chart.children].forEach((el,i)=>{
          const count=sum(history[i][key]);
          el.title=labels[i]+' · '+num(count);
          el.setAttribute('aria-label',el.title);
          el.style.setProperty('--level',100*count/peak+'%');
          el.firstChild.textContent=num(count);
          el.classList.toggle('mx-first',i===from.selectedIndex);
          el.classList.toggle('mx-current',i===to.selectedIndex);
        });
        const selected=chart.children[to.selectedIndex];
        chart.scrollLeft=selected.offsetLeft-(chart.clientWidth-selected.offsetWidth)/2;
        $('.mx-interval').textContent=labels[0]+' — '+labels.at(-1)+' · Замеров '+num(labels.length);
      }
    }
    pick.onchange=from.onchange=to.onchange=draw;
    draw();
    new MutationObserver(()=>{if(!panel.hidden)draw();}).observe(panel,{attributeFilter:['hidden']});
    // Строки доступны и в основной вкладке языков.
    const languagePage=document.getElementById('languages');
    const link=node('button','mx-more','Непустые строки · '+num(sum(history.at(-1).lines))+'  →');
    link.type='button';
    link.onclick=()=>{
      document.querySelector('[data-tab="metrics"]').click();
      pick.value='languages';
      draw();
      pick.focus({preventScroll:true});
      $('.mx-snapshots').scrollIntoView({block:'start',behavior:'instant'});
    };
    languagePage?.querySelector('.note')?.before(link);
  }

  window.mountMetrics = data=>{
    const tabs=document.querySelector('#stats .tabs'),charts=document.querySelector('#stats .charts');
    if(!tabs||!charts||document.getElementById('metrics'))return;
    const toggle=node('button','','Динамика');
    toggle.type='button';
    toggle.dataset.tab='metrics';
    toggle.setAttribute('aria-controls','metrics');
    toggle.setAttribute('aria-pressed','false');
    const panel=node('section','mx');
    panel.id='metrics';
    panel.hidden=true;
    panel.setAttribute('aria-label','Динамика проекта');
    for(const name of ['animationend','animationcancel']){
      panel.addEventListener(name,event=>event.target.classList.remove('mx-rescale'));
    }
    panel.innerHTML=`
      <header class="mx-head">
        <h3>Сравнение периодов</h3>
        <select class="mx-mode" aria-label="Группировка">
          <option value="months">По месяцам</option><option value="annual">По годам</option>
        </select>
      </header>
      <div class="mx-layout">
        <div>
          <div class="mx-graph">
            <div class="mx-peak"></div>
            <div class="mx-bars" role="group" aria-label="Количество коммитов"></div>
          </div>
          <div class="mx-axis"></div>
          <div class="mx-playback">
            <button type="button" class="mx-play" aria-pressed="false" title="Воспроизвести историю активности">▷ История</button>
            <input class="mx-slider" aria-label="Период для сравнения" type="range" min="0" step="1">
          </div>
        </div>
        <div>
          <div class="mx-pair">
            <label>Период А<select class="mx-from"></select></label>
            <label>Период Б<select class="mx-to"></select></label>
          </div>
          <div class="mx-results">
            <div><span>Коммиты</span><strong class="mx-values"></strong><small class="mx-change"></small></div>
            <div><span>Активные дни</span><strong class="mx-days"></strong><small class="mx-days-diff"></small></div>
          </div>
          <div class="mx-partial"></div>
          <div class="mx-live" role="status"></div>
        </div>
      </div>
      <div class="mx-layout mx-since">
        <div>
          <h4>С начала наблюдений по <span class="mx-end"></span></h4>
          <div class="mx-counts">
            <div>Коммиты<strong class="mx-total"></strong></div>
            <div>Серия, дней<strong class="mx-streak"></strong></div>
            <div>Рекорд, дней<strong class="mx-record"></strong></div>
          </div>
        </div>
        <div>
          <h4>Коммиты по дням недели</h4>
          <div class="mx-week"></div>
        </div>
      </div>
      <div class="mx-snapshots">
        <header class="mx-head">
          <h3>История снимков</h3>
          <select class="mx-select" aria-label="Данные снимков">
            <option value="languages">Исходники</option><option value="files">Файлы базы</option>
          </select>
        </header>
        <p class="mx-empty">Первый замер · <span class="mx-stamp"></span>. Сравнение появится после сканирования в другой день.</p>
        <div class="mx-dates">
          <div class="mx-pair">
            <label>Снимок А<select class="mx-old"></select></label>
            <label>Снимок Б<select class="mx-new"></select></label>
          </div>
          <p class="mx-interval"></p>
          <div class="mx-history-chart" role="group" aria-label="Файлы по замерам. Выбрать снимок Б"></div>
          <p>Показан второй снимок. Под числами — разница с первым. На динамику влияет и выбор папок.</p>
        </div>
        <table class="mx-table" aria-label="Состав снимка">
          <thead></thead><tbody></tbody><tfoot></tfoot>
        </table>
        <p class="mx-lines-note">Учитываются непустые строки исходников, включая комментарии. Прочерк в столбце строк означает, что для замера или сравнения нет данных.</p>
      </div>`;
    buildActivity(panel,data);
    buildHistory(panel,data);
    tabs.append(toggle);
    charts.append(panel);
  };
})();
