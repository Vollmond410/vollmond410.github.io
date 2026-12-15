(() => {
  'use strict';
  const ink = '#0a0a0a', paper = '#efefef', red = '#ca6573';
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

  function terrain() {
    let seed = 937;
    const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
    function bank(y, side, d = 0) {
      const t = y / 300;
      const center = 302 - 105 * t + 13 * Math.sin(6.7 * t + .7) + 8 * Math.cos(12.05 * t);
      return center + side * (65 + 8 * Math.cos(7 * t) + d + Math.sin(t * 21 + d / 24) * (d / 14 + 2));
    }
    const contour = (side, d) => series(84, i => pt(bank(i * 4 - 12, side, d), i * 4 - 12));
    let s = '<rect width="512" height="300" fill="#222326"/>';
    for (const sign of [-1, 1]) {
      for (let i = 1; i < 47; i++) {
        s += pl(contour(sign, i * 8), i % 5 ? '#3d3d40' : '#525053', i % 5 ? .7 : 1);
      }
    }
    s += pg([...contour(-1, 0), ...contour(1, 0).reverse()], '#101114', '#77777c', 1.5);
    for (let j = -5; j <= 5; j++) {
      s += pl(contour(j / 6, 0), '#37383e', .8, 'none', '2 6 14 7');
    }
    let forest = '', ticks = '';
    for (let j = 0; j < 340; j++) {
      const x = Math.floor(rnd() * 512), y = Math.floor(rnd() * 300);
      if (x < bank(y, -1, 12) || x > bank(y, 1, 12)) {
        forest += `M${x} ${y}l-1.6 3.3h3.2z`;
      }
    }
    for (let i = 0; i <= 512; i += 32) {
      for (let j = 0; j <= 300; j += 32) ticks += `M${i-2} ${j}h4m-2 -2v4`;
    }
    s += path(forest, '#6d6e70', .7) + path(ticks, '#848489', .6);
    const roads = 'M-12 240L43 239L112 210M400 90L460 64L530 58M12 -4L65 86L55 161L75 226M443 71L474 164L456 211L496 305M306 300L381 223L455 210';
    s += path(roads, '#121215', 9) + path(roads, '#767478', 6.5) + path(roads, '#363639', 4);
    s += '<g transform="translate(365 177) rotate(-10)" fill="#666467" stroke="#19191a">' +
      '<path d="M0 5h14v22H0zM18 5h28v13H18zM18 22h28v5H18zM51 0h19v27H51zM0 45h28v10H0zM31 45h15v10H31zM57 45h13v23H57z"/></g>';
    s += circle(79, 45, 28, '#586064', '#161718') + pg([[79, 26], [90, 59], [79, 52]], red)
      + pg([[79, 26], [68, 59], [79, 52]], paper);
    s += path('M51 251H137V291H51Z', '#434144', 1, '#161719') + label(94, 263, '20 м')
      + path('M63 276v5h62.4v-5M94.2 276v5', paper, 1.4);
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
    let s = pl([knots[0],knots[count]], '#ac6c76', 1, 'none', '5 4');
    for (let i = 1; i < knots.length; i++) {
      const [x, y] = knots[i-1], dx = knots[i][0] - x, dy = knots[i][1] - y;
      const len = round(Math.hypot(dx, dy));
      s += `<g transform="translate(${x} ${y}) rotate(${round(Math.atan2(dy, dx) * 180 / Math.PI)})">`;
      s += path(`M0 0H${len}`, ink, 19) + path(`M0 0H${len}`, '#dad8d9', 15)
        + path(`M0 0H${len}`, '#37373a', 11) + path(`M0 0H${len}`, paper, 1, 'none', '5 4');
      s += path(`M0 -12V12M${len} -12V12`, red, 1.5) + '</g>';
    }
    knots.forEach(([x, y], i) => {
      s += circle(x, y, i && i < count ? 4.5 : 6, ink, red, 1.5) + circle(x, y, 1.6, paper, paper);
    });
    return s + circle(112, 174, 13, red, ink) + label(112, 174, 'А') +
      circle(400, 126, 13, red, ink) + label(400, 126, 'Б');
  }

  const iso = (x, y, z = 0) => pt(256 + .866 * (x - y), 183 + .46 * (x + y) - z);
  function floor() {
    let s = '';
    for (let n = -384; n <= 384; n += 16) {
      const c = n === 0 ? '#82626a' : n % 64 === 0 ? '#49454a' : '#2c292c';
      s += pl([iso(n, -384), iso(n, 384)], c, .85) + pl([iso(-384, n), iso(384, n)], c, .85);
    }
    return s + path('M79 246L107 261L135 246M107 261V232', '#aaa4a6', 1.5)
      + label(68, 241, 'Y') + label(146, 241, 'X', 'wd-red') + label(107, 221, 'Z');
  }

  function building({ x, y, angle }) {
    const a = angle * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
    const project = (u, v, h) => iso(8*x + u*co - v*si, 8*y + u*si + v*co, h);
    let s = '';
    function roof(u,v,h,w,d,color,edge=ink) {
      s += pg([project(u,v,h), project(u+w,v,h), project(u+w,v+d,h), project(u,v+d,h)], color, edge);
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
        panel(0,0,len,h,dx ? front : side);
        if (!facade) return;
        for (let k=5; k<len; k+=5) s += pl([p(k,1),p(k,h-1)], '#47454a', .8);
        panel(0,2,len,5,'#2d292e');
        panel(0,h-8,len,h-4,red);
        panel(4,22,len-4,36,'#1c1e22');
        for (let k=6; k<len-9; k+=9) {
          panel(k,23,k+7,35, k%4===0 ? '#a5a7a5' : '#515659');
          s += pl([p(k,32),p(k+6,32)], '#bdbdc0', .8);
        }
        if (dx) {
          panel(6,0,35,28,'#17191b');
          for(let k=3;k<27;k+=3) s += pl([p(7,k),p(34,k)], '#696668', 1.2);
          panel(39,0,51,19,'#2d3034');
          panel(41,10,49,17,'#a7abad');
          panel(64,7,90,17,'#343234');
          for(let k=66;k<=87;k+=3) s += pl([p(k,8),p(k,16)], '#9d979b', .8);
        } else {
          panel(9,8,47,18,'#29282c');
          for(let k=10;k<=16;k+=2) s += pl([p(11,k),p(45,k)], '#79757b', .85);
        }
      });
      roof(u,v,z+h,w,d,top);
    }
    box(-60,-39,0,120,78,6,'#67646a','#262427','#302e31');
    box(-48,-28,6,96,56,48,'#aaa','#8b888a','#666267',true);
    box(-51,-31,54,102,62,5,'#cccaca','#29282d','#3a383d');
    roof(-48,-28,59,96,56,'#828183');
    for (let q=-45;q<48;q+=5) s += pl([project(q,-27,59),project(q,27,59)], '#55545a', .8);
    const gear = [
      [-21,0,() => {
        box(-39,-17,59,37,34,8,'#d7d4d4','#525255','#424248');
        for(let q=-35;q<-5;q+=4) s += pl([project(q,-14,67),project(q,14,67)], '#33343a', 1.8);
      }],
      [22,3,() => {
        box(7,-12,59,30,30,9,'#a6a4a8','#525255','#424248');
        const fan = series(24,j=>project(22+11*Math.cos(j*Math.PI/12),3+11*Math.sin(j*Math.PI/12),68));
        s += pg(fan,'#232428');
        for(let q=0;q<24;q+=3) s += pl([project(22,3,68),fan[q]],'#a59ea2',1);
      }],
    ];
    const depth = ([u,v]) => project(u,v,0)[1];
    gear.sort((a,b)=>depth(a)-depth(b)).forEach(item=>item[2]());
    s += pl([project(0,-20,59),project(0,-20,119)], paper, 1.7);
    s += pl([project(-9,-20,59),project(0,-20,87),project(9,-20,59)],'#d9d4d5',.8);
    s += circle(...project(0,-20,118),3,ink,red);
    for(const u of [-1,1]) for(const v of [-1,1]) {
      s += pl([project(50*u,44*v,1),project(65*u,44*v,1),project(65*u,29*v,1)],red,2.4);
    }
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
    s += `<circle cx="${cx}" cy="${cy}" r="${r}" stroke="${red}" fill="none" stroke-dasharray="${center}"/>`;
    s += path('M53 148H420M174 31V264', '#c4707c', 1, 'none', center);
    const holes=series(count,i=>{
      const t=i*Math.PI*2/count;
      return pt(cx+r*Math.sin(t),cy-r*Math.cos(t));
    });
    for (const [x,y] of holes) {
      s += circle(x,y,bore,paper,ink,1.5) + path(`M${x-10} ${y}h20M${x} ${y-10}v20`,red,.9);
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
      s += path(`M315 ${holeY}H437`,red,1,'none',center);
      s += pg([[430,holeY],[427,v(r-10)],[433,v(r-10)]],red,red);
    }
    s += pl([[430,cy-r],[430,cy+r]],red) + label(445,148,`Ø${pitch}`,'wd-red',-90);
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
