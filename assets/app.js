(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const root = document.documentElement;
  root.classList.remove('no-js');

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

  function portfolio() {
    const dialog = $('#work');
    const demo = $('.work-demo');
    const modes = $('.work-modes');
    // [key, tab, title, personal context, interaction, optional note]
    const work = {
      kontur: [
        ['analysis','Разбор УП','Анализатор программ','В КОНТУРЕ я связал исходный текст программы с пояснениями команд и параметров. В этом примере разбор работает прямо в браузере.','Нажми на слово в программе. Чтобы разобрать другой фрагмент, выбери «Изменить».','Статический разбор учебного примера FANUC. Выполнение программы не моделируется.'],
        ['compare','Сравнение A/B','Два режима резания','Вместо двух отдельных расчётов можно сравнить подачу, съём материала и расчётное время одного и того же прохода.','Измени подачу на зуб в одном варианте и посмотри, как изменятся графики.'],
        ['milling','Фрезерование','Где работает фреза','В калькуляторе выбор операции меняет схему контакта инструмента с заготовкой. На схеме видна разница между открытой поверхностью и закрытым карманом.','Выбери поверхность и перемести фрезу по траектории.'],
        ['edm','DK7755','Проволочная резка','В КОНТУРЕ можно подобрать карту обработки по материалу и толщине заготовки, а затем проверить её источник.','Поменяй толщину и проход. Сравни точное совпадение с ближайшими строками.','Учебные карты. Параметры генератора и рабочие настройки станка исключены.'],
        ['guide','FANUC / GSK','Один код, разные задачи','Одинаковая запись в программах для разных стоек может обозначать разные действия. В справочнике я разделил команды по типам систем.','Выбери код и сравни обе карточки. Обрати внимание на тип станка.','Примеры для фрезерного FANUC и токарного GSK980TDi.'],
        ['feed','Подача','Минутная подача','В этом примере обороты остаются постоянными. Количество зубьев и подача на каждый зуб определяют, какой путь фреза проходит за минуту.','Меняй параметры и следи за рисунком инструмента и подстановкой в формулу.']
      ],
      cad: [
        ['sprocket','3D-сборка','Звёздочка конвейера','Для этого узла я подготовил в КОМПАС-3D втулки, лопасти и проставки. На сборке видно, как детали собраны на общей оси.','Поверни модель, разнеси детали ползунком и выбери одну группу для подсветки.','Интерактивная реконструкция по материалам проекта. Пропорции условные.'],
        ['gallery','КОМПАС-3D','Сборка и разнос','Два исходных вида проекта. В собранном состоянии хорошо виден профиль лопастей. На втором изображении виден порядок установки деталей.','Переключай ракурсы, чтобы сопоставить узел с его компонентами.','Изображения из проекта КОМПАС-3D.'],
        ['cam','ADEM','Внутренняя втулка','Из сборки звёздочки в ADEM вынесена отдельная деталь — внутренняя втулка. Здесь я показываю её форму и расположение отверстий.','Переключай слои схемы от заготовки до отверстий на фланце.','Условная схема геометрии. Траектории производственной программы не воспроизводятся.'],
        ['cad','Чертёж','Чертёж фланца','Моделирую детали, собираю узлы и оформляю рабочие чертежи. Изменение геометрии можно проследить сразу на двух видах.','Измени число отверстий и диаметр окружности. Сравни вид сверху и разрез.','Самостоятельный учебный эскиз.']
      ],
      cnc: [
        ['cnc','ЧПУ','Обработка на ЧПУ','Готовлю токарные программы для GSK и фрезерные для SINO V-10B с FANUC. Для проволочной резки на DK7755 работаю с AutoCut.','Выбери вид обработки и сравни, как формируется поверхность детали.','Условные схемы трёх процессов.']
      ],
      docs: [
        ['docs','Панели','Справочник станков','В КОНТУРЕ я собрал техническую документацию станков. Для быстрого поиска у каждой клавиши есть короткое пояснение. Здесь показан фрагмент справочника для SINO V-10B со стойкой FANUC 0i-MF Plus.','Выбери клавиатуру стойки или пульт станка. Нажми на клавишу, чтобы узнать её назначение.','Упрощённая схема. Полные инструкции по работе со станком смотри в документации производителя.']
      ],
      devices: [
        ['pda','3D-КПК','Полевой КПК','В Ashes World карта заданий и журнал доступны на экране устройства в руках персонажа. Для него я разработал семь оформлений интерфейса.','Разверни КПК, переключи тему и открой карту. Выключи и снова включи его, чтобы услышать сигналы запуска и готовности.'],
        ['shells','Корпуса','Мастерская КПК','У одного устройства может быть разный характер. От литого корпуса до собранного из запчастей радиотерминала меняются силуэт, материалы и крепления.','Выбери один из 12 вариантов. Поверни его, чтобы рассмотреть торцы и заднюю крышку.'],
        ['cassette','Плеер','Кассетный плеер','В Ashes World за каждую команду отвечает отдельная деталь 3D-модели. Открытие крышки ставит плеер на паузу, а при перемотке катушки крутятся быстрее.','Нажми на кнопку пуска на корпусе. Чтобы сменить запись, открой крышку и выбери кассету. Потяни за корпус для поворота.','Модель и звуки механики из s-cassette. На выбор три полные записи.']
      ],
      systems: [
        ['barn','Находки','Находки в амбарах','Игрок слышит о заброшенном транспорте по радио. Сначала предстоит понять, где находится укрытие, и только потом увидеть машину.','Прими сообщение, выбери точку на карте по подсказке и открой ворота.'],
        ['restoration','Пикап','Восстановление','Найденную машину можно восстановить на месте или доставить на приёмку. Для портфолио я показал, как меняется внешний вид одного пикапа.','Переключай этапы от находки до готовой машины.'],
        ['race','Гонки','Гоночная сеть','Для Ashes World я объединил создание трасс, заезды и результаты в одном интерфейсе.','Расставь точки маршрута и запусти заезд. Сравни время трёх участников.','Условный заезд на вымышленной трассе.'],
        ['gather','Ресурсы','От породы к металлу','В системе добычи у каждого действия есть результат. Игрок может прервать процесс, а промывка иногда заканчивается без находки.','Собери руду, промой её и переплавь находку. Следи за содержимым инвентаря.']
      ],
      world: [
        ['camp','Локации','Сборка локации','В редакторе мира можно собрать целый участок из заранее подобранных групп объектов и сравнить несколько компоновок на одном месте.','Выбери лагерь, склад или мастерскую. Смени планировку и сравни положение построек.'],
        ['brush','Кисть','Кисть окружения','Для наполнения местности я добавил инструмент, который размещает группу объектов за один мазок.','Задай радиус и плотность, проведи по карте и попробуй отменить мазок.'],
        ['ui','Объекты','Редактор объектов','Перемещение объекта в сцене связано с его координатами и поворотом на карте.','Перетащи здание, разверни его ползунком и верни в исходное положение.'],
        ['world','Мосты','Сборка моста','В редакторе задаются границы будущего моста. Длина и угол каждой секции зависят от того, как между берегами проходит дорога.','Измени изгиб и число секций, чтобы увидеть стыки соседних пролётов.'],
        ['hideouts','Укрытия','Модели укрытий','Обычные и компактные укрытия позволяют вписать находки с транспортом в разные участки карты. Для подвижных ворот нужно оставить место перед въездом.','Выбери гараж, контейнер или сарай. Сравни размеры, открой ворота и посмотри на укрытие сверху.'],
        ['shelter','Гараж','Гараж в разрезе','Для Ashes World моделирую постройки, в которых игроки находят транспорт. Продумываю габариты, расположение ворот и пространство вокруг машины.','Поверни гараж и сними крышу, чтобы рассмотреть мастерскую.']
      ],
      depth: [
        ['depth','Объёмный интерфейс','Механик в ангаре','Когда ты подходишь к механику, рядом появляется табличка. Она остаётся на месте, даже если обойти персонажа с другой стороны.','Нажми «Подойти». Проведи по сцене в сторону или используй A и D. Клавиши W и S меняют расстояние, E открывает подробности.','Самостоятельная 3D-сцена по мотивам Ashes World. Кнопка «Исходный кадр» покажет скриншот из игры.']
      ]
    };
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
    function mount({id,group}) {
      if(['cad','world','ui'].includes(id)) return window.mountWorkDemo(demo,id);
      if(['cnc','feed'].includes(id)) return window.mountEngineeringDemo(demo,id==='feed'?'kontur':'cnc');
      if(id==='depth') return window.mountAirfield(demo);
      if(id==='cassette') return window.mountCassette(demo);
      if(['sprocket','cam','gallery','docs'].includes(id)) return window.mountExhibit(demo,id);
      if(id==='shelter') return window.mountShelterDemo(demo);
      if(id==='restoration') return window.mountRestorationDemo(demo);
      if(group==='kontur') return window.mountKontur(demo,id);
      if(group==='devices') return window.mountDevice(demo,id);
      return window.mountAsh(demo,id);
    }
    let current, cleanup;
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
      $('#work-label').textContent=(item.section==='hobby'?'Хобби / ':'Работа / ')+item.card.querySelector('strong').textContent;
      $('#work-title').textContent=item.title;
      $('#work-text').textContent=item.text;
      $('#work-task').textContent=item.task;
      $('#work-note').textContent=item.note || (item.group==='kontur'?'Учебные данные. Для настройки станка не предназначены.':'Демонстрационная версия для портфолио Ashes World.');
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
      cleanup=mount(item);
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
    linkedExample();
  }
  const number = n => n.toLocaleString('ru-RU', {useGrouping: 'always'});
  const date = stamp => new Date(stamp).toLocaleDateString('ru-RU', {timeZone:'UTC'});
  const sum = (items, field) => items.reduce((v, item) => v + item[field], 0);
  const plural = new Intl.PluralRules('ru');
  const contributions = value => number(value) + ' ' + ({
    one:'вклад', few:'вклада', many:'вкладов'
  })[plural.select(value)];
  function choose(buttons, selected) {
    for (const button of buttons) button.setAttribute('aria-pressed', button === selected);
  }

  const commits = value => number(value) + ' ' + ({
    one:'коммит', few:'коммита', many:'коммитов'
  })[plural.select(value)];
  const countAll = values => values.reduce((a,b) => a+b, 0);

  function yearRow({year, values}, format) {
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
      cell.title = date(day) + ' · ' + format(value);
      cell.setAttribute('aria-label', cell.title);
      grid.append(cell);
    }
    pane.append(months, grid);
    row.append(heading, pane);
    return row;
  }

  function calendar({years, asOf, repositoryCount}) {
    const grid = $('#calendar');
    const output = $('#day-focus');
    const picker = $('#pick-date');
    const group = $('#years');
    let mode = 'days';
    let selected = years;
    const filters = [null, ...years].map(entry => {
      const button = make('button', '', entry ? entry.year : 'Все');
      button.type = 'button';
      group.append(button);
      button.addEventListener('click', () => {
        choose(filters, button);
        selected = entry ? [entry] : years;
        render();
      });
      return button;
    });
    function render() {
      const entries = selected.map(entry => ({year:entry.year, values:entry[mode]}));
      const format = mode === 'days' ? contributions : commits;
      const all = entries.flatMap(entry => entry.values);
      const active = all.filter(Boolean).length;
      const days = {one:'активный день', few:'активных дня', many:'активных дней'};
      $('#period').textContent = format(countAll(all)) + ' · ' + number(active) + ' ' + days[plural.select(active)];
      grid.replaceChildren(...entries.map(entry => yearRow(entry, format)));
      picker.min = Math.min(...entries.map(y => y.year)) + '-01-01';
      const last = Math.max(...entries.map(y => y.year)) + '-12-31';
      picker.max = last < asOf ? last : asOf;
      const stamp = picker.value && picker.validity.valid ? picker.value : picker.max;
      select(grid.querySelector('[data-date="' + stamp + '"]'));
      $('#snapshot').textContent = date(picker.min) + ' — ' + date(picker.max) + '. ' + (mode === 'days'
        ? 'Календарь профиля GitHub включает коммиты и другие вклады. Выбери день, чтобы увидеть точное число.'
        : 'Мои коммиты по дате авторства. Локальных репозиториев в выборке — ' + repositoryCount + '. Повторяющиеся коммиты учтены один раз.');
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
    render();
    return next => {
      if (next === mode) return;
      mode = next;
      render();
    };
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

  function statistics(data) {
    if (!data || !data.years?.length) {
      $('.no-data').hidden = false;
      return;
    }
    const {years, languages, files} = data;
    const total = countAll(years.flatMap(entry => entry.days));
    $('#headline-data').textContent = contributions(total) + ' с ' + Math.min(...years.map(y => y.year)) + ' года';
    $('#total').textContent = number(total);
    $('#commit-count').textContent = number(countAll(years.flatMap(entry => entry.commits)));
    $('#files').textContent = number(sum(languages, 'count'));
    $('#base-files').textContent = number(sum(files, 'count'));
    $('#stat-content').hidden = false;
    const tabs = $$('[data-tab]');
    const units = $$('[data-unit]');
    const switchHistory = calendar(data);
    tabs.forEach(tab => tab.addEventListener('click', () => {
      choose(tabs, tab);
      for (const t of tabs) document.getElementById(t.dataset.tab).hidden = t.dataset.tab !== tab.dataset.tab;
      if (tab.dataset.history) switchHistory(tab.dataset.history);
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
