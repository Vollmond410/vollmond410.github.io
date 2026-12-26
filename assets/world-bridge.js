// Пролёты — прямые хорды. Соседние пролёты делят одно ребро стыка,
// рассчитанное по биссектрисе поворота оси дороги в плане.
window.createWorldBridge=T=>{
  const root=new T.Group();
  root.name='bridge';
  const V=(x,y,z)=>new T.Vector3(x,y,z),up=V(0,1,0);
  const asphalt=0x494e4e,tar=0x252928,stripe=0xd4c9a1,cement=0x99978c,stone=0x777a72;
  const red=0x8c4c34,oxide=0x693b2c,iron=0x434d50,rail=0x88918e;
  let seed=317;
  function grain(){
    seed=Math.imul(seed,1664525)+1013904223>>>0;
    return seed/4294967296;
  }
  const bytes=new Uint8Array(128*128*4);
  for(let i=0;i<bytes.length;i+=4){
    const value=grain()<.031?128:Math.round(174+grain()*81);
    bytes[i]=value;bytes[i+1]=value;bytes[i+2]=value;bytes[i+3]=255;
  }
  const grit=new T.DataTexture(bytes,128,128);
  grit.wrapS=grit.wrapT=T.RepeatWrapping;
  grit.generateMipmaps=true;grit.minFilter=T.LinearMipmapLinearFilter;grit.magFilter=T.LinearFilter;
  grit.needsUpdate=true;
  // Один комплект буферов на весь срок работы редактора. Применяется
  // только занятая часть, в том числе при уменьшении числа секций.
  function batch(capacity,props){
    const geo=new T.BufferGeometry(),mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,...props});
    const mesh=new T.Mesh(geo,mat);
    mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
    const attr=(name,n)=>{
      const a=new T.BufferAttribute(new Float32Array(capacity*6*n),n);
      geo.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
      return a.array;
    };
    const position=attr('position',3),normal=attr('normal',3),color=attr('color',3),uv=attr('uv',2);
    const bounds=new T.Box3(),N=V(0,0,0),D=V(0,0,0),c=new T.Color();
    let count=0;
    const ends=[];
    function put(p){
      bounds.expandByPoint(p);
      p.toArray(position,count*3);N.toArray(normal,count*3);c.toArray(color,count*3);
      uv[count*2]=(Math.abs(N.x)>.7?p.z:p.x)*.5;
      uv[count*2+1]=(Math.abs(N.y)>.7?p.z:p.y)*.5;
      count++;
    }
    function quad(a,b,f,d,col){
      c.setHex(col);
      N.subVectors(b,a).cross(D.subVectors(f,a)).normalize();
      put(a);put(b);put(f);
      N.subVectors(f,a).cross(D.subVectors(d,a)).normalize();
      put(a);put(f);put(d);
    }
    function flush(){
      if(count>capacity*6)throw new RangeError('Превышено число граней моста');
      geo.setDrawRange(0,count);
      geo.boundingBox=bounds.clone();
      geo.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
      for(const a of Object.values(geo.attributes)){
        a.clearUpdateRanges();
        a.addUpdateRange(0,count*a.itemSize);
        a.needsUpdate=true;
      }
    }
    return {
      quad,flush,mat,finishSpan(){ends.push(count)},
      show(spans){geo.setDrawRange(0,ends[spans-1]??(spans?count:0))},
      reset(){count=0;ends.length=0;bounds.makeEmpty()},dispose(){geo.dispose();mat.dispose()}
    };
  }
  const base=batch(960,{map:grit,roughness:.91});
  const frame=batch(2500,{map:grit,metalness:.39,roughness:.61});
  const signal=batch(160,{emissive:0xff7c28,emissiveIntensity:.72});
  const buffers=[base,frame,signal];
  function prism(target,a,b,c,d,e,f,g,h,col){
    const face=target.quad;
    face(a,b,c,d,col);face(h,g,f,e,col);
    face(e,f,b,a,col);face(f,g,c,b,col);face(g,h,d,c,col);face(h,e,a,d,col);
  }
  // Ориентированный профиль между произвольными концами.
  function beam(a,b,w,h,col,target=frame){
    const dir=b.clone().sub(a).normalize();
    const u=Math.abs(dir.y)>.9999?V(1,0,0):V(-dir.z,0,dir.x).normalize();
    const v=u.clone().cross(dir).normalize();
    u.multiplyScalar(w/2);v.multiplyScalar(h/2);
    const corner=(p,x,y)=>p.clone().addScaledVector(u,x).addScaledVector(v,y);
    prism(target,corner(a,-1,1),corner(a,1,1),corner(b,1,1),corner(b,-1,1),
      corner(a,-1,-1),corner(a,1,-1),corner(b,1,-1),corner(b,-1,-1),col);
  }
  function update(n,bend,lift){
    for(const buffer of buffers)buffer.reset();
    n=Math.max(4,Math.min(12,Math.round(n)));
    const stations=[],offset=[],normals=[];
    const peak=Math.sin(Math.PI*Math.floor(n/2)/n)**2;
    let length=0;
    for(let i=0;i<=n;i++){
      const level=i===0||i===n?0:Math.sin(Math.PI*i/n)**2/peak;
      const p=V(-18+i*36/n,.075+lift*level,bend*level);
      if(i){
        const prev=stations.at(-1);
        length+=p.distanceTo(prev);
        normals.push(V(prev.z-p.z,0,p.x-prev.x).normalize());
      }
      stations.push(p);
    }
    for(let i=0;i<=n;i++){
      if(!i||i===n){offset.push(V(0,0,1));continue}
      const a=normals[i-1],b=normals[i];
      offset.push(a.clone().add(b).multiplyScalar(1/(1+a.dot(b))));
    }
    const node=(i,z,y)=>stations[i].clone().addScaledVector(offset[i],z).addScaledVector(up,y);
    const sides=[-1,1];
    // Подферменники, поперечные балки и парные бетонные опоры.
    const spacing=n>=8?2:1;
    function support(i){
      beam(node(i,-3.23,-.52),node(i,3.23,-.52),.26,.41,iron);
      if(i%spacing)return;
      beam(node(i,-3.12,-1.62),node(i,3.12,-1.62),1.01,.48,cement,base);
      for(const side of sides){
        const z=2.28*side,p=node(i,z,-1.72);
        const bottom=p.clone();bottom.y=-6.55;
        beam(bottom,p,.86,.92,stone,base);
        const foot=bottom.clone();foot.y=-3.68;
        beam(bottom,foot,1.33,1.43,cement,base);
        beam(node(i,z,-1.39),node(i,z,-1.2),.74,.65,iron);
        const joint=p.clone();joint.y-=.91;
        beam(joint,node(i,side*.73,-1.66),.48,.46,stone,base);
      }
    }
    for(let i=0;i<n;i++){
      if(i+1<n)support(i+1);
      const at=(t,z,y=0)=>node(i,z,y).lerp(node(i+1,z,y),t);
      function slab(a,b,l,r,top,under,col,target=base){
        prism(target,at(a,l,top),at(a,r,top),at(b,r,top),at(b,l,top),
          at(a,l,under),at(a,r,under),at(b,r,under),at(b,l,under),col);
      }
      const run=stations[i].distanceTo(stations[i+1]);
      const seam=.022/run;
      // Низ и торцы плиты. Верх формируется самим асфальтом, иначе
      // при одновременном изгибе и подъёме плита вышла бы на дорогу.
      base.quad(at(0,-3.32,-.376),at(1,-3.32,-.376),at(1,3.32,-.376),at(0,3.32,-.376),stone);
      for(const side of sides){
        const z=side*3.32;
        base.quad(at(0,z,-.08),at(1,z,-.08),at(1,z,-.376),at(0,z,-.376),stone);
      }
      if(i===0||i===n-1){
        const t=i===0?0:1;
        base.quad(at(t,-3.32),at(t,3.32),at(t,3.32,-.376),at(t,-3.32,-.376),stone);
      }
      // Общая сетка покрытия и разметки исключает пересечения на уклоне.
      const stripes=[-3,-2.81,-2.698,-.062,.062,2.698,2.81,3];
      const count=Math.max(1,Math.round(run/3.5));
      for(let j=0;j<count;j++){
        const a=j/count+.22/count,b=(j+1)/count-.22/count;
        for(const [from,to,paint] of [[j/count,a,false],[a,b,true],[b,(j+1)/count,false]]){
          const u=Math.max(from,seam),v=Math.min(to,1-seam);
          for(let k=0;k<7;k++){
            const l=stripes[k],r=stripes[k+1];
            const col=k===1||k===5||k===3&&paint?stripe:asphalt;
            base.quad(at(u,l),at(u,r),at(v,r),at(v,l),col);
          }
        }
      }
      for(const side of sides){
        const l=side*3.16;
        base.quad(at(0,3*side),at(1,3*side),at(1,3*side,-.09),at(0,3*side,-.09),tar);
        slab(0,1,l-.16,l+.16,.174,-.086,cement);
        // Нижняя ферма и продольные пояса.
        const z=side*2.7;
        for(const y of [-.447,-1.18])
          slab(0,1,z-.14,z+.14,y+.074,y-.074,y<-.6?oxide:red,frame);
        const bays=Math.ceil(run/2.4);
        for(let j=0;j<bays;j++){
          const a=j/bays,b=(j+1)/bays;
          beam(at(a,z,-1.155),at((a+b)/2,z,-.472),.118,.099,red);
          beam(at((a+b)/2,z,-.472),at(b,z,-1.155),.118,.099,red);
        }
        // Непрерывное ограждение и катафоты на стыках.
        for(const y of [.57,1.01])
          slab(0,1,l-.06,l+.06,y+.05,y-.05,rail,frame);
        const posts=Math.ceil(run/1.82);
        for(let j=0;j<posts+(i===n-1?1:0);j++){
          const t=j/posts;
          beam(at(t,l,.15),at(t,l,1.11),.096,.096,iron);
          beam(at(t,l,.166),at(t,l,.241),.218,.218,rail);
          if(!j||j===posts){
            beam(at(t,l,1.082),at(t,l,1.263),.168,.168,iron);
            beam(at(t,l,1.13),at(t,l,1.218),.181,.181,0xe98939,signal);
          }
        }
      }
      for(const a of [0,1-seam])base.quad(at(a,-3),at(a,3),at(a+seam,3),at(a+seam,-3),tar);
      beam(at(0,-2.59,-.76),at(1,2.59,-.76),.112,.105,iron);
      beam(at(1,-2.59,-.76),at(0,2.59,-.76),.112,.105,iron);
      for(const buffer of buffers)buffer.finishSpan();
    }
    for(const buffer of buffers)buffer.flush();
    return length;
  }
  function dispose(){for(const buffer of buffers)buffer.dispose();grit.dispose();root.clear()}
  function surface({night,wet,snow}){
    base.mat.roughness=.91-.64*wet;
    signal.mat.emissiveIntensity=.32+night*3;
    base.mat.color.setScalar(1-.35*wet+snow*2.9);
  }
  return {root,update,dispose,surface,show:n=>buffers.forEach(buffer=>buffer.show(n))};
};
