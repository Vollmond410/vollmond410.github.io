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

  function atmosphere() {
    const canvas = $('#rain');
    const ctx = canvas.getContext('2d');
    const button = $('.motion');
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let paused = media.matches;
    let visible = true;
    let frame = 0, last = 0;
    let width, height, drops;

    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const ratio = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      drops = Array.from({length: Math.min(600, Math.round(width * height / 2750))}, () => ({
        x: Math.random() * width, y: Math.random() * height, size: 4 + Math.random() * 22
      }));
    }

    function rain(time) {
      frame = requestAnimationFrame(rain);
      const dt = Math.min(time - last, 65);
      if (dt < 30) return;
      last = time;
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = 'rgba(217,230,240,.48)';
      ctx.lineWidth = .72;
      ctx.beginPath();
      for (const drop of drops) {
        const shift = dt * (.29 + .03 * drop.size);
        drop.y += shift;
        drop.x -= .24 * shift;
        if (drop.y > height + drop.size) { drop.y = -drop.size; drop.x = Math.random() * width; }
        if (drop.x < -drop.size) drop.x = width;
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x + .24 * drop.size, drop.y - drop.size);
      }
      ctx.stroke();
    }

    function refresh() {
      cancelAnimationFrame(frame);
      root.classList.toggle('paused', paused);
      button.title = paused ? 'Включить анимацию' : 'Остановить анимацию';
      button.setAttribute('aria-label', button.title);
      if (ctx && !paused && visible && !document.hidden) frame = requestAnimationFrame(rain);
    }

    if (ctx) {
      resize();
      new ResizeObserver(resize).observe(canvas);
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        refresh();
      }).observe(canvas);
    }
    button.addEventListener('click', () => { paused = !paused; refresh(); });
    media.addEventListener('change', () => { paused = media.matches; refresh(); });
    document.addEventListener('visibilitychange', refresh);
    refresh();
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

  function portfolio() {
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
        cleanup=window[mount](demo,id==='feed'?'kontur':id);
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
      demo.removeAttribute('aria-busy');
      if(typeof cleanup==='function') cleanup();
      cleanup=null;
      demo.replaceChildren();
    }
    function open(id, focusTab=false) {
      const item=byId.get(id);
      if(!item) return;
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
      current=item;
      const active=modes.querySelector('[data-mode="'+id+'"]');
      choose([...modes.children],active);
      if(!dialog.open) dialog.showModal();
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
    const unit = {one:'неделю', few:'недели', many:'недель'}[plural.select(weeks.length)];
    $('.hero-stats').title = 'Активность за ' + weeks.length + ' ' + unit + ' · Вся статистика';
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
    const tabs = $$('[data-tab]');
    const units = $$('[data-unit]');
    calendar(data);
    tabs.forEach(tab => tab.addEventListener('click', () => {
      choose(tabs, tab);
      for (const t of tabs) document.getElementById(t.dataset.tab).hidden = t !== tab;
    }));
    units.forEach(button => button.addEventListener('click', () => {
      choose(units, button);
      bars($('#language-bars'), languages, button.dataset.unit);
    }));
    bars($('#language-bars'), languages, 'count');
    fileChart(data);
  }

  navigation();
  portfolio();
  statistics(window.VOLLMOND_STATS);
  atmosphere();
})();
