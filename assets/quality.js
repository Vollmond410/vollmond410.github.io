// Настройки действуют на буферы и циклы отрисовки сайта. Таймеры, аудио и ввод остаются нативными.
(() => {
  'use strict';
  const key = 'vollmond.graphics.1';
  const profiles = ['low', 'medium', 'high', 'max'];
  const names = ['Низкое', 'Среднее', 'Высокое', 'Максимальное'];
  const caps = [30, 60, 120];
  const compact = matchMedia('(max-width:760px), (pointer:coarse)');
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  let profile = profiles.includes(saved?.profile) ? saved.profile : 'auto';
  let fps = caps.includes(saved?.fps) ? saved.fps : 60;
  let revision = 0, dialog, updateUI, current = 'hero';
  const initial = compact.matches ? 1 : 2;
  const auto = { hero: initial, scene: initial };
  const hero = document.querySelector('.hero');
  const group = scope => scope === 'hero' ? 'hero' : 'scene';
  const level = scope => profile === 'auto' ? auto[group(scope)] : profiles.indexOf(profile);

  function resolution(scope, ceiling = 2) {
    // Масштабируем и обычные экраны с DPR 1. Ограничения на размер конкретного буфера приоритетнее.
    const dpr = window.devicePixelRatio || 1;
    const scale = [.72, 1, Math.min(1.48, Math.max(1.3, dpr)), 2][level(scope)];
    return Math.min(ceiling, scale);
  }

  function syncHero() {
    if (hero) hero.dataset.quality = ['low', 'balanced', 'full', 'max'][level('hero')];
  }

  function publish(scope) {
    syncHero();
    updateUI?.();
    window.dispatchEvent(new CustomEvent('vm-quality', { detail: { scope, profile, fps } }));
  }

  // Один локальный фильтр на цикл. Период отсчитываем от сетки, а не от запоздавшего кадра.
  // Не запускаем фоновую отрисовку ради измерений, не считаем пропусками простой и скрытую вкладку.
  function gate(scope, adaptive = true) {
    const channel = group(scope);
    let next = 0, last = null, version = -1, prev = 0;
    let start = 0, count = 0, fast = 0, good = 0;
    return function allowFrame(now) {
      if (!Number.isFinite(now)) return true;
      const frame = 1000 / fps;
      const elapsed = now - prev;
      prev = now;
      if (version !== revision || elapsed > 350 || elapsed < 0 || document.hidden) {
        next = now;
        version = revision;
        last = null;
        good = fast = 0;
      }
      if (fps === 120 && elapsed > 0 && elapsed < 11) fast = Math.min(24, fast + 1);
      if (now + .6 < next) return false;
      next += Math.max(1, Math.floor((now + .6 - next) / frame) + 1) * frame;
      if (!adaptive || profile !== 'auto' || document.hidden) return true;
      if (last == null || last !== auto[channel]) {
        last = auto[channel];
        start = now;
        count = good = 0;
        return true;
      }
      count++;
      if (now - start < 2400) return true;
      // На 60 Гц ограничение 120 не должно приводить к постоянному снижению качества.
      const target = Math.min(fps, fast >= 12 ? 120 : 60);
      const ratio = count * 1000 / ((now - start) * target);
      start = now;
      count = 0;
      good = ratio >= .94 ? good + 1 : 0;
      const step = ratio < .74 ? -1 : good >= 3 ? 1 : 0;
      const tier = Math.max(0, Math.min(3, last + step));
      if (tier !== last) {
        auto[channel] = tier;
        queueMicrotask(() => publish(channel));
      }
      return true;
    };
  }
  document.addEventListener('visibilitychange', () => { revision++; });
  window.vmQuality = { level, gate, resolution };

  function init() {
    const weather = document.querySelector('#weather-panel');
    if (!weather) return;
    dialog = document.createElement('dialog');
    dialog.id = 'vm-quality';
    dialog.setAttribute('aria-labelledby', 'vmq-title');
    const radio = (name, value, text) =>
      '<label><input type="radio" name="' + name + '" value="' + value + '"><span>' + text + '</span></label>';
    dialog.innerHTML =
      '<header><h2 id="vmq-title">Графика</h2><button type="button" aria-label="Закрыть настройки графики">Закрыть ×</button></header>' +
      '<fieldset><legend>Качество 3D и эффектов</legend><div class="vmq-levels">' +
      radio('quality', 'auto', 'Авто') + profiles.map((id, i) => radio('quality', id, names[i])).join('') +
      '</div></fieldset><p role="status"></p>' +
      '<fieldset><legend>Лимит кадров в секунду</legend><div class="vmq-fps">' +
      caps.map(value => radio('fps', value, value + ' FPS')).join('') +
      '</div></fieldset><p>Частота кадров зависит от нагрузки и частоты экрана. Скорость симуляции остаётся прежней.</p>';
    document.body.append(dialog);
    const status = dialog.querySelector('[role=status]');
    const toggle = document.querySelector('.weather-toggle');
    toggle.title = 'Погода, освещение, звук и графика';
    toggle.setAttribute('aria-label', toggle.title);
    const icon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">' +
      '<path d="M2 5h4m5 0h11M2 12h11m5 0h4M2 19h6m5 0h9"/><circle cx="8.5" cy="5" r="2.5"/>' +
      '<circle cx="15.5" cy="12" r="2.5"/><circle cx="10.5" cy="19" r="2.5"/></svg>';
    function button(home = false) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vmq-open';
      btn.innerHTML = icon + (home ? 'Графика<span></span>' : '');
      btn.title = 'Настройки графики';
      btn.setAttribute('aria-label', btn.title);
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.setAttribute('aria-controls', dialog.id);
      btn.onclick = () => {
        current = home ? 'hero' : 'scene';
        updateUI();
        dialog.showModal();
        dialog.querySelector('input:checked').focus({preventScroll:true});
      };
      return btn;
    }
    const home = button(true);
    weather.prepend(home);
    document.querySelector('#expand-work')?.before(button());
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.matches?.('dialog.vi-bench')) node.querySelector('header')?.append(button());
      }
    }).observe(document.body, { childList: true });
    const readout = home.querySelector('span');
    updateUI = () => {
      const mode = profile === 'auto' ? 'Авто' : names[level(current)];
      readout.textContent = mode + ' · ' + fps + ' FPS';
      status.textContent = profile === 'auto'
        ? 'Сейчас ' + names[level(current)].toLowerCase() + ' качество. При падении FPS детализация снизится, при стабильной частоте вырастет.'
        : 'Качество выбрано вручную. Автоподбор отключён.';
    };
    dialog.querySelector('[name=quality][value="' + profile + '"]').checked = true;
    dialog.querySelector('[name=fps][value="' + fps + '"]').checked = true;
    dialog.addEventListener('change', () => {
      const wasHero = level('hero'), wasScene = level('scene');
      profile = dialog.querySelector('[name=quality]:checked').value;
      fps = Number(dialog.querySelector('[name=fps]:checked').value);
      revision++;
      // Переключение одного FPS не должно сбрасывать позиции частиц или пересоздавать буферы.
      const changedHero = wasHero !== level('hero'), changedScene = wasScene !== level('scene');
      if (changedHero || changedScene) publish(changedHero && changedScene ? 'all' : changedHero ? 'hero' : 'scene');
      else updateUI();
      try { localStorage.setItem(key, JSON.stringify({profile, fps})); } catch {}
    });
    dialog.onkeydown = e => e.stopPropagation();
    dialog.onkeyup = e => e.stopPropagation();
    dialog.querySelector('header button').onclick = () => dialog.close();
    dialog.addEventListener('click', e => {
      const rect = dialog.getBoundingClientRect();
      if (e.target === dialog && (e.clientX < rect.left || e.clientX > rect.right ||
          e.clientY < rect.top || e.clientY > rect.bottom)) dialog.close();
    });
    dialog.onclose = () => {
      if (current === 'hero') toggle.focus({preventScroll:true});
    };
    updateUI();
    syncHero();
  }
  init();
})();
