// Геометрия главной обложки в системе координат zone.webp.
// Матрица камеры общая для трёх погодных вариантов.
'use strict';
window.mountHeroDepth=hero=>{
  const landscape=hero.querySelector('.landscape');
  const layer=document.createElement('canvas');
  layer.className='hero-depth';
  layer.setAttribute('aria-hidden','true');
  layer.style.cssText='position:absolute;inset:0;z-index:2;width:100%;height:100%;pointer-events:none';
  layer.hidden=true;
  const compact=matchMedia('(max-width:760px)');
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
  const sizeX=1670,sizeY=942;
  let aimX=0,aimY=0,x=0,y=0,focus=0,plane=0,farX=0,farY=0;
  let cloth=0,velocity=0,strap=0,tension=0;
  let scene=null,failed=false,previous=-1,lastFrame=-1;
  let photo=landscape.querySelector('.is-current');
  hero.addEventListener('scenechange',()=>{photo=landscape.querySelector('.is-current')});
  hero.addEventListener('pointermove',e=>{
    if(!e.isPrimary||e.pointerType==='touch'||layer.hidden)return;
    const rect=hero.getBoundingClientRect();
    aimX=clamp(2*(e.clientX-rect.left)/rect.width-1,-1,1);
    aimY=clamp(2*(e.clientY-rect.top)/rect.height-1,-1,1);
  },{passive:true});
  hero.addEventListener('pointerleave',()=>{aimX=aimY=0});
  layer.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    scene=null;failed=true;layer.hidden=true;
  });
  layer.addEventListener('webglcontextrestored',()=>{failed=false});

  function terrain(cols,rows){
    // Красный канал задаёт обратное расстояние, зелёный — свободные
    // складки, синий — промежутки между пряжками. Маски нужны только
    // при создании вершин; в каждом кадре работает уже готовая сетка.
    const source=document.createElement('canvas');
    source.width=cols+1;source.height=rows+1;
    const c=source.getContext('2d',{willReadFrequently:true});
    c.fillStyle='#080000';c.fillRect(0,0,source.width,source.height);
    c.translate(.5,.5);c.scale(cols/sizeX,rows/sizeY);
    c.lineJoin=c.lineCap='round';
    const depth=(color,d,rim=0)=>{
      const path=new Path2D(d);
      c.fillStyle=color;c.fill(path);
      if(rim){c.lineWidth=rim*2;c.strokeStyle=color;c.stroke(path)}
    };
    c.filter='blur(1.7px)';
    depth('#240000','M-30 297L305 278 534 342 635 370 648 231 780 233 799 385 815 291 887 291 910 383 1065 369 1150 561V975H-30Z');
    depth('#360000','M-30 407L165 390 372 409 376 450 651 465 669 551 998 557V969H-30Z');
    depth('#460000','M-30 436H166V380L372 399V625L527 627V977H-30Z');
    depth('#580000','M1312 -30H1700V966H1487L1450 496 1559 465 1550 249 1440 147Z');
    const rail=c.createLinearGradient(360,922,966,631);
    rail.addColorStop(0,'#c40000');rail.addColorStop(.95,'#920000');
    depth(rail,'M35 967L959 620 966 652 894 684 898 965 852 965 855 807 662 967 605 967 855 771 853 688 646 786 652 966 578 966 589 810 255 965Z');
    // Уводим перепад глубины в дымку за спиной, чтобы кромка
    // капюшона и плечо имели тот же ход, что и середина силуэта.
    depth('#f20000','M905 973L924 858 925 795 963 624Q979 472 1075 434L1124 392 1076 210Q1209 19 1311 128Q1366 167 1407 423L1454 482Q1514 550 1527 724L1540 970Z',15);
    // Радио и антенна должны перемещаться вместе с плечом.
    c.strokeStyle='#e10000';c.lineWidth=28;c.stroke(new Path2D('M1442 532L1472 323'));
    c.globalCompositeOperation='lighter';
    function band(d,rgb,width){
      c.strokeStyle=rgb;c.lineWidth=width;c.stroke(new Path2D(d));
    }
    c.filter='blur(1.55px)';
    band('M1127 371Q1161 330 1216 308M1363 354Q1385 394 1392 424','#009700',18);
    band('M1128 390Q1180 347 1260 392T1387 414','#00d500',25);
    band('M1099 409Q1140 377 1229 425T1362 451','#00bf00',22);
    band('M1143 428Q1227 472 1326 475','#007d00',16);
    c.filter='blur(1.3px)';
    band('M1210 540L1196 623M1183 711L1161 823','#0000ec',28);
    band('M1410 500L1405 536M1386 687Q1388 752 1367 852','#0000cd',23);
    band('M1198 853Q1250 848 1322 872M1380 898L1412 918','#0000aa',25);
    const field=c.getImageData(0,0,cols+1,rows+1).data;
    const vertices=new Float32Array((cols+1)*(rows+1)*5);
    const faces=new Uint16Array(cols*rows*6);
    let at=0;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const n=j*(cols+1)+i,k=n*5;
      vertices[k]=i*sizeX/cols;vertices[k+1]=j*sizeY/rows;
      vertices[k+2]=field[n*4]/255;
      vertices[k+3]=field[n*4+1]/255;
      vertices[k+4]=field[n*4+2]/255;
      if(i<cols&&j<rows){
        faces[at++]=n;faces[at++]=n+cols+1;faces[at++]=n+1;
        faces[at++]=n+1;faces[at++]=n+cols+1;faces[at++]=n+cols+2;
      }
    }
    return {vertices,faces};
  }

  const vertex=`#version 300 es
    precision highp float;
    layout(location=0) in vec2 pixel;
    layout(location=1) in vec3 field;
    uniform vec4 viewport;
    uniform vec2 camera;
    uniform vec2 distant;
    uniform vec3 wind;
    out vec3 source;
    out vec3 material;
    out float depth;
    const vec2 resolution=vec2(1670.,942.);
    const float lens=1260.;
    void main(){
      // Обратная проекция на рельеф. Ближний план около двух метров,
      // дальние конструкции уходят за плоскость фокусировки.
      float z=1./(.017+.48*field.r);
      vec3 p=vec3((pixel-resolution*.5)*z/lens,z);
      vec2 border=min(pixel,resolution-pixel);
      float safe=smoothstep(0.,54.,min(border.x,border.y));
      float ripple=dot(pixel,vec2(.042,-.067))-wind.x*3.1;
      float weave=dot(pixel,vec2(.024,.043))-wind.x*1.77;
      float fold=wind.y*field.g;
      float belt=wind.z*field.b;
      float height=fold*sin(ripple)+belt*cos(weave);
      // Жёсткие точки пряжек, голова, корпус и руки не участвуют
      // в симуляции ткани. Прогибы задаются в локальных метрах.
      p+=vec3(.00075*fold+.0011*belt,.0015*fold*cos(ripple)-.0006*belt,.0031*height)*safe;
      depth=field.r;
      // Дальний план реагирует медленнее поручня и одежды.
      p.xy-=mix(distant,camera,smoothstep(.22,.91,depth))*(safe*.00164);
      vec2 projected=p.xy*lens/p.z+resolution*.5;
      vec2 frame=(projected-viewport.xy)*viewport.zw;
      gl_Position=vec4((frame*2.-1.)*vec2(1.,-1.)*p.z,p.z-1.,p.z);
      // Проектор исходного кадра сохраняет пропорции на перепадах глубины.
      source=vec3(pixel/resolution,1.)*p.z;
      material=vec3(field.gb,fold*cos(ripple)-.6*belt*sin(weave));
    }`;
  const fragment=`#version 300 es
    precision highp float;
    uniform sampler2D imageA;
    uniform sampler2D imageB;
    uniform sampler2D specular;
    uniform vec2 levels;
    uniform vec4 optics;
    in float depth;
    in vec3 source;
    in vec3 material;
    out vec4 result;
    vec3 sampleArt(vec2 uv){
      vec3 rgb=texture(imageB,uv).rgb;
      if(levels.x<1.)rgb=mix(texture(imageA,uv).rgb,rgb,levels.x);
      return rgb;
    }
    void main(){
      vec2 uv=source.xy/source.z;
      vec3 color=sampleArt(uv);
      float radius=optics.x*smoothstep(.12,.83,abs(depth-optics.y));
      if(radius>.035){
        vec2 d=radius*1.72/vec2(1670.,942.);
        color=(2.*color+sampleArt(uv+d)+sampleArt(uv-d)+sampleArt(uv+vec2(d.x,-d.y))+sampleArt(uv-vec2(d.x,-d.y)))/6.;
      }
      // Мягкий контровой свет и узкий блик на мокрых выпуклостях.
      if(depth>.72){
        float beam=1.-smoothstep(.0,.076,abs(uv.x+.081*uv.y-.724-.165*optics.z));
        float rim=smoothstep(.74,.87,depth)*(1.-smoothstep(.87,.95,depth));
        float fabric=smoothstep(.725,.92,depth)*smoothstep(.045,.5,color.g);
        color+=vec3(.039,.065,.09)*fabric*beam*optics.w;
        color+=vec3(.056,.035,.017)*rim*(.34+.66*beam);
      }
      // Относительное изменение освещённости при повороте складки.
      float light=material.z*(.09+.04*material.x+.02*material.y);
      color*=1.+light;
      color+=vec3(.016,.022,.028)*max(light*5.,0.);
      if(levels.y>0.){
        vec4 shine=texture(specular,uv);
        color=mix(color,shine.rgb,shine.a*levels.y);
        // Рельеф мокрых панелей на дальней стороне и складки в тени.
        float delta=sampleArt(uv+vec2(.0024,-.0012)).g-sampleArt(uv-vec2(.0024,-.0012)).g;
        float foreground=smoothstep(.71,.91,depth);
        color*=1.-levels.y*foreground*(.15+.23*smoothstep(.75,.87,uv.x));
        color+=levels.y*vec3(.39,.55,.72)*max(0.,delta)*(1.-.38*foreground);
      }
      result=vec4(color,1.);
    }`;

  function create(){
    const gl=layer.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'low-power'});
    if(!gl)return null;
    const program=gl.createProgram();
    function attach(type,code){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,code);gl.compileShader(shader);
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,vertex);attach(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
      gl.deleteProgram(program);return null;
    }
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    const {vertices,faces}=terrain(332,188);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,faces,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,20,0);
    gl.vertexAttribPointer(1,3,gl.FLOAT,false,20,8);
    const loc=name=>gl.getUniformLocation(program,name);
    const viewport=loc('viewport'),camera=loc('camera'),wind=loc('wind'),levels=loc('levels');
    const optics=loc('optics'),distant=loc('distant');
    const slots=['imageA','imageB','specular'].map((name,i)=>{
      const texture=gl.createTexture();
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      gl.uniform1i(loc(name),i);
      return texture;
    });
    function upload(i,source){
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,slots[i]);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    }
    let current,changeAt,mask;
    function draw({t,width,height,scale,left,top,reflection,flash,wet,quality=1}){
      if(current!==photo){
        if(current){
          [slots[0],slots[1]]=[slots[1],slots[0]];
          gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,slots[0]);
        }
        upload(1,photo);
        changeAt=current&&!layer.hidden?t:t-6;
        current=photo;
      }
      if(reflection&&!mask){upload(2,reflection);mask=true}
      const cap=window.vmQuality?.resolution('hero',1.6)??Math.min(1.6,devicePixelRatio||1);
      const ratio=Math.min(cap,Math.sqrt(1760000*quality/(width*height)));
      const w=Math.round(width*ratio),h=Math.round(height*ratio);
      if(layer.width!==w||layer.height!==h){
        layer.width=w;layer.height=h;gl.viewport(0,0,w,h);
      }
      const mix=clamp((t-changeAt)/(photo.dataset.art==='clear'?4.8:2.4),0,1);
      gl.uniform4f(optics,focus,plane,Math.sin(t*.38+.29*Math.sin(t*.93)),wet);
      gl.uniform2f(distant,farX/scale,farY/scale);
      gl.uniform4f(viewport,-left/scale,-top/scale,scale/width,scale/height);
      gl.uniform2f(camera,x/scale,y/scale);
      gl.uniform3f(wind,t,cloth,strap);
      gl.uniform2f(levels,mix*mix*(3-2*mix),mask?.93*flash:0);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0);
      if(!layer.parentNode)landscape.append(layer);
      layer.hidden=false;
    }
    return {draw,release:()=>gl.getExtension('WEBGL_lose_context')?.loseContext()};
  }
  function stop(){
    layer.hidden=true;
    aimX=aimY=x=y=velocity=cloth=tension=strap=focus=farX=farY=0;
    previous=lastFrame=-1;
  }
  function draw(state){
    if(failed||!photo?.complete||!photo.naturalWidth)return false;
    const {t,gust,force,scale,flash}=state;
    const dt=previous<0?0:clamp(t-previous,0,.1);
    previous=t;
    // Отдельная инерция у мягкой ткани, строп и камеры.
    const breeze=clamp((.36+.45*force)*gust,-1.2,1.2);
    const follow=1-Math.exp(-dt*4.6);
    const damping=1-Math.exp(-dt*2.15);
    farX+=(x*.77-farX)*damping;
    farY+=(y*.77-farY)*damping;
    focus+=(Number(hero.classList.contains('observing'))-focus)*damping;
    // Взгляд на градирни или на плечо. Без указателя медленная переводка фокуса.
    const target=Math.abs(aimX)<.04?.54-.39*Math.cos(t*.39):clamp(.24+aimX*1.35,.14,.95);
    plane+=(target-plane)*damping;
    const amplitude=Math.min(1,scale*1.1);
    x+=(amplitude*(5.6*aimX+.93*Math.sin(t*.47)+.54*breeze)-x)*follow;
    y+=(amplitude*(3.25*aimY+.51*Math.sin(t*.35+.6)) -y)*follow;
    const n=Math.max(1,Math.ceil(dt*70)),step=dt/n;
    for(let i=0;i<n;i++){
      velocity+=step*((breeze-cloth)*42-velocity*7);
      cloth+=velocity*step;
      tension+=step*((breeze-strap)*91-tension*14);
      strap+=tension*step;
    }
    // На сайте лимит общий для погоды и слоя глубины. Отдельный просмотр сохраняет свой бюджет.
    if(!window.vmQuality&&!layer.hidden&&!flash&&t-lastFrame<(compact.matches?.046:.028)&&t>lastFrame)return true;
    try{
      scene ||= create();
      if(!scene){failed=true;return false}
      scene.draw(state);
      lastFrame=t;
      return true;
    }catch{
      // Например, просмотр страницы с file:// без доступа к текстуре.
      failed=true;stop();scene?.release();return false;
    }
  }
  return {draw,stop,get x(){return layer.hidden?0:x},get y(){return layer.hidden?0:y}};
};
