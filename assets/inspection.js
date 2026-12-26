'use strict';
// Подмена существует только внутри одного вызова render. Механика клавиш,
// анимированные материалы, координаты для raycast и общие текстуры остаются у модели.
(()=>{
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const motion=()=>!reduced.matches&&!document.hidden&&!document.documentElement.classList.contains('paused');
  const passes=new WeakMap();
  const exits=new WeakMap();
  window.leaveDevice=(demo,sign)=>exits.get(demo)?.(sign);
  function connect({T,root,renderer,host,kind}){
    if(passes.has(renderer))return passes.get(renderer);
    const original=renderer.render;
    const state={mode:'surface',intro:null,separation:0,ratio:.55,axis:'x',users:0};
    const plane=new T.Plane(),normal=new T.Vector3(),clip=[plane];
    // У прозрачных деталей подчёркиваем силуэт. Одинаковая яркость на всей
    // поверхности превращала крупные корпуса в плоские цветные пятна.
    const glass=(rgb,opacity)=>new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,
      uniforms:{tone:{value:new T.Vector3(...rgb)},density:{value:opacity}},
      vertexShader:`
        varying vec3 vN;
        void main(){
          vN=normalMatrix*normal;
          vec4 p=vec4(position,1.);
          #ifdef USE_INSTANCING
            p=instanceMatrix*p;
          #endif
          gl_Position=projectionMatrix*modelViewMatrix*p;
        }`,
      fragmentShader:`
        varying vec3 vN;
        uniform vec3 tone;
        uniform float density;
        void main(){
          vec3 n=normalize(vN);
          float edge=pow(1.-abs(n.z),2.);
          float light=.6+.35*abs(dot(n,normalize(vec3(.3,.9,.45))));
          gl_FragColor=vec4(mix(tone*light,vec3(.87,.97,1.),edge*.78),min(.9,density+edge*.49));
        }`
    });
    const materials={
      wire:new T.MeshBasicMaterial({wireframe:true,color:0x9bd2e7,transparent:true,opacity:.36,depthWrite:false}),
      pane:new T.MeshBasicMaterial({transparent:true,opacity:.05,depthWrite:false,color:0xabddff}),
      clay:new T.MeshMatcapMaterial({color:0xbbc5c9,side:T.DoubleSide}),
      shell:glass([.46,.75,.91],.074),
      core:glass([1,.66,.29],.46),
      inset:glass([.25,.78,.96],.23)
    };
    const inverse=new T.Matrix4(),local=new T.Matrix4(),toParent=new T.Matrix4();
    const box=new T.Box3(),part=new T.Box3(),center=new T.Vector3(),span=new T.Vector3();
    const offset=new T.Vector3(),size=new T.Vector3(),zero=new T.Vector3();
    const saved=[],matrices=new WeakMap();
    let inside=false;
    function inspect(scene,camera,...args){
      const mode=state.intro||state.mode;
      if(inside||mode==='surface'||scene.overrideMaterial||!root.visible)
        return original.call(renderer,scene,camera,...args);
      const oldPlanes=renderer.clippingPlanes,zoom=camera.zoom;
      inside=true;
      try{
        const section=mode==='cut',explode=mode==='explode';
        if(section||explode||mode==='xray'){
          root.updateWorldMatrix(true,true);
          inverse.copy(root.matrixWorld).invert();
          box.makeEmpty();
          // У плеера за пределы корпуса уходит длинный провод наушников.
          const deck=host?.classList.contains('ct-view');
          root.traverseVisible(mesh=>{
            if(!mesh.isMesh||!mesh.geometry.attributes.position||mesh.isInstancedMesh)return;
            const geom=mesh.geometry;
            if(!geom.boundingBox)geom.computeBoundingBox();
            local.multiplyMatrices(inverse,mesh.matrixWorld);
            part.copy(geom.boundingBox).applyMatrix4(local);
            if(deck&&part.getSize(size).length()>4)return;
            if(kind==='cnc'&&part.getSize(size).length()>330)return;
            if(!part.isEmpty()&&Number.isFinite(part.max.x))box.union(part);
          });
          if(box.isEmpty())return original.call(renderer,scene,camera,...args);
          box.getCenter(center);box.getSize(span);
          if(explode&&zoom){
            camera.zoom=zoom/(1+state.separation*.49);
            camera.updateProjectionMatrix();
          }
        }
        if(section){
          normal.set(0,0,0);normal[state.axis]=-1;
          plane.set(normal,box.min[state.axis]+span[state.axis]*state.ratio).applyMatrix4(root.matrixWorld);
          renderer.clippingPlanes=clip;
          root.traverseVisible(mesh=>{
            if(mesh.isMesh&&mesh.material?.isShaderMaterial&&!mesh.material.clipping){
              saved.push(mesh,mesh.material);
              mesh.material=materials.pane;
            }
          });
        }else root.traverseVisible(mesh=>{
          if(!mesh.isMesh||!mesh.material||!mesh.geometry.attributes.position)return;
          const material=mesh.material;
          if(material.isShadowMaterial)return;
          let replacement=materials[mode];
          if(explode||mode==='xray'){
            if(mesh.isInstancedMesh||!mesh.geometry.boundingBox)return;
            local.multiplyMatrices(inverse,mesh.matrixWorld);
            part.copy(mesh.geometry.boundingBox).applyMatrix4(local);
            if(part.isEmpty())return;
            part.getCenter(offset).sub(center);part.getSize(size);
            if(explode){
              if(mesh.children.some(o=>o.isMesh)||mesh.isSkinnedMesh)return;
              // Вектор от центра сборки в координаты родителя. Одинаковое
              // смещение для всех вершин детали, без изменения её масштаба.
              if(!matrices.has(mesh))matrices.set(mesh,new T.Vector3());
              matrices.get(mesh).copy(mesh.position);
              saved.push(mesh);
              toParent.copy(mesh.parent.matrixWorld).invert().multiply(root.matrixWorld);
              offset.multiplyScalar(.72*state.separation);
              offset.applyMatrix4(toParent).sub(zero.set(0,0,0).applyMatrix4(toParent));
              mesh.position.add(offset);
              mesh.updateMatrix();
              return;
            }
            const m=Array.isArray(material)?material[0]:material;
            const metal=(m?.metalness||0)>.38;
            const outer=size.length()>.34*span.length();
            replacement=/display/i.test(mesh.name)?materials.inset:outer?materials.shell:metal||/key|button|lens/i.test(mesh.name)?materials.core:materials.inset;
          }
          saved.push(mesh,material);
          // Одним материалом покрываем и геометрию со множеством групп.
          mesh.material=replacement;
        });
        return original.call(renderer,scene,camera,...args);
      }finally{
        if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix()}
        renderer.clippingPlanes=oldPlanes;
        while(saved.length){
          if(mode==='explode'){
            const mesh=saved.pop();mesh.position.copy(matrices.get(mesh));mesh.updateMatrix();
          }else{
            const material=saved.pop();saved.pop().material=material;
          }
        }
        if(mode==='explode')root.updateWorldMatrix(true,true);
        inside=false;
      }
    }
    // Уводим саму модель за край видоискателя. Во время движения
    // свет и отражения продолжают реагировать на поворот устройства.
    const orientation=new T.Quaternion(),projection=new T.Matrix4();
    function render(scene,camera,...args){
      const shift=state.shift;
      if(!shift||inside)return inspect(scene,camera,...args);
      projection.copy(camera.projectionMatrix);
      orientation.copy(root.quaternion);
      const p=camera.projectionMatrix.elements;
      p[0]*=1-.19*Math.abs(shift);
      p[5]*=1-.19*Math.abs(shift);
      p[camera.isOrthographicCamera?12:8]+=shift*(camera.isOrthographicCamera?1:-1)*1.87;
      const inv=camera.projectionMatrixInverse;
      inv.copy(camera.projectionMatrix).invert();
      root.rotateY(shift*.29);
      root.rotateZ(shift*-.064);
      try{return inspect(scene,camera,...args)}
      finally{
        camera.projectionMatrix.copy(projection);inv.copy(projection).invert();
        root.quaternion.copy(orientation);root.updateMatrixWorld(true);
      }
    }
    renderer.render=render;
    state.release=()=>{
      if(--state.users)return;
      if(renderer.render===render)renderer.render=original;
      passes.delete(renderer);
      Object.values(materials).forEach(material=>material.dispose());
    };
    passes.set(renderer,state);
    return state;
  }
  window.vollmondReveal=context=>{
    if(!motion())return;
    const {renderer,redraw}=context,canvas=renderer.domElement;
    const state=connect(context);state.users++;
    let ended=false,phase=0,timer;
    const events=new AbortController();
    function stop(complete=false){
      if(ended)return;
      ended=true;events.abort();clearTimeout(timer);
      state.intro=null;delete canvas.dataset.build;
      state.release();
      if(complete){
        redraw();
        if(motion())canvas.animate([{filter:'saturate(.38) brightness(.84)'},{filter:'none'}],{duration:270});
      }
    }
    function advance(){
      if(ended)return;
      if(!canvas.isConnected||!motion()||phase===2){stop(true);return}
      state.intro=phase===0?'wire':'clay';
      canvas.dataset.build=phase===0?'wire':'surface';
      redraw();
      timer=setTimeout(advance,phase++===0?270:195);
    }
    for(const type of ['pointerdown','keydown','wheel'])
      (canvas.closest('.work-demo')||canvas).addEventListener(type,()=>stop(true),{capture:true,passive:true,signal:events.signal});
    advance();return ()=>stop();
  };
  window.vollmondInspect=context=>{
    const {host,renderer,redraw,kind}=context;
    const state=connect(context);state.users++;
    const demo=kind==='device'&&host.closest('.work-demo');
    let flight=0,resolveFlight;
    function halt(){
      cancelAnimationFrame(flight);state.shift=0;resolveFlight?.();resolveFlight=null;
    }
    function glide(sign,leaving){
      halt();
      if(!motion())return;
      const start=performance.now(),duration=leaving?215:470;
      state.shift=leaving?0:sign;
      function frame(now){
        const t=motion()?Math.max(0,Math.min(1,(now-start)/duration)):1;
        const p=1-t;
        state.shift=leaving?-sign*t*t:sign*(p*p*(1-2.25*t));
        if(t===1)halt();
        else flight=requestAnimationFrame(frame);
        if(!leaving||t<1)redraw();
        else requestAnimationFrame(()=>{if(!dead&&!flight)redraw()});
      }
      flight=requestAnimationFrame(frame);
      return new Promise(resolve=>{resolveFlight=resolve});
    }
    if(demo){
      exits.set(demo,sign=>glide(sign,true));
      if(demo.dataset.swap)glide(+demo.dataset.swap,false);
      delete demo.dataset.swap;
    }
    const bar=document.createElement('div');
    bar.className='vi-inspect';
    bar.dataset.kind=kind;
    const titles={surface:'Материалы',wire:'Каркас',xray:'Рентген',explode:'Разборка',cut:'Сечение'};
    bar.innerHTML='<label class="vi-mode"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10M7 5l9 5v10"/></svg>'+
      '<span>Осмотр</span><select aria-label="Технический осмотр">'+
      Object.entries(titles).map(([v,s])=>'<option value="'+v+'">'+s+'</option>').join('')+'</select></label>'+
      '<div class="vi-adjust" hidden><button type="button"></button>'+
      '<input type="range" min="0" max="100" step="1"><output aria-hidden="true"></output></div>';
    const get=s=>bar.querySelector(s),field=get('select'),text=get('span'),slider=get('input'),axis=get('button');
    const adjust=get('.vi-adjust'),value=get('output');
    for(const ev of ['pointerdown','pointermove','pointerup','click','keydown','wheel'])
      bar.addEventListener(ev,e=>{if(e.key!=='Escape')e.stopPropagation()});
    let raf=0,dead=false;
    const paint=()=>{
      if(dead)return;
      if(renderer.shadowMap)renderer.shadowMap.needsUpdate=true;
      redraw();
    };
    const number=()=>{
      value.textContent=slider.value+'%';
      slider.setAttribute('aria-valuetext',value.textContent);
    };
    const spread=(target,restore=false)=>{
      const start=performance.now(),from=state.separation;
      function step(now){
        if(dead)return;
        const u=motion()?Math.min(1,(now-start)/445):1;
        state.separation=from+(target-from)*(u*u*(3-2*u));
        slider.value=Math.round(state.separation*100);number();
        if(u===1&&restore)state.mode='surface';
        paint();
        raf=u<1?requestAnimationFrame(step):0;
      }
      step(start);
    };
    field.onchange=()=>{
      const mode=field.value,cut=mode==='cut',expand=mode==='explode';
      cancelAnimationFrame(raf);
      text.textContent=mode==='surface'?'Осмотр':titles[mode];
      bar.dataset.mode=mode;adjust.hidden=!cut&&!expand;
      axis.hidden=!cut;slider.setAttribute('aria-label',cut?'Положение сечения':'Разнос деталей');
      if(state.mode==='explode'&&mode==='surface'){spread(0,true);return}
      state.mode=mode;state.separation=0;
      if(expand){spread(.68);return}
      if(cut){slider.value=Math.round(state.ratio*100);number()}
      paint();
    };
    slider.oninput=()=>{
      cancelAnimationFrame(raf);number();
      if(state.mode==='cut')state.ratio=slider.valueAsNumber/100;
      else state.separation=slider.valueAsNumber/100;
      paint();
    };
    const nextAxis={x:'y',y:'z',z:'x'};
    function showAxis(){
      const current=state.axis.toUpperCase(),next=nextAxis[state.axis].toUpperCase();
      axis.textContent=current;
      axis.title='Сечение по оси '+current+'. Переключить на '+next;
      axis.setAttribute('aria-label',axis.title);
    }
    axis.onclick=()=>{
      state.axis=nextAxis[state.axis];
      showAxis();paint();
    };
    showAxis();
    host.append(bar);
    return ()=>{
      dead=true;cancelAnimationFrame(raf);bar.remove();
      if(demo){halt();exits.delete(demo)}
      state.mode='surface';state.release();
    };
  };
})();
