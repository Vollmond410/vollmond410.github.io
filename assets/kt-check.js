// Учебная диагностика. Здесь только три группы проверок, без выполнения УП.
(() => {
  'use strict';
  const rows = ['N10 X12.5 Y16', 'N20 X18.5 Y20', 'N30 X24.5 Y24', 'N40 X30.5 Y28', 'N50 X36.5 Y32'];
  const examples = [
    {
      label:'Буквы', task:'Где чужая буква?',
      hint:'В одной строке перепутали раскладку. Выбери строку, чтобы сравнить коды похожих букв.',
      source:rows.join('\n').replace('X24','Х24'), corrected:rows.join('\n'),
      note:'В учебной правке стоит латинская X (U+0058) вместо русской Х (U+0425).'
    },
    {
      label:'Числа', task:'Где разорвано число?',
      hint:'В одной координате стоит лишний пробел. Посмотри на последние цифры каждой строки.',
      source:rows.join('\n').replace('Y28','Y2 8'), corrected:rows.join('\n'),
      note:'В учебном оригинале записано Y28. Склеивать цифры без сверки с источником нельзя.'
    },
    {
      label:'GOTO', task:'Куда ведёт переход?',
      hint:'GOTO 80 ищет метку N80. Выбери команду или одну из строк, которые мешают выбрать цель.',
      source:'N10 GOTO 80\nN20 X18.5 Y20\nN80 X24.5 Y24\nN40 X30.5 Y28\nN80 X36.5 Y32',
      corrected:'N10 GOTO 80\nN20 X18.5 Y20\nN80 X24.5 Y24\nN40 X30.5 Y28\nN90 X36.5 Y32',
      note:'По условию переход ведёт к строке 3. В учебной правке строка 5 получила другую метку, N90.'
    }
  ];
  const number = n => String(n+1).padStart(2,'0');
  const unicode = c => 'U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
  function inspect(lines) {
    const issues=[], labels=new Map(), jumps=[];
    lines.forEach((line,i)=>{
      // Пропускаем комментарии в скобках, сохраняя индексы для выделения.
      let depth=0;
      const code=line.replace(/./g,c=>{
        if(c==='(') depth++;
        if(!depth) return c;
        if(c===')') depth--;
        return ' ';
      }).split(';')[0];
      const label=/^\s*\/?\s*(N\s*0*(\d+))(?![\d.])/i.exec(code);
      if(label){
        const key=label[2];
        if(!labels.has(key)) labels.set(key,[]);
        labels.get(key).push([i,label[0].length-label[1].length,label[1].length]);
      }
      for(const m of code.matchAll(/(?:^|[^A-Z])(GOTO\s*0*(\d+))(?![\d.])/ig)){
        jumps.push({key:m[2],span:[i,m.index+m[0].length-m[1].length,m[1].length]});
      }
      for(const m of code.matchAll(/[А-ЯЁ]+/ig)){
        const hint=/^Х$/i.test(m[0])?' У латинской X код U+0058.':' Сверь алфавит с исходником.';
        issues.push({title:'Кириллица вне комментария',
          text:'Буква «'+m[0][0]+'» имеет код '+unicode(m[0])+'.'+hint,
          spans:[[i,m.index,m[0].length]]});
      }
      // Шаблон для простых числовых адресов. Выражения макропрограмм не вычисляются.
      if(/#|\[|GOTO|WHILE|\bIF\b/i.test(code)) return;
      for(const m of code.matchAll(/(?:^|[^A-Z])(([A-Z])\s*[+-]?(?:\d+(?:\.\d*)?|\.\d+)(,\d+|\s+\d+(?:\.\d*)?))/ig)){
        const comma=m[3][0]===',';
        issues.push({title:m[2]+(comma?' · запятая в числе':' · разрыв числа'),
          text:(comma?'Внутри числа стоит запятая.':'Часть числа отделена пробелом.')+' Сверь значение с исходным документом.',
          spans:[[i,m.index+m[0].length-m[1].length,m[1].length]]});
      }
    });
    for(const {key,span} of jumps){
      const found=labels.get(key)||[];
      if(found.length===1)continue;
      issues.push({title:found.length?'Метка N'+key+' повторяется':'Нет метки N'+key,
        text:'Строка '+(span[0]+1)+' ссылается на N'+key+'. '+(found.length?'Совпадений в тексте — '+found.length+'. Выбери строку для сверки.':'В данном фрагменте цель отсутствует.'),
        spans:[span,...found]});
    }
    return issues.sort((a,b)=>a.spans[0][0]-b.spans[0][0]);
  }

  window.mountKtCheck = function(root,state={}){
    state.index??=0;
    state.drafts??=examples.map(e=>({text:e.source}));
    const panel=document.createElement('div');
    panel.className='ktc';
    panel.innerHTML=`
      <div class="ktc-tools">
        <div class="ktc-pick" role="group" aria-label="Учебные фрагменты">
          ${examples.map((e,i)=>`<button type="button" data-case="${i}">${e.label}</button>`).join('')}
        </div>
        <button type="button" data-edit>Изменить</button>
        <button type="button" data-reset>Сбросить</button>
      </div>
      <div class="ktc-grid">
        <div class="ktc-source">
          <div class="ktc-caption"><span>FANUC</span><span class="ktc-name"></span></div>
          <div class="ktc-lines" role="group" aria-label="Строки фрагмента"></div>
          <textarea hidden aria-label="Изменить фрагмент УП" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="4000" wrap="off"></textarea>
        </div>
        <div class="ktc-side">
          <div class="ktc-report" aria-live="polite">
            <div class="ktc-status"></div><strong></strong><div class="ktc-detail"></div>
          </div>
          <div class="ktc-links" aria-label="Перейти к строке" role="group"></div>
          <div class="ktc-actions">
            <button type="button" data-check>Проверить</button>
            <button type="button" data-fix hidden>Пример правки</button>
            <button type="button" data-next hidden>Следующее</button>
          </div>
        </div>
      </div>
      <div class="ktc-limit">Только кириллица, запись чисел и цели GOTO. Проверка текста не подтверждает готовность УП к запуску.</div>`;
    root.replaceChildren(panel);
    const get=s=>panel.querySelector(s), box=get('.ktc-lines'), area=get('textarea');
    const check=get('[data-check]'), edit=get('[data-edit]'), fix=get('[data-fix]'), links=get('.ktc-links');
    const draft=()=>state.drafts[state.index], sample=()=>examples[state.index];
    let findings=[], lineButtons=[], resetPending=false, scan=0;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');

    function report(status,title,detail){
      get('.ktc-status').textContent=status;
      get('.ktc-report strong').textContent=title;
      get('.ktc-detail').textContent=detail;
    }
    function renderLines(lines){
      const d=draft();
      const selected=findings[d.issue];
      const spans=new Map(selected?.spans.map(s=>[s[0],s]));
      lineButtons=lines.map((text,i)=>{
        const b=document.createElement('button'), num=document.createElement('span'), code=document.createElement('span');
        b.type='button'; b.dataset.row=i;
        num.textContent=number(i);
        code.textContent=text;
        b.append(num,code);
        if(spans.has(i)){
          const [,start,length]=spans.get(i), mark=document.createElement('mark');
          mark.textContent=text.slice(start,start+length);
          code.replaceChildren(text.slice(0,start),mark,text.slice(start+length));
        }
        b.setAttribute('aria-pressed',String(i===d.line));
        return b;
      });
      box.replaceChildren(...lineButtons);
    }
    function focusLine(focus){
      const b=lineButtons[draft().line];
      if(!b)return;
      if(focus)b.focus({preventScroll:true});
      if(b.offsetTop<box.scrollTop||b.offsetTop+b.offsetHeight>box.scrollTop+box.clientHeight)
        box.scrollTop=b.offsetTop-box.clientHeight/2;
      const marker=b.querySelector('mark');
      box.scrollLeft=marker?Math.max(0,marker.offsetLeft-box.clientWidth/2):0;
    }
    function render(focus=false){
      const d=draft(), e=sample(), edited=d.text!==e.source;
      const content=d.preview?e.corrected:d.text, lines=content.split('\n');
      findings=inspect(lines);
      const hit=findings[d.issue], selected=d.line!=null;
      for(const b of panel.querySelectorAll('[data-case]'))b.setAttribute('aria-pressed',String(+b.dataset.case===state.index));
      get('.ktc-name').textContent=d.preview?'Пример правки':edited?'Черновик':'Пример '+number(state.index);
      get('[data-reset]').textContent=resetPending?'Подтвердить':'Сбросить';
      area.hidden=!d.editing;
      box.hidden=!!d.editing;
      edit.textContent=d.editing?'К строкам':'Изменить';
      edit.hidden=!!d.preview;
      check.hidden=!!d.preview;
      check.textContent=d.checked?'Повторить':'Проверить';
      fix.hidden=!d.preview&&(!hit||edited);
      fix.textContent=d.preview?'К исходнику':'Пример правки';
      get('[data-next]').hidden=!hit||findings.length<2;
      links.replaceChildren();
      panel.dataset.outcome=d.editing?'edit':d.preview?'done':hit?'issue':
        d.checked?(content.trim()?'done':'empty'):'';
      if(d.editing){
        area.value=d.text;
        report('Редактор','Измени фрагмент','До 4 000 символов. Текст остаётся в памяти этой страницы. Для проверки нажми Ctrl + Enter или «Проверить».');
        if(focus){
          area.focus({preventScroll:true});
          if(selected){
            const start=lines.slice(0,d.line).join('\n').length+(d.line?1:0);
            area.setSelectionRange(start,start+lines[d.line].length);
            area.scrollTop=Math.max(0,d.line*parseFloat(getComputedStyle(area).lineHeight)-60);
          }
        }
        return;
      }
      renderLines(lines);
      if(d.preview){
        report('Повторная проверка','Замечание устранено',e.note);
      }else if(hit){
        report('Замечание '+(d.issue+1)+' из '+findings.length,hit.title,hit.text);
        for(const [n] of hit.spans){
          const b=document.createElement('button');
          b.type='button'; b.dataset.jump=n; b.textContent='Стр. '+number(n);
          links.append(b);
        }
      }else if(d.checked){
        report('Результат',content.trim()?'По трём правилам замечаний нет':'Пустой фрагмент',
          content.trim()?'Проверен только текст в редакторе. Другие ошибки могут остаться.':'Нажми «Изменить» и добавь строки для проверки.');
      }else if(selected){
        const hint=!edited&&state.index===0?'Латинская X, код U+0058. ':'';
        report('Строка '+number(d.line),'Здесь замечаний нет',hint+'Выбери другую строку или проверь весь фрагмент.');
      }else{
        report('Задание '+number(state.index)+' / 03',edited?'Проверь свой текст':e.task,edited?'Нажми на строку или проверь весь фрагмент.':e.hint);
      }
      focusLine(focus);
    }
    function stopScan(){
      cancelAnimationFrame(scan);scan=0;
      box.removeAttribute('aria-busy');
      get('.ktc-report').removeAttribute('aria-busy');
      panel.style.removeProperty('--checked');
    }
    function verify(i=0,animate=true){
      const d=draft();
      const finish=()=>{
        stopScan();
        Object.assign(d,{issue:i,checked:true,editing:false,line:findings[i]?.spans[0][0]});
        render();
      };
      resetPending=false;
      if(!animate||reduced.matches||document.documentElement.classList.contains('paused')||!d.text.trim()){
        findings=inspect(d.text.split('\n'));
        return finish();
      }
      Object.assign(d,{issue:undefined,checked:false,editing:false,line:undefined});
      render();
      const seen=new Set(findings.flatMap(item=>item.spans.map(s=>s[0])));
      const count=lineButtons.length,started=performance.now(),duration=Math.min(1900,count*175);
      get('.ktc-report').setAttribute('aria-busy','true');
      box.setAttribute('aria-busy','true');box.scrollTop=box.scrollLeft=0;
      check.textContent='К результату';
      let prev=-1,hits=0,elapsed=0,last=started;
      function step(now){
        elapsed+=Math.max(0,Math.min(140,now-last));last=now;
        const row=Math.min(count-1,Math.floor(count*elapsed/duration));
        if(row!==prev){
          lineButtons[prev]?.classList.remove('ktc-current');
          for(let index=prev+1;index<=row;index++){
            if(seen.has(index)){hits++;lineButtons[index].classList.add('ktc-flagged')}
          }
          const button=lineButtons[row];
          button.classList.add('ktc-current');
          if(button.offsetTop+button.offsetHeight>box.scrollTop+box.clientHeight)
            box.scrollTop=button.offsetTop-box.clientHeight/2;
          panel.style.setProperty('--checked',((row+1)/count).toString());
          report('Проверка · '+(row+1)+' / '+count,'Строк с замечаниями · '+hits,'Сверяю алфавит, запись чисел и цели переходов GOTO.');
          prev=row;
        }
        if(elapsed>=duration||reduced.matches||document.documentElement.classList.contains('paused'))finish();
        else scan=requestAnimationFrame(step);
      }
      step(started);
    }
    panel.addEventListener('click',event=>{
      const b=event.target.closest('button');
      if(!b)return;
      const a=b.dataset,d=draft();
      if(scan){
        stopScan();
        if('check' in a)return verify(0,false);
        render();
      }
      if('reset' in a){
        if(d.text!==sample().source&&!resetPending){
          resetPending=true; b.textContent='Подтвердить';
          report('Сброс','Удалить правки?','Нажми «Подтвердить», чтобы вернуть учебный фрагмент. Для отмены выбери другую кнопку.');
          return;
        }
        state.drafts[state.index]={text:sample().source};
      }
      resetPending=false;
      if('case' in a)state.index=+a.case;
      if('check' in a)return verify();
      if('next' in a)return verify((d.issue+1)%findings.length,false);
      if('edit' in a){
        d.editing=!d.editing;
        d.checked=false;d.issue=undefined;
        if(!d.editing)d.line=undefined;
      }
      if('fix' in a&&d.text===sample().source)d.preview=!d.preview;
      if('row' in a||'jump' in a){
        d.line=+(a.row??a.jump);
        if(!d.preview&&'row' in a){
          d.issue=findings.findIndex(item=>item.spans.some(span=>span[0]===d.line));
          d.checked=false;
        }
      }
      render('row' in a||'jump' in a||'edit' in a);
    });
    area.addEventListener('input',()=>{
      const d=draft();d.text=area.value;d.line=undefined;
      get('.ktc-name').textContent=d.text.length+' / '+area.maxLength;
      if(resetPending){
        resetPending=false; get('[data-reset]').textContent='Сбросить';
      }
      if(d.text.length===area.maxLength)report('Лимит редактора','Достигнут предел','Проверка охватывает только первые 4 000 символов. Сверь конец фрагмента.');
      else if(get('.ktc-status').textContent!=='Редактор')report('Редактор','Измени фрагмент','Изменения остаются в памяти этой страницы. Для проверки нажми Ctrl + Enter или «Проверить».');
    });
    area.addEventListener('keydown',event=>{
      if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();verify()}
    });
    render();
    return ()=>{stopScan();panel.remove()};
  };
})();
