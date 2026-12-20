// Якоря ведут к разделам, не скрывая работы и не меняя адреса примеров.
function mountPortfolioJumps() {
  const list = document.querySelector('#portfolio .roles');
  const roles = [...list.querySelectorAll('.role')];
  const nav = document.createElement('nav');
  nav.className = 'role-jumps';
  nav.setAttribute('aria-label', 'Разделы портфолио');
  const links = roles.map(role => {
    const link = document.createElement('a');
    link.href = '#' + role.id;
    link.textContent = role.querySelector('h3').textContent;
    nav.append(link);
    return link;
  });
  list.before(nav);
  if (!window.IntersectionObserver) return;
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    const first = roles.findIndex(role => visible.has(role));
    links.forEach((link,i) => {
      if (i===first) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }, {rootMargin:'-70px 0px 0px'});
  roles.forEach(role => observer.observe(role));
}

// Настройки конкретного примера живут только до перезагрузки страницы.
window.mountMobileWork = function (dialog) {
  mountPortfolioJumps();
  const narrow = matchMedia('(max-width: 980px)');
  const demo = dialog.querySelector('.work-demo');
  const copy = dialog.querySelector('.work-copy');
  const title = copy.querySelector('#work-title');
  const heading = document.createElement('div');
  const notes = document.createElement('div');
  const toggle = document.createElement('button');
  const states = new Map();
  let state, mounted = false, ready = false, swipe;

  heading.className = 'mobile-heading';
  notes.id = 'work-description';
  toggle.type = 'button';
  toggle.textContent = 'Описание';
  toggle.setAttribute('aria-controls', notes.id);

  function describe(show) {
    toggle.setAttribute('aria-expanded', String(show));
    notes.hidden = !show;
  }
  toggle.addEventListener('click', () => {
    state.describe = !state.describe;
    describe(state.describe);
    if (state.describe) {
      // Прокручиваем только окно примера, не страницу под ним.
      const gap = heading.getBoundingClientRect().top - dialog.querySelector('.work-head').getBoundingClientRect().bottom;
      if (gap > 0) dialog.scrollTop += gap;
    }
  });

  // Перемещаем описание, не трогая работающий canvas или воспроизведение.
  function layout() {
    if (mounted === narrow.matches) return;
    mounted = narrow.matches;
    swipe = null;
    dialog.classList.toggle('mobile-work', mounted);
    if (mounted) {
      heading.append(title, toggle);
      notes.append(...copy.children);
      copy.append(heading, notes);
      demo.after(copy);
      describe(state.describe);
    } else {
      copy.replaceChildren(title, ...notes.children);
      demo.before(copy);
      dialog.scrollTop = 0;
    }
  }
  narrow.addEventListener('change', () => {
    if (!state) return;
    layout();
    restore();
  });

  function positionKey() {
    return dialog.classList.contains('expanded') ? 'full' : 'regular';
  }
  function save() {
    if (mounted && ready && dialog.open) state[positionKey()] = dialog.scrollTop;
  }
  function restore() {
    if (mounted && ready && dialog.open) dialog.scrollTop = state[positionKey()];
  }
  dialog.addEventListener('scroll', save, {passive:true});
  dialog.addEventListener('beforetoggle', e => {
    if (e.newState === 'closed') save();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) ready = false;
  });
  new MutationObserver(restore).observe(dialog, {attributes:true, attributeFilter:['class']});

  // Жест начинается на свободном месте, например на заголовке. Всё поле
  // демонстрации, системные края экрана, текстовое выделение и кнопки исключены.
  dialog.addEventListener('touchstart', event => {
    swipe = null;
    if (!mounted || event.touches.length !== 1 ||
        event.target.closest('.work-demo, button, a, input, select, textarea, [contenteditable], [role="slider"]')) return;
    const point = event.touches[0];
    if (point.clientX < 24 || point.clientX > innerWidth - 24) return;
    swipe = {x:point.clientX, y:point.clientY, scroll:dialog.scrollTop, time:event.timeStamp};
  }, {passive:true});
  dialog.addEventListener('touchcancel', () => { swipe = null; }, {passive:true});
  dialog.addEventListener('touchend', event => {
    const start = swipe;
    swipe = null;
    if (!start || event.touches.length || event.timeStamp - start.time > 800 ||
        Math.abs(dialog.scrollTop - start.scroll) > 8 || window.getSelection()?.isCollapsed === false) return;
    const point = event.changedTouches[0];
    const dx = point.clientX - start.x;
    if (Math.abs(dx) < Math.max(56, dialog.clientWidth * .12, Math.abs(point.clientY - start.y) * 2)) return;
    if (event.cancelable) event.preventDefault();
    dialog.querySelector(dx < 0 ? '#next-work' : '#prev-work').click();
  }, {passive:false});

  return {
    enter(id) {
      save();
      swipe = null;
      ready = false;
      if (!states.has(id)) states.set(id, {regular:0, full:0, describe:false});
      state = states.get(id);
      layout();
      if (mounted) describe(state.describe);
    },
    ready() {
      ready = true;
      restore();
    }
  };
};
