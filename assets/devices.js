(() => {
  'use strict';
  // Самостоятельная демонстрация. Координаты модели в условных единицах.
  const cases = [
    ['Графитовый литой','#626770','#d8b274',21],['Модульный красный','#9e4034','#ffe2ab',12],
    ['Ударостойкий','#696d4c','#dad8ac',28],['Со стальной заплатой','#6e5346','#cfb99d',13],
    ['Серебристый со скобой','#aaa9a1','#ef7642',19],['Охристый терминал','#d0933d','#fada86',8],
    ['Открытая рама','#363f47','#c99565',26],['Ремонтный радиотерминал','#3f5149','#e4b470',11],
    ['Песочный связной','#bea17a','#574336',21],['Серый с округлым хватом','#7f898f','#bdd3df',38],
    ['Гравированный сплав','#565b65','#e6ce9d',18],['Ребристый цельнолитой','#6f726e','#dfb78a',26]
  ];
  const themes = [
    ['Babylon','#ffbb63','#121615'],['Полевой терминал','#bee28f','#0f2015'],
    ['Тихий режим','#b6cadd','#10151e'],['Архив','#473b2c','#d5cba9'],
    ['Промышленный терминал','#ff8465','#261813'],['Ретро-ОС','#68ffae','#002f23'],
    ['Фокус','#ede9ee','#121112']
  ];
  const tau=Math.PI*2;
  // Конфигурация звуков и загрузки из s_pda. Управление камерой беззвучно.
  const bootMs=5000;
  const sounds={
    hardware:'assets/audio/pda/clickbutton.ogg',
    tap:'assets/audio/pda/tap.ogg',
    boot:'assets/audio/pda/boot.ogg',
    ready:'assets/audio/pda/startup.ogg'
  };
  const n2=n=>String(n).padStart(2,'0');
  const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
  function shade(hex,k) {
    const n=parseInt(hex.slice(1),16);
    return 'rgb('+[16,8,0].map(shift=>Math.round(limit(((n>>shift)&255)*k,0,255))).join(',')+')';
  }
  function corners(x,y,w,h,r=0) {
    return [[x+r,y],[x+w-r,y],[x+w,y+r],[x+w,y+h-r],[x+w-r,y+h],[x+r,y+h],[x,y+h-r],[x,y+r]];
  }
  function renderer(canvas) {
    const c=canvas.getContext('2d');
    const hits=[];
    function hit(x,y,w,h,id){hits.push({x,y,w,h,id});}
    function poly(points,fill,stroke,width=1,closed=true) {
      c.beginPath();c.moveTo(...points[0]);
      for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
      if(closed)c.closePath();
      if(fill){c.fillStyle=fill;c.fill();}
      if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
    }
    const line=(x,y,X,Y,color,w=1)=>poly([[x,y],[X,Y]],null,color,w,false);
    const plate=(x,y,w,h,r,color,stroke,wid)=>poly(corners(x,y,w,h,r),color,stroke,wid);
    function disk(x,y,r,fill,edge,width=1){
      c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill();
      if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
    }
    function txt(s,x,y,size,color,align='center',max=600) {
      c.font=size+'px Terminus, monospace';c.textAlign=align;c.textBaseline='middle';
      c.fillStyle=color;c.fillText(s,x,y,max);
    }
    function grad(x,y,X,Y,...colors){
      const g=c.createLinearGradient(x,y,X,Y);
      colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
    }
    function bolt(x,y) {
      disk(x,y,6,'#121317','#ffffff60',1);disk(x,y,4,'#78787a','#262626');
      line(x-2,y+2,x+2,y-2,'#191a1b',2);
    }
    function bezel(x,y,w,h,cut,col){
      plate(x,y+3,w,h,cut,'#070809','#070709',2);
      plate(x,y,w,h,cut,grad(x,y,x+w,y+h,shade(col,1.3),col,shade(col,.76)),'#202124',1.8);
      line(x+cut,y+1,x+w-cut,y+1,'#ffffff60',1.5);
    }
    function key(x,y,w,h,s,on,id){
      bezel(x,y,w,h,5,on?'#884d48':'#46474b');
      txt(s,x+w/2,y+h/2+1,19,on?'#ffe9bd':'#f1efe3','center',w-8);
      hit(x,y,w,h,id);
    }
    function grille(x,y,n,width) {
      for(let i=0;i<n;i++){
        plate(x,y+i*7,width,4,2,'#111215');
        line(x+2,y+i*7+4,x+width-2,y+i*7+4,'#ffffff45');
      }
    }
    function back(col,accent,index){
      bezel(-203,-112,280,224,12,'#32343a');
      for(let i=0;i<5;i++)bezel(-180,-85+34*i,235,14,4,'#27292e');
      plate(101,-76,102,130,3,'#151616');txt('ASHES',152,-47,24,accent);
      txt('AW / '+n2(index+1),152,-18,17,'#dbc094');
      for(let i=0;i<28;i++)line(112+3*i,4,112+3*i,34,'#e4d7b6',1+i%3);
      grille(104,72,5,94);
      for(const x of [-224,224])for(const y of [-120,120])bolt(x,y);
    }
    function lcd(state){
      const [name,fg,bg]=themes[state.theme], black='#08090a';
      bezel(-208,-121,363,242,11,'#232528');
      plate(-200,-113,347,226,5,state.power?bg:black,'#070709',3);
      if(!state.power){
        txt('HOME  /  ВКЛЮЧИТЬ',-25,0,23,'#a9a9a0');
        hit(-200,-113,347,226,'power');
      }else if(state.boot>0){
        const progress=limit(1-(state.boot-performance.now())/bootMs,0,1);
        txt('Babylon OS',-26,-36,31,fg);
        plate(-162,-7,272,12,1,fg+'33');
        plate(-162,-7,272*progress,12,0,fg);
        txt('ЗАГРУЗКА  '+Math.floor(progress*100)+'%',-26,36,19,fg);
      }else{
        const tint=fg+'36';
        txt('AW / '+n2(state.theme+1),-184,-91,19,fg,'left');
        txt(name,132,-91,18,fg,'right',208);
        line(-183,-74,132,-74,fg);
        if(state.page===0){
          txt('ПОЛЕВОЙ КПК',-182,-43,30,fg,'left');
          for(const [i,s] of ['КАРТА','ЖУРНАЛ'].entries()){
            const x=-182+i*162;
            plate(x,-14,152,82,4,tint,fg);
            if(!i)poly([[x+54,22],[x+54,7],[x+68,1],[x+84,7],[x+98,1],[x+98,18],[x+84,24],[x+68,18]],null,fg,2);
            else for(let j=0;j<3;j++)line(x+58,3+j*8,x+94-j*3,3+j*8,fg,3);
            txt(s,x+76,46,22,fg);hit(x,-14,152,82,i?'log':'map');
          }
          txt('СВЯЗЬ УСТАНОВЛЕНА',-182,90,16,fg,'left');
          for(let i=0;i<5;i++)plate(94+i*8,96-3*(i+1),5,3*(i+1),0,fg);
        }else if(state.page===1){
          c.save();c.beginPath();c.rect(-185,-65,318,164);c.clip();
          for(let x=-184;x<133;x+=29)line(x,-65,x,100,tint);
          for(let y=-62;y<100;y+=28)line(-185,y,133,y,tint);
          for(let i=0;i<16;i++){
            const pts=[];
            for(let x=-190;x<=150;x+=5)pts.push([x,-92+i*14+22*Math.sin(x/35+i/6)+7*Math.cos(x/13)]);
            poly(pts,null,tint,1,false);
          }
          const way=[[-151,43],[-102,38],[-72,-13],[-5,5],[36,-22],[86,-32]];
          poly(way,null,fg,3,false);
          for(const [x,y] of [way[0],way[5]])disk(x,y,6,bg,fg,3);
          poly([[-38,16],[-26,-8],[-14,16],[-26,11]],fg,bg,2);
          for(const [s,x,y] of [['Лагерь',-135,71],['Архив',62,-4]]){
            plate(x-40,y-12,80,24,3,bg);txt(s,x,y,19,fg);
          }c.restore();
        }else{
          txt('ПОЛЕВОЙ ЖУРНАЛ',-182,-43,26,fg,'left');
          for(const [i,s] of ['Лагерь найден','Сигнал принят','Добраться до архива'].entries()){
            const y=-2+i*38;txt(i===2?'[ ]':'[x]',-182,y,20,fg,'left');txt(s,-130,y,20,fg,'left',259);
          }
        }
        for(let i=-110;i<113;i+=4)line(-197,i,143,i,'#0000001f');
      }
      plate(-199,-111,345,222,4,grad(-152,-100,-86,107,'#ffffff15','#ffffff00','#ffffff05'));
    }
    function terminal(state,index,col,accent){
      const tone=['#36383e',col,'#383d2f','#62676b','#6d7277','#37352d','#aa774f','#3d4241','#655a45','#373e46','#797372','#414544'][index];
      const rib=index===11 || index===2;
      if(index===4||index===6||index===9) {
        for(const x of [-244,221])bezel(x,-126,23,252,11,tone);
      }else for(const x of [-241,220])for(const y of [-111,53])bezel(x,y,21,58,4,tone);
      if(index===1||index===2||index===6||index===8){
        for(const sx of [-1,1])for(const sy of [-1,1]){
          c.save(); c.scale(sx,sy);
          poly([[156,151],[156,126],[217,126],[217,89],[251,89],[251,125],[225,151]],tone,'#191a1b',2);
          line(166,135,210,135,accent,3);c.restore();
        }
      }
      if(index===3){
        plate(-249,-49,55,98,6,'#a1a0a0','#1b1918',3);
        for(let i=0;i<5;i++)line(-244,-25+12*i,-210,-30+12*i,'#29292980',2);
        for(const v of [-35,35])bolt(-236,v);
      }
      if(index===10)for(let k=-190;k<130;k+=12)for(const y of [125,-145])poly([[k,y],[k+14,y+14],[k+28,y]],null,accent,1.5,false);
      else if(rib)for(let k=-187;k<124;k+=14)for(const y of [124,-143])bezel(k,y,7,17,2,tone);
      else{
        for(let i=0;i<6;i++)line(-186+8*i,-130,-179+8*i,-141,accent,4);
        txt('A S H E S    /    W O R L D',-121,-135,14,'#efe6d9','left');
        txt('PDA  '+n2(index+1)+'    //    FIELD UNIT',-185,135,14,'#eee8df','left');
        line(32,135,142,135,accent,3);
      }
      if(index===5||index===7||index===8){
        bezel(-244,-54,28,108,5,tone);
        for(let i=0;i<7;i++)line(-240,-42+i*14,-222,-42+i*14,accent,3);
      }
      if(index===7||index===4){
        bezel(-118,-161,190,20,6,tone);
        if(index===7)for(let i=0;i<5;i++)bezel(-94+28*i,-166,15,20,3,'#353733');
      }
      for(const x of [-220,220])for(const y of [-125,125])bolt(x,y);
      if(index===0||index===11||index===5)grille(-238,-44,13,16);
      lcd(state);
      bezel(162,-114,52,224,7,'#34373a');
      disk(188,-88,15,'#151619','#747676',2);
      disk(188,-88,8,state.power?accent:'#552c29');
      grille(171,-57,8,34);
      key(169,12,38,32,'I/O',state.power,'power');
      key(169,56,38,42,'⌂',state.page===0&&state.power,'home');
    }
    function draw(s){
      hits.length=0;
      c.setTransform(2,0,0,2,0,0);
      c.fillStyle=grad(0,0,0,420,'#212328','#111316','#0d0e11');c.fillRect(0,0,700,420);
      for(let i=0;i<700;i+=28)line(i,0,i,420,'#ffffff09');
      for(let i=0;i<420;i+=28)line(0,i,700,i,'#ffffff09');
      const [name,col,accent,cut]=cases[s.shell];
      const color=col;
      txt('PDA  /  '+n2(s.shell+1),18,21,17,'#bfc4c8','left');
      txt(Math.round(s.angle)+'°',682,21,17,'#bfc4c8','right');
      for(const x of [30,670])for(const y of [63,357]){
        line(x-7,y,x+7,y,'#b8babd75');line(x,y-7,x,y+7,'#b8babd75');
      }
      const a=s.angle*tau/360,b=s.pitch*tau/360;
      const X=Math.cos(a),Z=Math.sin(a),Y=Math.cos(b),T=Math.sin(b);
      c.save();c.translate(350,210);
      const shadow=c.createRadialGradient(0,0,10,0,0,322);shadow.addColorStop(0,'#000000f0');shadow.addColorStop(1,'#00000000');
      c.save();c.translate(0,128);c.scale(1,.24);c.fillStyle=shadow;c.fillRect(-350,-334,700,670);c.restore();
      const p=([x,y],z)=>[x*X+z*Z,y*Y+(x*Z-z*X)*T];
      const radius=cut, thick=[26,29,39,26,22,25,32,34,32,40,21,37][s.shell];
      const face=corners(-250,-150,500,300,radius);
      const levels=[-thick,-thick+5,-6,3,thick-5,thick];
      face.forEach((v,i)=>{
        const w=face[(i+1)%face.length];
        const from=p(v,-thick),to=p(w,-thick),front=p(w,thick);
        if((to[0]-from[0])*(front[1]-from[1])-(to[1]-from[1])*(front[0]-from[0])<=0)return;
        const light=[.86,.75,.48,.42,.3,.38,.55,.72][i];
        for(let j=1;j<levels.length;j++){
          const lo=levels[j-1],hi=levels[j];
          poly([p(v,lo),p(w,lo),p(w,hi),p(v,hi)],shade(color,light*[1,.6,1,.28,1,1.3][j]),'#19191d',.8);
        }
        if(i===2||i===6){
          for(let k=-76;k<75;k+=12) poly([p([v[0],k],-thick+7),p([v[0],k],thick-7),p([v[0],k+5],thick-7),p([v[0],k+5],-thick+7)],'#191b1d','#414141');
        }
      });
      const sign=X<0?-1:1;
      const M=[X*sign,Z*T*sign,0,Y,thick*Z*sign,-thick*X*T*sign];
      if(Math.abs(X)>.001){
        c.save();c.transform(...M);
        plate(-250,-150,500,300,radius,grad(-220,-160,155,148,shade(color,1.48),color,shade(color,.62)),shade(color,1.66),1.6);
        plate(-244,-145,488,290,radius-3,null,'#00000070',2);
        // Патина и мелкие отметины корпуса сохраняют положение при повороте.
        for(let k=1;k<395;k++){
          const x=(k*4271%479)-239,y=(k*7169%281)-140;
          line(x,y,x+1+(k%7),y-1,k%2?'#ffffff24':'#00000042',k%3?.8:1.55);
        }
        if(sign<0)back(color,accent,s.shell);
        else terminal(s,s.shell,color,accent);
        c.restore();
      }
      c.restore();
      return (x,y)=>{
        if(X<.08)return;
        const u=(x-350-M[4])/M[0],v=(y-210-M[5]-M[1]*u)/Y;
        return hits.find(h=>u>=h.x&&u<=h.x+h.w&&v>=h.y&&v<=h.y+h.h)?.id;
      };
    }
    return draw;
  }
  window.mountDevice=(container,id)=>{
    const node=document.createElement('div');
    node.className='vm-device';
    const shells=id==='shells';
    const st={id,power:true,boot:0,page:shells?1:0,shell:0,theme:0,angle:-16,pitch:10};
    const hint='Потяни, чтобы повернуть';
    const button=(key,label)=>'<button type="button" data-do="'+key+'">'+label+'</button>';
    const controls=shells?'<div class="vm-line">'+button('prev','←')+'<span class="vm-title" aria-live="polite"></span>'+button('next','→')+'</div>'+
      '<div class="vm-shells">'+cases.map(([name,col],i)=>'<button type="button" data-do="'+i+'" style="--sample:'+col+'" title="'+name+'" aria-label="'+name+'">'+n2(i+1)+'</button>').join('')+'</div>':
      '<div class="vm-actions">'+button('power','Питание')+button('home','Домой')+button('map','Карта')+button('log','Журнал')+'</div>';
    node.innerHTML='<canvas width="1400" height="840" tabindex="0" role="img"></canvas>'+
      '<div class="vm-console">'+controls+'<div class="vm-line"><label class="vm-angle">Поворот<input aria-label="Поворот устройства" type="range" min="-180" max="180" value="-16"></label>'+
      (!shells?'<select class="vm-theme" aria-label="Тема КПК">'+themes.map(([name],i)=>'<option value="'+i+'">'+name+'</option>').join('')+'</select>':'')+
      '<button class="vm-reset" type="button" data-do="reset">Прямо</button></div><div class="vm-msg" role="status"></div></div>';
    container.replaceChildren(node);
    const $=q=>node.querySelector(q);
    const canvas=$('canvas'),draw=renderer(canvas),angle=$('.vm-angle input');
    const btn=k=>$('[data-do="'+k+'"]');
    let pending=0,killed=false,hitTest;
    const voices=new Map();
    function sound(key){
      if(killed||document.hidden||typeof Audio==='undefined')return;
      const fx=voices.get(key)||new Audio(sounds[key]);
      voices.set(key,fx);
      fx.volume=.45;
      fx.currentTime=0;
      fx.play().catch(()=>{});
    }
    function silence(){
      for(const fx of voices.values())fx.pause();
    }
    function onVisibility(){if(document.hidden)silence();}
    document.addEventListener('visibilitychange',onVisibility);
    window.addEventListener('pagehide',silence);
    if(shells){
      btn('prev').setAttribute('aria-label','Предыдущий корпус');
      btn('next').setAttribute('aria-label','Следующий корпус');
    }
    canvas.title=hint;
    function frame(){
      pending=0;
      if(killed)return;
      if(st.boot){
        if(performance.now()>=st.boot){
          st.boot=0;
          sound('ready');
          update();
        }else pending=requestAnimationFrame(frame);
      }
      hitTest=draw(st);
    }
    function update(){
      if(killed)return;
      const name=shells?cases[st.shell][0]:'КПК';
      canvas.setAttribute('aria-label',name+'. '+(!st.power?'Выключен. ':st.boot?'Загрузка. ':['Главная. ','Карта. ','Журнал. '][st.page])+hint);
      angle.value=Math.round(st.angle);
      if(shells){
        $('.vm-title').textContent=cases[st.shell][0];
        cases.forEach((v,i)=>btn(i).setAttribute('aria-pressed',String(i===st.shell)));
      }else{
        btn('power').setAttribute('aria-pressed',String(st.power));
        btn('power').textContent=st.power?'Выкл.':'Вкл.';
        btn('power').setAttribute('aria-label',st.power?'Выключить КПК':'Включить КПК');
        ['home','map','log'].forEach((k,i)=>{
          btn(k).setAttribute('aria-pressed',String(st.power&&!st.boot&&st.page===i));
          btn(k).disabled=!!st.boot||(!st.power&&k!=='home');
        });
      }
      if(!pending)pending=requestAnimationFrame(frame);
    }
    function action(k){
      if(!k||killed)return;
      if(k==='reset'){st.angle=0;st.pitch=0;}
      else if(k==='power'||(k==='home'&&!st.power)){
        silence();
        sound('hardware');
        st.power=!st.power;st.page=0;
        st.boot=st.power?performance.now()+bootMs:0;
        if(st.power)sound('boot');
      }
      else if(['home','map','log'].includes(k)){
        if(k==='home')sound('hardware');
        if(st.boot||!st.power)return;
        if(k!=='home')sound('tap');
        st.page=['home','map','log'].indexOf(k);
      }else if(shells){
        sound('tap');
        st.shell=k==='prev'?(st.shell+11)%12:k==='next'?(st.shell+1)%12:Number(k);
      }
      update();
    }
    node.addEventListener('click',e=>action(e.target.closest('[data-do]')?.dataset.do));
    angle.addEventListener('input',()=>{st.angle=+angle.value;update();});
    if($('.vm-theme'))$('.vm-theme').addEventListener('change',e=>{
      st.theme=Number(e.target.value);
      if(!st.power)action('power');
      else {sound('tap');update();}
    });
    let drag;
    const wrapped=v=>((v+180)%360+360)%360-180;
    canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      drag={x:e.clientX,y:e.clientY,a:st.angle,p:st.pitch,moved:false};
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<5)return;
      drag.moved=true;
      st.angle=wrapped(drag.a+dx*260/canvas.clientWidth);
      st.pitch=limit(drag.p-dy*140/canvas.clientWidth,-55,55);
      update();
    });
    canvas.addEventListener('pointerup',e=>{
      if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
      const r=canvas.getBoundingClientRect();
      if(!drag.moved)action(hitTest?.((e.clientX-r.left)*700/r.width,(e.clientY-r.top)*420/r.height));
      drag=null;
    });
    canvas.addEventListener('lostpointercapture',()=>{drag=null;});
    canvas.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;
      e.preventDefault();
      if(e.key==='Home')return action('reset');
      if(['ArrowLeft','ArrowRight'].includes(e.key))st.angle=wrapped(st.angle+(e.key==='ArrowRight'?10:-10));
      else st.pitch=limit(st.pitch+(e.key==='ArrowUp'?10:-10),-55,55);
      update();
    });
    update();
    return ()=>{
      killed=true;
      cancelAnimationFrame(pending);
      document.removeEventListener('visibilitychange',onVisibility);
      window.removeEventListener('pagehide',silence);
      silence();
      voices.clear();
      node.remove();
    };
  };
})();
