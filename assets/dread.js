// Собственная геометрия для ангара. Единица сцены — метр, +Z — нос шасси.
// Все поверхности строятся здесь. Карты материалов и сетки из игры не нужны.
(() => {
  'use strict';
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
    const steel=0x71808a, hull=0x99a6ae, edge=0xb6bdbb, shadow=0x394550;
    const alloy=0x515e69, dark=0x242c32, seal=0x12191d, accent=0xd27a27;
    const lamp=0xffac45, optic=0xa8efff,tail=0xff4623;
    const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.32,roughness:.65});
    const glow=new T.MeshBasicMaterial({vertexColors:true});
    const up=new T.Vector3(0,1,0), right=new T.Vector3(1,0,0);
    // Плоские грани объединяются по шарниру и материалу. Все шесть ног
    // переиспользуют один комплект звеньев, вращаются независимо.
    function part(root,draw){
      const bins=new Map(), rotated=new T.Vector3(), color=new T.Color();
      function face(a,b,c,shade,light=1){
        const mat=(shade===lamp||shade===optic||shade===tail)?glow:metal;
        if(!bins.has(mat))bins.set(mat,{p:[],rgb:[]});
        const data=bins.get(mat);
        color.setHex(shade).multiplyScalar(light);
        for(const v of [a,b,c]){
          data.p.push(...v);
          data.rgb.push(color.r,color.g,color.b);
        }
      }
      // Кольца идут снизу вверх, от основания к крышке. У скосов свой блик.
      function loft(col,rings){
        let prev;
        for(const [y,w,d,cut,x=0,z=0] of rings){
          const a=w/2,b=d/2,k=Math.min(cut,a*.98,b*.98);
          const ring=[[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]].map(([u,v])=>[x+u,y,z+v]);
          if(!prev){
            for(let i=1;i<7;i++)face(ring[0],ring[i],ring[i+1],col,.67);
          }else{
            for(let i=0;i<8;i++){
              const j=(i+1)%8;
              const light=i%2?.94:1;
              face(prev[i],ring[i],ring[j],col,light);
              face(prev[i],ring[j],prev[j],col,light);
            }
          }
          prev=ring;
        }
        for(let i=1;i<7;i++)face(prev[0],prev[i+1],prev[i],col,1.03);
      }
      function slab(col,x,y,z,w,h,d,c=.04){
        loft(col,[[y-h/2,w,d,c,x,z],[y+h/2,w,d,c,x,z]]);
      }
      function cylinder(col,x,y,z,r,length,axis=up,n=10){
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
          face(low[i],high[i],high[j],col);face(low[i],high[j],low[j],col);
          if(i>0&&i<n-1){
            face(low[0],low[i],low[j],col);face(high[0],high[j],high[i],col);
          }
        }
      }
      function rod(col,r,from,to){
        const a=new T.Vector3(...from),b=new T.Vector3(...to),v=b.sub(a);
        cylinder(col,...a.addScaledVector(v,.5).toArray(),r,v.length(),v.normalize(),8);
      }
      draw({slab,loft,cylinder,rod});
      for(const [mat,{p,rgb}] of bins){
        const geom=new T.BufferGeometry();
        geom.setAttribute('position',new T.Float32BufferAttribute(p,3));
        geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
        geom.computeVertexNormals();
        const mesh=new T.Mesh(geom,mat);
        mesh.castShadow=mesh.receiveShadow=mat===metal;
        root.add(mesh);
      }
    }

    part(body,({loft,slab,cylinder})=>{
      // Низкая силовая ванна и разделённый нос.
      loft(dark,[[-1.28,3.8,6.45,.82,0,-.7],[-.83,5.5,8.35,1.08,0,-.62],[-.28,5.98,8.55,1.04,0,-.53]]);
      loft(alloy,[[-.36,5.85,8.45,1.1,0,-.55],[.13,6.2,8.9,1.47,0,-.58],[.42,5.55,8.7,1.35,0,-.64]]);
      cylinder(seal,0,.49,-1.23,2.24,.42,up,18);
      cylinder(steel,0,.58,-1.23,2.28,.13,up,18);
      slab(dark,0,-.16,3.97,2.05,.74,2.55,.38);
      slab(steel,0,.19,4.27,1.76,.21,1.95,.32);
      slab(seal,0,.29,4.39,1.32,.08,.56);
      slab(shadow,0,-.19,5.23,1.42,.4,.19);
      slab(seal,0,-.14,5.34,1.17,.23,.06);
      for(const s of [-1,1]){
        loft(steel,[[-.74,1.18,3.05,.27,s*1.14,3.02],[-.41,1.63,3.3,.51,s*1.38,3.16],[.09,1.52,3,.43,s*1.43,3.1],[.47,1.04,2.24,.32,s*1.6,2.75]]);
        slab(hull,s*1.57,.49,2.88,.75,.08,1.42,.16);
        slab(dark,s*1.57,.545,3.08,.54,.055,.74);
        for(let i=0;i<4;i++)slab(steel,s*1.57,.58,2.83+i*.16,.49,.055,.064,.008);
        slab(seal,s*1.23,-.27,4.79,.72,.24,.14);
        slab(optic,s*1.23,-.26,4.873,.53,.085,.045,.009);
        slab(lamp,s*.38,-.14,5.38,.26,.09,.04,.008);
        slab(shadow,s*2.88,.02,-.58,.71,.64,3.37,.22);
        slab(steel,s*2.93,.36,-.62,.65,.16,3.05,.2);
        slab(accent,s*3.25,.04,-.55,.042,.19,1.54);
        slab(dark,s*1.43,-.05,-4.95,1.18,.51,.22);
        slab(tail,s*1.43,.04,-5.075,.89,.075,.035);
      }
      for(let i=-3;i<=3;i++)slab(steel,i*.235,-.08,-5.05,.11,.5,.09);
    });

    part(head,({loft,slab,cylinder})=>{
      // Скошенная рубка, кормовой теплообменник, люки, полосы идентификации.
      loft(shadow,[[-.14,4.33,6.21,.95,0,-.12],[.25,5.32,7.36,1.19,0,-.09],[.45,5.12,7.25,1.1,0,-.11]]);
      loft(hull,[[.42,5.06,7.2,1.09,0,-.09],[1.18,4.41,5.13,.97,0,-.83],[1.35,4.04,4.81,.85,0,-.83]]);
      slab(steel,0,1.375,-1.08,3.73,.085,3.66,.68);
      cylinder(shadow,0,1.45,-1.15,.88,.09,up,12);
      cylinder(hull,0,1.52,-1.15,.76,.11,up,12);
      slab(steel,0,1.595,-1.16,.94,.06,.22);
      slab(dark,0,.73,1.92,2.95,.35,1.73,.34);
      slab(seal,0,.71,2.83,2.52,.29,.12);
      for(const s of [-1,1]){
        slab(optic,s*.69,.71,2.9,.84,.075,.04,.01);
        slab(steel,s*1.11,1.43,.19,.91,.08,.74,.1);
        slab(accent,s*1.11,1.49,.18,.66,.05,.22);
        loft(steel,[[.16,1.02,3.68,.42,s*2.31,-.15],[.64,1.24,3.57,.45,s*2.3,-.17],[.97,.87,3.13,.3,s*2.14,-.27]]);
        slab(shadow,s*2.88,.51,-.47,.14,.35,1.82);
        for(let i=0;i<5;i++)slab(alloy,s*2.96,.5,-1.06+i*.29,.09,.34,.11);
        slab(dark,s*1.32,1.418,-1.55,.55,.09,1.73,.12);
        for(let i=0;i<6;i++)slab(shadow,s*1.32,1.48,-2.18+i*.255,.5,.089,.129,.012);
        cylinder(shadow,s*1.06,1.5,-2.61,.14,.23);
        cylinder(alloy,s*1.06,1.89,-2.61,.035,.68,up,6);
        slab(dark,s*.98,.62,-3.36,1.42,.65,.78,.17);
        for(let i=0;i<4;i++)slab(alloy,s*.98,.4+i*.14,-3.76,1.15,.056,.11);
      }
    });

    const upper=group(null,'Верхнее звено'),lower=group(null,'Голень'),shoe=group(null,'Подошва');
    part(upper,({slab,loft,cylinder,rod})=>{
      cylinder(dark,0,0,0,.57,1.22,right,12);
      cylinder(alloy,0,0,0,.39,1.29,right);
      loft(shadow,[[-.32,1.1,1.15,.15,0,.39],[.57,1.03,1.69,.13,0,1.02],[1.22,.91,1.1,.17,0,1.56]]);
      for(const s of [-1,1]){
        rod(alloy,.135,[s*.48,-.17,.23],[s*.48,.44,1.35]);
        rod(edge,.073,[s*.48,.42,1.31],[s*.48,.79,1.9]);
        rod(steel,.094,[s*.38,.44,.17],[s*.38,1.35,1.64]);
      }
      slab(steel,0,.43,.33,.79,.42,.81,.11);
      slab(accent,0,.65,.31,.76,.045,.18,.01);
    });
    part(lower,({slab,loft,cylinder,rod})=>{
      cylinder(dark,0,0,0,.51,1.55,right,12);
      cylinder(steel,0,0,0,.405,1.67,right,12);
      cylinder(shadow,0,0,0,.25,1.72,right);
      cylinder(accent,0,0,0,.13,1.75,right,8);
      loft(dark,[[-2.37,.78,.7,.15,0,1.08],[-1.88,.97,1.02,.16,0,.91],[-.26,1.23,1.17,.17,0,.15]]);
      for(const s of [-1,1]){
        rod(alloy,.13,[s*.52,-.35,-.1],[s*.52,-1.34,.33]);
        rod(edge,.078,[s*.52,-1.31,.31],[s*.52,-2.14,.91]);
        slab(steel,s*.655,-.48,.61,.26,1.6,.89,.09);
      }
      // Три плиты с разным вылетом оставляют видимым ход шарниров.
      for(let j=0;j<3;j++){
        const w=1.72-.11*j,y=.35-.82*j,z=.63+.31*j;
        loft(j===1?steel:hull,[[y-.75,w-.1,.85,.14,0,z+.16],[y-.58,w,.97,.15,0,z+.12],[y-.12,w,.97,.15,0,z],[y,w-.15,.86,.14,0,z-.04]]);
        slab(shadow,0,y-.27,z+.545,w*.53,.085,.052,.01);
        if(j===0)slab(accent,0,y-.53,z+.605,w*.81,.17,.052,.01);
      }
    });
    part(shoe,({slab,cylinder})=>{
      cylinder(seal,0,-.214,0,.858,.172,up,10);
      cylinder(alloy,0,-.072,0,.826,.16);
      cylinder(shadow,0,.046,0,.637,.186);
      cylinder(steel,0,.16,0,.43,.27);
      for(const s of [-1,1]){
        slab(dark,s*.39,-.126,.63,.44,.25,.69,.1);
        slab(steel,s*.39,.024,.69,.38,.087,.52,.09);
      }
    });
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
        legs.push({hip,knee,foot});
      }
    }
    model.updateMatrixWorld(true);
    return {model,body,head,legs,arms:[]};
  };
})();
