// Все размеры и времена условные. Модель воспроизводит один сценарий,
// положение осей и съём слоя вычисляются заново при любой перемотке.
window.createCommandPath=(lathe,motion,rpm=900,params={})=>{
  const tau=Math.PI*2;
  const steps=[],guides=[];
  const mix=(a,b,u)=>a+(b-a)*u;
  const linear=(a,b)=>u=>a.map((v,i)=>mix(v,b[i],u));
  const clamp=x=>Math.max(0,Math.min(x,1));
  const drill=['initial','plane','drill','peck'].includes(motion);
  const spindle=['spindleCW','spindleCCW','stop'].includes(motion);
  const flow=['coolantOn','coolantOff'].includes(motion);
  const variable=motion==='css';
  // Общие параметры сохраняются при сравнении двух режимов.
  const {radius=18,depth=10,peckSize=4,clearance=4,delay=3,xWord=20,
    diameter=28,facingDepth=3,perMinute=180,perRev=.2,velocity=60}=params;
  const usesRpm=!['rapid','dwell','absolute','relative'].includes(motion)&&!flow&&!variable;
  const hold=lathe?[33,19,0]:[0,6,0];
  const point=(x,y)=>lathe?[x,y,0]:[x,2,-y];
  let cursor=hold,duration=0;
  function add(name,seconds,at,kind='feed'){
    steps.push({name,seconds,at,kind,time:duration});
    duration+=seconds;
    cursor=at(1);
  }
  function move(name,end,seconds,kind){add(name,seconds,linear(cursor,end),kind)}
  function wait(name,seconds){move(name,cursor,seconds,'hold')}
  // Положительное направление на экране — X,Y для G17 или Z,X для G18.
  switch(motion){
    case 'ccw':case 'cw':{
      const cw=motion==='cw',r=radius;
      const arc=u=>{
        const a=Math.PI*(cw?1-u:u);
        return point(r*Math.cos(a),r*Math.sin(a)+(lathe?19:-8));
      };
      for(let n=0;n<2;n++)add((cw?'По часовой':'Против часовой')+' · '+(n?'90–180°':'0–90°'),2.6,u=>arc((n+u)/2));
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
    case 'drill':case 'peck':case 'initial':case 'plane':{
      cursor=[0,22,0];
      const peck=motion==='peck',level=motion==='plane'?clearance:22;
      guides.push({a:[-26,22,0],b:[30,22,0],label:'Z22'},{a:[-26,clearance,0],b:[30,clearance,0],label:'R'+clearance});
      move('Подвод к уровню R',[0,clearance,0],1.2,'rapid');
      const limit=motion==='drill'?depth:10,interval=peck?peckSize:limit;
      for(let i=0;i<limit;i+=interval){
        const depth=Math.min(limit,i+interval);
        move((peck?'Заход до':'Сверление до')+' Z −'+depth,[0,-depth,0],peck?1.45:3.1);
        if(depth<limit){
          move('Выход для удаления стружки',[0,clearance,0],.85,'rapid');
          move('Подвод к предыдущей глубине',[0,1-depth,0],.7,'rapid');
        }
      }
      move(level===clearance?'Возврат к R':'Возврат на исходный уровень',[0,level,0],1.65,'rapid');
      wait(level===clearance?'Итог · уровень R, Z '+clearance:'Итог · исходный Z 22',.85);
      break;
    }
    case 'css':case 'rpm':{
      cursor=[30,17,0];
      wait('Начало · диаметр 34 мм',1);
      move(variable?'Диаметр уменьшается, обороты растут':'Обороты постоянны',[30,8,0],4.6);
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
    default:throw new Error('Нет сценария команды '+motion);
  }
  const route=steps.flatMap(s=>s.kind==='hold'?[]:Array.from({length:25},(_,i)=>({
    point:s.at(i/24),p:(s.time+s.seconds*i/24)/duration
  })));
  const axis=lathe?'ZX':'XY';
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
      const a=steps[1],k=velocity*1000/(2*Math.PI);
      speed=k/pos[1];
      turns=k*(Math.min(time,a.time)/17+a.seconds/9*Math.log(17/pos[1])+Math.max(0,time-a.time-a.seconds)/8);
    }
    const angle=(motion==='spindleCCW'?1:-1)*turns*tau/1200;
    let readout=axis+' · мм';
    if(motion==='dwell')readout=(index===0?delay:index===1?delay*(1-u):0).toFixed(1)+' с';
    if(spindle||variable||motion==='rpm')readout=Math.round(speed)+' об/мин';
    if(flow)readout=coolant?'СОЖ вкл.':'СОЖ выкл.';
    if(motion==='revolution'||motion==='minute')readout=(motion==='minute'?perMinute:Math.round(rpm*perRev))+' мм/мин';
    if(drill)readout='Глубина '+cut.depth.toFixed(1)+' мм';
    return {point:pos,angle,coolant,drill,cut,index,u,step,readout,time,speed};
  }
  return {motion,steps,route,guides,duration,sample,usesRpm,spindle,flow,drill};
};
