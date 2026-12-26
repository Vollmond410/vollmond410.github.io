// Собственная геометрия для ангара. Единица сцены — метр, +Z — нос шасси.
// Все поверхности строятся здесь. Карты материалов и сетки из игры не нужны.
(() => {
  'use strict';
  // Общая раскладка для покрытия и свойств поверхности. Всё строится
  // при первом выборе DREAD, без загрузки карт или файлов из игры.
  const tile={paint:0, iron:1, chrome:2, rubber:3, knee:4, shin:5, access:6, grille:7,
    nose:8, flank:9, hatch:10, hazard:11, belly:12, dust:13, visor:14, roof:15};
  function coatings(T){
    const size=1024, pitch=256;
    let seed=934831;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const stroke=(color,x,y,w,h,t=2)=>{c.lineWidth=t;c.strokeStyle=color;c.strokeRect(x,y,w,h)};
    const text=(str,x,y,px,color='#ede9d6')=>{
      c.font='900 '+px+'px monospace';c.fillStyle=color;c.fillText(str,x,y);
    };
    function rivet(x,y,r=5){
      rect('#352c2160',x-1,y,2,9+random()*11);
      for(const [dy,k,col] of [[1.8,1.22,'#ffffff70'],[0,1.23,'#15191b'],[0,.76,'#98a0a1'],[0,.41,'#282e33']]){
        c.fillStyle=col;c.beginPath();c.arc(x,y+dy,r*k,0,Math.PI*2);c.fill();
      }
    }
    function seam(x,y,w,h){
      stroke('#ffffff66',x+2,y+2,w,h,3);
      stroke('#151b20',x,y,w,h,2);
    }
    function bars(x,y,w,h){
      rect('#171e22',x,y,w,h);
      for(let i=3;i<h-2;i+=6)rect('#485056',x,y+i,w,1.4);
      for(let i=5;i<w;i+=8)rect('#303638',x+i,y,1.5,h);
    }
    function stripes(x,y,w,h){
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();rect('#e49131',x,y,w,h);
      for(let a=x-h;a<x+w;a+=34){
        c.fillStyle='#252725';c.beginPath();c.moveTo(a,y+h);c.lineTo(a+h*.63,y);
        c.lineTo(a+h*.63+15,y);c.lineTo(a+15,y+h);c.fill();
      }
      c.restore();
    }
    // Холст включает четыре базовые поверхности и маркировку конкретных панелей.
    const base=['#ffffff','#ffffff','#ffffff','#ffffff','#778083','#7a8282','#71797b','#292f30',
      '#697175','#626d72','#889091','#c9802e','#ffffff','#ffffff','#182f39','#899093'];
    for(let i=0;i<16;i++){
      c.save();c.translate(i%4*pitch,Math.floor(i/4)*pitch);
      rect(base[i],0,0,pitch,pitch);
      switch(i){
        case tile.knee:
          rect('#e3882a',0,166,256,42);rect('#2a3031',0,160,256,5);
          rect('#31383d',0,210,256,3);stripes(156,166,100,42);
          seam(23,28,210,104);bars(45,52,166,51);
          for(let j=0;j<4;j++)rect('#666f72',53,56+j*12,150,4);
          break;
        case tile.shin:
          seam(26,19,204,217);rect('#354047',45,35,166,9);
          text('03',54,167,122);rect('#70797c',54,117,148,5);
          rect('#20292d',48,188,109,20);text('D R E A D',57,202,12);
          rect('#f29a3e',164,188,37,20);break;
        case tile.access:
          seam(28,21,200,215);seam(43,38,170,174);
          for(const y of [64,168]){rect('#222b30',15,y,24,28);rect('#9b9e9a',18,y+3,18,18)}
          rect('#23282a',155,105,43,38);rect('#96968e',161,114,31,9);
          text('SERVICE',64,79,16);text('A-07',64,94,12);
          rect('#d58335',64,115,21,23);
          for(let j=0;j<5;j++)rect('#232729',60,174+j*4,42+j*8,2);
          break;
        case tile.grille:
          bars(0,0,256,256);
          for(const x of [36,127,218])rect('#111619',x,0,4,256);
          break;
        case tile.nose:
          rect('#333c42',0,186,256,39);stripes(0,191,256,27);
          seam(30,18,196,140);text('D–03',44,117,68);
          rect('#667074',45,89,163,3);rect('#e69a3c',45,133,132,4);break;
        case tile.flank:
          rect('#343d43',0,22,256,7);rect('#d88327',0,32,256,15);
          seam(32,62,192,162);text('DREAD',48,160,50);
          rect('#657075',48,140,155,3);text('06   /   03',53,193,16);break;
        case tile.hatch:
          seam(23,23,210,210);seam(40,40,176,176);bars(66,63,124,78);
          rect('#383e3c',59,159,91,32);text('HOT',72,184,26);
          rect('#e79a47',166,159,29,32);text('!',174,183,25,'#232a2f');break;
        case tile.hazard:stripes(0,0,256,256);break;
        case tile.visor:
          for(let row=8;row<253;row+=6)rect('#8cd2de29',0,row,256,1);
          rect('#72939e',20,39,216,9);rect('#375364',7,54,242,22);break;
        case tile.roof:
          seam(46,45,165,161);seam(95,65,66,125);
          rect('#333c40',108,77,40,104);rect('#d6812a',122,76,13,105);break;
      }
      if([4,5,6,8,9,10,15].includes(i)){
        for(const x of [13,243])for(const y of [15,128,241])rivet(x,y);
      }
      if(i!==tile.chrome&&i!==tile.visor){
        for(let j=0;j<180;j++){
          const x=random()*256,y=random()*256;
          rect('#38231315',x,y,.45+random()*2,3+random()*47);
        }
        for(let j=0;j<95;j++){
          const x=random()*256,y=random()*256;
          c.lineWidth=.25+random()*.85;c.strokeStyle=j%3?'#131a1c66':'#e9ebd549';
          c.beginPath();c.moveTo(x,y);c.lineTo(x+random()*17-4,y+random()*13-8);c.stroke();
        }
      }
      c.restore();
    }
    // R — микрорельеф, G — шероховатость, B — металличность.
    const paint=c.getImageData(0,0,size,size),rgb=paint.data;
    const mask=new Uint8ClampedArray(rgb.length);
    const field=Float32Array.from({length:65536},()=>random()-.5);
    function noise(x,y){
      const a=Math.floor(x),b=Math.floor(y),k=(a&255)+((b&255)<<8);
      const u=x-a,v=y-b;
      return (field[k]*(1-u)+field[(k+1)&65535]*u)*(1-v)
             +(field[(k+256)&65535]*(1-u)+field[(k+257)&65535]*u)*v;
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const index=(y*size+x)*4,t=(x>>8)+4*(y>>8),u=x&255,v=y&255;
      const grain=random()-.5;
      const dirt=noise(x*.027,y*.027)*.58+noise(x*.102,y*.1)*.28+grain*.14;
      const brushed=t===tile.chrome,glass=t===tile.visor,rubber=t===tile.rubber;
      const patterned=t>=4&&t!==tile.belly&&t!==tile.dust;
      const seamDistance=Math.min(u,v,255-u,255-v);
      const rim=patterned&&!glass?Math.max(0,1-seamDistance/24):0;
      const scuff=!glass&&!rubber&&!brushed&&(grain+dirt*2+rim*1.2>1.41||seamDistance<3&&grain>0);
      const grime=(t===tile.dust?.23:t===tile.belly?.16:.06)+Math.max(0,-dirt)*.36;
      const lum=rgb[index+1]/255;
      const factor=brushed?.9+grain*.046+field[y]*.13:glass?.96:1-grime+grain*.18+dirt*.25-rim*.27;
      for(let k=0;k<3;k++){
        rgb[index+k]=scuff?(patterned?186:240)+grain*48:rgb[index+k]*factor+(grime-.08)*[41,25,11][k];
      }
      mask[index]=128+(glass||brushed?0:grain*18+dirt*29+(scuff?-31:0)+(lum-.5)*68);
      mask[index+1]=brushed?61:glass?37:rubber?222:scuff?95:(t===tile.iron?114:148)+grain*34-dirt*87+grime*65;
      mask[index+2]=rubber?0:brushed?239:glass?89:scuff?186:t===tile.iron?180:61;
      mask[index+3]=255;
    }
    c.putImageData(paint,0,0);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const properties=new T.DataTexture(new Uint8Array(mask.buffer),size,size);
    properties.flipY=true;properties.generateMipmaps=true;
    properties.magFilter=T.LinearFilter;properties.minFilter=T.LinearMipmapLinearFilter;properties.needsUpdate=true;
    map.anisotropy=properties.anisotropy=4;
    return new T.MeshStandardMaterial({map,vertexColors:true,metalness:1,roughness:1,
      metalnessMap:properties,roughnessMap:properties,bumpMap:properties,bumpScale:.035});
  }

  window.VMMechAssets = window.VMMechAssets || {};
  window.VMMechAssets.dread = T => {
    const group=(parent,name,x=0,y=0,z=0)=>{
      const node=new T.Group();
      node.name=name;node.position.set(x,y,z);
      parent?.add(node);return node;
    };
    const model=group(null,'DREAD / 03');
    const body=group(model,'Рама',0,2.38,0);
    const head=group(body,'Рубка',0,.68,-1.23);
    const legs=[];
    const steel=0x7f888b, hull=0x959c99, edge=0xc6cbcf, shadow=0x48515a;
    const alloy=0x626e76, dark=0x30383f, seal=0x181b1e, accent=0xda7922;
    const lamp=0xffac45, optic=0xa8efff,tail=0xff4623,boot=0x736d65;
    const metal=coatings(T);
    const lights=new Map([[lamp,'marker'],[tail,'marker'],[optic,'optic']].map(([color,name])=>
      [color,new T.MeshBasicMaterial({vertexColors:true,name})]));
    const up=new T.Vector3(0,1,0), right=new T.Vector3(1,0,0), front=new T.Vector3(0,0,1);
    const BL=[0,0],TL=[0,1],BR=[1,0],TR=[1,1];
    // Поверхности объединены по шарнирам. Клоны ног используют одну геометрию.
    function part(root,draw){
      const bins=new Map(), rotated=new T.Vector3(), color=new T.Color();
      function face(a,b,c,shade,light=1,mark=null,ua=BL,ub=TL,uc=TR){
        const mat=lights.get(shade)||metal;
        if(!bins.has(mat))bins.set(mat,{p:[],rgb:[],uv:[]});
        const data=bins.get(mat);
        const t=mark??(shade===edge?tile.chrome:shade===seal?tile.rubber:
          shade===dark||shade===shadow?tile.iron:shade===boot?tile.dust:tile.paint);
        const u=(t%4)*.25+.0018,v=(3-(t>>2))*.25+.0018;
        const tint=t<4||t===tile.belly||t===tile.dust;
        color.setHex(tint?shade:0xffffff).multiplyScalar(light);
        function add(p,uv){
          data.p.push(...p);
          data.rgb.push(color.r,color.g,color.b);
          data.uv.push(u+uv[0]*.2464,v+uv[1]*.2464);
        }
        add(a,ua);add(b,ub);add(c,uc);
      }
      // Кольца идут снизу вверх. Номер стороны 4 соответствует носу, 0 — корме.
      function loft(col,rings,decals={}){
        let prev;
        for(let band=0;band<rings.length;band++){
          const [y,w,d,cut,x=0,z=0]=rings[band];
          const a=w/2,b=d/2,k=Math.min(cut,a*.98,b*.98);
          const ring=[[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]].map(([u,v])=>[x+u,y,z+v]);
          if(!prev){
            for(let i=1;i<7;i++)face(ring[0],ring[i],ring[i+1],col,.48);
          }else{
            for(let i=0;i<8;i++){
              const j=(i+1)%8;
              const light=(i%2?.93:1)*(band===1&&rings.length>2?.64:1);
              const mark=band===(decals.band??1)?decals[i]:null;
              face(prev[i],ring[i],ring[j],col,light,mark,BR,TR,TL);
              face(prev[i],ring[j],prev[j],col,light,mark,BR,TL,BL);
            }
          }
          if(band===rings.length-1){
            const uv=i=>[(ring[i][0]-x)/w+.5,.5-(ring[i][2]-z)/d];
            for(let i=1;i<7;i++)face(ring[0],ring[i+1],ring[i],col,1.02,decals.top,uv(0),uv(i+1),uv(i));
          }
          prev=ring;
        }
      }
      function slab(col,x,y,z,w,h,d,c=.04,decals){
        loft(col,[[y-h/2,w,d,c,x,z],[y+h/2,w,d,c,x,z]],decals);
      }
      function cylinder(col,x,y,z,r,length,axis=up,n=12){
        const q=new T.Quaternion().setFromUnitVectors(up,axis);
        const point=(u,v,w)=>rotated.set(u,v,w).applyQuaternion(q).add(origin).toArray();
        const origin=new T.Vector3(x,y,z),low=[],high=[];
        for(let i=0;i<n;i++){
          const a=i*2*Math.PI/n;
          low.push(point(r*Math.cos(a),-length/2,r*Math.sin(a)));
          high.push(point(r*Math.cos(a),length/2,r*Math.sin(a)));
        }
        for(let i=0;i<n;i++){
          const j=(i+1)%n;
          const a=[i/n,0],b=[i/n,1],c=[(i+1)/n,1],d=[(i+1)/n,0];
          face(low[i],high[i],high[j],col,1,null,a,b,c);face(low[i],high[j],low[j],col,1,null,a,c,d);
          if(i>0&&i<n-1){
            face(low[0],low[i],low[j],col,.8);face(high[0],high[j],high[i],col);
          }
        }
      }
      function rod(col,r,from,to,n=8){
        const a=new T.Vector3(...from),b=new T.Vector3(...to),v=b.sub(a);
        cylinder(col,...a.addScaledVector(v,.5).toArray(),r,v.length(),v.normalize(),n);
      }
      function hose(col,r,points){
        const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
        const tube=new T.TubeGeometry(curve,points.length*2,r,6,false);
        const {position,uv}=tube.attributes;
        const idx=tube.index.array;
        for(let i=0;i<idx.length;i+=3){
          const p=[idx[i],idx[i+1],idx[i+2]];
          face(...p.map(a=>[position.getX(a),position.getY(a),position.getZ(a)]),col,1,null,
            ...p.map(a=>[uv.getX(a),uv.getY(a)]));
        }
        tube.dispose();
      }
      function fastener(x,y,z,r,axis=up){
        cylinder(seal,x,y,z,r*1.35,r*.44,axis,10);
        cylinder(alloy,x,y,z,r,r*.94,axis,6);
      }
      draw({slab,loft,cylinder,rod,hose,fastener});
      for(const [mat,{p,rgb,uv}] of bins){
        const geom=new T.BufferGeometry();
        geom.setAttribute('position',new T.Float32BufferAttribute(p,3));
        geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
        geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        geom.computeVertexNormals();
        const mesh=new T.Mesh(geom,mat);
        mesh.castShadow=mesh.receiveShadow=mat===metal;
        root.add(mesh);
      }
    }

    part(body,({loft,slab,cylinder,rod,hose,fastener})=>{
      // Ванна, погон и стык с рубкой.
      loft(dark,[[-1.28,3.8,6.45,.82,0,-.7],[-.83,5.5,8.35,1.08,0,-.62],[-.28,5.98,8.55,1.04,0,-.53]],{top:tile.belly});
      loft(alloy,[[-.36,5.85,8.45,1.1,0,-.55],[.13,6.2,8.9,1.47,0,-.58],[.42,5.55,8.7,1.35,0,-.64]],{2:tile.grille,6:tile.grille});
      cylinder(seal,0,.49,-1.23,2.52,.42,up,32);
      cylinder(shadow,0,.49,-1.23,2.55,.092,up,32);
      slab(dark,0,.417,2.83,2.07,.037,.87,.115,{top:tile.grille});
      slab(dark,0,-.16,3.97,2.05,.74,2.55,.38,{4:tile.grille});
      loft(steel,[[.135,1.93,2.02,.36,0,4.26],[.32,1.72,1.96,.28,0,4.21],[.4,1.56,1.87,.21,0,4.2]],{top:tile.nose});
      slab(shadow,0,-.18,5.23,1.55,.43,.22);
      slab(seal,0,-.14,5.352,1.23,.25,.06,.02,{4:tile.grille});
      slab(boot,0,-.51,5.13,2.11,.16,.51,.19,{4:tile.hazard});
      for(let j=0;j<4;j++)slab(shadow,0,.44,2.68+j*.136,1.84,.045,.065,.016);
      for(const s of [-1,1]){
        // Скосы передней маски, защищённые блоки фар и буксировочные серьги.
        loft(steel,[[-.74,1.18,3.05,.27,s*1.14,3.02],[-.41,1.63,3.3,.51,s*1.38,3.16],[.09,1.52,3,.43,s*1.43,3.1],[.47,1.04,2.24,.32,s*1.6,2.75]],{band:3,4:tile.access});
        slab(dark,s*1.57,.444,2.85,.972,.062,1.634,.114);
        slab(hull,s*1.57,.49,2.85,.88,.08,1.53,.1,{top:tile.hatch});
        slab(shadow,s*1.58,.433,1.538,.77,.067,.78,.08,{top:tile.access});
        for(const z of [2.28,3.438])fastener(s*1.85,.534,z,.034);
        slab(dark,s*1.57,.545,3.08,.54,.055,.74,.06,{top:tile.grille});
        for(let i=0;i<5;i++)slab(shadow,s*1.57,.58,2.8+i*.14,.49,.055,.058,.008);
        slab(seal,s*1.23,-.27,4.81,.81,.33,.2);
        slab(shadow,s*1.23,-.27,4.917,.725,.25,.045,.01);
        for(let j=-1;j<2;j++){
          const x=s*1.23+j*.205;
          cylinder(seal,x,-.27,4.953,.097,.06,front,10);
          cylinder(optic,x,-.27,4.989,.066,.029,front,10);
        }
        rod(dark,.038,[s*.85,-.07,4.72],[s*.85,-.06,5.025]);
        rod(dark,.038,[s*.85,-.06,5.025],[s*1.63,-.06,5.025]);
        rod(dark,.038,[s*1.63,-.06,5.025],[s*1.63,-.07,4.63]);
        cylinder(lamp,s*.425,-.14,5.396,.079,.055,front);
        fastener(s*.69,-.18,5.345,.052,front);
        slab(dark,s*1.084,-.472,4.568,.518,.292,.472,.062);
        cylinder(alloy,s*1.084,-.589,4.748,.103,.524,right,10);
        hose(boot,.067,[[s*1.28,-.589,4.748],[s*1.27,-.78,4.93],[s*1.03,-.88,5.04],[s*.881,-.589,4.748]]);
        // Короба вдоль верхнего пояса и маркированные точки обслуживания.
        slab(shadow,s*2.88,.02,-.58,.71,.64,3.37,.22,{2:tile.grille,6:tile.grille});
        for(let j=0;j<3;j++){
          const z=-1.66+j*1.04;
          slab(j===1?steel:alloy,s*2.93,.36,z,.65,.16,.99,.1,{top:tile.hatch});
          slab(steel,s*3.23,.11,z,.13,.43,.97,.05,{2:tile.access,6:tile.access});
          slab(accent,s*3.301,.21,z,.024,.062,.76,.006);
        }
        // Теплозащита и выходные сопла на оси двух ускорителей.
        slab(dark,s*1.43,-.05,-4.95,1.31,.53,.27,.11,{0:tile.grille});
        for(let k=0;k<4;k++)slab(tail,s*(1.06+k*.24),.036,-5.104,.198,.066,.05,.01);
        cylinder(shadow,s*1.52,-.72,-4.32,.56,.98,up,16);
        cylinder(alloy,s*1.52,-1.1,-4.32,.575,.159,up,16);
        cylinder(dark,s*1.52,-1.265,-4.32,.48,.21,up,16);
        cylinder(seal,s*1.52,-1.378,-4.32,.39,.04,up,16);
        cylinder(alloy,s*1.52,-1.313,-4.32,.491,.049,up,16);
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6;
          rod(shadow,.035,[s*1.52+.554*Math.cos(a),-.604,-4.32+.554*Math.sin(a)],
            [s*1.52+.554*Math.cos(a),-1.047,-4.32+.554*Math.sin(a)],6);
        }
        for(const z of [-3.06,1.52]){
          const a=s*2.65;
          hose(seal,.079,[[a,-.54,z-.31],[a+s*.38,-.48,z],[a+s*.31,-.02,z+.47],[a,.14,z+.56]]);
        }
      }
      slab(seal,0,-.04,-5.06,1.81,.69,.1,.036,{0:tile.grille});
      for(let i=-3;i<=3;i++)slab(steel,i*.235,-.08,-5.125,.075,.53,.085,.022);
    });

    part(head,({loft,slab,cylinder,rod,hose,fastener})=>{
      // Броневые пояса рубки. Между плитами видны утопленные уплотнения.
      loft(shadow,[[-.14,4.33,6.21,.95,0,-.12],[.19,5.32,7.36,1.19,0,-.09],[.38,5.12,7.25,1.1,0,-.11]],{band:2,4:tile.grille,0:tile.grille});
      loft(seal,[[.35,5.04,7.11,1.07,0,-.14],[.5,4.91,7,1.02,0,-.16]]);
      loft(hull,[[.43,5.06,7.2,1.09,0,-.09],[1.18,4.41,5.13,.97,0,-.83],[1.33,4.04,4.81,.85,0,-.83]],{2:tile.access,6:tile.access,3:tile.hatch,5:tile.hatch});
      slab(shadow,0,1.335,-1.08,3.75,.066,3.74,.65);
      slab(steel,0,1.383,-1.08,3.68,.065,3.65,.68,{top:tile.roof});
      // Составной люк с уплотнением, петлями, скобой и поворотным замком.
      cylinder(dark,0,1.45,-1.15,.88,.09,up,24);
      cylinder(steel,0,1.49,-1.15,.81,.062,up,24);
      cylinder(seal,0,1.525,-1.15,.72,.034,up,24);
      cylinder(hull,0,1.548,-1.15,.681,.042,up,24);
      cylinder(alloy,0,1.587,-1.15,.23,.076);
      cylinder(shadow,0,1.633,-1.15,.12,.028,up,8);
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5;
        fastener(Math.sin(a)*.767,1.533,-1.15+Math.cos(a)*.767,.032);
      }
      hose(alloy,.032,[[-.23,1.54,-.74],[-.21,1.69,-.74],[.21,1.69,-.74],[.23,1.54,-.74]]);
      // Глубокая щель для оптики с козырьком, стойками и парой линз.
      loft(dark,[[.47,3.06,1.62,.26,0,2.53],[.97,2.79,1.36,.16,0,2.16]]);
      slab(seal,0,.69,3.15,2.6,.38,.16,.07,{4:tile.visor});
      slab(shadow,0,.515,3.23,2.67,.074,.29,.061);
      loft(steel,[[.856,2.98,.85,.16,0,2.9],[.95,2.78,.83,.14,0,2.83]]);
      slab(alloy,0,.686,3.264,.131,.35,.152);
      for(const s of [-1,1]){
        cylinder(shadow,s*.33,1.56,-1.833,.104,.38,right);
        slab(alloy,s*.34,1.583,-1.705,.18,.11,.21);
        slab(shadow,s*1.227,.692,3.258,.096,.343,.127);
        slab(shadow,s*.82,.709,3.245,.502,.216,.047,.015);
        for(let k=0;k<3;k++)slab(optic,s*(.684+.14*k),.718,3.274,.101,.066,.024,.007);
        cylinder(seal,s*.321,.69,3.267,.15,.12,front);
        cylinder(steel,s*.321,.69,3.34,.118,.043,front);
        cylinder(dark,s*.321,.69,3.375,.09,.032,front);
        cylinder(s===1?optic:lamp,s*.321,.69,3.397,.051,.021,front);
        // Поручни вдоль скатов и два боковых блока охлаждения.
        hose(dark,.04,[[s*1.22,1.3,1.34],[s*1.35,1.41,1.19],[s*1.63,1.44,.85],[s*1.79,1.47,.36],[s*1.79,1.26,.24]]);
        slab(alloy,s*1.11,1.43,.19,.91,.08,.74,.1,{top:tile.hatch});
        slab(accent,s*1.11,1.49,.18,.66,.05,.22,.02,{top:tile.hazard});
        loft(steel,[[.16,1.02,3.68,.42,s*2.31,-.15],[.64,1.24,3.57,.45,s*2.3,-.17],[.97,.87,3.13,.3,s*2.14,-.27]],{2:tile.grille,6:tile.grille,top:tile.access});
        slab(steel,s*2.936,.438,.357,.167,.505,1.96,.063,{2:tile.flank,6:tile.flank});
        slab(dark,s*2.88,.445,-1.105,.171,.403,.98,.045,{2:tile.grille,6:tile.grille});
        for(let i=0;i<5;i++)slab(alloy,s*2.985,.45,-1.481+i*.18,.122,.384,.057,.015);
        slab(dark,s*1.32,1.418,-1.55,.55,.09,1.73,.1,{top:tile.grille});
        for(let i=0;i<8;i++)slab(alloy,s*1.32,1.487,-2.24+i*.193,.5,.089,.092,.012);
        cylinder(shadow,s*1.06,1.5,-2.61,.14,.23);
        cylinder(accent,s*1.06,1.609,-2.61,.121,.043);
        cylinder(dark,s*1.06,1.738,-2.61,.063,.22,up,8);
        cylinder(alloy,s*1.06,2.041,-2.61,.022,.466,up,8);
        slab(dark,s*.98,.62,-3.36,1.42,.65,.78,.17,{0:tile.grille});
        for(let i=0;i<5;i++)slab(alloy,s*.98,.39+i*.108,-3.785,1.15,.046,.14,.014);
        fastener(s*1.51,.61,-3.841,.038,front);
        slab(steel,s*1.3,.99,-3.22,.43,.11,.93,.068,{top:tile.hazard});
        rod(shadow,.039,[s*1.44,.368,-3.86],[s*1.44,.88,-3.86]);
      }
    });

    const upper=group(null,'Верхнее звено'),lower=group(null,'Голень'),shoe=group(null,'Подошва');
    part(upper,({slab,loft,cylinder,rod,hose})=>{
      cylinder(dark,0,0,0,.57,1.22,right,16);
      cylinder(alloy,0,0,0,.39,1.29,right);
      cylinder(shadow,0,.06,.36,.19,1.54,right);
      loft(shadow,[[-.32,1.1,1.15,.15,0,.39],[.57,1.03,1.69,.13,0,1.02],[1.22,.91,1.1,.17,0,1.56]],{2:tile.access,6:tile.access});
      for(const s of [-1,1]){
        rod(steel,.094,[s*.38,.44,.17],[s*.38,1.35,1.64]);
        hose(seal,.052,[[s*.34,.34,.15],[s*.47,.82,.39],[s*.47,1.09,.81],[s*.34,1.29,1.3],[s*.34,1.07,1.58]]);
        cylinder(edge,s*.704,.06,.36,.092,.146,right,8);
        cylinder(shadow,s*.605,.69,1.12,.154,.24,right);
      }
      slab(steel,0,.43,.33,.79,.42,.81,.11,{top:tile.roof});
      slab(accent,0,.65,.31,.76,.045,.18,.01,{top:tile.hazard});
    });
    part(lower,({slab,loft,cylinder,rod,hose,fastener})=>{
      // Цапфа с шестью болтами и сменными боковыми накладками.
      cylinder(dark,0,0,0,.545,1.55,right,20);
      cylinder(steel,0,0,0,.457,1.67,right,20);
      cylinder(shadow,0,0,0,.319,1.734,right,16);
      cylinder(alloy,0,0,0,.245,1.805,right,16);
      cylinder(accent,0,0,0,.169,1.858,right,12);
      cylinder(dark,0,0,0,.094,1.879,right,6);
      loft(dark,[[-2.37,.78,.7,.15,0,1.08],[-1.88,.97,1.02,.16,0,.91],[-.26,1.23,1.17,.17,0,.15]],{2:tile.grille,6:tile.grille});
      for(const s of [-1,1]){
        for(let i=0;i<6;i++)cylinder(shadow,s*.841,.386*Math.cos(i*Math.PI/3),.386*Math.sin(i*Math.PI/3),.046,.058,right,6);
        slab(steel,s*.655,-.48,.61,.26,1.6,.89,.09,{2:tile.access,6:tile.access});
        rod(alloy,.09,[s*.472,-1.05,.36],[s*.472,-2.14,.91]);
        hose(seal,.057,[[s*.59,-.34,.24],[s*.842,-.62,.21],[s*.863,-1.04,.45],[s*.635,-1.61,.71],[s*.49,-2.02,.94]]);
        fastener(s*.794,-.612,.7,.051,right);
        fastener(s*.794,-1.075,.7,.051,right);
      }
      cylinder(shadow,0,-1.06,.32,.184,1.51,right,12);
      cylinder(edge,0,-1.06,.32,.088,1.584,right,8);
      // Ломаный щит, открытый промежуток и независимая броня лодыжки.
      loft(steel,[[-.44,1.64,.78,.15,0,.735],[-.31,1.79,.94,.13,0,.7],[.244,1.74,.94,.13,0,.563],[.422,1.48,.78,.12,0,.49]],{band:2,4:tile.knee,2:tile.iron,6:tile.iron,top:tile.access});
      for(const s of [-1,1]){
        slab(shadow,s*.886,-.095,.69,.048,.464,.504,.084);
        slab(alloy,s*.912,-.095,.69,.042,.381,.446,.07);
        for(const y of [-.209,.027])fastener(s*.935,y,.744,.043,right);
        cylinder(shadow,s*.714,-1.06,.32,.153,.211,right,10);
        cylinder(steel,s*.822,-1.06,.32,.091,.057,right,8);
      }
      slab(seal,0,-.647,1.016,1.32,.497,.26,.07,{4:tile.grille});
      for(let j=0;j<3;j++)slab(shadow,0,-.49-j*.129,1.121+j*.031,1.16,.06,.185,.028);
      loft(steel,[[-1.944,1.04,.68,.1,0,1.3],[-1.764,1.23,.85,.132,0,1.295],[-.966,1.396,.953,.115,0,.986],[-.825,1.29,.819,.088,0,.951]],{band:2,4:tile.shin,2:tile.access,6:tile.access});
      for(const s of [-1,1]){
        rod(shadow,.076,[s*.59,-1.78,1.52],[s*.685,-.95,1.307]);
        fastener(s*.68,-.094,1.124,.047,front);
      }
      cylinder(boot,0,-2.06,1.06,.527,.19,up,12);
      cylinder(edge,0,-2.208,1.12,.371,.244,up,12);
    });
    part(shoe,({slab,cylinder,fastener})=>{
      cylinder(seal,0,-.214,0,.858,.172,up,16);
      cylinder(boot,0,-.102,0,.826,.138,up,16);
      cylinder(dark,0,.009,0,.684,.16,up,16);
      cylinder(steel,0,.16,0,.43,.27,up,16);
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5;
        fastener(.562*Math.cos(a),.094,.562*Math.sin(a),.042);
      }
      for(const s of [-1,1]){
        slab(seal,s*.39,-.175,.63,.46,.25,.69,.1);
        slab(boot,s*.39,-.025,.69,.409,.124,.508,.09,{top:tile.grille});
        cylinder(shadow,s*.39,.068,.771,.085,.076,up,6);
      }
    });
    // Гильза остаётся фиксированного размера, а выход штока зависит от угла колена.
    const sleeves=group(null,'Гильза');
    part(sleeves,({cylinder})=>{
      cylinder(shadow,0,.422,0,.129,.842,up,12);
      cylinder(alloy,0,.438,0,.139,.587,up,12);
      cylinder(dark,0,.196,0,.153,.078,up,12);
      cylinder(shadow,0,.679,0,.156,.114,up,12);
      cylinder(accent,0,.645,0,.159,.033,up,12);
      cylinder(boot,0,.783,0,.146,.11,up,12);
      cylinder(seal,0,.867,0,.12,.081);
    });
    // У каждой секции постоянная длина. Между крайними положениями
    // меняется только её вылет. Один общий буфер для всех 12 штоков.
    function telescopicRod(length){
      const stack=group(null,'Шток');
      part(stack,({cylinder})=>{
        for(let i=1;i<=3;i++){
          const end=.908+(length-.908)*i/3,r=.122-i*.023;
          cylinder(edge,0,end-.397,0,r,.794,up,12);
          if(i<3)cylinder(shadow,0,end-.029,0,r+.011,.061,up,12);
        }
      });
      return stack.children[0];
    }
    const closed=1,travel=2;
    const shafts=telescopicRod(closed);
    shafts.name='Шток';
    shafts.geometry.morphAttributes.position=[telescopicRod(closed+travel).geometry.attributes.position];
    shafts.updateMorphTargets();
    const cylinders=[];
    const axis=new T.Vector3(),target=new T.Vector3();
    function syncDrives(){
      for(const {knee,carrier,rod,offset} of cylinders){
        target.copy(offset).applyQuaternion(knee.quaternion).add(knee.position);
        axis.subVectors(target,carrier.position);
        rod.morphTargetInfluences[0]=(axis.length()-closed)/travel;
        carrier.quaternion.setFromUnitVectors(up,axis.normalize());
      }
    }
    // +X — левый борт. Ноги работают попеременно двумя тройками.
    for(const [x,z,deg] of [[2.03,2.38,42],[2.83,-.68,90],[2.1,-3.6,138]]){
      for(const side of [1,-1]){
        const yaw=side*deg*Math.PI/180, s=Math.sin(yaw), c=Math.cos(yaw);
        const n=legs.length+1;
        const hip=group(body,'Опора '+n,side*x,-.7,z);
        const knee=group(hip,'Колено '+n,s*1.86,1.04,c*1.86);
        const foot=group(knee,'Стопа '+n,s*1.15,-2.42,c*1.15);
        for(const [anchor,section] of [[hip,upper],[knee,lower],[foot,shoe]]){
          const mesh=section.clone();
          mesh.rotation.y=yaw;
          anchor.add(mesh);
        }
        for(const lateral of [-.695,.695]){
          const carrier=group(hip,'Цилиндр '+n,c*lateral+s*.36,.06,c*.36-s*lateral);
          const offset=new T.Vector3(c*lateral+s*.32,-1.06,c*.32-s*lateral);
          const rod=shafts.clone();
          carrier.add(sleeves.clone(),rod);
          cylinders.push({knee,carrier,rod,offset});
        }
        legs.push({hip,knee,foot});
      }
    }
    syncDrives();
    model.updateMatrixWorld(true);
    return {model,body,head,legs,arms:[],syncDrives};
  };
})();
