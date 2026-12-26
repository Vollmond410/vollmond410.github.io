// Все размеры и времена условные. Модель воспроизводит один сценарий,
// положение осей и съём слоя вычисляются заново при любой перемотке.
window.createCommandPath=(lathe,motion,rpm=900,params={})=>{
  const tau=Math.PI*2;
  const steps=[],guides=[];
  const mix=(a,b,u)=>a+(b-a)*u;
  const linear=(a,b)=>u=>a.map((v,i)=>mix(v,b[i],u));
  const clamp=x=>Math.max(0,Math.min(x,1));
  const drill=['initial','plane','drill','peck','chipBreak','drillDwell'].includes(motion);
  const spindle=['spindleCW','spindleCCW','stop'].includes(motion);
  // Как в «ЧПУ → Точение», смотрим на патрон со стороны задней бабки.
  // Для обработки с передним резцом и торможения GSK берём положительный
  // угол вокруг X модели. В примерах M03 и M04 направление задаёт сам код.
  const spinSign=motion==='spindleCCW'||(lathe&&motion!=='spindleCW')?1:-1;
  const flow=['coolantOn','coolantOff'].includes(motion);
  const variable=motion==='css'||motion==='limitRpm';
  const tail=motion==='tailIn'||motion==='tailOut';
  const program=['halt','optional','end','rewind','call','return'].includes(motion);
  const plane=lathe||motion==='planeZX'?'ZX':motion==='planeYZ'?'YZ':'XY';
  // Общие параметры сохраняются при сравнении двух режимов.
  const {radius=18,depth=10,peckSize=4,clearance=4,delay=3,xWord=20,
    diameter=28,facingDepth=3,perMinute=180,perRev=.2,velocity=60,cap=900,optionalStop=true}=params;
  const usesRpm=!['rapid','dwell','absolute','relative'].includes(motion)&&!flow&&!variable&&!program&&!tail;
  const hold=lathe?[33,19,0]:[0,6,0];
  const point=(x,y)=>lathe?[x,y,0]:[x,2,-y];
  let cursor=hold,duration=0,pauseTime=null;
  function add(name,seconds,at,kind='feed'){
    steps.push({name,seconds,at,kind,time:duration});
    duration+=seconds;
    cursor=at(1);
  }
  function move(name,end,seconds,kind){add(name,seconds,linear(cursor,end),kind)}
  function wait(name,seconds){move(name,cursor,seconds,'hold')}
  // В локальной математической плоскости Z,X знак дуги сохраняется.
  // Вид переднего резцедержателя зеркальный, +X направлена к оператору.
  switch(motion){
    case 'ccw':case 'cw':{
      const cw=motion==='cw',r=radius;
      const arc=u=>{
        const a=Math.PI*(cw?1-u:u);
        return point(r*Math.cos(a),r*Math.sin(a)+(lathe?19:-8));
      };
      for(let n=0;n<2;n++)add((cw!==lathe?'По часовой':'Против часовой')+' · '+(n?'90–180°':'0–90°'),2.6,u=>arc((n+u)/2));
      break;
    }
    case 'planeXY':case 'planeZX':case 'planeYZ':{
      const arc=u=>{
        const x=-radius*Math.cos(Math.PI*u),y=radius*Math.sin(Math.PI*u);
        if(plane==='ZX')return [x,2+y,0];
        if(plane==='YZ')return [0,2+y,-x];
        return [x,2,-y];
      };
      cursor=arc(0);
      wait('Выбор плоскости '+plane,.9);
      add('Дуга в '+plane+' · первая половина',2.3,u=>arc(u/2));
      add('Дуга в '+plane+' · вторая половина',2.3,u=>arc((1+u)/2));
      break;
    }
    case 'threePoint':{
      const arc=u=>{
        const a=Math.PI*(.12+.76*u);
        return point(radius*Math.cos(a),18+radius*Math.sin(a));
      };
      [0,.5,1].forEach((u,i)=>{
        const [x,y]=arc(u);
        guides.push({a:point(x-4,y),b:point(x,y),label:String(i+1)});
      });
      add('От начала до промежуточной точки',2.5,u=>arc(u/2));
      add('От промежуточной до конечной',2.5,u=>arc((1+u)/2));
      break;
    }
    case 'offsetLeft':case 'offsetRight':{
      const left=motion==='offsetLeft',side=left?4:-4;
      const pos=(x,y)=>[x,1,-y];
      cursor=pos(-33,0);
      guides.push({a:pos(-23,0),b:pos(23,0),label:'Y0'});
      move('Вход в коррекцию',pos(-23,side),1.25);
      move(left?'Центр на 4 мм левее контура':'Центр на 4 мм правее контура',pos(23,side),3.7);
      move('Выход с отменой коррекции',pos(33,0),1.25);
      break;
    }
    case 'rapid':case 'line':case 'minute':case 'revolution':{
      const rapid=motion==='rapid',rev=motion==='revolution';
      const y=rapid?32:17.2;
      const start=lathe?point(31,y):[-30,rapid?13:1,12];
      const end=lathe?point(-24,y):[30,rapid?13:1,-12];
      const at=linear(start,end);
      const name=rapid?'Быстрый ход':rev?'Подача на оборот':motion==='minute'?'Минутная подача':'Рабочая подача';
      const feed=rev?rpm*perRev:motion==='minute'?perMinute:180;
      for(let n=0;n<2;n++)add(name+' · '+(n?'вторая':'первая')+' половина',rapid?1.1:2.8*180/feed,u=>at((n+u)/2),rapid?'rapid':'feed');
      break;
    }
    case 'absolute':case 'relative':{
      const relative=motion==='relative',x=relative?xWord-16:xWord;
      cursor=[-16,3,0];
      guides.push({a:[0,0,-18],b:[0,0,18],label:'X0'});
      wait('Начальная позиция · X −16',1.25);
      move(relative?'Сдвиг на +'+xWord+' мм от X −16':'Переход к X '+xWord+' от нуля детали',[x,3,0],3.7);
      wait('Итог · X '+x,1.1);
      break;
    }
    case 'longitudinal':case 'facing':{
      const face=motion==='facing';
      cursor=[36,24,0];
      move(face?'Подвод по Z':'Подвод по X',face?[28-facingDepth,24,0]:[36,diameter/2,0],1.3,'rapid');
      move(face?'Подрезка торца по X':'Продольный проход по Z',face?[28-facingDepth,0,0]:[-24,diameter/2,0],3.9);
      move(face?'Отвод по Z':'Отвод по X',face?[36,0,0]:[-24,24,0],1.25);
      move(face?'Возврат по X':'Возврат по Z',[36,24,0],1.65,'rapid');
      break;
    }
    case 'profileRepeat':{
      cursor=point(32,34);
      for(const shift of [5,0]){
        const pass=shift?'Проход 1':'Проход 2';
        const profile=u=>point(24-46*u+shift,18+6*u+2*Math.sin(Math.PI*u)+shift);
        move(pass+' · подвод',profile(0),.9,'rapid');
        add(pass+' · копирование профиля',3,profile);
        move(pass+' · отвод',point(-22+shift,34),.75,'rapid');
        move('Возврат к началу',point(32,34),1,'rapid');
      }
      break;
    }
    case 'drill':case 'peck':case 'chipBreak':case 'drillDwell':case 'initial':case 'plane':{
      cursor=[0,22,0];
      const shortLift=motion==='chipBreak',peck=motion==='peck'||shortLift,level=motion==='plane'?clearance:22;
      guides.push({a:[-26,22,0],b:[30,22,0],label:'Z22'},{a:[-26,clearance,0],b:[30,clearance,0],label:'R'+clearance});
      move('Подвод к уровню R',[0,clearance,0],1.2,'rapid');
      const limit=motion==='drill'?depth:10,interval=peck?peckSize:limit;
      for(let i=0;i<limit;i+=interval){
        const depth=Math.min(limit,i+interval);
        move((peck?'Заход до':'Сверление до')+' Z −'+depth,[0,-depth,0],peck?1.45:3.1);
        if(depth<limit&&shortLift){
          move('Короткий отвод внутри отверстия',[0,1-depth,0],.65,'rapid');
        }else if(depth<limit){
          move('Выход для удаления стружки',[0,clearance,0],.85,'rapid');
          move('Подвод к предыдущей глубине',[0,1-depth,0],.7,'rapid');
        }
      }
      if(motion==='drillDwell')wait('Выдержка на дне отверстия',delay);
      move(level===clearance?'Возврат к R':'Возврат на исходный уровень',[0,level,0],1.65,'rapid');
      wait(level===clearance?'Итог · уровень R, Z '+clearance:'Итог · исходный Z 22',.85);
      break;
    }
    case 'css':case 'rpm':case 'limitRpm':{
      cursor=[30,17,0];
      wait('Начало · диаметр 34 мм',1);
      move(motion==='limitRpm'?'Рост оборотов до ограничения':variable?'Диаметр уменьшается, обороты растут':'Обороты постоянны',[30,8,0],4.6);
      wait('Конец · диаметр 16 мм',1);
      break;
    }
    case 'dwell':
      wait('Начало выдержки',.55);wait('Выдержка · оси неподвижны',delay);wait('Выдержка завершена',.65);
      break;
    case 'spindleCW':case 'spindleCCW':case 'stop':
      wait(motion==='stop'?'Вращение до команды':'Шпиндель остановлен',.75);
      wait(motion==='stop'?'Торможение':'Разгон шпинделя',1.55);
      wait(motion==='stop'?'Вращение остановлено':motion==='spindleCW'?'Прямое вращение':'Обратное вращение',3.3);
      break;
    case 'coolantOn':case 'coolantOff':
      wait(motion==='coolantOn'?'До включения СОЖ':'СОЖ поступает к резцу',1.8);
      wait(motion==='coolantOn'?'Подача СОЖ включена':'Подача СОЖ отключена',3);
      break;
    case 'tailOut':case 'tailIn':{
      const out=motion==='tailOut';
      cursor=[42,40,0];
      wait(out?'Центр отведён':'Центр у торца',.9);
      wait(out?'Выдвижение заднего центра':'Отвод заднего центра',2.7);
      wait(out?'Центр у торца':'Центр отведён',1.25);
      break;
    }
    case 'halt':case 'optional':case 'end':case 'rewind':case 'call':case 'return':{
      // Лента описывает передачу управления, не содержит исполняемую УП.
      const pos=(s,h)=>lathe?point(-s,20+h/2):[s,6,9-h];
      cursor=pos(-26,0);
      function block(label,name,seconds,target){
        if(target)move(name,target,seconds);
        else wait(name,seconds);
        steps.at(-1).block=label;
      }
      if(motion!=='return')block('Осн. 01','Первый участок',1.7,pos(-9,0));
      if(motion==='halt'||motion==='optional'){
        const stop=motion==='halt'||optionalStop;
        if(stop){
          pauseTime=duration;
          block(motion==='halt'?'M00':'M01','Останов программы',.45);
        }
        block('Осн. 03',stop?'Следующий участок':'M01 пропущен · Optional Stop выключен',2.4,pos(26,15));
      }else if(motion==='end'||motion==='rewind'){
        const code=motion==='end'?'M02':'M30',rewind=motion==='rewind'||!lathe;
        block('Осн. 02','Последнее перемещение',2.1,pos(26,15));
        block(code,'Завершение программы',1);
        block(rewind?'Осн. 01':code,rewind?'Курсор в начале · оси неподвижны':'Курсор в последнем кадре',1.65);
      }else{
        if(motion==='call')block('M98','Вызов подпрограммы',1);
        block('Подпр. 01','Первый ход подпрограммы',1.45,pos(-9,16));
        block('Подпр. 02','Второй ход подпрограммы',1.55,pos(11,16));
        block('M99','Возврат в основную программу',1.2);
        block('Осн. 03','Кадр после вызова',1.8,pos(26,0));
      }
      break;
    }
    default:throw new Error('Нет сценария команды '+motion);
  }
  const route=steps.flatMap(s=>s.kind==='hold'?[]:Array.from({length:25},(_,i)=>({
    point:s.at(i/24),p:(s.time+s.seconds*i/24)/duration
  })));
  const pauseAt=pauseTime==null?null:pauseTime/duration;
  function sample(t){
    const time=clamp(t)*duration;
    const index=steps.findLastIndex(s=>s.time<=time+1e-8);
    const step=steps[index],u=clamp((time-step.time)/step.seconds),pos=step.at(u);
    let cut;
    if(drill){
      let depth=Math.max(0,-pos[1]);
      for(let i=0;i<index;i++)depth=Math.max(depth,-steps[i].at(1)[1]);
      cut={depth};
    }
    if(motion==='longitudinal'&&index>0)cut={radius:diameter/2,start:index===1?Math.min(28,pos[0]):-24};
    if(motion==='facing'&&index>0)cut={end:28-facingDepth,bore:index===1?Math.min(17,pos[1]):0};
    const coolant=flow&&(motion==='coolantOn'?index===1:index===0);
    // Вращение замедлено, фаза не зависит от числа отрисованных кадров.
    let speed=usesRpm?rpm:0,turns=speed*time;
    if(spindle){
      const ramp=steps[1],v=clamp((time-ramp.time)/ramp.seconds);
      const integral=v*v*ramp.seconds/2+Math.max(0,time-ramp.time-ramp.seconds);
      speed=rpm*(motion==='stop'?1-v:v);
      turns=rpm*(motion==='stop'?time-integral:integral);
    }else if(variable){
      // Интеграл частоты по линейному изменению радиуса. В примере G50
      // скорость зафиксирована, чтобы предел точно попадал в диапазон хода.
      const a=steps[1],limited=motion==='limitRpm',k=(limited?60:velocity)*1000/tau;
      const r=Math.max(pos[1],limited?k/cap:0);
      speed=k/r;
      const variableTime=a.seconds*(17-r)/9;
      turns=k*(Math.min(time,a.time)/17+a.seconds/9*Math.log(17/r))+speed*Math.max(0,time-a.time-variableTime);
    }
    const angle=spinSign*turns*tau/1200;
    let readout=plane+' · мм';
    if(motion==='dwell')readout=(index===0?delay:index===1?delay*(1-u):0).toFixed(1)+' с';
    if(spindle||variable||motion==='rpm')readout=Math.round(speed)+' об/мин';
    if(motion==='limitRpm'&&speed>=cap-1e-8)readout+=' · предел';
    if(flow)readout=coolant?'СОЖ вкл.':'СОЖ выкл.';
    if(motion==='revolution'||motion==='minute')readout=(motion==='minute'?perMinute:Math.round(rpm*perRev))+' мм/мин';
    if(drill)readout='Глубина '+cut.depth.toFixed(1)+' мм';
    if(motion==='drillDwell'&&index===2)readout='Выдержка '+(delay*(1-u)).toFixed(1)+' с';
    const tailPhase=index===0?0:index===1?u:1;
    const tailstock=tail?(motion==='tailOut'?tailPhase:1-tailPhase):null;
    if(tail)readout='Ход центра '+Math.round(100*tailstock)+'%';
    const block=step.block??null,hold=pauseTime!=null&&step.time===pauseTime;
    if(program)readout=hold?block+' · пауза':block;
    return {point:pos,angle,coolant,drill,cut,index,u,step,readout,time,speed,tailstock,block,hold};
  }
  return {motion,steps,route,guides,duration,sample,usesRpm,spindle,spinSign,flow,drill,plane,program,pauseAt};
};
