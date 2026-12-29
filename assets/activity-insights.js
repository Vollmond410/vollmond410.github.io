// Срезы из stats.js. У календаря активности нет часовых отметок.
(() => {
  'use strict';
  const number = n => n.toLocaleString('ru-RU');
  const pair = n => String(n).padStart(2, '0');
  const sum = values => values.reduce((a, b) => a + b, 0);
  const el = (tag, cls, label) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (label != null) node.textContent = label;
    if (tag === 'button') node.type = 'button';
    return node;
  };
  const button = (label, cls) => el('button', cls, label);
  const mark = (node, state) => node.setAttribute('aria-pressed', String(state));
  const group = (title, labels) => {
    const parent = el('div', 'years ix-choices');
    parent.setAttribute('role','group');
    parent.setAttribute('aria-label', title);
    labels.forEach(label => parent.append(button(label)));
    return parent;
  };

  function clock(data) {
    const parent = document.querySelector('#activity'), years = parent?.querySelector('#years');
    if (!parent || !years || parent.querySelector('#ix-clock')) return;
    const tools = parent.querySelector('.st-tools') || years;
    const toggle = button('По часам', 'ix-clock-switch'), panel = el('section', 'ix-clock');
    panel.id = 'ix-clock';
    panel.setAttribute('aria-label', 'Коммиты по дням недели и часам');
    toggle.setAttribute('aria-controls', panel.id);
    toggle.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    tools.insertBefore(toggle, tools.querySelector('.st-peak'));
    (tools === years ? years.closest('header') : tools).after(panel);
    const source = data.commitClock;
    const head = el('div', 'ix-top'), heading = el('h4'), steps = group('Интервал времени', ['1 ч','3 ч']);
    const days = ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
    const brief = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
    const media = matchMedia('(max-width: 760px)');
    let step = media.matches ? 3 : 1, active, selected;
    const stamp = mins => 'UTC' + (mins < 0 ? '−' : '+') + pair(Math.floor(Math.abs(mins) / 60)) + ':' + pair(Math.abs(mins) % 60);
    const sourceNote = el('p', 'ix-source');
    const slots = el('div', 'ix-scroll'), grid = el('div', 'ix-grid'), detail = el('output','ix-detail');
    grid.setAttribute('role','group');
    grid.setAttribute('aria-label','Число коммитов по времени автора. Стрелки перемещают выбор.');
    slots.append(grid);
    function paint() {
      if (panel.hidden) return;
      const periods = Object.keys(source?.years || {}).sort();
      const year = years.querySelector('[aria-pressed=true]')?.textContent.trim();
      const single = /^\d{4}$/.test(year);
      const slice = single ? [year] : periods;
      const hours = Array.from({length:168}, (_, i) => sum(slice.map(key => source?.years?.[key]?.[i] || 0)));
      const total = sum(hours);
      const coverage = source ? 'Локальные репозитории Git · ' + source.available + ' из ' + source.expected +
        '. ' + (source.stale ? 'Часть источников недоступна, показан сохранённый замер. ' : '') +
        'Учтены уникальные коммиты по адресу автора с 2023 года. Календарь GitHub включает и другие действия.' : '';
      sourceNote.textContent = coverage;
      if (!total) {
        const empty = el('p', 'ix-empty', single ? 'За ' + year + ' год нет коммитов с известным временем. ' :
          'Пока нет локальной истории с отметками времени. По дневному календарю часы определить нельзя.');
        if (single && periods.length) {
          const all = button('Показать все годы');
          all.onclick = () => years.querySelector('button').click();
          empty.append(all);
        }
        panel.replaceChildren(empty, sourceNote);
        return;
      }
      const cols = 24 / step;
      const counts = Array.from({length:cols * 7}, (_, i) => sum(hours.slice(i * step, (i + 1) * step)));
      const columns = Array.from({length:cols}, (_, i) => sum(brief.map((_, d) => counts[d * cols + i])));
      const peak = Math.max(...counts), high = Math.max(...columns);
      const zone = source.offsets.map(stamp).join(', ');
      heading.replaceChildren('Коммиты в Git · ', el('strong', '', number(total)), ' · ' + (single ? year : periods.join(', ')));
      head.replaceChildren(heading, steps);
      [...steps.children].forEach((b, i) => mark(b, step === (i ? 3 : 1)));
      panel.replaceChildren(head, slots, detail, sourceNote);
      sourceNote.textContent = 'Время автора · ' + zone + '. ' + coverage;
      grid.classList.toggle('ix-hourly', step === 1);
      grid.style.setProperty('--ix-cols', cols);
      grid.replaceChildren(el('span'));
      columns.forEach((value,i) => {
        const label = el('span','ix-hour',pair(i * step));
        label.style.setProperty('--ix-height', value / high * 100 + '%');
        label.title = 'За все дни · ' + number(value);
        grid.append(label);
      });
      grid.append(el('span','ix-count','Всего'));
      const cells = [];
      const describe = index => {
        const start = index % cols * step;
        return days[Math.floor(index / cols)] + ' · ' + pair(start) + ':00–' + pair(start + step) + ':00';
      };
      brief.forEach((day, d) => {
        grid.append(el('span', 'ix-weekday', day));
        for (let h=0; h<cols; h++) {
          const index = d * cols + h, value = counts[index];
          const cell = button('', 'ix-cell');
          cell.setAttribute('aria-label', describe(index) + ' · коммитов ' + number(value));
          cell.style.setProperty('--ix-intensity', (value ? 15 + Math.sqrt(value / peak) * 85 : 0) + '%');
          cell.tabIndex = -1;
          mark(cell, false);
          cell.onpointerenter = event => {
            if (event.pointerType === 'mouse' && !grid.contains(document.activeElement)) inspect(index);
          };
          cell.onfocus = cell.onclick = () => inspect(index);
          cells.push(cell);
          grid.append(cell);
        }
        grid.append(el('span','ix-count', number(sum(counts.slice(d * cols, (d + 1) * cols)))));
      });
      function inspect(index) {
        if (active) {
          mark(active, false);
          active.tabIndex = -1;
        }
        selected = index;
        active = cells[index];
        mark(active, true);
        active.tabIndex = 0;
        const percent = (100 * counts[index] / total).toLocaleString('ru-RU',{maximumFractionDigits:1});
        detail.replaceChildren(el('span','',describe(index)),el('strong','','Коммитов · ' + number(counts[index]) + ' / ' + percent + ' %'),
          el('span','','Все дни в эти часы · ' + number(columns[index % cols])));
      }
      grid.onkeydown = event => {
        const next = {ArrowLeft:selected-1, ArrowRight:selected+1, ArrowUp:selected-cols, ArrowDown:selected+cols,
          Home:0, End:cells.length-1}[event.key];
        if (next == null) return;
        event.preventDefault();
        cells[next]?.focus();
      };
      inspect(counts.indexOf(peak));
    }
    [...steps.children].forEach((b, i) => b.onclick = () => {
      step = i ? 3 : 1;
      paint();
      b.focus({preventScroll:true});
    });
    toggle.onclick = () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      paint();
    };
    media.addEventListener('change', () => {step = media.matches ? 3 : 1; paint();});
    new MutationObserver(paint).observe(years,{subtree:true, attributeFilter:['aria-pressed']});
  }

  const shortDate = stamp => stamp.split('-').reverse().join('.');
  function trend(data) {
    const parent = document.querySelector('#languages'), header = parent?.querySelector('.chart-top');
    if (!header || parent.querySelector('#ix-trend')) return;
    let views = header.querySelector('.metal-views');
    if (!views) {
      views = group('Вид диаграммы языков',['Полосы']);
      views.classList.add('metal-views');
      views.firstChild.dataset.chart = 'bars';
      mark(views.firstChild,true);
      header.querySelector('.years').before(views);
    }
    const panel = el('section','ix-trend'), open = button('История','ix-trend-switch');
    panel.id = 'ix-trend';
    panel.hidden = true;
    panel.setAttribute('aria-label','Динамика языков по замерам');
    open.setAttribute('aria-controls',panel.id);
    open.dataset.chart = 'history';
    mark(open,false);
    const others = [...views.children];
    others.forEach(b => b.addEventListener('click', () => {
      parent.classList.remove('ix-trending');
      panel.hidden = true;
      mark(open,false);
      others.forEach(item => mark(item,item === b));
    }));
    views.append(open);
    header.after(panel);
    const samples = (data.metrics || []).filter(item => item.languages);
    const languages = [...new Set([...(data.languages || []).map(x => x.name), ...samples.flatMap(x => Object.keys(x.languages))])];
    const head = el('div','ix-top'), title = el('h4'), units = group('Единицы измерения',['Файлы','Строки']);
    head.append(title,units);
    const chart = el('div','ix-chart'), line = el('div','ix-line'), list = el('div','ix-list');
    const status = el('output','ix-detail'), note = el('p','ix-source');
    const start = el('span'),end = el('span');
    const dates = el('div','ix-dates');
    dates.append(start,end);
    let name = languages[0], metric = 'languages', dateIndex = samples.length - 1;
    const value = (sample, key) => sample[metric] == null ? null : sample[metric][key] ?? 0;
    const format = n => n == null ? '—' : number(n);
    const change = (a,b) => a == null || b == null ? '—' : (b>a ? '+' : '') + number(b-a);
    const scale = samples.map(item => Date.parse(item.date));
    const x = scale.map(t => 100 * (t - scale[0]) / (scale.at(-1) - scale[0] || 1));
    chart.append(line, dates);
    const rowData = languages.map(key => {
      const row = button('','ix-row');
      row.append(el('span','',key), el('span','ix-mini'),el('span'),el('span'),el('strong'));
      row.onclick = () => { name = key; render(); };
      return {row,key};
    });
    const rowHead = el('div','ix-row ix-labels');
    ['Язык','Замеры','Начало','Конец','Δ'].forEach(word => rowHead.append(el('span','',word)));
    list.append(rowHead,...rowData.map(item => item.row));

    // Время по X пропорционально датам. Разрыв линии означает отсутствие замера.
    function graph(target, values, small) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 1000 100');
      svg.setAttribute('preserveAspectRatio','none');
      svg.setAttribute('aria-hidden','true');
      const available = values.filter(v => v != null);
      const min = Math.min(...available), max = Math.max(...available);
      const at = i => max === min ? 50 : 94 - (values[i] - min) / (max - min) * 88;
      const path = document.createElementNS(svg.namespaceURI,'path');
      path.setAttribute('d',values.map((v,i) => v == null ? '' :
        (values[i-1] == null ? 'M' : 'L') + 10*x[i] + ' ' + at(i)).join(' '));
      svg.append(path);
      target.replaceChildren(svg);
      if (small) return;
      const dots = values.map((v,i) => {
        const dot = button('','ix-dot');
        dot.style.left = x[i] + '%';
        dot.style.setProperty('--ix-pos', (v == null ? 100 : at(i)) + '%');
        dot.classList.toggle('ix-unknown',v == null);
        dot.tabIndex = -1;
        mark(dot,false);
        dot.setAttribute('aria-label', shortDate(samples[i].date) + ' · ' + (v == null ? 'нет замера' : number(v)));
        dot.onfocus = dot.onclick = () => select(i);
        target.append(dot);
        return dot;
      });
      function select(i) {
        mark(dots[dateIndex],false);
        dots[dateIndex].tabIndex = -1;
        dateIndex = i;
        mark(dots[i],true);
        dots[i].tabIndex = 0;
        const previous = values.slice(0,i).findLastIndex(v => v != null);
        status.replaceChildren(el('span','',shortDate(samples[i].date)),el('strong','',values[i] == null ?
          'Нет замера' : name + ' · ' + number(values[i])),
          el('span','', previous !== -1 && values[i] != null ?
          change(values[previous],values[i]) + ' с ' + shortDate(samples[previous].date) : ''));
      }
      line.onkeydown = event => {
        const i = {Home:0,End:dots.length - 1,ArrowRight:dateIndex+1,ArrowLeft:dateIndex-1}[event.key];
        if (i == null) return;
        event.preventDefault();
        dots[i]?.focus();
      };
      const track = event => {
        const bounds = line.getBoundingClientRect();
        const pos = (event.clientX - bounds.left) / bounds.width * 100;
        const near = x.reduce((j,v,i) => Math.abs(v-pos) < Math.abs(x[j]-pos) ? i : j, 0);
        if (near !== dateIndex) select(near);
      };
      line.onpointermove = event => {
        if (event.pointerType === 'mouse' && !line.contains(document.activeElement)) track(event);
      };
      // Нажатие Enter на точке синтезирует click без координат.
      line.onclick = event => { if (event.detail && event.target === line) track(event); };
      select(dateIndex);
      if (available.length) {
        const high = el('span','ix-high',number(max));
        target.append(high);
        if (max !== min) target.append(el('span','ix-low',number(min)));
      }
    }
    function render() {
      const files = metric === 'languages';
      const valid = samples.filter(item => item[metric] != null);
      title.textContent = 'Замеры · ' + valid.length + ' из ' + samples.length;
      mark(units.children[0],files);
      mark(units.children[1],!files);
      panel.replaceChildren(head);
      if (valid.length < 2) {
        panel.append(el('p','ix-empty', (valid.length ?
          'Есть один замер от ' + shortDate(valid[0].date) + '. ' : '') +
          'Для сравнения нужны два замера за разные дни.'));
        return;
      }
      panel.append(chart,status,list,note);
      start.textContent = shortDate(samples[0].date);
      end.textContent = shortDate(samples.at(-1).date);
      graph(line,samples.map(item => value(item,name)),false);
      rowData.forEach(({row,key}) => {
        mark(row,key === name);
        const first = value(valid[0],key), last = value(valid.at(-1),key);
        graph(row.children[1],samples.map(item => value(item,key)),true);
        row.children[2].textContent = format(first);
        row.children[3].textContent = format(last);
        row.children[4].textContent = change(first,last);
        row.children[4].classList.toggle('ix-up',last > first);
        row.setAttribute('aria-label',key + ' · ' + format(first) + ' → ' + format(last) + ', изменение ' + change(first,last));
      });
      note.textContent = 'Сравнение замеров исходников за ' + shortDate(valid[0].date) + ' — ' +
        shortDate(valid.at(-1).date) + '. ' + (files ? 'Считаются файлы каждого языка.' :
        'Учтены непустые строки, включая комментарии.') + ' У каждого языка своя шкала.' +
        (valid.length < samples.length ? ' Пустые точки отмечают даты без данных.' : '');
    }
    [...units.children].forEach((b, i) => b.onclick = () => {
      metric = i ? 'lines' : 'languages';
      render();
      b.focus({preventScroll:true});
    });
    open.onclick = () => {
      if (!panel.hidden) return;
      const pinned = parent.querySelector('#language-bars [aria-pressed=true] span');
      if (languages.includes(pinned?.textContent)) name = pinned.textContent;
      parent.classList.add('ix-trending');
      panel.hidden = false;
      others.forEach(b => mark(b,false));
      mark(open,true);
      render();
    };
  }
  window.vmActivityInsights = data => {
    clock(data);
    trend(data);
  };
})();
