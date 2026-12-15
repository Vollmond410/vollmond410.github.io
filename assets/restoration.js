(() => {
  'use strict';
  const stages = [
    ['Находка', 'Ржавый пикап в высокой траве. Стекло разбито, кузов покрыт пятнами ржавчины.'],
    ['Ремонт', 'Пикап в мастерской. Капот поднят, переднее колесо снято, кузов зачищен.'],
    ['Готово', 'Восстановленный пикап на дороге. На красном кузове светлая полоса, фары включены.']
  ];

  // Все три состояния используют одну перспективу и одни маски панелей.
  function scene(canvas, stage) {
    const found = stage===0, repair = stage===1, done = stage===2;
    const c=canvas.getContext('2d',{alpha:false}), scale=canvas.width/512;
    c.setTransform(scale,0,0,scale,0,0);
    c.lineJoin='round';
    let seed=295;
    const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const stops=(g,colors)=>{colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;};
    const grad=(x,y,u,v,...colors)=>stops(c.createLinearGradient(x,y,u,v),colors);
    const vert=(y,v,...colors)=>grad(0,y,0,v,...colors);
    const radial=(x,y,r,...colors)=>stops(c.createRadialGradient(x,y,0,x,y,r),colors);
    function path(d,fill,edge,width=.6) {
      const p=typeof d==='string'?new Path2D(d):d;
      if(fill){c.fillStyle=fill;c.fill(p);}
      if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke(p);}
    }
    const line=(d,edge,width)=>path(d,null,edge,width);
    const rect=(x,y,w,h,t)=>{c.fillStyle=t;c.fillRect(x,y,w,h);};
    function oval(x,y,a,b,fill,edge,width) {
      const p=new Path2D(); p.ellipse(x,y,a,b,0,0,Math.PI*2); path(p,fill,edge,width);
    }
    function clip(d,paint) {
      c.save(); c.clip(new Path2D(d)); paint(); c.restore();
    }
    function glow(x,y,r,color,squash=1){
      c.save();c.translate(x,y);c.scale(1,squash);
      rect(-r,-r,2*r,2*r,radial(0,0,r,color,'#00000000'));c.restore();
    }
    const dark='#101416', shadow='#07090b', rim='#f8eddca0';
    const steel=(y,v)=>vert(y,v,'#696967','#f0ece1','#979b9d','#242c30','#485054','#a39e94','#2f3434');
    const rust=(y,v)=>vert(y,v,'#aea599','#706454','#302820','#574132','#2b2622');
    const trim=(y,v)=>found?rust(y,v):steel(y,v);

    // Foliage and road debris share the same stationary noise field at every stage.
    function grass(x,y,h) {
      for(let i=0;i<11;i++){
        const w=(rand()-.5)*h*.9, l=h*(.24+.85*rand());
        const a=x+rand()*12;
        path('M'+a+' '+y+'q'+(w*.25)+' '+(-l*.62)+' '+w+' '+(-l)+'q'+(-w*.8)+' '+(l*.7)+' '+(-w+1.6)+' '+l,
          ['#251f19','#817252','#51462f','#332f20','#39321c','#a79569'][i%6]);
        if(i%3===0)line('M'+(a+w)+' '+(y-l)+'l'+(w*.12)+' '+(-l*.14),'#b29b707e',1.45);
      }
    }
    const sky=vert(0,248,'#303a43','#839497','#a6a8a1','#a09b88','#383e3d');
    rect(0,0,512,300,sky);
    if(repair){
      rect(0,0,512,300,vert(0,210,'#0e1114','#3d4140','#343632','#15191a'));
      for(let y=32;y<210;y+=5)rect(0,y,512,5,vert(y,y+5,'#121719','#40434270','#99958940'));
      for(let x=14;x<512;x+=122){
        rect(x,0,11,220,grad(x,0,x+11,0,'#1a1c1c','#59574d','#101315','#141615'));
        line('M'+x+' 7l105 -14M'+(x+10)+' 42l38 -30','#101315',5);
        for(let i=0;i<10;i++)rect(x+1,60+13*i,1.5,2,'#848176');
      }
      for(let i=0;i<4;i++){
        const x=31+i*122;
        rect(x,46,87,52,'#0f1314');
        for(let j=0;j<20;j++){
          const a=x+3+(j%5)*16.8, b=49+Math.floor(j/5)*12;
          rect(a,b,15,10.5,vert(b,b+11,'#899fa2','#3b525a','#566262'));
          rect(a,b,15,10.5,'rgba(9,12,14,'+rand()*.45+')');
        }
        rect(x-3,98,93,3,'#151616');
      }
      for(const x of [30,273]){
        line('M'+x+' 0q68 31 182 0','#111410',1.2);
        path('M'+x+' 27h141l8 6h-157Z','#101213');
        rect(x,33,141,3,'#fcfff2');
        glow(x+70,35,135,'#f3f6da9a',.19);
        path('M'+x+' 36h141l88 201h-303Z',vert(35,237,'#fcffd521','#f5d39905'));
      }
      rect(8,108,97,76,'#1d2224');
      for(let y=112;y<159;y+=13)rect(10,y,93,11,'#803731');
      for(let x=0;x<512;x+=19)rect(x,0,1.1,14+rand()*4,'#74828240');
      line('M480 34v91q0 20 20 10v-61','#101112',3);
    }else{
      glow(91,106,187,'#efddbb89');
      for(let i=0;i<3;i++){
        const t=i===0?'#687274':i===1?'#354343':'#192627';
        for(let x=-15;x<537;x+=4+rand()*9){
          const y=30+20*i+Math.sin(x*.021)*14+43*rand();
          rect(x,y,1+i*.7,178-y,t);
          for(let j=0;j<36;j++){
            const l=j*2.7,w=(1+j*.42)*(.55+rand());
            line('M'+x+' '+(y+l)+'l'+(-w)+' '+(w*.52)+'M'+x+' '+(y+l)+'l'+w+' '+(w*.68),t,1+j*.15);
          }
        }
        rect(0,0,512,184,vert(12,180,'#c7c7b600','#bcbdac19','#c2bbab98'));
      }
      for(const [x,y,a] of [[55,23,1.1],[181,69,.65],[268,91,.38],[494,84,.58]]){
        c.save();c.translate(x,y);c.scale(a,a);
        rect(-2,-9,4,162,'#242a29');rect(-17,0,34,2,'#1a2424');rect(-9,9,18,2,'#2c3030');
        for(const z of [-14,-8,8,14])rect(z,-4,2,4,'#202829');
        c.restore();
      }
      line('M0 37Q21 39 40 20Q112 65 172 67Q223 89 263 90Q386 125 485 82L520 91M0 48Q24 40 70 20Q123 74 190 67Q245 93 273 90Q443 129 502 82','#161f21bd',.72);
    }
    rect(0,166,512,134,vert(166,300,repair?'#1f2628':'#3f453a','#575651','#353a39','#181e20'));
    if(done){
      line('M0 246L403 300M350 258L512 277','#b9ac8a7a',5.5);
      line('M0 174L512 182','#cfccc257',2);
    }
    if(repair){
      for(const x of [42,278,480])line('M'+x+' 172l'+(x-230)*.52+' 126','#171b1b8c',1);
      path('M10 250H512M0 203H512',null,'#292d2a');
      for(const x of [48,309])glow(x,266,82,'#e1dec140',.3);
    }
    for(let i=0;i<3700;i++){
      const x=rand()*512,y=166+rand()*134;
      rect(x,y,.2+rand()*5,.22+rand()*.58,rand()>.45?'#f7f2dc26':'#05060659');
    }
    if(found)for(let i=0;i<140;i++)grass(rand()*512,169+rand()*53,10+rand()*48);
    c.save();c.translate(256,208);c.rotate(.129);
    glow(0,0,258,'#080808e3',.21);oval(-6,4,197,28,'#090a0bdc');c.restore();

    function tyre(x,y,r,bare=false) {
      c.save();c.translate(x,y);c.scale(.87*r/40,r/40);
      const metal=trim(-26,22);
      if(!bare) {
        oval(9,-2,41,40,'#090c0c');
        oval(0,0,40,40,radial(-9,-7,44,'#1b1b19','#0e1010','#202425','#101112'), '#0c0d0e');
        for(let i=0;i<58;i++){
          c.rotate(Math.PI/29);
          line('M-1 -39l2 3M-1 -36l1 1','#050608',1.3);
        }
        [34,30,27,24].forEach((a,i)=>oval(0,0,a,a,null,i%2?'#101212':'#454745',.65));
        oval(0,0,23,23,metal,dark,1.7);
        oval(0,0,20,20,'#141617','#afa599');
        oval(-1,1,18,18,metal);
        for(let i=0;i<10;i++){c.rotate(Math.PI/5);oval(0,-14,3.55,2.4,'#06080a','#363938');}
      } else {
        oval(0,0,18,18,metal,shadow);
        for(let i=8;i<17;i++)oval(0,0,i,i,null,'#13141466',.45);
        path('M10 -12q8 4 8 14l-2 7h-5l-3 -6v-12Z','#6e342b',shadow);
      }
      oval(0,0,10,10,metal,shadow);
      for(let i=0;i<6;i++){c.rotate(Math.PI/3);oval(0,-8,1.5,1.6,metal,shadow,.7);}
      oval(-.6,.6,5,5,metal,dark,.8);
      c.restore();
    }
    const cab='M199 181L199 88Q199 75 210 74L267 79Q273 79 277 85L310 144L408 157L413 174L411 213L398 216L392 197Q387 167 355 163Q321 158 311 187L308 204L198 190Z';
    const bed='M47 119L194 134V189L164 185L160 165Q154 141 125 140Q94 137 89 166L87 176L56 172Z';
    const paint=grad(174,130,165,198,...[
      ['#b2ac98','#63655a','#a7a58d','#706d5c','#544537','#352c27'],
      ['#ced0ce','#696e6d','#929da1','#6b7b7f','#484f4e','#23292d'],
      ['#ed8e7c','#6d2017','#bf4830','#943021','#751e16','#390e0c']
    ][stage]);
    const roof=done?'#d4765f':repair?'#aab5b4':'#aca693';
    path('M73 151L433 164L456 188L419 230L311 216L218 200L74 177Z','#090b0d');
    tyre(425,201,36);
    path('M53 164L349 181L413 196L393 221L166 192L94 185Z','#0a0c0d');
    for(const [x,y,rad] of [[122,207,54],[351,248,69],[422,236,48]])glow(x,y,rad,'#020507ed',.16);
    tyre(124,178,32);tyre(350,207,40,repair);
    line('M164 188L301 207','#121312',4.5);
    line('M176 190L293 206','#655f54',.65);
    path('M47 119L111 102L247 116L194 139Z','#282725','#a99d88');
    path('M54 120L112 104L114 126Z','#4a453a');
    if(found){
      for(let i=0;i<8;i++){
        c.save();c.translate(88+rand()*95,118+rand()*16);c.rotate(rand()*.7-.4);
        rect(-17,-18,36,22,'#363831');rect(-17,-18,36,3,'#655746');
        rect(-16,-16,2,19,'#9b7952');rect(14,-16,3,18,'#544635');c.restore();
      }
    }
    path('M201 82L208 73L265 62L326 68Q337 68 341 78L378 136L304 153L205 127Z',vert(58,143,roof,'#313b3d','#232c31'),dark);
    const visor='M281 85L334 76L368 130L312 144Z';
    const side='M209 128L210 88Q210 83 215 83L264 87Q268 87 270 91L298 138Z';
    const lens=vert(80,141,'#131f24','#415059','#28353b','#0a1014');
    path(visor,lens,'#182022',2);
    path('M208 74L264 62L329 67L272 79Z',vert(61,79,'#cbc7bd',roof),'#d9d3c8');
    path(cab,paint,shadow);path(bed,paint,shadow);
    path(side,lens,'#232a2b',3);
    clip(side,()=>{
      path('M222 136L222 119L218 117V99L234 100V111L239 113L244 139Z','#0b1115');
      line('M285 130l-12 8M278 124l13 11','#0a0e10',3);
      path('M211 83L288 88L300 129Q260 103 209 108Z',vert(83,126,'#71919e45','#cde4e4a0','#b3d7e300'));
      line('M211 93L281 111M215 96L285 114','#e4edf074',.5);
    });
    clip(visor,()=>{
      path('M276 91L343 76L360 101Q331 96 298 119Z',vert(84,120,'#6895ab5c','#c7dce480','#c3d1d120'));
      line('M304 129L355 113M305 132L357 115','#111a1b',.65);
      for(const x of [316,344])line('M'+x+' 140l15 -15l-24 7','#121817',1.4);
      if(found)line('M318 99L327 107L338 119L344 129M337 118L329 128L310 137M336 118L347 109L354 106M336 118L353 117L357 131','#bfcbcace',.65);
    });
    line('M207 130L300 141M194 134L48 119M205 75L271 81L333 71',rim,1.2);
    line('M273 93L277 136','#151a1a',2);
    const bonnet='M306 145L374 129L473 139L408 158Z';
    path(bonnet,repair?'#171f20':vert(128,160,roof,done?'#983523':repair?'#34434a':'#6d6655'),dark);
    if(!repair) {
      line('M325 143L411 154L460 141M353 136L447 144',rim,.8);
      line('M332 142L414 152L453 142','#28171777',1.4);
    }
    clip(cab+bed,()=>{
      path('M39 133L420 171L416 182L42 140Z',done?'#d8cbb2':'#171e1d44');
      line('M42 132L414 171M44 140L414 183','#171a18a6',1.2);
      line('M40 131L415 170M92 174L399 215',rim,.88);
      if(!done){
        for(let i=0;i<128;i++) {
          const x=45+rand()*376,y=115+x*.12+rand()**.55*53,r=rand()*11;
          if(found)glow(x,y,r*1.7,'#923d17dc',.77);
          for(let j=0;j<68;j++) {
            const a=x+(rand()+rand()-1)*r*1.5,b=y+(rand()+rand()-1)*r;
            rect(a,b,rand()*(repair?7:2),rand()*(repair?.58:2.4),found?['#402115a0','#291a12ae','#924728d0','#b56c487a'][j%4]:j%2?'#ffffff30':'#10171940');
          }
          if(found) rect(x,y,.6,rand()*17,'#60351d8c');
        }
      }
    });
    line('M205 126L206 185L296 198L298 138M304 144L305 199M198 134L198 186',dark,1.05);
    line('M207 126L208 184L294 196M306 145V198M192 135V187','#f2d5a077',.72);
    const arches='M85 176Q85 133 124 137Q162 138 166 185M305 205Q311 152 355 160Q395 166 400 216';
    line(arches,'#11141482',3);line(arches,rim,.8);
    path('M212 135l17 2v3l-17 -2Z',trim(135,140),dark);
    oval(217,143,1,1,trim(142,144));
    line('M288 142l-11 -26l-18 7l19 21','#1b2020',2.2);
    line('M288 142l-11 -26l-18 7',rim,.75);
    path('M257 111l14 1l2 19l-15 -1Z',trim(110,133),shadow,1.3);
    path('M259 113l10 1l2 15l-11 -1Z',vert(111,131,'#c7dce0','#404d4e','#202526'));
    path('M46 123l7 1l4 24l-7 -1Z',vert(123,148,'#ad3923','#591d10','#eaac5c','#801911'),shadow);
    path('M44 163l19 2l1 10l-18 -3Z',trim(163,175),dark);
    if(repair){
      path('M333 143l16 -15l31 -4l19 11l1 15Z',steel(125,153),dark);
      oval(367,125,17,5,'#161b1f','#444d50',2);
      line('M333 139q10 -26 33 -8q8 6 22 11M355 144l32 -5','#15191a',3);
      path('M312 145L360 64L433 55L371 131Z',grad(310,111,424,97,'#c7c6bb','#798684','#485454'),dark);
      path('M321 141L361 75L427 60L371 128Z',vert(66,123,'#212625','#495554','#202a2d'),dark);
      line('M353 133l25 -57l-53 53M385 108L364 78M373 126L393 152',dark,2.1);
      path('M385 137L473 139L409 158L375 154Z','#202728');
      for(let j=0;j<15;j++)rect(397+j*2,142,1,7,'#75746b');
      line('M406 152L431 61','#1a1b19',1.3);
    }
    c.save();c.transform(1,-.28,0,1,408,157);
    rect(0,0,65,58,trim(0,59));rect(1,4,63,38,dark);
    rect(2,5,61,34,trim(5,42));rect(15,7,37,29,'#080c0e');
    for(let i=0;i<11;i++)rect(16,8+i*2.6,35,1,'#73787b');
    for(let i=0;i<4;i++)rect(21+i*8,7,.9,28,'#b3b0a5');
    rect(29,18,10,7,dark);rect(30,19,8,2,'#9b7650');
    for(const x of [8.8,58]){
      rect(x-5.3,25,11,10,vert(25,35,'#825938','#efa946','#6f301c'));
      oval(x,16,6.6,9,trim(6,25),shadow);
      oval(x,16,5.5,7.5,done?'#fffbd9':found?'#1f2626':steel(8,24));
      for(let j=0;j<7;j++)rect(x-4+j*1.3,11,.4,10,'#fffefa5a');
    }
    path('M-16 39L4 43L68 42V57L6 62L-14 55Z',trim(39,60),dark);
    line('M4 44L5 61M-14 48L4 53L68 50',dark,1.6);
    rect(20,46,24,12,'#201e1a');rect(22,48,20,7,'#9a9682');
    for(let i=0;i<8;i++)rect(24+i*2,50,rand()+.5,3,'#22231b');
    if(done)for(const x of [9,58]) {
      glow(x,16,44,'#ffd1829d');glow(x,16,34,'#fffccaab',.08);
    }
    c.restore();
    if(repair){
      glow(293,243,50,'#000000',.16);
      path('M274 242L289 204L299 206L311 246L299 244L292 223L284 244Z',vert(204,244,'#dc875a','#74301c','#4f1c17'),shadow);
      rect(286,201,15,7,steel(201,208));
      tyre(186,226,39);
      glow(140,268,97,'#0c0c0ce0',.09);
      line('M102 261l43 -11M108 266l40 -10','#aaab9c',2);
      for(let i=0;i<4;i++)rect(249+i*6,259,4,5,steel(259,264));
    }
    if(found)for(let i=0;i<133;i++){
      const x=rand()*530;
      grass(x,200+x*.14+rand()*73,(.28+rand())*(x>80&&x<392?37:80));
    }

    const w=canvas.width,h=canvas.height,frame=c.getImageData(0,0,w,h);
    for(let y=0,p=0;y<h;y++)for(let x=0;x<w;x++,p+=4){
      const vignette=1.04-1.1*(x/w-.51)**2-.85*(y/h-.51)**2;
      const grain=(rand()+rand()-1)*(found?20:14);
      for(let j=0;j<3;j++)frame.data[p+j]=frame.data[p+j]*vignette+grain+(j===2?3:0);
    }
    c.resetTransform();
    c.putImageData(frame,0,0);
  }

  window.mountRestorationDemo = container => {
    const board = document.createElement('div');
    board.className = 'wd-board wd-restore';
    board.innerHTML = `<canvas width="1024" height="600" role="img"></canvas>
      <div class="wd-controls" role="group" aria-label="Этап восстановления">
        ${stages.map(([label]) => `<button type="button">${label}</button>`).join('')}
      </div>`;
    const canvas = board.querySelector('canvas');
    const buttons = [...board.querySelectorAll('button')];
    function show(index) {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
      canvas.setAttribute('aria-label', stages[index][1]);
      scene(canvas, index);
    }
    buttons.forEach((button, i) => button.addEventListener('click', () => show(i)));
    show(0);
    container.replaceChildren(board);
  };
})();
