(() => {
  'use strict';

  // All lengths are metres. One coloured mesh per moving part, plus light surfaces.
  window.makeMechanic = function (T) {
    const group = (parent, name, xyz) => {
      const obj = new T.Group();
      obj.name = name;
      obj.position.set(...xyz);
      if (parent) parent.add(obj);
      return obj;
    };
    const root = group(null, 'Mechanic', [0,0,0]);
    const torso = group(root, 'Upper body', [0,0,0]);
    const head = group(torso, 'Head', [0,1.565,.058]);
    head.scale.y=.886;
    const hand = group(torso, 'Working hand', [-.167,1.28,.222]);

    const fabric = new T.MeshStandardMaterial({vertexColors:true, roughness:.86, flatShading:true});
    const glow = new T.MeshBasicMaterial({vertexColors:true});
    const buckets = new Map(), colours = new Map();
    const vec = p => new T.Vector3(...p);
    function geometry(part, light) {
      if (!buckets.has(part)) buckets.set(part, [null,null]);
      const list = buckets.get(part), i = light ? 1 : 0;
      return list[i] || (list[i] = {positions:[], colours:[]});
    }
    function add(part, shape, colour, centre, rot, light=false) {
      if (!colours.has(colour)) colours.set(colour, new T.Color(colour));
      const c = colours.get(colour), b = geometry(part,light);
      if (Array.isArray(rot)) shape.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rot)));
      else if (rot) shape.applyQuaternion(rot);
      shape.translate(...centre);
      const verts = shape.attributes.position, indices = shape.index;
      const count = indices ? indices.count : verts.count;
      for (let i=0;i<count;i++) {
        const k = indices ? indices.getX(i) : i;
        b.positions.push(verts.getX(k),verts.getY(k),verts.getZ(k));
        b.colours.push(c.r,c.g,c.b);
      }
      shape.dispose();
    }
    const box = (g,c,p,size,r,light)=>add(g,new T.BoxGeometry(...size),c,p,r,light);
    const oval = (g,c,p,r,rot) => add(g,new T.SphereGeometry(1,10,7).scale(...r),c,p,rot);
    function bar(g,c,start,end,a,b=a,facets=10) {
      const v = vec(start), w = vec(end), axis = w.clone().sub(v);
      const shape = new T.CylinderGeometry(b,a,axis.length(),facets);
      const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
      add(g,shape,c,v.lerp(w,.5).toArray(),rotation);
    }
    // A series of elliptical cross-sections [height, half-width, depth, offset x, offset z].
    function loft(g,c,sections,n=14) {
      const points=[], indices=[];
      sections.forEach(([y,w,d,x=0,z=0],r)=>{
        for(let i=0;i<n;i++) {
          const theta = (i+.5)*Math.PI*2/n;
          points.push(x+w*Math.sin(theta),y,z+d*Math.cos(theta));
          const a=r*n+i, b=r*n+(i+1)%n;
          if(r) indices.push(a-n,b-n,b,b,a,a-n);
        }
      });
      const top=(sections.length-1)*n;
      for (let i=1;i<n-1;i++) indices.push(0,i+1,i,top,top+i,top+i+1);
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      geo.setIndex(indices);
      add(g,geo,c,[0,0,0]);
    }

    const soot=0x14191c, rubber=0x25292a, steel=0x949e9d, brass=0xcb9b55, amber=0xe38e38;
    const leather=0x604839, cuff=0x373f3d, canvas=0x505751, cargo=0x313d44, olive=0x68776b;
    const skin=0xbf8766, tan=0xa57356, glove=0x443832, seam=0x817666;

    // Weight rests on the back leg. Toes point outwards on independent axes.
    for(const s of [-1,1]) {
      const x=.186*s, z=s<0?.096:-.064;
      const boot=group(root,'Boot',[x,0,z]);
      boot.rotation.y=.20*s;
      loft(boot,soot,[[0,.079,.153,0,.052],[.036,.084,.162,0,.052],[.046,.078,.157,0,.052]]);
      loft(boot,leather,[[.036,.078,.153,0,.05],[.085,.076,.145,0,.046],[.112,.073,.116,0,.022],[.156,.069,.086],[.225,.075,.082]]);
      oval(boot,rubber,[0,.065,.142],[.075,.046,.069]);
      box(boot,cuff,[0,.122,.084],[.083,.022,.101],[.69,0,0]);
      for(let j=0;j<4;j++) bar(boot,soot,[-.047,.098+j*.017,.126-j*.013],[.047,.101+j*.017,.121-j*.013],.005);
      for(let j=-1;j<4;j++) box(boot,rubber,[0,.019,.045*j],[.128,.025,.024]);
      bar(boot,cuff,[0,.178,0],[0,.209,0],.083,.087);

      const kx=.148*s,kz=z+.028;
      loft(root,cargo,[
        [.184,.076,.08,x,z],[.227,.091,.092,x,z-.008],[.247,.079,.077,x,z+.003],
        [.276,.092,.087,x,z-.008],[.302,.083,.086,x,z],[.38,.092,.096,x*.93,z-.012],
        [.455,.08,.084,kx,kz-.02],[.495,.092,.089,kx,kz],[.543,.087,.085,kx,kz],
        [.587,.099,.098,kx,kz-.017],[.613,.096,.088,kx,kz-.008],[.73,.11,.119,.133*s,z*.59],
        [.872,.121,.133,.105*s,z*.22],[.941,.108,.122,.1*s,0]
      ]);
      for (const y of [.467,.561]) {
        bar(root,soot,[kx,y-.012,kz-.008],[kx,y+.012,kz-.008],.094,.096);
      }
      const pad=group(root,'Knee patch',[kx,.511,kz+.072]);
      pad.rotation.y=.085*s;
      loft(pad,rubber,[[-.093,.043,.018],[-.044,.076,.035],[.04,.076,.035],[.087,.052,.022]],10);
      loft(pad,canvas,[[-.068,.046,.013,0,.02],[-.04,.063,.021,0,.022],[.03,.062,.021,0,.022],[.063,.043,.013,0,.021]],10);
      for(let j=-1;j<=1;j++) box(pad,cuff,[0,.021*j,.043],[.082,.006,.005]);
      const pocket=group(root,'Thigh pocket',[.227*s,.737,.027+z*.44]);
      pocket.rotation.z=-s*.12;
      box(pocket,cuff,[0,0,0],[.067,.151,.146]);
      box(pocket,canvas,[.025*s,.045,0],[.035,.059,.151]);
      box(pocket,soot,[.035*s,.009,.009],[.019,.063,.03]);
      bar(pocket,brass,[.041*s,.028,.009],[.049*s,.028,.009],.008);
      if(s>0) box(pocket,amber,[.042,.059,.037],[.005,.014,.049]);
    }
    loft(root,cargo,[[.821,.143,.093],[.862,.203,.125,0,-.01],[.944,.207,.142,0,-.014],[1.046,.166,.118]]);
    loft(root,soot,[[.981,.196,.141],[1.046,.19,.136]]);
    box(root,steel,[0,1.012,.138],[.083,.054,.016]);
    box(root,rubber,[0,1.012,.147],[.061,.031,.012]);
    for(const s of [-1,1]) {
      const pouch=group(root,'Belt pouch',[s*.152,.971,.091]);
      pouch.rotation.y=s*.77;
      box(pouch,leather,[0,0,0],[.111,.127,.072]);
      box(pouch,glove,[0,.033,.026],[.115,.063,.045]);
      box(pouch,leather,[0,.001,.04],[.035,.065,.016]);
      bar(pouch,brass,[0,0,.044],[0,0,.052],.011);
      box(root,leather,[s*.105,1.003,-.117],[.11,.095,.073],[0,-s*.44,0]);
    }

    loft(torso,olive,[
      [1.029,.17,.121],[1.064,.187,.134],[1.086,.171,.12],[1.121,.18,.132,0,.009],
      [1.185,.176,.128,0,.009],[1.302,.21,.15,0,.019],[1.375,.234,.145,0,.027],
      [1.438,.247,.118,0,.031],[1.477,.199,.092,0,.04],[1.514,.088,.078,0,.045]
    ],18);
    // Stitched back panel, braces and utility apron.
    loft(torso,cuff,[[1.136,.186,.139,0,.009],[1.195,.191,.144,0,.01]]);
    box(torso,glove,[0,1.252,-.117],[.28,.308,.085],[.06,0,0]);
    box(torso,canvas,[0,1.264,-.161],[.254,.266,.055],[.06,0,0]);
    box(torso,cuff,[0,1.303,-.193],[.25,.134,.021],[.06,0,0]);
    box(torso,amber,[0,1.334,-.206],[.09,.018,.005]);
    box(torso,soot,[0,1.368,-.198],[.17,.009,.006]);
    box(torso,rubber,[0,1.247,.146],[.275,.194,.053],[.103,0,0]);
    box(torso,canvas,[0,1.247,.169],[.252,.173,.033],[.103,0,0]);
    for(const s of [-1,1]) {
      box(torso,soot,[s*.083,1.234,-.201],[.031,.221,.024]);
      box(torso,steel,[s*.083,1.233,-.212],[.042,.033,.012]);
      box(torso,soot,[s*.083,1.233,-.219],[.033,.018,.006]);
      const path=[[s*.096,1.175,.152],[s*.121,1.362,.162],[s*.149,1.435,.128],[s*.148,1.483,.077],[s*.142,1.482,-.014],[s*.097,1.417,-.101],[s*.088,1.373,-.136]];
      for(let i=1;i<path.length;i++) {
        const a=vec(path[i-1]),b=vec(path[i]),direction=b.clone().sub(a);
        const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.clone().normalize());
        box(torso,rubber,a.lerp(b,.5).toArray(),[.055,direction.length()+.017,.02],q);
      }
      box(torso,steel,[s*.12,1.355,.174],[.062,.044,.014],[0,0,-s*.15]);
      box(torso,rubber,[s*.12,1.355,.181],[.045,.025,.01],[0,0,-s*.15]);
    }
    for(let i=-1;i<=1;i++) {
      const x=i*.076;
      box(torso,leather,[x,1.222,.192],[.071,.11,.036]);
      box(torso,glove,[x,1.253,.206],[.072,.048,.021]);
      bar(torso,brass,[x,1.239,.215],[x,1.239,.22],.007);
    }
    box(torso,amber,[-.052,1.304,.193],[.089,.018,.004]);
    for(let i=0;i<3;i++) box(torso,soot,[-.064+i*.019,1.304,.196],[.008,.021,.003],[0,0,-.45]);

    // Head pivots at the neck. Knitted cap, tinted safety glasses and half-mask.
    loft(torso,tan,[[1.47,.085,.085,0,.041],[1.545,.081,.083,0,.047],[1.605,.076,.078,0,.047],[1.637,.07,.07,0,.059]]);
    loft(torso,cuff,[[1.479,.103,.101,0,.048],[1.512,.115,.109,0,.036],[1.535,.092,.098,0,.042],[1.556,.103,.102,0,.049]]);
    loft(head,skin,[
      [.006,.049,.048,0,.048],[.04,.081,.082,0,.02],[.092,.094,.1,0,.008],
      [.145,.096,.112,0,-.002],[.199,.089,.092,0,-.014],[.229,.063,.071,0,-.019]
    ]);
    // Close-cropped hair above the neck, under the rim of the cap.
    loft(head,0x382d27,[
      [.046,.057,.036,0,-.045],[.078,.083,.05,0,-.046],
      [.127,.096,.061,0,-.053],[.177,.1,.065,0,-.052]
    ]);
    for (const s of [-1,1]) {
      oval(head,tan,[.094*s,.104,-.001],[.016,.031,.023]);
      box(head,soot,[s*.092,.133,.008],[.014,.028,.181],[.045,.04*s,0]);
      box(head,glove,[s*.083,.079,.04],[.012,.013,.096],[.25,-s*.44,0]);
    }
    loft(head,soot,[
      [.165,.102,.119,0,-.01],[.212,.103,.119,0,-.016],[.249,.086,.093,0,-.027],
      [.267,.063,.063,0,-.039],[.27,.035,.038,0,-.044]
    ],18);
    loft(head,0x303235,[[.158,.103,.12,0,-.01],[.164,.111,.125,0,-.01],[.203,.109,.125,0,-.01],[.211,.105,.119,0,-.01]],22);
    for(let i=0;i<34;i++) {
      const t=2*Math.PI*i/34;
      const x=.11*Math.sin(t), z=.124*Math.cos(t)-.01;
      bar(head,rubber,[x,.166,z],[x*.985,.202,z],.0025,.0025,4);
    }
    box(head,leather,[-.043,.184,.104],[.039,.036,.009],[0,-.47,0]);
    box(head,amber,[-.046,.184,.109],[.022,.009,.005],[0,-.47,0]);
    box(head,rubber,[0,.134,.112],[.039,.022,.015]);
    for(const s of [-1,1]) {
      const rot=[-.09,s*.31,0];
      box(head,soot,[s*.05,.132,.096],[.098,.057,.032],rot);
      box(head,0x43545b,[s*.05,.132,.106],[.083,.042,.021],rot);
      box(head,0x93afbb,[s*.049,.144,.118],[.068,.004,.003],rot);
      box(head,0xb4dae7,[s*.022,.136,.128],[.006,.019,.002],[-.06,s*.31,-.42]);
    }
    loft(head,rubber,[
      [.006,.041,.045,0,.067],[.023,.074,.061,0,.075],[.066,.084,.063,0,.083],
      [.09,.055,.05,0,.085],[.121,.019,.026,0,.101]
    ],12);
    for(const s of [-1,1]) {
      const a=[s*.056,.054,.106],b=[s*.086,.054,.134],c=[s*.094,.054,.142];
      bar(head,cuff,a,b,.035,.035);
      bar(head,amber,b,c,.034,.033);
      bar(head,soot,c,[s*.1,.054,.148],.029,.029);
    }
    bar(head,canvas,[0,.062,.133],[0,.062,.151],.031,.029);
    for(let i=-1;i<=1;i++) box(head,soot,[0,.062+.012*i,.151],[.036,.005,.004]);

    // Loose short sleeves, forearms tapering into leather gloves.
    for(const s of [-1,1]) {
      const sh=[s*.218,1.406,.033], elbow=[s*.295,s>0?1.091:1.123,.059];
      const wrist=s>0?[.168,1.139,.278]:hand.position.toArray();
      const p=t=>vec(sh).lerp(vec(elbow),t).toArray();
      oval(torso,olive,sh,[.091,.077,.089]);
      bar(torso,olive,sh,p(.47),.091,.077,12);
      bar(torso,cuff,p(.44),p(.5),.081,.08,12);
      bar(torso,skin,p(.46),elbow,.067,.054);
      oval(torso,tan,elbow,[.057,.059,.058]);
      const f=t=>vec(elbow).lerp(vec(wrist),t).toArray();
      bar(torso,skin,elbow,f(.35),.052,.059);
      bar(torso,skin,f(.35),f(.88),.059,.04);
      bar(torso,glove,f(.81),wrist,.05,.044);
      oval(torso,glove,wrist,[.04,.04,.04]);
      bar(torso,soot,f(.85),f(.905),.052,.05);
      box(torso,canvas,[s*.312,1.373,.036],[.018,.076,.087],[0,0,.21*s]);
      box(torso,amber,[s*.322,1.38,.036],[.004,.013,.068],[0,0,.21*s]);
    }
    // The tablet and the supporting fingers share the same local coordinates.
    const tablet=group(torso,'Terminal',[0,1.213,.365]);
    tablet.rotation.x=1.02;
    box(tablet,soot,[0,0,0],[.292,.188,.024]);
    box(tablet,cuff,[0,0,.011],[.259,.16,.012]);
    box(tablet,rubber,[0,.003,.018],[.17,.094,.009]);
    box(tablet,seam,[-.023,0,.023],[.029,.033,.004]);
    for(let i=0;i<5;i++) box(tablet,steel,[.006+i*.007,0,.023],[.003,.033,.004]);
    for(const s of [-1,1]) for(const d of [-1,1]) {
      box(tablet,glove,[s*.135,d*.08,0],[.03,.034,.033]);
      bar(tablet,steel,[s*.135,d*.08,.016],[s*.135,d*.08,.019],.0035,.0035,6);
    }
    box(tablet,0x204752,[0,0,-.013],[.252,.153,.003],null,true);
    box(tablet,0x89e2e4,[0,.062,-.015],[.233,.007,.002],null,true);
    for(let i=0;i<8;i++){
      const len=.102-.009*(i*5%6);
      box(tablet,i===2?0xffbe66:0x9fd6db,[len*.5-.117,.043-.014*i,-.015],[len,.005,.002],null,true);
      const h=.025+.08*(.5+.5*Math.sin(i*1.6));
      box(tablet,0x6ab7b4,[.025+.012*i,-.062+h/2,-.015],[.008,h,.002],null,true);
    }
    oval(tablet,glove,[.151,-.061,.026],[.041,.056,.031]);
    for(let i=0;i<4;i++) {
      const y=-.086+i*.021;
      bar(tablet,glove,[.157,y,.031],[.082+.004*Math.abs(i-2),y+.009,.032],.012,.0095);
      bar(tablet,soot,[.1,y+.006,.032],[.082+.004*Math.abs(i-2),y+.009,.032],.011,.009);
    }
    bar(tablet,glove,[.165,-.062,.021],[.151,-.042,-.03],.019,.016);
    bar(tablet,glove,[.151,-.042,-.03],[.115,-.015,-.026],.016,.013);

    oval(hand,glove,[.042,.002,.048],[.061,.031,.049],[0,.49,0]);
    box(hand,leather,[.045,.024,.044],[.061,.019,.048],[0,.49,0]);
    bar(hand,glove,[.06,0,.025],[.094,-.033,.052],.017,.014);
    bar(hand,glove,[.066,.001,.064],[.12,.004,.109],.014,.012);
    bar(hand,soot,[.12,.004,.109],[.146,-.025,.15],.012,.01);
    for(let i=0;i<3;i++) {
      const x=.048-.019*i, z=.083+.008*i;
      bar(hand,glove,[x,0,z-.02],[x+.032,.001,z+.016],.013,.011);
      bar(hand,soot,[x+.032,.001,z+.016],[x+.045,-.024,z+.024],.011,.01);
    }

    // Bake static subgroups (boots, pockets, tablet) into their nearest moving parent.
    root.updateMatrixWorld(true);
    const rigid = new Set([root,torso,head,hand]);
    for(const [part,batches] of buckets) {
      if(rigid.has(part)) continue;
      const parent=part.parent;
      part.updateMatrix();
      batches.forEach((batch,i)=>{
        if(!batch) return;
        const target=geometry(parent,i), v=new T.Vector3();
        for(let n=0;n<batch.positions.length;n+=3) {
          v.fromArray(batch.positions,n).applyMatrix4(part.matrix);
          target.positions.push(v.x,v.y,v.z);
          target.colours.push(batch.colours[n],batch.colours[n+1],batch.colours[n+2]);
        }
      });
      parent.remove(part);
    }
    for(const part of rigid) {
      buckets.get(part).forEach((batch,i)=>{
        if(!batch) return;
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(batch.positions,3));
        geo.setAttribute('color',new T.Float32BufferAttribute(batch.colours,3));
        geo.computeVertexNormals();
        const mesh=new T.Mesh(geo,i?glow:fabric);
        mesh.castShadow=mesh.receiveShadow=!i;
        part.add(mesh);
      });
    }
    function animate(seconds=0) {
      const breath=Math.sin(seconds*1.78);
      torso.position.y=breath*.003;
      torso.rotation.y=.019*Math.sin(seconds*.79);
      head.rotation.set(.397+.022*breath,.078*Math.sin(seconds*1.13),-.04);
      // Brief taps, followed by a longer pause to read.
      const t=seconds%4.6;
      const tap=Math.exp(-((t-1.6)**2)/.011)+Math.exp(-((t-1.98)**2)/.011);
      hand.rotation.x=-.088+.087*tap;
      hand.rotation.y=.065*Math.sin(seconds*.83);
    }
    animate();
    return {root,animate};
  };
})();
