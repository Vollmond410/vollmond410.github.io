(() => {
  'use strict';
  const scope = (el, sel) => el.querySelector(sel);
  function buttons(host, data, onChange, initial = 0) {
    const all = data.map((name,n) => {
      const button = document.createElement('button');
      button.type='button';
      button.textContent=name;
      button.addEventListener('click',()=>select(n));
      host.append(button);
      return button;
    });
    function select(n) {
      all.forEach((b,index) => b.setAttribute('aria-pressed',index===n));
      onChange(n);
    }
    select(initial);
  }
  function docs(el) {
    const pages = [
      {title:'FANUC 0i-MF Plus', cols:4, keys:[
        ['POS','Положение осей','Открывает экран координат и положения осей.'],
        ['PROG','Программа','Показывает программу и каталог. Доступные вкладки зависят от режима.'],
        ['OFS/SET','Коррекции','Открывает вкладки коррекций инструмента, смещений и настроек.'],
        ['INPUT','Ввод','Подтверждает ввод в активном поле. Действие зависит от выбранного окна.'],
        ['SYSTEM','Система','Системные экраны и диагностическая информация стойки.'],
        ['MESSAGE','Сообщения','Показывает сообщения и историю аварийных уведомлений.'],
        ['PAGE ↑','Предыдущая страница','Переход на страницу выше в открытом списке или окне программы.'],
        ['PAGE ↓','Следующая страница','Переход на следующую страницу в открытом списке или окне программы.']
      ]},
      {title:'SINO V-10B',cols:3, keys:[
        ['SINGLE BLOCK','Покадровый режим','Подсказка к функции покадрового выполнения программы.'],
        ['OPTIONAL STOP','Условный останов','Опция для программ с предусмотренной точкой условного останова.'],
        ['BLOCK SKIP','Пропуск кадров','Функция условного пропуска отмеченных кадров.'],
        ['MODE','Режим работы','Переключатель между режимами управления и редактирования.'],
        ['FEED OVERRIDE','Корректор подачи','На пульте обозначает процентную корректировку рабочей подачи.'],
        ['SPINDLE OVERRIDE','Корректор оборотов','На пульте обозначает процентную корректировку частоты вращения шпинделя.']
      ]}
    ];
    el.innerHTML=`<div class="ex-board">
      <div class="ex-switch" role="group" aria-label="Группа клавиш"></div>
      <div class="fanuc-panel">
        <div class="fanuc-brand"><span></span><span>СПРАВКА</span></div>
        <div class="fanuc-display" aria-live="polite"><small></small><strong></strong><p></p></div>
        <div class="fanuc-keys" role="group" aria-label="Клавиши панели"></div>
      </div>
    </div>`;
    const q=s=>scope(el,s);
    buttons(q('.ex-switch'),['Стойка FANUC','Пульт SINO'],page=>{
      const spec=pages[page],kbd=q('.fanuc-keys');
      kbd.replaceChildren();
      kbd.style.setProperty('--cols',spec.cols);
      q('.fanuc-brand span').textContent=spec.title;
      buttons(kbd,spec.keys.map(row=>row[0]),n=>{
        const [key,title,desc]=spec.keys[n];
        q('.fanuc-display small').textContent='[ '+key+' ]';
        q('.fanuc-display strong').textContent=title;
        q('.fanuc-display p').textContent=desc;
      },page?0:1);
    });
  }
  const modules={docs};
  window.mountExhibit=(el,id)=> modules[id](el);
})();
