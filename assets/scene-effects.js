'use strict';
// Свет приходит от тех же часов, что управляют панорамой. У сцены один цикл
// отрисовки, геометрия осадков обновляется в нём без отдельного таймера.
window.mountSceneWeather=({T,scene,camera,redraw,ground=0,scale=1,outside,onChange})=>{
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const mobile=matchMedia('(max-width: 700px)').matches;
  const count=mobile?450:980;
  const rain=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({
    transparent:true,opacity:.27,color:0xbbd8ed,depthWrite:false
  }));
  const snow=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({
    transparent:true,opacity:.75,color:0xe9f3ff,size:.068*scale,depthWrite:false
  }));
  const light=new T.HemisphereLight(0xb7d7fa,0x596a76,.16);
  for(const [object,size] of [[snow,3],[rain,6]]){
    object.frustumCulled=false;
    object.name=object===rain?'weather-rain':'weather-snow';
    const buffer=new T.BufferAttribute(new Float32Array(count*size),3);
    buffer.setUsage(T.DynamicDrawUsage);
    object.geometry.setAttribute('position',buffer);
  }
  scene.add(snow,rain,light);
  const seed=Array.from({length:count},()=>[Math.random(),Math.random(),Math.random(),.7+Math.random()*.55]);
  const view=new T.Vector3(),center=new T.Vector3();
  const baseFog=scene.fog;
  const fog=new T.Fog(0x9ca7a9,10,140);
  if(!outside)scene.fog=fog;
  let time=0,climate,live=true,mist=0;
  function change({detail}){
    climate=detail;
    const {night,weather}=detail,storm=weather==='storm',blizzard=weather==='blizzard';
    light.intensity=(1-.74*night)*.22;
    mist=({fog:.85,blizzard:.74,snow:.33,sleet:.32,rain:.19,storm:.44})[weather]||0;
    fog.color.setHex(0xa6b5ba).lerp(new T.Color(0x142035),night);
    for(const obj of [rain,snow]){
      const weight=obj===rain?(storm?.97:weather==='rain'?.6:weather==='sleet'?.35:0):
        (blizzard?1:weather==='snow'?.62:weather==='sleet'?.37:0);
      obj.visible=weight>0;
      obj.geometry.setDrawRange(0,Math.floor(count*weight)*(obj===rain?2:1));
    }
    rain.material.opacity=(storm?.32:.25)*(1-night*.25);
    onChange(detail);
    if(scene.background?.isColor)fog.color.copy(scene.background);
    if(live)redraw();
  }
  const motion=()=>!reduced.matches&&!document.documentElement.classList.contains('paused');
  const resume=()=>{if(live)redraw()};
  const observer=new MutationObserver(resume);
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  reduced.addEventListener('change',resume);
  window.addEventListener('site-weather',change);
  document.addEventListener('visibilitychange',resume);
  change({detail:window.getSiteWeather()});
  const unit=x=>x-Math.floor(x);
  function update(dt=0,distance=11*scale){
    if(!live||document.hidden)return false;
    // При отдалении камеры туман остаётся за рабочей областью.
    fog.near=Math.max(scale,distance-9*scale*mist);
    fog.far=distance+scale*(130-115*mist);
    if(!(rain.visible||snow.visible))return false;
    const run=motion();
    if(run)time+=Math.min(.075,Math.max(0,dt));
    camera.getWorldDirection(view);
    const range=outside?22:Math.max(32,Math.min(62,1.56*distance/scale));
    if(outside)center.set(0,ground,-16);
    else center.copy(camera.position).addScaledVector(view,distance);
    const gust=climate.weather==='blizzard'?5.4:climate.weather==='storm'?3.3:1.15;
    for(const obj of [rain,snow]){
      if(!obj.visible)continue;
      const lines=obj===rain,attribute=obj.geometry.attributes.position;
      const n=obj.geometry.drawRange.count/(lines?2:1);
      const h=outside?12:19;
      for(let i=0;i<n;i++){
        const [u,v,w,k]=seed[i];
        const fall=(lines?13:1.64)*k,wind=gust*k;
        const x=center.x+scale*range*(unit(u+(time*wind+(lines?0:.24*Math.sin(time*1.6+i))-center.x/scale)/range)-.5);
        let y=ground+scale*h*unit(v-time*fall/h);
        const z=center.z+scale*range*(unit(w-(time*.46+center.z/scale)/range)-.5);
        if(outside&&!outside(x,y,z))y=ground-50*scale;
        if(lines){
          attribute.setXYZ(2*i,x,y,z);
          attribute.setXYZ(2*i+1,x+wind*.028*scale,y-fall*.028*scale,z);
        }else attribute.setXYZ(i,x,y,z);
      }
      attribute.needsUpdate=true;
    }
    return run;
  }
  return {update,dispose(){
    live=false;observer.disconnect();
    reduced.removeEventListener('change',resume);
    window.removeEventListener('site-weather',change);
    document.removeEventListener('visibilitychange',resume);
    scene.remove(snow,rain,light);
    if(!outside)scene.fog=baseFog;
    for(const o of [snow,rain]){o.geometry.dispose();o.material.dispose()}
  }};
};
