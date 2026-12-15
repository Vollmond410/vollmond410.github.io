(() => {
  'use strict';
  const scope = (el, sel) => el.querySelector(sel);
  const TAU = 2 * Math.PI;
  const rad = value => value * Math.PI / 180;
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
  function dragAxis(el,slider,factor) {
    let drag;
    el.addEventListener('pointerdown', e => {
      if(slider.disabled || e.button!==0 || !e.isPrimary || e.target.closest('button')) return;
      drag={x:e.clientX,from:slider.valueAsNumber};
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove',e => {
      if(slider.disabled || !drag || !el.hasPointerCapture(e.pointerId)) return;
      slider.value=drag.from+(e.clientX-drag.x)*factor/el.clientWidth;
      slider.dispatchEvent(new Event('input'));
    });
    el.addEventListener('lostpointercapture',()=>{ drag=null; });
  }
  function sprocket(el) {
    el.innerHTML=`
    <div class="ex-board">
      <canvas class="sprocket" width="1180" height="624" aria-label="Вращаемая схема звёздочки конвейера" role="img"></canvas>
      <div class="ex-bottom">
        <label>Поворот <output></output><input type="range" min="0" max="360" value="34" aria-label="Поворот звёздочки"></label>
        <label>Разнос <output></output><input type="range" min="0" max="100" value="64" aria-label="Разнос сборки"></label>
        <button type="button" class="ex-wire" aria-pressed="false">Каркас</button>
      </div>
      <div class="ex-switch" role="group" aria-label="Выделить часть сборки"></div>
    </div>`;
    const canvas=el.querySelector('canvas'),T=window.THREE;
    const context=T&&(canvas.getContext('webgl2',{alpha:true,antialias:true})||canvas.getContext('webgl',{alpha:true,antialias:true}));
    if(!context)return gallery(el);
    const [turn,gap]=el.querySelectorAll('input'),wire=el.querySelector('button');
    const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,2200);
    const axis=new T.Line(new T.BufferGeometry().setFromPoints([
      new T.Vector3(-860,0,0),new T.Vector3(860,0,0)
    ]),new T.LineDashedMaterial({dashSize:10,gapSize:5,transparent:true,opacity:.63,depthWrite:false}));
    axis.computeLineDistances();
    const key=new T.DirectionalLight(0xfffaf4,2.1),rim=new T.DirectionalLight(0xd0e3ff,1.3);
    key.position.set(6,8,4);rim.position.set(-5,3,-2);
    scene.add(axis,new T.HemisphereLight(0xf6faff,0x8992a3,1.25),key,rim);

    // Условные пропорции по видам КОМПАС. Все детали собираются вдоль X.
    const innerCircle=33.4,outerCircle=51;
    const xy=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
    function circle(r,x=0,y=0){
      const path=new T.Path();
      path.absarc(x,y,r,0,TAU,false);
      return path;
    }
    function bore(shape,r,n=0,pitch=0,hole=0,phase=0){
      if(r)shape.holes.push(circle(r));
      for(let j=0;j<n;j++)shape.holes.push(circle(hole,...xy(pitch,phase+j*TAU/n)));
      return shape;
    }
    function disc(radius,hole=0){
      const shape=new T.Shape();
      shape.absarc(0,0,radius,0,TAU,false);
      return bore(shape,hole);
    }
    const four=(shape,center)=>bore(shape,center,4,outerCircle,3.8,Math.PI/4);
    const inner=new T.Shape(),r=60.5;
    // Открытая выборка на краю фланца внутренней втулки.
    inner.absarc(0,0,r,rad(-79),rad(259),false);
    inner.lineTo(-8,-51);
    inner.absarc(0,-51,8,Math.PI,0,true);
    inner.closePath();
    bore(inner,27,6,innerCircle,4.6,Math.PI/6);
    const outer=four(disc(60),23.1);
    // Дуги на наружной втулке остаются сквозными на всю длину.
    for(let n=0;n<3;n++){
      const a=rad(90+120*n),lo=a-rad(34),hi=a+rad(34);
      const slot=new T.Path(),s=7.6;
      slot.absarc(0,0,innerCircle+s,lo,hi,false);
      slot.absarc(...xy(innerCircle,hi),s,hi,hi+Math.PI,false);
      slot.absarc(0,0,innerCircle-s,hi,lo,true);
      slot.absarc(...xy(innerCircle,lo),s,lo+Math.PI,lo+TAU,false);
      outer.holes.push(slot);
    }
    const barrel=disc(42.8,23.1);
    barrel.holes.push(...outer.holes.slice(5));
    const blade=new T.Shape();
    for(let j=0;j<9;j++){
      const at=(a,d)=>xy(d,rad(a+j*40));
      if(!j)blade.moveTo(...at(-18,65));
      blade.bezierCurveTo(...at(-13,65),...at(-11,70),...at(-11,80));
      blade.lineTo(...at(-11,117));
      blade.quadraticCurveTo(...at(-11,120),...at(-9,120));
      blade.lineTo(...at(-6.8,120));
      blade.quadraticCurveTo(...at(-5.3,120),...at(-4.3,117));
      blade.lineTo(...at(13,73));
      blade.quadraticCurveTo(...at(17,65),...at(22,65));
    }
    blade.closePath();four(blade,43.3);
    const spacer=four(disc(60),43.3);
    const washer=bore(disc(42),22.9,3,innerCircle,5.1,Math.PI/2);
    function socket(radius){
      const head=disc(radius),hex=new T.Path();
      for(let i=0;i<6;i++)hex[i?'lineTo':'moveTo'](...xy(radius*.59,i*TAU/6));
      hex.closePath();head.holes.push(hex);
      return head;
    }

    // Для повторяющихся деталей используются общие геометрия и материалы.
    const layers=[],profiles=new Map(),finishes=new Map();
    function add(group,shape,pos,travel,length,tint,u=0,v=0){
      let part=profiles.get(shape);
      if(!part){
        const body=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,curveSegments:20});
        body.computeBoundingBox();
        const edge=new T.EdgesGeometry(body,20);
        part={body,edge};profiles.set(shape,part);
      }
      if(!finishes.has(tint))finishes.set(tint,{
        tint,group,
        solid:new T.MeshStandardMaterial({color:tint,metalness:.22,roughness:.48}),
        lines:new T.LineBasicMaterial({color:0x141920,transparent:true,depthWrite:false})
      });
      const {solid,lines}=finishes.get(tint);
      const mesh=new T.Mesh(part.body,solid);
      const edges=new T.LineSegments(part.edge,lines);
      const item=new T.Group();
      item.rotation.y=Math.PI/2;
      item.scale.z=length-.025;
      item.position.set(pos,v,-u);
      item.add(mesh,edges);scene.add(item);
      layers.push({item,mesh,pos,travel});
    }

    // Обе втулки направлены от своего фланца вправо. Малая входит в большую.
    const step=15.7,face=10+6*step+3.4+9;
    const end=face+5.6;
    add(1,inner,-12,-263,12,0xc3cbd2);
    add(1,disc(27,15),-4,-263,4,0xaab3bf);
    add(1,disc(22.5,15),0,-263,end+8,0xe8ecf1);
    add(1,outer,0,-114,10,0xc3cbd2);
    add(1,barrel,10,-114,face-10,0xb7c1cc);
    for(let j=0;j<7;j++){
      const x=10+j*step,travel=15+j*9;
      add(2,blade,x,travel,3.4,0xc4c9d0);
      add(3,spacer,x+3.4,travel+(j===6?10:4.5),j===6?9:step-3.4,0x98a5b2);
    }
    add(3,washer,face,103,5.6,0xc8d1d9);

    // Четыре винта стягивают пакет, три проходят через шайбу к внутренней втулке.
    function screws(count,pitch,phase,shank,head,start,seat,travel){
      const stem=disc(shank),thread=disc(shank+.18),base=disc(head),cap=socket(head);
      for(let i=0;i<count;i++){
        const point=xy(pitch,phase+i*TAU/count);
        add(4,thread,start,travel,25,0x656972,...point);
        add(4,stem,start+25,travel,seat-start-25,0xbab9b6,...point);
        add(4,base,seat,travel,head*.65,0xa5a29e,...point);
        add(4,cap,seat+head*.65,travel,head*.58,0xbcbab7,...point);
      }
    }
    screws(4,outerCircle,Math.PI/4,3.3,8.1,1,face,210);
    screws(3,innerCircle,Math.PI/2,4.1,9.7,-10,end,244);

    let active=0,outline=false;
    const bounds=new T.Box3(),box=new T.Box3(),transform=new T.Matrix4();
    function draw(){
      const e=gap.valueAsNumber/100,a=rad(turn.valueAsNumber);
      turn.previousElementSibling.value=turn.value+'°';
      gap.previousElementSibling.value=gap.value+'%';
      camera.position.set(920*Math.sin(a),169,920*Math.cos(a));
      camera.lookAt(0,0,0);camera.updateMatrixWorld();
      bounds.makeEmpty();
      for(const row of layers){
        row.item.position.x=row.pos+e*row.travel;
        row.item.updateMatrixWorld();
        row.mesh.visible=!outline;
        transform.multiplyMatrices(camera.matrixWorldInverse,row.item.matrixWorld);
        box.copy(row.mesh.geometry.boundingBox).applyMatrix4(transform);
        bounds.union(box);
      }
      const cx=(bounds.max.x+bounds.min.x)/2,cy=(bounds.max.y+bounds.min.y)/2;
      const aspect=canvas.width/canvas.height;
      const h=.549*Math.max(bounds.max.y-bounds.min.y,(bounds.max.x-bounds.min.x)/aspect);
      camera.left=cx-h*aspect;camera.right=cx+h*aspect;
      camera.bottom=cy-h;camera.top=cy+h;
      camera.updateProjectionMatrix();
      const accent=getComputedStyle(el).getPropertyValue('--accent').trim();
      axis.material.color.set(accent);
      for(const {group,tint,solid,lines} of finishes.values()){
        const on=active===group;
        solid.color.set(on?accent:tint);
        lines.color.set(on?accent:(outline?tint:0x15191e));
        if(on && !outline)lines.color.multiplyScalar(.26);
        lines.opacity=outline?(on ? .91 : active ? .19 : .51):.75;
      }
      renderer.render(scene,camera);
    }
    buttons(scope(el,'.ex-switch'),['Узел','Втулки','Лопасти','Проставки','Крепёж'],n=>{active=n;draw();});
    wire.onclick=()=>{outline=!outline;wire.setAttribute('aria-pressed',outline);draw();};
    turn.oninput=gap.oninput=draw;
    dragAxis(canvas,turn,285);
    // У уже открытой сборки цвет материала обновляется без сброса ракурса.
    const theme=new MutationObserver(draw);
    theme.observe(document.documentElement,{attributes:true,attributeFilter:['style']});
    return ()=>{
      theme.disconnect();
      for(const {body,edge} of profiles.values()){body.dispose();edge.dispose();}
      for(const {solid,lines} of finishes.values()){solid.dispose();lines.dispose();}
      axis.geometry.dispose();axis.material.dispose();
      renderer.dispose();renderer.forceContextLoss();
    };
  }

  function gallery(el) {
    el.innerHTML=`<div class="ex-board">
      <div class="assembly-photo assembled" role="img" aria-label="Сборка звёздочки в КОМПАС-3D"></div>
      <div class="ex-switch" role="group" aria-label="Вид КОМПАС-3D"></div>
    </div>`;
    const view=scope(el,'.assembly-photo');
    buttons(scope(el,'.ex-switch'),['Собранный узел','Разнесённый вид'],i=>{
      view.classList.toggle('assembled',!i);
      view.setAttribute('aria-label',i?'Звёздочка в разнесённом виде':'Собранная звёздочка');
    });
  }

  function cam(el) {
    el.innerHTML=`<div class="ex-board">
      <svg class="ex-cam" viewBox="0 0 520 285" role="img" aria-label="Условная последовательность обработки внутренней втулки">
      <defs><linearGradient id="turned" x2="0" y2="100%"><stop stop-color="#535961"/><stop offset=".23" stop-color="#d0d5df"/><stop offset=".59" stop-color="#80848b"/><stop offset="1" stop-color="#34373b"/></linearGradient></defs>
      <path d="M25 142H498 M200 10V275" stroke="color-mix(in srgb, var(--accent) 57%, #17191f)" stroke-dasharray="14 5 2 5"/>
      <path d="M211 96L452 96C496 96 496 188 452 188H211Z" fill="url(#turned)" stroke="#d1ced0"/>
      <path d="M198 28h36a85 114 0 0 1 0 228h-36Z" fill="url(#turned)" stroke="#edecec"/>
      <g transform="translate(198 142) scale(.74 1)">
      <circle r="114" fill="#909299" stroke="#f1eded" stroke-width="2"/>
      <g data-slice="1"><circle r="53" fill="#36393d" stroke="#ece9ea" stroke-width="2"/><circle r="33" fill="#161619" stroke="#c7c9cb"/><circle r="53" fill="none" stroke="var(--accent)" stroke-dasharray="7 3" stroke-width="3"/></g>
      <g data-slice="2">${Array.from({length:6},(_,i)=>'<g transform="rotate('+60*i+') translate(0 -82)"><circle r="12" fill="#282a30" stroke="#ececf0"/><path d="M-17 0H17M0-17V17" stroke="var(--accent)" stroke-width="2"/></g>').join('')}
      <circle r="82" fill="none" stroke="var(--accent)" stroke-dasharray="5 6" stroke-width="2"/></g></g>
      <path d="M191 28H60V56" stroke="var(--accent)" fill="none"/><circle cx="191" cy="28" r="3" fill="var(--accent)"/>
      <text x="34" y="77" fill="var(--accent-light)" font-size="18">Втулка</text>
      <text x="313" y="224" fill="#ccc" font-size="16">Схема / ADEM</text>
      </svg><div class="ex-switch" role="group" aria-label="Что показать на втулке"></div>
      <p class="ex-description" aria-live="polite"></p></div>`;
    buttons(scope(el,'.ex-switch'),['Заготовка','Профиль','Отверстия'],i=>{
      el.querySelectorAll('[data-slice]').forEach(node=>node.style.display=+node.dataset.slice>i?'none':'');
      scope(el,'.ex-description').textContent=['Фланец и цилиндрическая часть внутренней втулки.','Выделен кольцевой контур на торце фланца.','Отверстия распределены по делительной окружности.'][i];
    });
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
  const modules={sprocket,gallery,cam,docs};
  window.mountExhibit=(el,id)=> modules[id](el);
})();
