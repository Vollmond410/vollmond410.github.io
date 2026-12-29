'use strict';
// Подписи проектов берём из того же каталога, что и у карточек портфолио.
window.mountSkills=function(projects,openProject){
  const root=document.getElementById('skills');
  if(!root)return;
  const skills=[
    ['КОМПАС-3D','cad','Моделирование деталей','В паре шнеков меняется шаг канавки. От него зависит, на каком расстоянии ампулы выходят из узла подачи.',['rollcad','auger','pitch']],
    ['ADEM и ЧПУ','cnc','От траектории до детали','Для токарной и фрезерной обработки готовлю управляющие программы. В примерах можно проследить ход инструмента и разобрать команды стоек.',['cnc','simulation','docs']],
    ['Режимы резания','docs','Расчёты технолога','Сравниваю подачу и обороты для разных условий фрезерования. Для проволочной резки отдельно учитываю толщину заготовки.',['milling','compare','edm']],
    ['Разработка ПО','kontur','КОНТУР для Windows','В КОНТУРЕ связал проверку управляющей программы, карточку изделия и контроль детали. Ошибку можно проследить до конкретной строки.',['diagnostics','products','defects']],
    ['Lua и FiveM','systems','Игровые системы','Для Ashes World разрабатываю игровые механики и серверную логику. Здесь можно опробовать управление мехом, связь и взаимодействие с персонажем.',['mech','radio','depth']],
    ['3D-модели','devices','Предметы и окружение','Работаю с формой, фактурой и подвижными частями. На корпусах удобно сравнить материалы, а в плеере рассмотреть механизм кассеты.',['shells','cassette','hideouts']],
    ['Интерфейсы','depth','Интерфейсы в мире','На экране КПК размещаю карту и журнал. В ангаре подсказка привязана к месту рядом с механиком и остаётся там при повороте камеры.',['pda','depth','veles']],
    ['Редактор мира','world','Сборка локаций','В редакторе собираю площадки из отдельных объектов. Пролёты моста выстраиваются между берегами, а кисть распределяет объекты по местности.',['camp','brush','world']]
  ];
  // 2023 — год начала от автора. Остальные отметки относятся к работам,
  // а не к уровню владения технологией или к датам её первого изучения.
  const history=[
    ['2023','cad','Начало работы','В 2023 году начал работать с ЧПУ, КОМПАС-3D и ADEM, осваивать Lua для FiveM и создавать 3D-модели. Эти направления сошлись в двух частях портфолио.',['rollcad','cnc','mech']],
    ['Ноябрь 2025','devices','Кассетный плеер','В Ashes World работал над кассетным плеером. В браузерной версии можно сменить кассету и посмотреть, как при перемотке меняется диаметр рулонов ленты.',['cassette']],
    ['Февраль 2026','depth','Интерфейс в пространстве','Работал над подсказками, закреплёнными в игровой сцене. В примере с механиком можно менять дистанцию и смотреть на надпись с разных сторон.',['depth']],
    ['Апрель 2026','devices','Полевой КПК','В работе над КПК объединил 3D-корпус, физические кнопки и экран с несколькими страницами.',['pda','shells']],
    ['Июль 2026','radio','Рация и управление мехами','Два проекта для Ashes World с разным управлением. В рации важны кнопки и настройка канала, у мехов — движение шасси и поворот камеры.',['radio','mech']],
    ['Октябрь 2026','world','Редактор мира','Работал над инструментами сборки локаций. В портфолио можно расставить объекты и соединить два берега мостом.',['ui','world']],
    ['Ноябрь 2026','kontur','От справочника к КОНТУРУ','К справочнику команд ЧПУ добавил разбор управляющих программ и расчёты режимов резания. Приложение получило имя КОНТУР.',['guide','analysis','compare']],
    ['Декабрь 2026','cnc','Портфолио в браузере','Перенёс рабочие и игровые примеры на сайт. В браузере можно проследить движение инструмента на станке и осмотреть устройства из Ashes World.',['cnc','auger','pda']]
  ];
  const sets=[skills,history],selection=[0,0];
  let view=0;
  root.innerHTML=`
    <div class="sm-heading">
      <h3 id="skills-title">Навыки и проекты</h3>
      <div role="group" aria-label="Вид навыков" class="sm-switch">
        <button type="button" aria-pressed="true">Карта навыков</button>
        <button type="button" aria-pressed="false">История</button>
      </div>
    </div>
    <div class="sm-grid">
      <div class="sm-choices" role="group"></div>
      <div class="sm-plate" aria-hidden="true">
        <svg class="sm-lines" width="100%" height="100%"></svg>
        <svg class="sm-draft" viewBox="0 0 300 260" stroke="#dce6ec" stroke-width="1.5" stroke-linejoin="round" fill="none"><use/></svg>
        <span class="sm-scale"></span>
      </div>
      <div class="sm-readout">
        <div aria-live="polite" aria-atomic="true">
          <div class="sm-kicker"></div>
          <h4></h4>
          <p></p>
        </div>
        <nav class="sm-examples" aria-label="Примеры в портфолио"></nav>
      </div>
    </div>`;
  const q=s=>root.querySelector(s),buttons=q('.sm-switch').children,rows=q('.sm-choices');
  const plate=q('.sm-plate'),examples=q('.sm-examples'),lines=q('.sm-lines');
  const pad=n=>String(n).padStart(2,'0');
  // Точки соединения пересчитываются по фактической высоте строк, в том числе
  // после смены шрифта и переноса заголовка в локальном редакторе.
  function connect(){
    const row=rows.children[selection[view]],w=plate.clientWidth,h=plate.clientHeight;
    if(!row||!w||!h||getComputedStyle(lines).display==='none')return;
    const top=plate.getBoundingClientRect().top;
    const y=node=>Math.round(node.getBoundingClientRect().top-top+node.offsetHeight/2);
    const mid=Math.round(h*.48),start=y(row),port=Math.round(.12*w);
    const wire=(x1,y1,x2,y2)=>{
      const dx=(x2-x1)*.52;
      return 'M'+x1+' '+y1+' C'+(x1+dx)+' '+y1+' '+(x2-dx)+' '+y2+' '+x2+' '+y2;
    };
    const paths=[wire(0,start,port,mid)];
    for(const a of examples.children)paths.push(wire(w-port,mid,w,y(a)));
    lines.setAttribute('viewBox','0 0 '+w+' '+h);
    lines.innerHTML='<path d="'+paths.join(' ')+'" fill="none" stroke="currentColor"/>'+
      [port,w-port].map(x=>'<circle cx="'+x+'" cy="'+mid+'" r="2.7" fill="currentColor"/>').join('');
  }
  function show(index){
    selection[view]=index;
    const [label,draft,title,body,ids]=sets[view][index];
    Array.from(rows.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
    q('.sm-draft use').setAttribute('href','#draft-'+draft);
    q('.sm-scale').textContent=pad(index+1)+' / '+pad(rows.children.length);
    q('.sm-kicker').textContent=label;
    q('h4').textContent=title;
    q('.sm-readout p').textContent=body;
    examples.replaceChildren();
    for(const id of ids){
      const entry=projects.get(id);
      if(!entry)continue;
      const link=document.createElement('a');
      link.href='#demo-'+id;link.setAttribute('aria-haspopup','dialog');
      const name=document.createElement('span');
      name.textContent=entry.title;
      link.append(name);
      link.addEventListener('click',event=>{
        if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        event.preventDefault();
        openProject(id,link);
      });
      examples.append(link);
    }
    connect();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.documentElement.classList.contains('paused')){
      q('.sm-draft').animate([{opacity:.3,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:225});
    }
  }
  function setView(i){
    view=i;
    root.classList.toggle('sm-history',!!view);
    Array.from(buttons).forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    rows.setAttribute('aria-label',i?'Вехи проектов':'Навыки');
    rows.replaceChildren();
    sets[view].forEach(([name],index)=>{
      const b=document.createElement('button');
      b.type='button';
      b.textContent=name;
      if(!view)b.dataset.n=pad(index+1);
      b.addEventListener('click',()=>show(index));
      rows.append(b);
    });
    show(selection[view]);
  }
  rows.addEventListener('keydown',e=>{
    const n=rows.children.length, i=Array.prototype.indexOf.call(rows.children,e.target);
    if(i<0||e.altKey||e.ctrlKey||e.metaKey)return;
    const cols=getComputedStyle(rows).gridTemplateColumns.split(' ').length;
    const next={ArrowLeft:i-1,ArrowUp:i-cols,ArrowRight:i+1,ArrowDown:i+cols,Home:0,End:n-1}[e.key];
    if(next===undefined)return;
    e.preventDefault();
    const index=(next+n)%n;
    rows.children[index].focus();
    show(index);
  });
  Array.from(buttons).forEach((b,i)=>b.onclick=()=>setView(i));
  root.hidden=false;
  setView(0);
  if('ResizeObserver' in window){
    const observer=new ResizeObserver(connect);
    for(const node of [plate,rows,examples])observer.observe(node);
  }else window.addEventListener('resize',connect);
};
