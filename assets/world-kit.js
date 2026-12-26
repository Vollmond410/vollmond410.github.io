// Модели редактора в метрах. Начало координат на земле, фасад обращён к +Z.
window.createWorldKit=T=>{
  const pi=Math.PI,sides=[-1,1],up=new T.Vector3(0,1,0);
  const wood=0x9b7856,pale=0xc6ad82,iron=0x596568,dark=0x303939,rust=0x965138;
  const black=0x202626,paint=0xb78546,steel=0x99a8a6,glass=0x385460,olive=0x656550;
  const prototypes=new Map(),parts=new Map(),materials=[],textures=[];
  function random(seed){
    let n=seed|0;
    return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  }
  // Одна текстура для шероховатых поверхностей. Масштаб в метрах,
  // чтобы при растягивании листа не растягивались пятна и царапины.
  function texture(bytes,n){
    const t=new T.DataTexture(bytes,n,n,T.RGBAFormat);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
    t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
    t.needsUpdate=true;textures.push(t);
    return t;
  }
  function patina(){
    const n=256,r=random(337),data=new Uint8Array(n*n*4);
    const noise=Array.from({length:n*n},r);
    const f=(x,y,k,ky)=>noise[(x&k)+(y&ky)*n];
    const blend=(a,b,t)=>a+(b-a)*t;
    function grain(x,y,k,ky=k){
      const a=Math.floor(x),b=Math.floor(y);
      return blend(blend(f(a,b,k,ky),f(a+1,b,k,ky),x-a),blend(f(a,b+1,k,ky),f(a+1,b+1,k,ky),x-a),y-b);
    }
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=(y*n+x)*4;
      const dirt=grain(x/32,y/32,7)*.4+grain(x/8,y/8,31)*.28+grain(x/2,y/32,127,7)*.15+r()*.17;
      const v=Math.min(255,98+dirt*231+r()*48);
      const ox=Math.max(0,.39-dirt)*400;
      data[i]=v;data[i+1]=v-ox*.56;data[i+2]=v-ox;data[i+3]=255;
    }
    return texture(data,n);
  }
  const map=patina();
  function material(props){
    const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.DoubleSide,...props});
    materials.push(m);return m;
  }
  const matte=material({map}),metal=material({map,metalness:.37,roughness:.57});
  const light=material({emissive:0xffbd75,emissiveIntensity:1.55});
  // Ветка с просветами между побегами. Альфа-тест оставляет корректную тень.
  function needles(){
    const n=128,data=new Uint8Array(n*n*4),r=random(565);
    function line(x,y,a,b,w){
      const steps=Math.ceil(Math.hypot(a-x,b-y));
      for(let j=0;j<=steps;j++){
        const f=j/steps,ox=Math.round(x+(a-x)*f),oy=Math.round(y+(b-y)*f);
        for(let dx=-w;dx<=w;dx++)for(let dy=-w;dy<=w;dy++){
          const u=ox+dx,v=oy+dy;
          if(u<1||v<1||u>=n-1||v>=n-1)continue;
          const i=4*(u+v*n),scale=148+Math.floor(f*65+r()*42);
          data[i]=data[i+1]=data[i+2]=scale;data[i+3]=255;
        }
      }
    }
    line(64,1,64,126,1);
    for(const s of sides)for(let i=0;i<18;i++){
      const y=4+i*6,l=(1-y/130)*50+r()*10;
      const x=64+s*l,z=y+Math.min(126-y,9+l*.5);
      line(64,y,x,z,1);
      for(let j=0;j<20;j++){
        const f=r(),a=64+s*l*f,b=y+(z-y)*f;
        line(a,b,a+(r()-.15)*s*15,b+r()*14,1);
      }
    }
    return material({map:texture(data,n),alphaTest:.38});
  }
  const foliage=needles();
  const boxGeo=new T.BoxGeometry(1,1,1),quadGeo=new T.PlaneGeometry(1,1);
  const solids=new Map();
  function solid(key,build){
    if(!solids.has(key))solids.set(key,build());
    return solids.get(key);
  }
  // Сводим неподвижные детали в один буфер на материал. Створки и крыша
  // имеют собственные группы, их шарниры не объединяются с коробкой здания.
  function batch(){
    const sets=new Map();
    const transform=new T.Matrix4(),norm=new T.Matrix3(),v=new T.Vector3(),n=new T.Vector3();
    const quat=new T.Quaternion(),euler=new T.Euler(),tint=new T.Color(),origin=new T.Vector3(),dims=new T.Vector3();
    function add(geo,col,x,y,z,w,h,d,rot,mat){
      mat=mat||matte;
      if(!sets.has(mat))sets.set(mat,{p:[],n:[],uv:[],rgb:[],idx:[]});
      const dst=sets.get(mat),base=dst.p.length/3,src=geo.attributes;
      if(rot?.isQuaternion)quat.copy(rot);
      else quat.setFromEuler(euler.set(...(rot||[0,0,0])));
      transform.compose(origin.set(x,y,z),quat,dims.set(w,h,d));norm.getNormalMatrix(transform);
      tint.setHex(col);
      for(let i=0;i<src.position.count;i++){
        v.fromBufferAttribute(src.position,i).applyMatrix4(transform);
        n.fromBufferAttribute(src.normal,i).applyMatrix3(norm).normalize();
        dst.p.push(v.x,v.y,v.z);dst.n.push(n.x,n.y,n.z);
        if(mat===foliage)dst.uv.push(src.uv.getX(i),src.uv.getY(i));
        else{
          const top=Math.abs(n.y)>.62,side=Math.abs(n.x)>.62;
          dst.uv.push((side?v.z:v.x)*.46,(top?v.z:v.y)*.46);
        }
        dst.rgb.push(tint.r,tint.g,tint.b);
      }
      if(geo.index)for(const i of geo.index.array)dst.idx.push(base+i);
      else for(let i=0;i<src.position.count;i++)dst.idx.push(base+i);
    }
    const box=(col,x,y,z,w,h,d,rot,mat)=>add(boxGeo,col,x,y,z,w,h,d,rot,mat);
    function pipe(col,x,y,z,r,h,rot,mat=metal,sides=12,top=1){
      add(solid('tube'+sides+':'+top,()=>new T.CylinderGeometry(top,1,1,sides)),col,x,y,z,r,h,r,rot,mat);
    }
    function beam(col,a,b,w,d=w,mat=matte){
      const dir=new T.Vector3(...b).sub(new T.Vector3(...a)),length=dir.length();
      const rot=new T.Quaternion().setFromUnitVectors(up,dir.normalize());
      box(col,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,length,d,rot,mat);
    }
    function finish(){
      const group=new T.Group();
      for(const [mat,data] of sets){
        const g=new T.BufferGeometry();
        for(const [label,values,size] of [['position',data.p,3],['normal',data.n,3],['uv',data.uv,2],['color',data.rgb,3]])
          g.setAttribute(label,new T.Float32BufferAttribute(values,size));
        g.setIndex(data.idx);g.computeBoundingSphere();
        const obj=new T.Mesh(g,mat);
        obj.castShadow=mat!==light;obj.receiveShadow=true;group.add(obj);
        parts.set(g.uuid,g);
      }
      return group;
    }
    return {box,pipe,beam,finish,add};
  }
  const rx=[pi/2,0,0],rz=[0,0,pi/2];
  function crate({box},x,y,z,w,d,h){
    box(wood,x,y+h/2,z,w-.025,h-.025,d-.025);
    for(const a of sides){
      for(const b of sides){
        box(pale,x+a*(w/2-.06),y+h/2,z+b*d/2,.095,h,.045);
        box(0x93724f,x,y+(h+b*(h-.09))/2,z+a*d/2,w,.09,.04);
        box(dark,x+b*w*.28,y+h/2,z+a*(d/2+.026),.025,h+.012,.018);
      }
      box(iron,x+w*.4*a,y+h+.006,z,.04,.022,d);
    }
    box(0xeddfb7,x+.1*w,y+.61*h,z+d/2,.19,.12,.02);
  }
  function drum({pipe},x,y,z,col=rust){
    pipe(col,x,y+.45,z,.298,.9,null,metal,20);
    for(const h of [.03,.28,.62,.88])pipe(iron,x,y+h,z,.31,.033,null,metal,20);
    pipe(0xc8b996,x,y+.45,z,.30,.21,null,metal,20);
    pipe(dark,x+.15,y+.905,z,.05,.024);
  }
  function tire({pipe},x,y,z,r=.38){
    pipe(black,x,y,z,r,.26,null,matte,20);
    for(const i of [-1,0,1])pipe(0x161b1b,x,y+i*.07,z,r+.003,.021,null,matte,20);
    pipe(iron,x,y+.125,z,.22,.025);
    pipe(black,x,y+.139,z,.155,.01);
  }
  function building(type){
    const ship=type==='container',barn=type==='barn';
    const [w,d,h,peak,opening,clear]=ship?[3,7,2.95,0,2.64,2.68]:
      barn?[7,9,3.55,1.9,3.9,3.1]:[8,10,3.9,1.2,4.2,3.18];
    const x=w/2,z=d/2,g=opening/2;
    const frame=batch(),lid=batch(),{box,beam}=frame;
    const wall=ship?0x476365:barn?0x755544:0x85918d;
    const trim=barn?0x433d33:dark;
    box(0x646560,0,.05,0,w,.10,d);
    box(wall,0,h/2,-z+.08,w,h,.14);
    for(const s of sides){
      const mid=s*(x+g)/2;
      box(wall,s*(x-.08),h/2,0,.14,h,d);
      box(wall,mid,h/2,z-.08,x-g,h,.14);
      for(const t of sides)box(trim,s*(x-.085),h/2,t*(z-.085),.165,h,.165,null,metal);
      box(trim,s*g,(clear+.1)/2,z-.08,.115,clear+.1,.18,null,metal);
      for(const y of [.15,h-.08])box(trim,s*(x-.08),y,0,.18,.16,d,null,metal);
      // Рёбра профлиста, планки и нижняя обвязка.
      for(let j=0;j<(d-.4)/.27;j++){
        const a=-z+.28+j*.27;
        box(barn?(j%3?wood:0x775e4b):ship?0x597475:wall,s*(x-.008),h/2,a,.041,h-.25,barn?.048:.09);
      }
      if(!ship){
        for(const side of sides){
          const l=side*d*.24;
          box(trim,s*(x+.02),2.51,l,.055,1.32,2.46);
          for(let n=0;n<3;n++)for(const r of sides)
            box(glass,s*(x+.051),2.51+r*.295,l+(n-1)*.774,.028,.525,.704,null,metal);
          box(iron,s*(x+.06),1.83,l,.21,.08,2.6);
          for(const j of [-1,1])box(trim,s*(x-.23),h/2,l+j*1.35,.2,h,.17);
          if(barn)beam(wood,[s*(x+.103),1.87,l+1],[s*(x+.103),3.12,l-1],.12,.14);
        }
        box(trim,s*(x-.114),.52,0,.23,.83,d);
        box(trim,mid,.52,z-.095,x-g,.83,.2);
        // Табличка на фасаде и вертикальные стойки под навесом.
        for(let j=0;j<5;j++)box(wall,mid+(j-2)*.24,h/2,z-.008,.045,h-.24,.035);
        box(iron,mid,1.76,z+.03,.73,.61,.075);
        for(let n=0;n<4;n++)box(dark,mid,1.6+n*.1,z+.075,.52,.043,.028);
        box(black,s*(g+.12),.76,z+.063,.115,1.3,.102);
        for(let j=0;j<5;j++)box(paint,s*(g+.12),.3+j*.235,z+.119,.108,.13,.025,[0,0,-.32]);
      }
    }
    box(wall,0,(h+clear)/2,z-.08,opening,h-clear,.14);
    box(trim,0,clear+.08,z-.058,opening+.25,.14,.22);
    if(!ship){
      // Двускатная крыша с фальцами, коньком и открытыми фермами.
      const tilt=Math.atan(peak/x),span=Math.hypot(x,peak);
      for(const s of sides){
        const col=barn?0x58423a:0x465154,rot=[0,0,-s*tilt];
        lid.box(col,s*x/2,h+peak/2,0,span+.18,.135,d+.32,rot,metal);
        for(let i=0;i<=d*2;i++)
          lid.box(iron,s*x/2,h+peak/2+.087,-z+i*.5,span+.18,.055,.048,rot,metal);
        for(const side of sides)
          lid.box(trim,s*x/2,h+peak/2-.02,side*(z+.155),span+.21,.19,.092,rot,metal);
        for(let j=0;j<24;j++){
          const u=(j+.5)/24,b=peak*(1-u);
          for(const t of sides)lid.box(wall,s*x*u,h+b/2-.036,t*(z-.08),x/24+.002,b+.08,.14);
        }
      }
      lid.box(iron,0,h+peak+.09,0,.17,.14,d+.45,null,metal);
      if(!barn){
        // Вытяжка с колпаком у заднего ската и маркировка бокса.
        const vent=h+peak*.52;
        lid.pipe(rust,-1.92,vent+.49,-z+1.9,.213,1.42);
        lid.pipe(iron,-1.92,vent+1.05,-z+1.9,.247,.072);
        lid.pipe(dark,-1.92,vent+1.27,-z+1.9,.34,.134,null,metal,12,.43);
        box(0x45473c,-x+.94,2.77,z+.047,1.06,.83,.08);
        for(const n of [-1,1]){
          const a=-x+.94+n*.21;
          for(const j of sides)box(0xe4d9b2,a,2.77+j*.26,z+.097,.3,.087,.015);
          box(0xe4d9b2,a+.115,2.77,z+.097,.072,.428,.015);
          if(n<0)box(0xe4d9b2,a-.115,2.77,z+.097,.072,.428,.015);
          else box(0xe4d9b2,a,2.77,z+.097,.26,.079,.015);
        }
      }
      for(const f of [-.9,-.35,.35,.9]){
        lid.box(trim,0,h-.09,z*f,w,.135,.12);
        for(const s of sides){
          lid.beam(iron,[0,h+peak-.15,z*f],[s*x,h-.12,z*f],.1);
          lid.beam(trim,[0,h+peak-.15,z*f],[s*x*.6,h-.1,z*f],.085);
        }
      }
      box(dark,0,clear+.28,z+.13,1.35,.16,.28);
      box(0xffdfae,0,clear+.252,z+.28,1.18,.084,.025,null,light);
      // Верстак, инструментальная панель, стеллажи и запасы в глубине.
      box(iron,0,.57,-z+.64,3.5,.9,.68);
      box(wood,0,1.07,-z+.65,3.68,.125,.79);
      box(dark,0,1.96,-z+.205,3.58,1.44,.08);
      for(let j=-5;j<=5;j++){
        box(steel,j*.281,2.09,-z+.263,.056,.4+Math.abs(j)*.09,.05);
        box(j%3?rust:paint,j*.281,1.79,-z+.263,.101,.21,.074);
      }
      for(const t of sides){
        for(const k of sides)box(dark,x-.65+t*.38,1.24,-z+2+k*1.49,.07,2.34,.07);
        box(iron,x-.65,1.34+t*.98,-z+2,.84,.09,3.1);
      }
      box(iron,x-.65,1.32,-z+2,.84,.09,3.1);
      for(let i=0;i<3;i++){
        crate(frame,x-.65,.405,-z+1+i,.63,.77,.62);
        drum(frame,x-.65,1.37,-z+1+i,i===1?iron:rust);
        tire(frame,-x+.88,.23+i*.27,-z+2.5);
      }
      crate(frame,-x+.88,.1,-z+1,1.1,1,.97);
      drum(frame,-x+.81,.1,z-1.6);
      drum(frame,-x+.96,.1,z-2.37,olive);
      box(0x94372a,x-.78,.68,z-1.4,.82,1.13,1.63);
      box(black,x-.78,1.28,z-1.4,.86,.09,1.68);
      for(let i=0;i<5;i++)box(steel,x-1.2,.36+i*.19,z-1.4,.03,.044,1.44);
      for(const t of sides)box(paint,t*1.57,.108,0,.064,.013,d-.45);
    }else{
      lid.box(wall,0,h-.05,0,w,.12,d);
      for(let i=1;i<d*3;i++)lid.box(iron,0,h+.016,-z+i/3,w-.15,.04,.09);
    }
    const body=frame.finish(),roof=lid.finish();
    roof.name='roof';body.add(roof);
    for(const s of sides){
      const leaf=batch(),door=barn?0x845d43:ship?0x516f71:0x526568;
      const mid=-s*g/2,dh=clear-.13;
      leaf.box(door,mid,dh/2,0,g-.045,dh,.095);
      for(let i=1;i<Math.floor(g/.18);i++)
        leaf.box(door,-s*i*.18,dh/2,.053,.054,dh-.09,.06);
      for(const k of sides){
        leaf.box(trim,mid,dh/2+k*(dh/2-.06),.068,g-.03,.115,.08);
        leaf.box(trim,mid+k*(g/2-.055),dh/2,.068,.084,dh,.08);
        leaf.box(trim,mid,dh/2+k*(dh/2-.06),-.067,g-.03,.115,.07);
      }
      if(ship){
        for(const k of sides){
          const a=mid+k*.35;
          leaf.pipe(steel,a,dh/2,.121,.038,dh-.06);
          leaf.box(iron,a+.099,dh*.4,.162,.29,.085,.043);
        }
      }else{
        leaf.beam(trim,[-s*.06,.07,.128],[-s*(g-.05),dh-.06,.128],.102,.067);
        leaf.box(steel,-s*(g-.19),1,.151,.07,.42,.085);
      }
      const doorObj=leaf.finish();
      doorObj.position.set(s*g,.105,z+.029);doorObj.name=s===1?'right':'left';body.add(doorObj);
    }
    return body;
  }
  function truck(b){
    const {box,pipe,beam}=b,body=0x746347,edge=0x544d42,tyre=0x1c2021;
    // Рама, оси, борта кузова и арки разнесены по высоте.
    box(dark,0,.51,0,1.39,.24,4.34);
    box(body,0,.91,.39,1.76,.36,3.83);
    box(iron,0,.898,-1.47,1.61,.12,1.63);
    box(body,0,1.04,-2.268,1.77,.43,.115);
    box(dark,0,.66,-2.33,1.92,.17,.14);
    box(black,0,.97,2.284,1.74,.34,.06);
    for(let i=0;i<5;i++)box(steel,0,.84+.052*i,2.32,1.08,.021,.036,null,metal);
    box(iron,0,.63,2.274,1.93,.178,.245,null,metal);
    box(body,0,1.12,1.597,1.754,.18,1.43,[.052,0,0],metal);
    box(0xe2d6ae,0,.643,2.399,.51,.133,.01);
    box(black,0,1.35,.021,1.58,.76,1.34);
    box(body,0,1.776,.028,1.73,.11,1.51,null,metal);
    box(glass,0,1.458,.862,1.558,.64,.062,[-.56,0,0],metal);
    box(glass,0,1.484,-.681,1.5,.524,.048,null,metal);
    box(body,0,1.084,-.697,1.71,.42,.072);
    // Потёртая дуга за кабиной и поперечины багажника.
    for(const z of [-.51,.45])box(iron,0,1.846,z,1.699,.046,.054);
    pipe(dark,0,1.732,-.876,.043,1.555,rz);
    for(const z of [-1.57,1.534])pipe(black,0,.412,z,.092,1.72,rz);
    for(const s of sides){
      box(dark,.727*s,1.872,-.035,.051,.056,1.263);
      pipe(dark,.758*s,1.486,-.876,.047,.542);
      beam(dark,[.76*s,1.714,-.885],[.76*s,1.216,-1.427],.07);
      box(body,.853*s,1.008,-1.472,.099,.46,1.63);
      box(iron,.861*s,1.235,-1.461,.123,.066,1.73);
      box(body,.862*s,.836,.12,.087,.711,1.934);
      box(glass,.801*s,1.44,.055,.047,.541,1.277,null,metal);
      for(const z of [-.658,-.415,.568])box(edge,.83*s,1.424,z,.074,.608,.075);
      beam(edge,[.79*s,1.195,1.035],[.817*s,1.754,.685],.096);
      box(black,.932*s,1.476,.692,.126,.159,.246);
      box(iron,.918*s,1.09,-.336,.042,.044,.21);
      box(edge,.913*s,.877,.122,.025,.071,1.91);
      for(const z of [-.587,.894])box(black,.909*s,.847,z,.013,.69,.023);
      box(iron,.913*s,.994,.452,.024,.094,.286);
      box(black,.928*s,.994,.452,.014,.025,.224);
      box(black,.844*s,.449,.031,.194,.091,1.96);
      box(0xb78759,s*.73,.973,2.319,.277,.201,.072);
      box(0xdac597,s*.725,.987,2.36,.196,.146,.039);
      box(0x9b3229,.776*s,1.01,-2.339,.137,.279,.049);
      box(iron,.825*s,1.143,1.6,.062,.032,1.108,[.057,0,0]);
      for(const z of [-1.57,1.534]){
        const x=s*.834;
        pipe(tyre,x,.413,z,.404,.324,rz,matte,22);
        pipe(0x4c4941,x+s*.158,.413,z,.243,.04,rz,metal,18);
        pipe(iron,x+s*.179,.413,z,.192,.038,rz);
        pipe(black,x+s*.2,.413,z,.081,.043,rz);
        for(let i=0;i<22;i++){
          const a=i*pi/11;
          box(0x232627,x,.413+.4*Math.cos(a),z+.4*Math.sin(a),.325,.026,.067,[a,0,0]);
        }
        for(let j=0;j<6;j++){
          const a=j*pi/3;
          pipe(dark,x+s*.201,.413+.13*Math.cos(a),z+.13*Math.sin(a),.034,.021,rz);
        }
        for(let j=-4;j<=4;j++){
          const a=j*pi/9;
          box(edge,.908*s,.414+.507*Math.cos(a),z+.507*Math.sin(a),.18,.104,.2,[a,0,0]);
        }
      }
      beam(black,[s*.7,1.207,1.085],[s*.12,1.241,1.063],.026);
      box(rust,.897*s,.979,1.97,.024,.142,.27);
    }
    tire(b,0,1.101,-1.465);
  }
  function tent({box,beam}){
    for(const s of sides){
      box(olive,s*1.83,.744,0,.072,1.485,4.84);
      box(0x676642,s*.933,1.989,0,2.154,.075,4.96,[0,0,-s*.512]);
      for(const z of [-2.4,-1.2,0,1.2,2.4]){
        beam(dark,[0,2.556,z],[s*1.878,1.491,z],.05);
        beam(wood,[s*1.9,1.511,z],[s*1.9,0,z],.063);
      }
      for(const z of [-2.396,2.396]){
        box(0x5b5e41,s*1.204,.808,z,1.22,1.616,.05);
        for(let i=0;i<10;i++){
          const x=(i+.5)*.177,h=.94*(1-x/1.82);
          box(olive,s*x,1.51+h/2,z,.177,h,.034);
        }
        beam(pale,[s*1.65,1.634,z],[s*2,.011,z],.022);
      }
      box(olive,s*.611,.79,2.444,.157,1.59,.195);
      for(const z of [-1.776,1.76]){
        box(black,s*1.875,.995,z,.016,.569,.82);
        box(olive,s*1.927,1.327,z,.204,.044,.882,[0,0,-s*.274]);
      }
    }
    box(olive,0,.855,-2.398,1.27,1.728,.065);
    box(dark,0,.026,0,3.73,.051,4.81);
    box(dark,0,2.558,0,.096,.053,4.99);
  }
  function tower({box,beam,pipe}){
    for(const s of sides){
      for(const t of sides){
        beam(wood,[1.34*s,.05,1.34*t],[s,4.52,t],.172,.172);
        box(iron,1.34*s,.17,1.34*t,.282,.34,.282);
        box(rust,1.22*s,5.51,1.22*t,.123,2.22,.123);
        for(let i=0;i<2;i++){
          const a=1.315-i*.158,b=a-.158,base=.375+i*2.016;
          beam(iron,[a*s,base,a*t],[-b*s,base+1.918,b*t],.074);
          beam(iron,[a*s,base,a*t],[b*s,base+1.918,-b*t],.074);
        }
      }
      box(wood,0,2.34,s*1.17,2.594,.123,.119);
      box(wood,s*1.17,2.34,0,.119,.123,2.594);
      box(wood,s*1.223,4.976,0,.148,.87,2.423);
      box(wood,0,4.976,s*1.223,2.419,.87,.148);
      for(const y of [4.594,5.405,6.627]){
        box(0x484035,s*1.254,y,0,.158,.104,2.636);
        box(0x484035,0,y,s*1.254,2.636,.104,.158);
      }
      box(iron,.726*s,6.836,0,1.556,.096,2.971,[0,0,-s*.267],metal);
      beam(steel,[.305*s,0,1.45],[.305*s,4.65,.898],.061);
    }
    for(let i=0;i<15;i++)box(wood,0,.292+i*.29,1.409-i*.034,.71,.056,.117);
    box(dark,0,4.471,0,2.861,.174,2.861);
    box(0x2d3f40,0,5.989,-1.165,2.26,1.23,.053);
    pipe(black,.79,5.68,1.443,.242,.356,rx);
    pipe(0xdbc69e,.79,5.68,1.63,.196,.032,rx,light);
  }
  function tree(b,r){
    const {pipe,beam,add}=b,h=6+r()*3;
    pipe(0x524632,0,h/2,0,h*.022,h,null,matte,9,.085);
    for(let i=0;i<73;i++){
      const f=i/73,a=i*2.394+r()*.42;
      const radius=(1-f)*h*(.145+.088*r())+.095;
      const x=Math.sin(a),z=Math.cos(a),y=h*(.177+f*.79),slope=.26+r()*.4;
      const color=[0x304933,0x405039,0x3e5336,0x53643b,0x2e4336][i%5];
      const p=new T.Vector3(x*Math.cos(slope),-Math.sin(slope),z*Math.cos(slope));
      const q=new T.Quaternion().setFromUnitVectors(up,p);
      const drift=new T.Quaternion().setFromAxisAngle(up,a+pi/2);
      q.multiply(drift);
      if(i<45)beam(0x4b4230,[0,y,0],[p.x*radius*.71,y+p.y*radius*.71,p.z*radius*.71],.038);
      for(let j=0;j<2;j++){
        add(quadGeo,color,p.x*radius*.5,y+p.y*radius*.5,p.z*radius*.5,
          .46+radius*.59,radius,1,q,foliage);
        q.multiply(new T.Quaternion().setFromAxisAngle(up,1.244));
      }
    }
  }
  function stone({add},r){
    const base=solid('stone',()=>new T.DodecahedronGeometry(1,0));
    for(let i=0;i<5;i++){
      const a=i*2.41,w=i?.16+r()*.257:.664;
      add(base,i%2?0x676967:0x746d61,i?.582*Math.cos(a):0,w*.35,i?.441*Math.sin(a):0,
        w,w*(.65+r()*.362),w*.8,[r()*.4,r()*pi,r()*.23]);
    }
  }
  function bush({add,beam},r){
    for(let i=0;i<31;i++){
      const a=i*2.387,radius=.63*r(),x=Math.sin(a)*radius,z=Math.cos(a)*radius,h=1.13-radius*.71;
      const axis=new T.Vector3(x,h,z);
      const rot=new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize());
      rot.multiply(new T.Quaternion().setFromAxisAngle(up,a));
      if(i<11)beam(0x4c412e,[0,.02,0],[x,h*.86,z],.019);
      add(quadGeo,i%2?0x5b6135:0x74713b,x*.55,h*.5,z*.55,.57,axis.length(),1,rot,foliage);
    }
  }
  function construct(type,seed){
    if(['garage','barn','container'].includes(type))return building(type);
    const b=batch(),{box,pipe,beam}=b,r=random(4752+seed*807);
    switch(type){
      case 'truck':truck(b);break;
      case 'tent':tent(b);break;
      case 'tower':tower(b);break;
      case 'crates':
        crate(b,-.49,0,0,.91,.9,.796);crate(b,.5,0,.04,.9,.82,.8);
        crate(b,-.284,.812,-.035,.82,.821,.675);break;
      case 'drum':drum(b,0,0,0);break;
      case 'lamp':
        pipe(dark,0,2.731,0,.086,5.462,null,metal,10,.64);
        pipe(iron,0,.427,0,.135,.854);
        box(rust,0,1.219,.121,.283,.41,.186);
        beam(iron,[0,5.19,0],[0,5.82,.782],.085);
        beam(iron,[0,5.82,.782],[0,5.82,1.23],.084);
        box(dark,0,5.764,1.246,.398,.156,.793);
        box(0xf1dfae,0,5.671,1.246,.323,.082,.608,null,light);
        break;
      case 'fence':
        for(const s of sides){
          box(iron,s*1.92,1.009,0,.123,2.018,.123);
          box(wood,0,.821+s*.562,-.04,3.914,.103,.08);
          box(dark,s*1.92,.182,0,.151,.364,.152);
        }
        for(let j=0;j<15;j++){
          const h=1.55+r()*.37;
          box([0x71624e,wood,0x665342,0x877151][j%4],(j-7)*.245,h*.5,.037,.225,h,.064,[0,0,(r()-.5)*.035]);
        }
        beam(iron,[-1.85,.285,.087],[1.84,1.452,.087],.066);
        break;
      case 'tree':tree(b,r);break;
      case 'rock':stone(b,r);break;
      case 'bush':bush(b,r);break;
      default:throw new Error('Неизвестный объект редактора: '+type);
    }
    const obj=b.finish();
    if(type==='rock'){
      const positions=obj.children[0].geometry.attributes.position;
      for(let i=0;i<positions.count;i++)positions.setY(i,Math.max(0,positions.getY(i)));
      obj.children[0].geometry.computeBoundingSphere();
    }
    return obj;
  }
  function make(type,seed=1){
    const variation=['tree','rock','bush','fence'].includes(type)?(seed&7):0;
    const key=type+variation;
    if(!prototypes.has(key))prototypes.set(key,construct(type,variation));
    const obj=prototypes.get(key).clone();
    obj.name=type;
    const roof=obj.getObjectByName('roof');
    if(roof){
      const left=obj.getObjectByName('left'),right=obj.getObjectByName('right');
      obj.userData.roof=roof;
      obj.userData.open=fraction=>{
        const yaw=Math.min(1,Math.max(0,fraction))*pi*.526;
        left.rotation.y=-yaw;right.rotation.y=yaw;
      };
    }
    return obj;
  }
  function dispose(){
    for(const asset of [...parts.values(),...solids.values(),boxGeo,quadGeo,...materials,...textures])asset.dispose();
    parts.clear();solids.clear();prototypes.clear();
  }
  function lighting(night,wet){
    light.emissiveIntensity=.28+night*3.7;
    metal.roughness=.57-wet*.35;
  }
  return {make,dispose,lighting};
};
