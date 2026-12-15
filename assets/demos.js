(() => {
  'use strict';
  const ink = '#0a0a0a', paper = '#efefef', accent = 'var(--accent)';
  const round = n => Math.round(n * 100) / 100;
  const pt = (x, y) => [round(x), round(y)];
  const path = (d, stroke = paper, width = 1, fill = 'none', dash = '') =>
    `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="${fill}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const pl = (points, ...args) => path('M' + points.join('L'), ...args);
  const pg = (points, fill, stroke = ink, width = 1) => path('M' + points.join('L') + 'Z', stroke, width, fill);
  const circle = (x, y, r, stroke, fill = 'none', width = 1) =>
    `<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const label = (x, y, text, cls = '', angle = 0) =>
    `<text class="${cls}" transform="translate(${x} ${y}) rotate(${angle})">${text}</text>`;
  const series = (length, fn) => Array.from({ length }, (_, i) => fn(i));
  const grid = (size, uid) =>
    `<defs><pattern id="${uid}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><path d="M${size} 0H0V${size}" stroke="#353238" fill="none"/></pattern></defs><rect width="512" height="300" fill="url(#${uid})"/>`;

  // Запекаем статичный рельеф один раз. При вводе меняется только геометрия SVG.
  const backdrops=new Map();
  function backdrop(key,draw) {
    if(backdrops.has(key))return backdrops.get(key);
    const canvas=document.createElement('canvas');
    canvas.width=1024;canvas.height=600;
    const c=canvas.getContext('2d',{alpha:false});
    c.scale(2,2);
    let seed=937;
    const rnd=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
    function line(d,color,width){
      c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(d));
    }
    function spot(x,y,r,light,dark,ctx=c){
      const g=ctx.createRadialGradient(x-.35*r,y-.38*r,0,x,y,r);
      g.addColorStop(0,light);g.addColorStop(1,dark);
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
    draw({c,rect,line,spot,rnd});
    const frame=c.getImageData(0,0,1024,600);
    for(let j=0,k=0;j<600;j++)for(let i=0;i<1024;i++,k+=4){
      const edge=1.1-.92*(i/1024-.5)**2-1.25*(j/600-.5)**2;
      const grain=(rnd()+rnd()-1)*21;
      for(let b=0;b<3;b++) frame.data[k+b]=frame.data[k+b]*edge+grain;
    }
    c.resetTransform();
    c.putImageData(frame,0,0);
    const layer='<image href="'+canvas.toDataURL('image/jpeg',.91)+'" width="512" height="300"/>';
    backdrops.set(key,layer);
    return layer;
  }
  function terrain() {
    function bank(y, side) {
      const t = y / 300;
      const center = 302 - 105 * t + 13 * Math.sin(6.7 * t + .7) + 8 * Math.cos(12.05 * t);
      return center + side * (65 + 8 * Math.cos(7*t) + 2*Math.sin(t*21)+1.4*Math.cos(y*.25));
    }
    let s=backdrop('river',({c,rect,line,spot,rnd})=>{
      rect(0,0,512,300,'#615f48');
      for(let i=0;i<2000;i++){
        const x=rnd()*512,y=rnd()*300;
        spot(x,y,4+rnd()*24,i%2?'#b59d7066':'#223022bb','#4c4a2800');
      }
      for(let y=0;y<300;y+=.5){
        const l=bank(y,-1),r=bank(y,1),w=r-l;
        const water=c.createLinearGradient(l,0,r,0);
        const tints=['#8b8d73','#476159','#2d4947','#1c3238','#1a2e33','#193039','#2e4e53','#56665b','#8b8a73'];
        tints.forEach((v,i)=>water.addColorStop(i/8,v));
        rect(l,y,w,.5,water);
        for(let i=0;i<10;i++){
          const x=l+rnd()*w;
          rect(x,y,1+rnd()*8,.5,i%2?'#c9e6d21c':'#060c1129');
        }
        for(const x of [l,r]){
          const size=.5+rnd()**3*3, t=x+(rnd()-.5)*17;
          spot(t+1,y+1,size*1.35,'#0e1918aa','#01060400');
          spot(t,y,size,'#aea586','#343831');
        }
      }
      const main='M-14 243Q35 242 56 233L112 210M400 90L456 66Q474 59 526 57';
      const track='M-8 -4L56 81L51 160L76 228M448 69L476 164L456 211L496 305M306 300L381 223L455 210';
      const mask=new Path2D(main+' '+track);
      const trees=series(12,i=>{
        const tile=document.createElement('canvas');
        tile.width=tile.height=72;
        const brush=tile.getContext('2d');
        spot(34,40,26,'#060b09ef','#090f0d00',brush);
        spot(20,20,20,i%3?'#455045':'#6d7043','#15231f',brush);
        for(let j=0;j<15;j++){
          const a=rnd()*6.28,d=rnd()*16;
          spot(20+Math.cos(a)*d,20+Math.sin(a)*d,6,i%3?'#606748':'#868253','#15211bbe',brush);
        }
        return tile;
      });
      c.lineWidth=27;
      for(let i=0;i<2300;i++){
        const x=rnd()*530-9,y=rnd()*320-10,r=1.5+rnd()**2*9;
        if((x>bank(y,-1)-r&&x<bank(y,1)+r)||(x>345&&x<470&&y>147&&y<249)||c.isPointInStroke(mask,x*2,y*2)) continue;
        c.drawImage(trees[i%trees.length],x-r,y-r,3.6*r,3.6*r);
      }
      line(track,'#2d2925',10);line(track,'#837865',8);
      line(track,'#514c40',4.6);line(track,'#a8926d',2);
      c.save();c.translate(357,175);c.rotate(-.16);
      rect(-3,-8,95,51,'#69665b');
      for(const [x,y,w,h] of [[0,0,15,29],[21,0,28,15],[21,20,28,8],[56,-5,25,32]]){
        rect(x+6,y+9,w,h,'#10130fbb');rect(x+1,y+2,w+2,h+4,'#32332e');
        rect(x,y,w,h,'#ada996');rect(x+w/2,y,w/2,h,'#6d7067');
        for(let j=0;j<h;j+=2)rect(x,y+j,w,.6,'#333b398f');
        rect(x+3,y+1,4,4,'#42433d');rect(x+2,y,4,4,'#cfc1ad');
      }
      c.restore();
      line(main,'#312f27',27);line(main,'#9b9380',25);line(main,'#444441',20.5);
      line(main,'#dcd3b6',18);line(main,'#494945',16.5);
      c.setLineDash([6,5]);line(main,'#ceb580',1.25);
    });
    s += circle(79,45,22,'#acac997a','#161718b3') + pg([[79,29],[88,57],[79,52]],accent)
      + pg([[79,29],[70,57],[79,52]],paper);
    s += path('M51 251H137V291H51Z','#acac997a',.6,'#161719c7') + label(94,263,'20 м')
      + path('M63 276v5h62.4v-5M94.2 276v5',paper,1.4);
    return s;
  }

  // Равные углы на дуге дают одинаковые длины секций. Хорда на карте — 100 м.
  function bridge({ count, bend }) {
    const sag = 3.12 * bend, angle = 2 * Math.atan(sag / 156);
    const radius = sag ? 156 / Math.sin(angle) : 0;
    const knots = series(count + 1, i => {
      const t = i / count * 2 - 1;
      const x = sag ? radius * Math.sin(angle * t) : 156 * t;
      const y = radius * (Math.cos(angle * t) - Math.cos(angle));
      return pt(256 + (12 * x + 5 * y) / 13, 150 + (-5 * x + 12 * y) / 13);
    });
    // Секции проходят по одной ломаной. Свет, кромки и швы следуют её изгибу.
    let s=pl([knots[0],knots[count]],'color-mix(in srgb, var(--accent) 50%, transparent)',.85,'none','5 4');
    const shift=(x,y)=>knots.map(([a,b])=>pt(a+x,b+y));
    s+=pl(shift(10,15),'#070d1088',32)+pl(shift(8,12),'#060c0ea6',29);
    s+=circle(112,210,12,'none','#444441')+circle(400,90,12,'none','#444441');
    s+=pl(shift(0,3),'#22231e',28);
    for(const [w,color] of [[28,'#262829'],[26,'#d8d1b9'],[23,'#505350'],[19,'#cdccb8'],[17.5,'#4e4f4b']])
      s+=pl(knots,color,w);
    s+=pl(knots,'#c5a162',1.3,'none','6 5');
    knots.forEach(([x,y],i)=>{
      const [x0,y0]=knots[Math.max(0,i-1)], [x1,y1]=knots[Math.min(count,i+1)];
      const angle=round(Math.atan2(y1-y0,x1-x0)*180/Math.PI);
      s+='<g transform="translate('+x+' '+y+') rotate('+angle+')">';
      s+=path('M0 -14V14','#202526',2.1)+path('M1 -14V14','#afa891',.65);
      for(const sign of [-1,1]){
        s+=circle(0,sign*13,2.7,'#171c1b','#bd6a42',1)+circle(0,sign*13,1,'none','#edc49d');
      }
      s+='</g>';
    });
    return s + circle(90,174,13,accent,ink)+label(90,174,'А') +
      circle(422,126,13,accent,ink)+label(422,126,'Б');
  }

  const iso = (x, y, z = 0) => pt(256 + .866 * (x - y), 183 + .46 * (x + y) - z);
  function floor(uid) {
    let s=backdrop('yard',({c,rect,line,spot,rnd})=>{
      rect(0,0,512,300,'#34393b');
      for(let i=0;i<1400;i++){
        const x=rnd()*512,y=rnd()*300;
        spot(x,y,1+rnd()*17,i%2?'#b4ab8652':'#1415158c','#191d1800');
      }
      c.save();
      c.transform(.866,.46,-.866,.46,256,183);
      for(let x=-384;x<384;x+=64)for(let y=-384;y<384;y+=64){
        rect(x,y,63,63,'rgba(165,156,135,'+(.18+rnd()*.16)+')');
        rect(x,y,64,1,'#e1decb32');
        rect(x+63,y,.9,64,'#141819c9');
        rect(x,y+63,64,.9,'#171c1ac9');
        if(rnd()<.42){
          let d='M'+x+' '+(y+32*rnd());
          for(let i=0;i<17;i++)d+='l'+rnd()*3+' '+(rnd()*8-4);
          line(d,'#0e1114b0',.85);
        }
      }
      for(const x of [-145,135]){
        rect(x,-340,2.4,680,'#b4a577ab');
        rect(x+8,-340,2.4,680,'#b4a577ab');
        for(let y=-340;y<340;y+=44)rect(x+13,y,51,2,'#aca89a98');
      }
      for(let j=0;j<390;j++){
        const x=rnd()*460-230,y=rnd()*430-270;
        spot(x,y,1+rnd()**3*25,'#171513a6','#201c1a00');
      }
      for(const y of [-144,141]){
        rect(-290,y,600,10,'#191d1f');
        for(let x=-290;x<310;x+=2.6)rect(x,y,1,9,'#45484b');
        rect(-290,y,600,.8,'#898a83');
      }
      for(let j=0;j<17000;j++){
        rect(rnd()*560-280,rnd()*500-330,rnd()*4,.7,rnd()>.5?'#d4d5c642':'#171a1acc');
      }
      c.restore();
    });
    for (let n=-384;n<=384;n+=16){
      const color=n===0?'#e79273a6':n%64===0?'#dcd5c963':'#ded0ba29';
      s+=pl([iso(n,-384),iso(n,384)],color,.8)+pl([iso(-384,n),iso(384,n)],color,.8);
    }
    const ramp=(name,colors,axis='x2="0" y2="1"')=>'<linearGradient id="'+uid+'-'+name+'" '+axis+'>'+
      colors.map((v,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+v+'"/>').join('')+'</linearGradient>';
    const dust=document.createElement('canvas');
    dust.width=dust.height=72;
    const brush=dust.getContext('2d');
    let seed=475;
    for(let i=0;i<72*72;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      brush.fillStyle=['#12191a24','#13182112','#e1dfc80a','#efefe218'][seed>>>30];
      brush.fillRect(i%72,Math.floor(i/72),1,1);
    }
    s+='<defs><pattern id="'+uid+'-dust" width="36" height="36" patternUnits="userSpaceOnUse">'+
      '<image href="'+dust.toDataURL()+'" width="36" height="36"/></pattern>'+ramp('glass',['#152022','#75929d','#4b6668','#2f4548','#152025'])+
      ramp('siding',['#363837','#858775','#766f60','#79776b','#47433c','#3a3632'])+
      ramp('side',['#212725','#505853','#3f4846','#4d504a','#333532','#292722'])+
      ramp('roof',['#969284','#6d736f','#757573','#64635c','#8c877c'],'x2="1" y2=".65"')+
      ramp('gate',['#191c1f','#595c58','#313535','#1c2526'])+'</defs>';
    return s + path('M79 246L107 261L135 246M107 261V232','#e2dad2',1.5)
      + label(68,241,'Y') + label(146,241,'X','wd-accent') + label(107,221,'Z');
  }

  function building({ x, y, angle },uid) {
    const a = angle * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
    const project = (u, v, h) => iso(8*x + 1.54*(u*co - v*si), 8*y + 1.54*(u*si + v*co), 1.42*h);
    let s = '';
    const footprint=[[-60,-39],[60,-39],[60,39],[-60,39]];
    const cast=(dx,dy)=>footprint.map(([u,v])=>{
      const [x,y]=project(u,v,0);return pt(x+dx,y+dy);
    });
    for(let i=1;i<=5;i++)s+=pg(cast(5*i,3*i),'#070b0d53','#0f121324',9);
    s+=pg(cast(2,3),'#0a0c0da9','#0d0f0f70',6);
    function roof(u,v,h,w,d,color,edge=ink) {
      s += pg([project(u,v,h), project(u+w,v,h), project(u+w,v+d,h), project(u,v+d,h)], color, edge);
      if(edge!=='none')s+=pg([project(u,v,h), project(u+w,v,h), project(u+w,v+d,h), project(u,v+d,h)],'url(#'+uid+'-dust)','none');
    }
    function box(u, v, z, w, d, h, top, front, side, facade=false) {
      const corners = [[u,v],[u+w,v],[u+w,v+d],[u,v+d]];
      corners.forEach(([x0,y0], i) => {
        const [x1,y1] = corners[(i+1)%4], dx = x1 - x0, dy = y1 - y0;
        const len = Math.hypot(dx,dy);
        if ((dx - dy)*co - (dx + dy)*si >= -1e-8) return;
        const p = (t, height) => project(x0 + t*dx/len, y0 + t*dy/len, z + height);
        const panel = (u1, v1, u2, v2, color, stroke=ink) => {
          s += pg([p(u1,v1),p(u2,v1),p(u2,v2),p(u1,v2)], color, stroke, .65);
        };
        if(!facade){
          panel(0,0,len,h,dx ? front : side);
          panel(0,0,len,h,'url(#'+uid+'-dust)','none');
          return;
        }
        panel(0,0,len,h,dx?'url(#'+uid+'-siding)':'url(#'+uid+'-side)');
        for(let k=1;k<len;k+=2.1){
          s+=pl([p(k,1),p(k,h-1)],'#1819188f',.68);
          s+=pl([p(k+.58,3),p(k+.58,h-2)],'#d9d4b14d',.54);
          if(Math.floor(k*3)%4===0)panel(k,21-(k%7),k+.73,22,'#73422fb3','none');
        }
        panel(0,0,len,2.5,'#262926');
        panel(0,4,len,5,'#4e493e');
        panel(0,h-8,len,h-5,'#a04d35','#532d25');
        panel(0,h-4,len,h,'#10181960','none');
        panel(3,22,len-3,36,'#111517');
        for(let k=4;k<len-7;k+=6){
          panel(k,23,k+5.25,35,k%17===0?'#282d2e':'url(#'+uid+'-glass)');
          s+=pl([p(k,31),p(k+5.25,31)],'#151916',.85);
          s+=pl([p(k,30),p(k+5.25,30)],'#dbe7db78',.62);
          s+=pl([p(k,24),p(k+4.5,29)],'#abb8b595',.64);
        }
        for(const k of [.6,len-2.2]){
          panel(k,0,k+1.6,h,'#313633');
          s+=pl([p(k,0),p(k,h)],'#989989',.8);
        }
        panel(2,20,len-2,22,'#242622');
        panel(2,21.5,len-2,22.2,'#a09c8b','none');
        if(dx){
          panel(5,0,36,32,'#1b1e20');
          panel(7,1,34,30,'url(#'+uid+'-gate)');
          for(let k=2;k<30;k+=2){
            s+=pl([p(7,k),p(34,k)],'#989a8e',.62);
            s+=pl([p(7,k-.6),p(34,k-.6)],'#151819',.67);
          }
          panel(9,17,32,21,'#101516');
          for(let n=10;n<31;n+=5.5)panel(n,18,n+4.5,20,'#678185');
          for(const k of [5,34]){
            panel(k,0,k+2,29,'#282826');
            for(let j=1;j<16;j+=4)s+=pl([p(k,j),p(k+2,j+2)],'#e5b967',1.75);
          }
          panel(4,31,37,35,'#242927');
          panel(11,32,30,33.4,'#ffe8b1','none');
          panel(39,0,51,20,'#252828');
          panel(40,1,50,19,'#48524a');
          panel(41,10,49,17,'url(#'+uid+'-glass)');
          panel(41,7,44,8,'#e6e2d9');
          panel(55,7,62,18,'#8e422a');
          panel(56,15,61,16,'#d7cdb5','none');
          panel(64,7,90,17,'#171a19');
          for(let k=66;k<=87;k+=2.3) s+=pl([p(k,8),p(k,16)],'#93988d',.84);
        }else{
          panel(9,8,47,18,'#171917');
          for(let k=9;k<=17;k+=1.55)s+=pl([p(10,k),p(46,k)],'#777d79',.95);
          for(const k of [6,49]){
            panel(k,2,k+1.8,h-1,'#606860');
            for(let j=6;j<43;j+=9)panel(k-.5,j,k+2.3,j+1,'#272d30');
          }
        }
        panel(0,0,len,h,'url(#'+uid+'-dust)','none');
      });
      roof(u,v,z+h,w,d,top);
    }
    for(const u of [-1,1]) for(const v of [-1,1]) {
      s += pl([project(50*u,44*v,1),project(65*u,44*v,1),project(65*u,29*v,1)],accent,2.4);
    }
    box(-60,-39,0,120,78,6,'#898579','#343531','#262827');
    for(let i=-48;i<60;i+=12){
      s+=pl([project(i,-39,6),project(i,39,6)],'#161a1c8b',.62);
      s+=pl([project(i,-39,6),project(i,-34,6)],'#d6b468',2.4);
      s+=pl([project(i,39,6),project(i,34,6)],'#d6b468',2.4);
    }
    roof(-51,-31,6,102,62,'#1c1c19a6','none');
    box(-48,-28,6,96,56,48,'#818474','#776e61','#536056',true);
    box(-51,-31,54,102,62,5,'#a5a499','#212323','#313733');
    roof(-48,-28,59,96,56,'url(#'+uid+'-roof)');
    for(let q=-47;q<48;q+=2.6){
      s+=pl([project(q,-27,59),project(q,27,59)],'#2b3030a6',.82);
      s+=pl([project(q+.6,-27,59),project(q+.6,27,59)],'#ece0cc99',.67);
      if(Math.floor(q*5)%2)s+=pl([project(q,q%22,59),project(q,q%22+5,59)],'#7337188a',1.2);
    }
    for(const k of [-22,0,22]){
      s+=pl([project(-48,k,59),project(48,k,59)],'#353837',1.05);
      for(let q=-45;q<48;q+=5.2)s+=circle(...project(q,k,59),.55,'none','#dad2a8');
    }
    roof(-42,-19,59,41,38,'#110e0db0','none');
    roof(6,-14,59,35,34,'#0e1114b0','none');
    const gear = [
      [-21,0,() => {
        box(-39,-17,59,37,34,8,'#afa993','#515450','#393c37');
        roof(-37,-15,67,33,30,'#313635');
        for(let q=-35;q<-5;q+=2.2){
          s+=pl([project(q,-14,67),project(q,14,67)],'#797d72',1.52);
          s+=pl([project(q,-14,67),project(q,-6,67)],'#6a4934b6',1.05);
        }
      }],
      [22,3,() => {
        box(7,-12,59,30,30,9,'#89897e','#515550','#303431');
        const fan = series(24,j=>project(22+11*Math.cos(j*Math.PI/12),3+11*Math.sin(j*Math.PI/12),68));
        s += pg(fan,'#232428');
        for(let q=0;q<24;q+=3) s += pl([project(22,3,68),fan[q]],'#a59ea2',1);
        for(const r of [3,6,9])s+=pg(series(24,j=>project(22+r*Math.cos(j*Math.PI/12),3+r*Math.sin(j*Math.PI/12),68)),r===3?'#868987':'none','#737b7e',.64);
      }],
    ];
    const depth = ([u,v]) => project(u,v,0)[1];
    gear.sort((a,b)=>depth(a)-depth(b)).forEach(item=>item[2]());
    s += pl([project(0,-20,59),project(0,-20,94)], '#aaa997', 1.5);
    s += pl([project(-9,-20,59),project(0,-20,82),project(9,-20,59)],'#d9d4d5',.8);
    s += circle(...project(0,-20,93),2.1,ink,'#f3714d');
    return s;
  }

  function flange({ count, pitch }, uid) {
    // Условный эскиз в миллиметрах, справа сечение по оси двух противоположных отверстий.
    const cx=174, cy=148, scale=1.04, r=pitch*scale/2, bore=7*scale;
    const center = '13 3 2 3';
    const hatch = `url(#${uid}-section)`;
    let s = `<defs><pattern id="${uid}-section" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 7L7 0" stroke="#858187" stroke-width="1"/></pattern></defs>`;
    s += circle(cx,cy,104,paper,'#151518',1.65) + circle(cx,cy,99,'#716e72') +
      circle(cx,cy,48,paper,ink,1.3) + circle(cx,cy,44,'#716e72') + circle(cx,cy,33,paper,ink,1.7);
    s += `<circle cx="${cx}" cy="${cy}" r="${r}" stroke="${accent}" fill="none" stroke-dasharray="${center}"/>`;
    s += path('M53 148H420M174 31V264', 'var(--accent)', 1, 'none', center);
    const holes=series(count,i=>{
      const t=i*Math.PI*2/count;
      return pt(cx+r*Math.sin(t),cy-r*Math.cos(t));
    });
    for (const [x,y] of holes) {
      s += circle(x,y,bore,paper,ink,1.5) + path(`M${x-10} ${y}h20M${x} ${y-10}v20`,accent,.9);
    }
    const [hx,hy]=holes[Math.max(1,Math.round(count/8))];
    const h0 = pt(hx+bore*.707,hy-bore*.707);
    s += pl([h0,[hx+hy-34,34],[438,34]], '#dedadb') + circle(...h0,2,paper,paper);
    s += label(379,19,`${count} × Ø14`);
    s += path('M70 152V282M278 152V282M70 272H278', '#99959a') +
      path('M70 272l10 -3v6zM278 272l-10 -3v6z',paper,1,paper) +
      '<rect x="139" y="259" width="70" height="26" fill="#101011"/>' + label(174,272,'Ø200');
    for(const sign of [-1,1]) {
      const v=d=>round(cy+sign*d), holeY=v(r);
      s += pg([[330,v(104)],[363,v(104)],[363,v(r+bore)],[330,v(r+bore)]],hatch,paper,1.4);
      s += pg([[330,v(r-bore)],[363,v(r-bore)],[363,v(48)],[394,v(48)],[398,v(44)],[398,v(33)],[330,v(33)]],hatch,paper,1.4);
      s += path(`M315 ${holeY}H437`,accent,1,'none',center);
      s += pg([[430,holeY],[427,v(r-10)],[433,v(r-10)]],accent,accent);
    }
    s += pl([[430,cy-r],[430,cy+r]],accent) + label(445,148,`Ø${pitch}`,'wd-accent',-90);
    return s;
  }

  const demos = {
    world: {
      title: 'Вид сверху. Мост через реку с отмеченными стыками секций',
      base: terrain, draw: bridge,
      fields: [['count','Секции',4,14,1,8,''],['bend','Изгиб',-18,18,1,12,' м']],
    },
    ui: {
      title: 'Размещение постройки. Её можно перетащить или настроить ползунками',
      base: floor, draw: building,
      fields: [['x','По X',-4,4,1,0,''],['y','По Y',-4,4,1,0,''],['angle','Поворот',0,345,15,15,'°']],
    },
    cad: {
      title: 'Эскиз фланца с отверстиями на делительной окружности и осевым сечением',
      base: uid=>grid(16,uid), draw: flange,
      fields: [['count','Отверстия',4,16,2,8,''],['pitch','Диаметр окружности',120,164,2,144,' мм']],
    }
  };
  let serial = 0;
  window.mountWorkDemo = (container, id) => {
    container.replaceChildren();
    if (!Object.hasOwn(demos,id)) return;
    const demo=demos[id], uid='wd-demo-'+(++serial);
    const board=document.createElement('div');
    board.className='wd-board';
    board.innerHTML=`<svg viewBox="0 0 512 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${demo.title}" ${id==='ui'?'data-move':''}>${demo.base(uid)}<g data-layer></g></svg>
      <div class="wd-controls ${id==='ui'?'wd-editor':'wd-'+id}">
        ${demo.fields.map(([key,title,min,max,step,value,unit])=>
          `<label for="${uid}-${key}"><span>${title}</span><output for="${uid}-${key}"></output><input id="${uid}-${key}" aria-label="${title}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-unit="${unit}" name="${key}"></label>`
        ).join('')}
        ${id==='ui'?'<button type="button">Сбросить</button>':''}
      </div>`;
    const layer=board.querySelector('[data-layer]'), sliders=[...board.querySelectorAll('input')];
    const state={};
    function redraw(){
      for(const field of sliders){
        state[field.name]=field.valueAsNumber;
        const value=field.value+field.dataset.unit;
        field.previousElementSibling.value=value;
        field.setAttribute('aria-valuetext',value);
      }
      layer.innerHTML=demo.draw(state,uid);
    }
    board.addEventListener('input',redraw);
    if(id==='ui'){
      const svg=board.querySelector('svg');
      const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      let start;
      svg.addEventListener('pointerdown',e=>{
        if(!e.isPrimary || e.button!==0) return;
        start={p:point(e),x:state.x,y:state.y};
        svg.setPointerCapture(e.pointerId);
      });
      svg.addEventListener('pointermove',e=>{
        if(!start || !svg.hasPointerCapture(e.pointerId))return;
        const pos=point(e), a=(pos.x-start.p.x)/.866, b=(pos.y-start.p.y)/.46;
        sliders[0].value=Math.round(start.x+(a+b)/16);
        sliders[1].value=Math.round(start.y+(b-a)/16);
        redraw();
      });
      svg.addEventListener('lostpointercapture',()=>{start=null;});
      board.querySelector('button').addEventListener('click',()=>{
        for(const field of sliders) field.value=field.defaultValue;
        redraw();
      });
    }
    redraw();
    container.append(board);
  };
})();
