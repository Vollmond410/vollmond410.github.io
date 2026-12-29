// Ashes World. Плеер встраивается в пример, без загрузки игрового клиента.
(() => {
window.createCassetteView=function(canvas,state,onClick,refresh,point,api) {
    return prepareDeck(window.THREE, state, {canvas,onClick,refresh,point,api});
};

// На верстаке используем тот же корпус, кассету и приборы без второго WebGL-контекста.
window.vmDeckModel=async function(THREE) {
    return prepareDeck(THREE, {
        tape:{id:'mix',name:'Сборник Vollmond'}, side:'A', track:{sideIndex:1},
        seconds:0, progress:0, playing:false, battery:100
    });
};

function prepareDeck(THREE,state,viewOptions) {
    'use strict';
    const bench=!viewOptions;
    let {canvas,onClick,refresh,point,api={}}=viewOptions||{};
    const {atmosphere,clock,windSide,remember,seek,effect,paused,signal}=api;
    const packet=window.deckParts;
    const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
    const bytes=raw=>Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
    const read=bench?null:decodeLevels(bytes(packet.vu).buffer);
    function levels(st){
        if(!st.track || !st.playing || st.audio?.muted || st.audio?.seeking) return [0,0];
        return [0,1].map(c=>clamp(read(st.track.id,st.seconds,st.volume,c)/(.19*vuHeadroom),0,1));
    }
    const prints=new Map();
    const lettering=Promise.all(Object.entries(bench?{}:packet.labels).map(async ([name,url])=>{
        const img=new Image();
        img.src=url;
        try{await img.decode(); prints.set(name,img);} catch {}
    }));

    async function unpackDeck() {
        const loader=new THREE.TextureLoader();
        const [map,normalMap,roughnessMap]=await Promise.all(
            ['albedo','normal','rough'].map(async name=>{
                const tex=await loader.loadAsync(packet[name]);
                tex.flipY=false;
                tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
                tex.anisotropy=4;
                return tex;
            })
        );
        map.colorSpace=THREE.SRGBColorSpace;
        const stock=new THREE.MeshStandardMaterial({map,normalMap,roughnessMap,
            metalness:0,normalScale:new THREE.Vector2(2,2),aoMap:roughnessMap,side:THREE.DoubleSide});
        function visit(node){
            let object;
            if(node.data) {
                const [xyz,norm,uv,index]=node.data.map(bytes);
                const geo=new THREE.BufferGeometry();
                geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(xyz.buffer),3));
                geo.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(norm.buffer),3));
                geo.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(uv.buffer),2));
                geo.setIndex(new THREE.BufferAttribute(new Uint16Array(index.buffer),1));
                object=new THREE.Mesh(geo,stock.clone());
                object.name=node.part;
            }else{
                object=new THREE.Group();
                node.children.forEach(child=>object.add(visit(child)));
            }
            if(node.translation)object.position.fromArray(node.translation);
            if(node.rotation)object.quaternion.fromArray(node.rotation);
            if(node.scale)object.scale.fromArray(node.scale);
            return object;
        }
        const sceneRoot=new THREE.Group();
        sceneRoot.add(visit(packet.tree));
        return sceneRoot;
    }

    function release(root){
        const resources=new Set(finishCache.values());
        root.traverse(obj=>{
            if(obj.geometry)resources.add(obj.geometry);
            if(!obj.material)return;
            for(const material of [obj.material].flat()){
                resources.add(material);
                for(const v of Object.values(material))if(v?.isTexture)resources.add(v);
                for(const v of Object.values(material.uniforms||{}))if(v.value?.isTexture)resources.add(v.value);
                if(material.userData.patina)resources.add(material.userData.patina);
            }
        });
        for(const resource of resources)resource?.dispose?.();
        finishCache.clear();
        root.clear();
    }

    // finishes
    // Generate a small set of tileable material maps once per player UI. Three r128
    // samples bump height from red, roughness from green and metalness from blue.
    // Keeping these independent from print colour avoids embossed letters on paper.
    function finishRandom(seed) {
        return () => (seed = seed * 16807 % 2147483647) / 2147483647;
    }

    function finishTexture(canvas, colour = false) {
        const map = new THREE.CanvasTexture(canvas);
        if (colour) map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 4;
        return map;
    }

    // Periodic value noise. Each octave wraps on both axes, including across UV seams.
    function finishNoise(random, width, height, nx, ny) {
        const grid = Float32Array.from({length: nx * ny}, () => random() - 0.5);
        return (x, y) => {
            const u = x * nx / width, v = y * ny / height;
            const i = Math.floor(u), j = Math.floor(v);
            const a = i + 1 === nx ? 0 : i + 1;
            const b = j + 1 === ny ? 0 : (j + 1) * nx;
            const p = j * nx;
            const dx = u - i, dy = v - j;
            return (grid[p+i] * (1-dx) + grid[p+a] * dx) * (1-dy)
                + (grid[b+i] * (1-dx) + grid[b+a] * dx) * dy;
        };
    }

    function finishSheet(family) {
        const milled = family === 'metal', paper = family === 'paper';
        const width = milled ? 256 : 512, height = paper ? 128 : width;
        const random = finishRandom(milled ? 439 : paper ? 869 : 7293);
        const field = (x, y) => finishNoise(random, width, height, x, y);
        const patches = field(9, paper ? 3 : 9), speckle = field(36, paper ? 10 : 36);
        const grain = field(milled ? 9 : 147, milled ? height : paper ? 82 : 176);
        const base = document.createElement('canvas'), surface = document.createElement('canvas');
        base.width = surface.width = width;
        base.height = surface.height = height;
        const c = base.getContext('2d'), s = surface.getContext('2d');
        const pigment = c.createImageData(width, height), relief = s.createImageData(width, height);
        const rgb = pigment.data, data = relief.data;
        for (let y = 0, i = 0; y < height; y++) {
            for (let x = 0; x < width; x++, i += 4) {
                const fleck = random() - 0.5, tooth = grain(x, y), bloom = patches(x, y);
                const pit = Math.max(0, speckle(x, y) + 0.45 * tooth + 0.25 * fleck - 0.25);
                const tarnish = milled ? Math.max(0, -bloom + pit - 0.25) : 0;
                const tone = 239 + 22 * bloom + tooth * 43 + fleck * 24 - pit * 117;
                rgb[i] = tone - tarnish * 40;
                rgb[i+1] = tone - tarnish * 96;
                rgb[i+2] = tone - tarnish * 135;
                rgb[i+3] = 255;
                data[i] = 140 + tooth * 94 + fleck * 45 - pit * 150;
                data[i+1] = 212 + bloom * 89 - tooth * 52 + pit * 120;
                data[i+2] = 255 - tarnish * 210 - pit * 142;
                data[i+3] = 255;
            }
        }
        c.putImageData(pigment, 0, 0);
        s.putImageData(relief, 0, 0);
        const colour = finishTexture(base, true), packed = finishTexture(surface);
        for (const map of [colour, packed]) map.wrapS = map.wrapT = THREE.RepeatWrapping;
        return {colour, packed};
    }

    const finishCache = new Map();
    function deckFinish(material, kind) {
        const metal = kind === 'brass' || kind === 'steel';
        const family = metal ? 'metal' : kind === 'paper' ? 'paper' : 'moulded';
        if (!finishCache.has(family)) finishCache.set(family, finishSheet(family));
        const {colour, packed} = finishCache.get(family);
        if (!material.map) material.map = colour;
        material.bumpMap = material.roughnessMap = packed;
        if (metal) material.metalnessMap = packed;
        material.bumpScale = {steel:0.00072, brass:0.00046, rubber:0.00092,
            plastic:0.0011, paper:0.00083, paint:0.0014}[kind];
        return material;
    }

    function brushedSteel() {
        return deckFinish(new THREE.MeshStandardMaterial({
            color: 0x0d0c0a, roughness: 0.62, metalness: 0.44
        }), 'steel');
    }

    // Detail layer over the existing GLB paint and normal maps. The two parts
    // share one projection captured with the door closed. It stays put as it opens.
    function dressHousing(model, door) {
        const canvas = document.createElement('canvas');
        canvas.width = 1536;
        canvas.height = 896;
        const c = canvas.getContext('2d');
        c.fillStyle = '#808080';
        c.fillRect(0,0,canvas.width,canvas.height);
        c.setTransform(500,0,0,500,768,448);
        const random = finishRandom(58403);
        const shadow = (path, depth) => {
            c.fillStyle = '#36190c55';
            c.fill(path);
            for (const [width, color] of [[depth,'#35180825'], [depth/2,'#24100541'], [0.006,'#190d0759']]) {
                c.lineWidth = width;
                c.strokeStyle = color;
                c.stroke(path);
            }
        };
        for (const [x,y,w,h,r] of [[-0.748,-0.332,0.63,0.61,0.029],[-0.22,0.493,1.31,0.442,0.055],
            [1.192,0.52,0.16,0.295,0.01],[0.575,0.288,0.193,0.138,0.019],[0.13,-0.48,1.085,0.521,0.065]]) {
            const path = new Path2D();
            path.roundRect(x, y, w, h, r);
            shadow(path,0.043);
        }
        for (const z of [-0.021, 0.498]) {
            const path = new Path2D();
            path.arc(-1.065,z,0.157,0,2*Math.PI);
            shadow(path,0.065);
        }
        for (const x of [-0.052,1.397]) {
            for (const y of [-0.66,0.22]) {
                const stain = c.createRadialGradient(x, y, 0.024, x, y, 0.092);
                stain.addColorStop(0,'#2d12045a');
                stain.addColorStop(1,'#752d0600');
                c.fillStyle = stain;
                c.fillRect(x-0.096,y-0.096,0.192,0.192);
            }
        }
        c.resetTransform();
        printGrain(c, canvas.width, canvas.height, 0.39, 93);
        for (let i = 0; i < 1450; i++) {
            const x = random() * canvas.width, y = random() * canvas.height;
            const length = 2 + random() ** 7 * 74;
            const dy = (random()-0.45) * length;
            c.strokeStyle = i % 2 ? '#f5ead1' : '#261003';
            c.globalAlpha = 0.11 + 0.6 * random() ** 2;
            c.lineWidth = 0.4 + random() * 1.4;
            c.beginPath();
            c.moveTo(x, y);
            c.quadraticCurveTo(x + length * 0.6, y + dy * 0.43, x + length, y + dy);
            c.stroke();
        }

        const texture = finishTexture(canvas);
        for (const mesh of [model.getObjectByName('case'), door]) {
            const {position, normal} = mesh.geometry.attributes;
            const uv = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
            const point = new THREE.Vector3(), axis = new THREE.Vector3();
            for (let i = 0; i < position.count; i++) {
                point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
                axis.fromBufferAttribute(normal, i).transformDirection(mesh.matrixWorld);
                // Fade out on vertical facets and inside the cassette well.
                const weight = Math.max(0, axis.y) * clamp(1 + point.y * 12, 0, 1);
                uv.setXYZ(i, 0.5 + 500 * point.x / canvas.width, 0.5 - 500 * point.z / canvas.height, weight);
            }
            mesh.geometry.setAttribute('wearUV', uv);
            mesh.material.userData.patina=texture;
            mesh.material.onBeforeCompile = shader => {
                shader.uniforms.patina = {value: texture};
                shader.vertexShader = 'attribute vec3 wearUV; varying vec3 vWear;\n' +
                    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWear = wearUV;');
                shader.fragmentShader = 'uniform sampler2D patina; varying vec3 vWear;\n' +
                    shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
                        #include <roughnessmap_fragment>
                        vec3 wear = (texture2D(patina, vWear.xy).rgb - 0.502) * vWear.z;
                        diffuseColor.rgb *= 1. + 1.5 * wear;
                        roughnessFactor = clamp(roughnessFactor - wear.g * .48 + vWear.z * .065, .18, 1.);
                    `);
            };
        }
    }

    // Reuse a single tile of pulp, fibre and flecks instead of redrawing thousands
    // of individual scratches every time a cassette is inserted.
    let stockGrain;
    function printGrain(ctx, width, height, opacity, offset) {
        if (!stockGrain) {
            stockGrain = document.createElement('canvas');
            stockGrain.width = stockGrain.height = 384;
            const c = stockGrain.getContext('2d');
            const random = finishRandom(1985);
            const pixels = c.createImageData(384, 384);
            for (let i = 0; i < pixels.data.length; i += 4) {
                const v = (random() + random()) * 128;
                pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
                pixels.data[i + 3] = 255;
            }
            c.putImageData(pixels, 0, 0);
            for (let i = 0; i < 1550; i++) {
                const x = random() * 384, y = random() * 384;
                c.strokeStyle = i % 2 ? '#fefcf495' : '#1f130d99';
                c.lineWidth = random() * 2;
                c.beginPath();
                c.moveTo(x, y);
                c.lineTo(x + 11 * random() - 3, y + 9 * random() - 4.5);
                c.stroke();
            }
        }
        ctx.save();
        ctx.fillStyle = ctx.createPattern(stockGrain, 'repeat');
        ctx.translate(-offset, -offset);
        ctx.globalCompositeOperation = 'overlay';
        for (const scale of [1, 3.75, 18]) {
            ctx.save();
            ctx.scale(scale, scale);
            ctx.globalAlpha = opacity / Math.sqrt(scale);
            ctx.fillRect(0, 0, (width + offset) / scale, (height + offset) / scale);
            ctx.restore();
        }
        ctx.restore();
    }

    // labels
    // The edition belongs to a physical item, so it stays the same on both sides.
    function tapeEdition(tape) {
        return ({cassette3:'broken',cassette6:'home',cassette22:'clear'})[tape.id] || 'factory';
    }

    function thumbprint(ctx, x, y, angle, random) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        for (let i = 0; i < 18; i++) {
            ctx.beginPath();
            const r = 13 + 5.2 * i;
            ctx.ellipse(3 * Math.sin(i / 3), 0, r * 0.79, r, 0, -1.5 + random(), 3.9 - random());
            ctx.strokeStyle = i % 3 ? '#39271819' : '#fffad914';
            ctx.lineWidth = 3;
            ctx.stroke();
        }
        ctx.restore();
    }

    function labelEdge(random, wear) {
        const edge = new Path2D();
        edge.moveTo(15, 7);
        for (const upper of [true, false]) {
            const nick = 210 + random() * 960;
            for (let i = 0; i <= 1360; i += 5) {
                const x = upper ? 20 + i : 1380 - i;
                const chip = wear ? Math.max(0, 1 - Math.abs(nick - x) / 38) * (12 + random() * 14) : 0;
                const depth = 5 + chip + random() * (wear ? 7 : 2);
                edge.lineTo(x, upper ? depth : 300 - depth);
            }
            if (upper) {
                edge.lineTo(1394, wear ? 32 : 14);
                for (let y = 33; y < 282; y += 6) edge.lineTo(1394 - random() * 5, y);
            }
        }
        edge.lineTo(6, wear ? 254 : 285);
        for (let y = 248; y > 15; y -= 6) edge.lineTo(5 + random() * 5, y);
        edge.closePath();
        return edge;
    }

    function adhesive(c, x, y, angle, w, h, random) {
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        const patch = new Path2D();
        for (const sign of [-1, 1]) {
            for (let i = 0; i <= 22; i++) {
                patch.lineTo(sign * (w / 2 - random() * 9), sign * h * (0.5 - i / 22));
            }
        }
        patch.closePath();
        const glue = c.createLinearGradient(0, -h / 2, 0, h / 2);
        for (const [t, ink] of [[0,'#ffecb7cb'],[0.06,'#d7ad6a72'],[0.4,'#c69a637d'],
            [0.83,'#d2ad699e'],[0.94,'#fce5a592'],[1,'#6747229d']]) glue.addColorStop(t, ink);
        c.fillStyle = glue;
        c.fill(patch);
        c.clip(patch);
        for (let i = 0; i < 28; i++) {
            const px = (random() - 0.5) * w, py = (random() - 0.5) * h;
            c.fillStyle = i % 2 ? '#ffefd758' : '#533d201f';
            c.fillRect(px, py, w * random(), 1);
            c.beginPath();
            c.ellipse(px, py, random() * 7, random() * 3, 0, 0, Math.PI * 2);
            c.fill();
        }
        const crease = new Path2D('M-54 -70 L-16 -23 L-5 11 L43 62 M-16 -23L42 -19L102 -22');
        c.strokeStyle = '#7951286e';
        c.lineWidth = 3;
        c.stroke(crease);
        c.translate(-2, 2);
        c.strokeStyle = '#fff6db99';
        c.stroke(crease);
        c.restore();
    }

    // Render once per side when a tape is loaded. The printed stock and wear
    // belong to the cassette, independent of the current UI theme.
    function drawTapeLabel(canvas, track, side) {
        const stock = [
            // Graphic, ink, accent and stripe in cassette order. Index 0 is the lab recording.
            ['atom',  '#143633', '#33766e', '#e3b844'],
            ['race',  '#252732', '#b33425', '#ec9d28'],
            ['road',  '#2d3842', '#c85328', '#eab652'],
            ['road',  '#2a2e47', '#70628b', '#d0716d'],
            ['race',  '#152f40', '#04778a', '#cf4420'],
            ['sun',   '#432c30', '#bb7c22', '#deb757'],
            ['sun',   '#382637', '#ac3d44', '#e98771'],
            ['atom',  '#152533', '#087879', '#55b6a7'],
            ['sun',   '#282637', '#675081', '#986e96'],
            ['road',  '#183037', '#42787c', '#ea9341'],
            ['bolt',  '#2b2626', '#cc4328', '#eda224'],
            ['bolt',  '#362539', '#924346', '#dd9244'],
            ['arch',  '#41211c', '#973931', '#d9a944'],
            ['arch',  '#22342d', '#47624a', '#b29349'],
            ['arch',  '#373235', '#7b2733', '#c47953'],
            ['arch',  '#30243e', '#62466d', '#cf9d5a'],
            ['arch',  '#343021', '#a46330', '#dab655'],
            ['arch',  '#213234', '#276364', '#c99f52'],
            ['arch',  '#342226', '#8e3924', '#d58135'],
            ['arch',  '#202b38', '#4d617a', '#c29556'],
            ['arch',  '#361e2e', '#893358', '#cb8d50'],
            ['bolt',  '#1e2931', '#425f75', '#ac3d27'],
            ['bolt',  '#241f23', '#bf232d', '#e7bf29']
        ];
        const number = Number(/^cassette(\d+)$/.exec(track.id)?.[1]) || 0;
        const [art, ink, accent, stripe] = stock[number] || stock[0];
        const edition = tapeEdition(track);
        const paper = {factory:'#efe7cf',home:'#f7ebd2',aged:'#debd81',broken:'#dfd1a6',
            clear:'#f8eaca'}[edition];
        const ctx = canvas.getContext('2d');
        const rect = (color, x, y, w, h) => {
            ctx.fillStyle = color;
            ctx.fillRect(x, y, w, h);
        };
        const disk = (color, x, y, r) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        };
        ctx.save();
        ctx.setTransform(canvas.width / 1400, 0, 0, canvas.height / 300, 0, 0);
        ctx.clearRect(0, 0, 1400, 300);
        const random = finishRandom(103 + number * 53 + (side === 'B' ? 257 : 0));
        const wear = edition === 'aged' || edition === 'broken';
        const edge = labelEdge(random, wear);
        ctx.fillStyle = '#100a06b2';
        ctx.translate(4, 6);
        ctx.fill(edge);
        ctx.translate(-4, -6);
        ctx.clip(edge);
        rect(paper, 0, 0, 1400, 300);
        rect(ink, 0, 0, 183, 300);
        rect(accent, 0, 202, 183, 98);
        rect(ink, 183, 0, 1217, 17);
        rect(accent, 183, 244, 1217, 31);
        rect(stripe, 183, 275, 1217, 25);
        if (edition === 'home') {
            rect(paper, 183, 0, 1217, 300);
            for (let y = 44; y <= 300; y += 55) rect('#7c94a280', 183, y, 1217, 4);
            rect('#c06350', 229, 0, 5, 300);
        } else if (edition === 'aged') {
            const fade = ctx.createLinearGradient(0, 0, 0, 300);
            fade.addColorStop(0, '#5e340aa8');
            fade.addColorStop(0.35, '#ffd88800');
            fade.addColorStop(0.7, '#c0883500');
            fade.addColorStop(1, '#70431898');
            rect(fade, 183, 0, 1217, 300);
            rect(ink, 183, 214, 1217, 6);
        } else if (edition === 'clear') {
            rect(accent, 183, 208, 1217, 36);
            rect(ink, 183, 244, 1217, 11);
            rect(stripe, 183, 255, 1217, 45);
            for (let x = 209; x <= 1075; x += 29) rect(ink, x, 255, 6, x % 5 ? 13 : 29);
        }
        ctx.textAlign = 'center';
        ctx.fillStyle = paper;
        ctx.font = '900 184px Arial, sans-serif';
        ctx.fillText(side, 91, 166);
        ctx.font = 'bold 84px monospace';
        ctx.fillText(String(number).padStart(2, '0'), wear ? 105 : 91, 277);

        // A circular screen print on the right, with a different mark for each series.
        ctx.save();
        ctx.translate(1268, 151);
        ctx.scale(0.79, 1); // Match the physical label's wider aspect ratio.
        disk(paper, 0, 0, 119);
        disk(ink, 0, 0, 106);
        ctx.clip();
        if (art === 'race') {
            ctx.rotate(-0.25);
            for (let x = -3; x < 3; x++) {
                for (let y = -3; y < 3; y++) {
                    if ((x + y) % 2 === 0) rect(y < 0 ? paper : accent, x * 42, y * 42, 42, 42);
                }
            }
        } else if (art === 'arch') {
            disk(stripe, 0, 0, 79);
            disk(accent, 0, 0, 68);
            rect(paper, -10, -95, 20, 190);
            rect(paper, -90, -35, 180, 20);
        } else if (art === 'atom') {
            ctx.strokeStyle = paper;
            ctx.lineWidth = 8;
            for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.ellipse(0, 0, 86, 27, i * Math.PI / 3, 0, 2 * Math.PI);
                ctx.stroke();
            }
            disk(stripe, 0, 0, 18);
        } else if (art === 'bolt') {
            disk(accent, 0, 0, 81);
            ctx.fillStyle = stripe;
            ctx.fill(new Path2D('M 8 -106 H 64 L 11 -18 H 64 L -43 104 L -8 16 H -63 Z'));
        } else {
            disk(stripe, 0, -13, 74);
            for (let y = -37; y <= 63; y += 20) rect(ink, -79, y, 158, 7);
            if (art === 'road') {
                rect(accent, -110, 9, 220, 100);
                ctx.fillStyle = ink;
                ctx.fill(new Path2D('M 0 7 L 75 105 H -75 Z'));
                rect(paper, -3, 34, 6, 14);
                rect(paper, -5, 65, 10, 30);
            }
        }
        ctx.restore();

        const title = track.name.replace(/^Кассета\s+/i, '');
        ctx.save();
        const handwritten = ['home', 'broken', 'clear'].includes(edition);
        ctx.translate(664, edition === 'home' ? 145 : 119);
        if (handwritten) ctx.rotate((side === 'B' ? 1 : -1) * (edition === 'home' ? 0.061 : 0.022));
        ctx.font = handwritten ? 'italic 146px Terminus, sans-serif'
            : edition === 'aged' ? 'bold 119px Georgia, serif'
            : 'bold italic 120px Arial, sans-serif';
        const text = ctx.measureText(title);
        ctx.fillStyle = handwritten ? '#172438' : ink;
        if(handwritten && prints.has(title)) ctx.drawImage(prints.get(title),-440,-119);
        else ctx.fillText(title, 0, (text.actualBoundingBoxAscent - text.actualBoundingBoxDescent) / 2, 841);
        ctx.restore();

        // Discolouration follows the exposed paper edges. Keep the centre readable.
        const wash = ctx.createLinearGradient(0, 0, 0, 300);
        for (const [t, shade] of [[0,'#63371698'],[0.10,'#8e531326'],[0.39,'#ffeeb014'],
            [0.7,'#efca8115'],[0.96,'#67411d52'],[1,'#29180673']]) wash.addColorStop(t, shade);
        rect(wash, 0, 0, 1400, 300);
        for (let i = 0; i < (wear ? 12 : 4); i++) {
            ctx.save();
            ctx.translate(random() * 1400, random() * 300);
            ctx.rotate(random() * 3);
            const crease = ctx.createLinearGradient(-14, 0, 14, 0);
            for (const [t, shade] of [[0,'#93551600'],[0.45,'#85522849'],[0.55,'#fffada99'],[1,'#fffada00']]) {
                crease.addColorStop(t, shade);
            }
            ctx.fillStyle = crease;
            ctx.beginPath();
            ctx.ellipse(0, 0, 14, 25 + random() * 105, 0, 0, 2 * Math.PI);
            ctx.fill();
            ctx.restore();
        }
        if (edition === 'home') {
            adhesive(ctx, 178, 42, -0.41, 186, 84, random);
            adhesive(ctx, 1222, 243, 0.71, 179, 78, random);
        }
        if (wear || edition === 'home') thumbprint(ctx, 1128, 201, 0.55, random);
        printGrain(ctx, 1400, 300, wear ? 0.55 : 0.43, number * 9);
        for (let i = 0; i < (wear ? 1300 : 470); i++) {
            ctx.globalAlpha = random() * (wear ? 0.52 : 0.39);
            rect(i % 3 ? '#f5e1b5' : '#634222', random() * 1400, random() * 300,
                i % 32 ? 1 + random() * 5 : random() * 108, 1 + random() * 4);
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = wear ? '#f6d69d9c' : '#fffad6a1';
        ctx.lineWidth = wear ? 12 : 5;
        ctx.stroke(edge);
        if (wear) {
            ctx.fillStyle = '#53381683';
            ctx.fill(new Path2D('M6 247L54 235L44 300H6Z'));
            const curl = ctx.createLinearGradient(12, 247, 56, 292);
            curl.addColorStop(0, '#a7763f');
            curl.addColorStop(0.38, '#fff3cd');
            curl.addColorStop(1, '#ad8d58');
            ctx.fillStyle = curl;
            ctx.fill(new Path2D('M6 247L54 243L44 296Z'));
            for (let i = 0; i < 11; i++) {
                const x = random() * 1400, y = i % 2 ? 300 : 0;
                const stain = ctx.createRadialGradient(x, y, 1, x, y, 31 + random() * 101);
                stain.addColorStop(0, '#61391265');
                stain.addColorStop(1, '#62331100');
                rect(stain, x - 140, 0, 280, 300);
            }
        }
        ctx.restore();
        return accent;
    }

    // The strip below the artwork holds the 90 pixels from the parting line to
    // the outer lip plus a gutter to keep the smaller mip levels from bleeding.
    const shellSeamRow = 1056;

    // Project one reusable texture onto both moulded halves (1000 pixels per scene unit).
    // The original GLB's UV islands include a preprinted red label and a solid window.
    function makeShellFinish(tape3d, shell, back) {
        const canvas = document.createElement('canvas');
        canvas.width = 1500;
        canvas.height = shellSeamRow + 16;
        const ctx = canvas.getContext('2d');
        const map = finishTexture(canvas, true);
        const {position, normal, uv} = shell.geometry.attributes;
        const v = new THREE.Vector3();
        tape3d.updateMatrixWorld(true);
        for (let i = 0; i < position.count; i++) {
            v.fromBufferAttribute(position, i).applyMatrix4(shell.matrix);
            // The GLB splits the steep walls off from the printed faces. Their
            // depth would collapse into a single texel under a planar projection.
            if (Math.abs(normal.getZ(i)) < 0.25) {
                uv.setXY(i, 0.5 + (v.x + v.z) / 2.5, 1 - (shellSeamRow - v.y * 1000) / canvas.height);
            } else {
                uv.setXY(i, 0.5 + v.x / 1.5, 1 - (472 + v.z * 1000) / canvas.height);
            }
        }
        uv.needsUpdate = true;
        const material = new THREE.MeshStandardMaterial({map, alphaTest: 0.05, roughness: 0.69});
        deckFinish(material, 'plastic');
        const bump = material.bumpScale;
        shell.material = back.material = material;
        shell.renderOrder = back.renderOrder = 1;
        let lastId;
        return function update(tape, tint) {
            if (lastId === tape.id) return;
            lastId = tape.id;
            const type = tapeEdition(tape);
            const clear = type === 'clear';
            material.transparent = clear;
            material.depthWrite = !clear;
            material.opacity = clear ? 0.31 : 1;
            material.bumpScale = clear ? bump * 0.33 : bump;
            material.roughness = clear ? 0.24 : type === 'factory' ? 0.44 : 0.72;
            material.metalness = tape.id === 'cassette1' ? 0.38 : tape.id === 'cassette5' ? 0.29 : 0.04;
            material.needsUpdate = true;
            paintShell(ctx, tape.id, type, tint);
            map.needsUpdate = true;
        };
    }

    function paintShell(c, id, type, tint) {
        const serial = Number(id.replace(/^cassette/, '')) || 23;
        const random = finishRandom(serial);
        const base = {factory:'#1e2324',home:'#393b3d',aged:'#45382a',broken:'#242a2d',clear:'#587172'};
        const special = {cassette1:'#494949',cassette5:'#966322',cassette7:'#103036',
            cassette8:'#392e40',cassette9:'#427373',cassette17:'#5b7266',cassette22:'#716463'};
        const color = special[id] || base[type];
        const light = type === 'aged' ? '#b89663' : '#cbbd9a';
        const dark = '#151516';
        const rect = (fill, x, y, w, h) => {
            c.fillStyle = fill;
            c.fillRect(x, y, w, h);
        };
        const stroke = (path, ink, width) => {
            c.strokeStyle = ink;
            c.lineWidth = width;
            c.stroke(path);
        };
        c.save();
        rect(color, 0, 0, 1500, 944);
        c.fillStyle = '#0c0b0b80';
        c.beginPath();
        c.roundRect(42, 43, 1416, 858, 16);
        c.fill();
        c.fillStyle = color;
        c.beginPath();
        c.roundRect(44, 49, 1412, 844, 15);
        c.fill();
        const bay = new Path2D();
        bay.roundRect(245, 169, 1010, 187, 18);
        c.fillStyle = '#09080764';
        c.fill(bay);
        stroke(bay, '#0f0b0aa6', 8);
        stroke(bay, '#fde4ae55', 2);
        for (let y = 81; y < 150; y += 14) {
            rect('#0c08097d', 142, y, 1216, 5);
            rect('#fff9dc28', 142, y + 5, 1216, 3);
        }
        // Panel graphics surround the head opening and do not cover the rollers.
        if (type !== 'clear') {
            rect(tint, 48, 351, 1404, 242);
            rect(light, 48, 371, 1404, 202);
            rect(tint, 48, 396, 1404, 152);
            if (type === 'home') rect('#aeab90', 48, 361, 1404, 222);
            if (type === 'broken') {
                for (let i = 0; i < 3; i++) {
                    rect(dark, 48, 443 + i * 27, 1404, 14);
                }
            }
        } else {
            for (const x of [474,1026]) {
                for (const radius of [238, 250]) {
                    const ring = new Path2D();
                    ring.arc(x, 472, radius, 0, 2 * Math.PI);
                    stroke(ring, light, 6);
                }
            }
            rect(tint, 116, 337, 1268, 24);
            rect(tint, 116, 586, 1268, 21);
        }
        // Surface printing on the two wings. Old shells have a faded registration line.
        const mark = type === 'home' ? '#3d3935' : '#f2e7cb';
        const serialText = String(serial).padStart(2, '0');
        const cassetteClass = id === 'cassette1' ? 'IV' : type === 'clear' ? 'II' : 'I';
        c.save();
        c.globalAlpha = type === 'aged' ? 0.65 : 0.85;
        c.fillStyle = mark;
        const wing = type === 'clear' ? 140 : 206;
        c.textAlign = 'center';
        c.font = 'bold 34px Arial';
        c.fillText('TYPE ' + cassetteClass, wing, 468);
        c.fillText('NR', 1500 - wing, 468);
        c.font = 'bold 21px monospace';
        c.fillText(cassetteClass === 'I' ? 'NORMAL BIAS' : 'HIGH BIAS', wing, 507);
        c.fillText('4.76 cm/s', 1500 - wing, 507);
        for (const x of [wing, 1500 - wing]) rect(mark, x - 79, 476, 158, 3);
        c.restore();
        const recess = new Path2D();
        recess.roundRect(359, 358, 782, 228, 114);
        c.fillStyle = dark;
        c.fill(recess);
        const rim = c.createLinearGradient(0, 357, 0, 586);
        rim.addColorStop(0, '#070605');
        rim.addColorStop(0.5, '#352f2a');
        rim.addColorStop(1, '#ac976d');
        stroke(recess, rim, 10);
        stroke(recess, '#120f0a', 3);
        // Mould marks and the screened batch code remain under wear.
        c.fillStyle = '#1a1814b5';
        c.beginPath();
        c.roundRect(434, 628, 632, 72, 10);
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = '#eee9d747';
        c.stroke();
        c.fillStyle = light;
        c.textAlign = 'center';
        c.font = 'bold 32px Arial';
        c.fillText('STEREO', 590, 675);
        c.font = 'bold 26px monospace';
        c.fillText('AW ' + serialText + ' – ' + (125 + serial * 16), 896, 673);
        for (let i = 0; i < 9; i++) rect(light, 692 + i * 11, 647, i % 3 ? 5 : 8, 34);
        for (const x of [226, 1274]) {
            for (let i = 0; i < 6; i++) rect(light, x - 65, 640 + 9 * i, 130, 4);
        }
        // Recessed fasteners and ribbing in the plastic, visible on ejection.
        for (const x of [94, 1406]) {
            for (const y of [100, 844]) {
                const hole = c.createRadialGradient(x - 5, y - 6, 0, x, y, 31);
                for (const [t, ink] of [[0,'#908d7e'],[0.59,'#534f45'],[0.68,'#10100f'],[0.86,'#10100f'],[1,color]]) {
                    hole.addColorStop(t, ink);
                }
                rect(hole, x - 31, y - 31, 62, 62);
                c.save();
                c.translate(x, y);
                c.rotate((x + y) * 0.1);
                rect(dark, -15, -3, 30, 6);
                rect(dark, -3, -15, 6, 30);
                c.restore();
            }
        }
        if (type === 'aged' || type === 'broken') {
            for (let i = 0; i < 30; i++) {
                const x = random() * 1500, y = random() * 944;
                const dirt = c.createRadialGradient(x,y,0,x,y,40 + random() * 135);
                dirt.addColorStop(0, '#3519077d');
                dirt.addColorStop(1, '#381d0a00');
                rect(dirt, x - 180, y - 180, 360, 360);
            }
        }
        if (type === 'broken') {
            const damage = [1409, 144, 1309, 316, 1264, 321, 1189, 400, 1218, 432, 1172, 523, 1196, 567, 1111, 738];
            const split = new Path2D();
            split.moveTo(damage[0], damage[1]);
            for (let i = 2; i < damage.length; i += 2) {
                for (let j = 1; j <= 9; j++) {
                    const x = damage[i-2] + (damage[i] - damage[i-2]) * j / 9;
                    const y = damage[i-1] + (damage[i+1] - damage[i-1]) * j / 9;
                    split.lineTo(x + random() * 7, y + random() * 6);
                }
            }
            c.lineJoin = 'bevel';
            stroke(split, '#f3e7d481', 8);
            stroke(split, '#0f0b0a', 4);
            stroke(new Path2D('M1189 400L1184 361L1129 324L1162 298M1196 567L1224 570L1294 647L1358 781M1309 316L1398 329L1414 305'), '#1a1016b6', 2);
            adhesive(c, 1217, 573, 0.54, 199, 98, random);
        } else if (type === 'home') {
            adhesive(c, 236, 219, -0.51, 206, 87, random);
            adhesive(c, 1264, 219, 0.52, 200, 92, random);
        }
        // Ambient occlusion at the casing seam and the rim of the recessed panel.
        const edge = c.createLinearGradient(0, 0, 0, 944);
        for (const [stop, ink] of [[0,'#00000080'],[0.027,'#fffada22'],[0.05,'#00000075'],
            [0.09,'#00000000'],[0.86,'#00000000'],[0.95,'#00000070'],[0.96,'#fffada23'],[1,'#00000085']]) {
            edge.addColorStop(stop, ink);
        }
        rect(edge, 0, 0, 1500, 944);
        const old = type === 'aged' || type === 'broken';
        printGrain(c, 1500, 944, old ? 0.42 : 0.31, serial * 11);
        thumbprint(c, 192 + random() * 85, 461 + random() * 105, -0.74, random);
        if (old) thumbprint(c, 1162 + random() * 96, 594 + random() * 82, 0.47, random);
        for (let i = 0; i < (old ? 550 : 185); i++) {
            const x = random() * 1500, y = random() * 944;
            const dx = 2 + random() ** 3 * (old ? 116 : 72);
            const dy = dx * (random() - 0.45);
            const scratch = new Path2D();
            scratch.moveTo(x, y);
            scratch.quadraticCurveTo(x + dx * 0.4, y + dy * 0.6, x + dx, y + dy);
            stroke(scratch, i % 2 ? '#fff1c834' : '#12090565', 0.7 + random() * 1.5);
        }
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'destination-out';
        c.fillStyle = '#000';
        c.beginPath();
        c.roundRect(595, 410, 310, 124, 8);
        c.fill();
        c.restore();

        // Grime in the join, small polished edges at the two moulding steps,
        // and scratches along the direction the tape slides into its sleeve.
        c.save();
        c.translate(0, shellSeamRow);
        rect(color, 0, -112, 1500, 128);
        const wall = c.createLinearGradient(0, 0, 0, -90);
        for (const [t, shade] of [[0,'#090605ed'],[0.027,'#090605d4'],[0.04,'#ffefd537'],
            [0.09,'#24140516'],[0.48,'#150c0022'],[0.55,'#0906047e'],[0.68,'#09060494'],
            [0.71,'#ffd9a81e'],[0.75,'#40281720'],[0.96,'#11090038'],[1,'#fff2dc36']]) {
            wall.addColorStop(t, shade);
        }
        rect(wall, 0, -112, 1500, 128);
        for (let i = 0; i < (old ? 310 : 120); i++) {
            const x = random() * 1500, y = -random() * 90;
            const length = 1 + random() ** 3 * 52;
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + length, y + length * (random() - 0.5) * 0.38);
            c.strokeStyle = i % 2 ? '#f5e1c332' : '#0a050459';
            c.lineWidth = 0.5 + random();
            c.stroke();
        }
        c.translate(0, -112);
        printGrain(c, 1500, 128, old ? 0.39 : 0.28, serial * 7);
        c.restore();
    }

    // hardware
    // Single-wire cathodes drawn in a 100 × 160 envelope.
    const cathodes = [
        'M50 4 C-7 4 -7 156 50 156 C107 156 107 4 50 4Z',
        'M20 38 L58 4 V155 M24 155 H90',
        'M9 46 A41 41 0 0 1 91 46 Q91 69 62 94 L8 153 H94',
        'M11 8 H87 L41 72 C108 58 112 155 48 155 Q20 155 7 125',
        'M72 155 V5 L5 109 H95',
        'M87 7 H19 L12 79 C60 43 103 83 88 126 C75 165 24 164 8 133',
        'M76 5 Q6 45 9 111 A41 43 0 1 0 12 96',
        'M7 8 H93 L32 155',
        'M50 76 C-5 53 5 4 50 4 C95 4 105 53 50 76 C-9 96 -3 156 50 156 C103 156 109 96 50 76',
        'M25 155 Q95 109 91 48 A41 43 0 1 0 89 59'
    ].map(d => new Path2D(d));

    function glowWire(ctx, path) {
        ctx.lineJoin = ctx.lineCap = 'round';
        ctx.shadowColor = '#ff4a03';
        for (const [width, blur, color] of [[15, 32, '#f44906'], [10, 13, '#ff8723'], [5, 0, '#ffdf91']]) {
            ctx.lineWidth = width;
            ctx.shadowBlur = blur;
            ctx.strokeStyle = color;
            ctx.stroke(path);
        }
    }

    // The blackened chassis and dust are static through warmup and playback.
    function counterPlate() {
        const canvas = document.createElement('canvas');
        canvas.width = 944;
        canvas.height = 576;
        const ctx = canvas.getContext('2d');
        const rim = ctx.createLinearGradient(0, 0, 0, 576);
        rim.addColorStop(0, '#8a8070');
        rim.addColorStop(0.16, '#494238');
        rim.addColorStop(0.95, '#211d19');
        rim.addColorStop(1, '#756554');
        ctx.fillStyle = rim;
        ctx.beginPath();
        ctx.roundRect(0, 0, 944, 576, 38);
        ctx.fill();
        const enamel = ctx.createLinearGradient(0, 0, 0, 576);
        enamel.addColorStop(0, '#070604');
        enamel.addColorStop(0.61, '#191715');
        enamel.addColorStop(0.73, '#302925');
        enamel.addColorStop(0.76, '#211e1a');
        enamel.addColorStop(1, '#0f0d0b');
        ctx.fillStyle = enamel;
        ctx.beginPath();
        ctx.roundRect(13, 15, 918, 545, 30);
        ctx.fill();
        ctx.save();
        ctx.clip();
        printGrain(ctx, 944, 576, 0.62, 312);
        const random = finishRandom(9085);
        for (let i = 0; i < 540; i++) {
            ctx.fillStyle = i % 2 ? '#f6dab03b' : '#0c070560';
            ctx.fillRect(random()*944, random()*576, 1 + random() ** 6 * 15, 1 + random()*2);
        }
        ctx.restore();
        return canvas;
    }

    function makeCounter(panel) {
        const { ctx, map } = deckSurface(panel, 0, 0.022, 0.139, 0.588, 0.308, 944, 576);
        const plate = counterPlate();
        // Cache the ten glass tubes. The live texture only changes with the time or lamps.
        const tubes = [...cathodes, null].map(path => {
            const glass = document.createElement('canvas');
            glass.width = 190;
            glass.height = 350;
            const c = glass.getContext('2d');
            c.beginPath();
            c.roundRect(4, 4, 182, 342, 84);
            c.fillStyle = '#100a08';
            c.fill();
            c.strokeStyle = '#5c4d40';
            c.lineWidth = 6;
            c.stroke();
            c.clip();
            const gas = c.createRadialGradient(95, 183, 15, 95, 183, 171);
            gas.addColorStop(0, path ? '#622004' : '#251d19');
            gas.addColorStop(1, '#0f0b0a');
            c.fillStyle = gas;
            c.fillRect(0, 0, 190, 350);
            printGrain(c, 190, 350, 0.36, 11);
            c.save();
            c.translate(25, 62);
            c.scale(1.4, 1.4);
            c.strokeStyle = '#be713f38';
            c.lineWidth = 2;
            for (const wire of cathodes) c.stroke(wire);
            if (path) glowWire(c, path);
            c.restore();
            c.strokeStyle = '#1c100e45';
            c.lineWidth = 2;
            c.beginPath();
            for (let x = -350; x < 550; x += 16) {
                c.moveTo(x, 0); c.lineTo(x + 350, 350);
                c.moveTo(x, 0); c.lineTo(x - 350, 350);
            }
            c.stroke();
            const shine = c.createLinearGradient(0, 0, 190, 0);
            for (const [p, color] of [[0,'#1c1513'], [.10,'#dedcc632'], [.22,'#fff6d400'],
                [.77,'#fff6d400'], [.93,'#c7cfe324'], [1,'#0c0907']]) shine.addColorStop(p, color);
            c.fillStyle = shine;
            c.fillRect(0, 0, 190, 350);
            c.strokeStyle = '#fff6db55';
            c.lineCap = 'round';
            c.lineWidth = 9;
            c.beginPath();
            c.moveTo(29, 100); c.quadraticCurveTo(29, 40, 76, 30); c.stroke();
            c.strokeStyle = '#fff1be36';
            c.lineWidth = 3;
            c.beginPath();
            c.moveTo(108, 333); c.quadraticCurveTo(148, 322, 158, 286); c.stroke();
            return glass;
        });
        function lamp(x, y, radius, lit, color, bezel = false) {
            if (bezel) {
                const r = radius * 1.22;
                const ring = ctx.createRadialGradient(x, y, 0, x, y, r);
                for (const [t, ink] of [[0,'#1c130e'],[0.79,'#100d0b'],[0.86,'#907d60'],[0.95,'#2f261c'],[1,'#0d0b08']]) {
                    ring.addColorStop(t, ink);
                }
                ctx.beginPath();
                ctx.arc(x, y, r, 0, Math.PI * 2);
                ctx.fillStyle = ring;
                ctx.fill();
            }
            const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.2);
            glow.addColorStop(0, lit ? '#fff7ce' : '#775949');
            glow.addColorStop(0.35, lit ? color : '#42271c');
            glow.addColorStop(0.49, lit ? color + '88' : '#18130f');
            glow.addColorStop(1, lit ? color + '00' : '#18130f00');
            ctx.fillStyle = glow;
            ctx.fillRect(x - radius * 2.3, y - radius * 2.3, radius * 4.6, radius * 4.6);
        }
        let previous;
        return function draw(state, heat) {
            const elapsed = Math.floor(state.seconds);
            const running = state.playing;
            const mark = state.track ? state.side + String(state.track.sideIndex).padStart(2, '0') : '—';
            const charge = Math.round(state.battery);
            const ignition = Math.round(heat * 24);
            const stamp = [elapsed, running, mark, charge, ignition].join('/');
            if (stamp === previous) return;
            previous = stamp;
            ctx.clearRect(0, 0, 944, 576);
            ctx.drawImage(plate, 0, 0);
            const digits = String(Math.floor(elapsed / 60)).padStart(2, '0') + String(elapsed % 60).padStart(2, '0');
            const step = 800 / digits.length;
            for (let i = 0; i < digits.length; i++) {
                const x = 36 + i * step + (i >= digits.length - 2 ? 72 : 0);
                const glow = clamp((ignition - 3 * i) / 12, 0, 1);
                if (glow < 1) ctx.drawImage(tubes[10], x, 42, step - 10, 350);
                ctx.globalAlpha = glow * glow * (3 - 2 * glow);
                ctx.drawImage(tubes[digits[i]], x, 42, step - 10, 350);
                ctx.globalAlpha = 1;
            }
            const colon = 67 + step * (digits.length - 2);
            for (const y of [168, 264]) lamp(colon, y, 20, ignition >= 10, '#ff761f', true);
            ctx.fillStyle = '#54483b';
            ctx.fillRect(38, 410, 868, 4);
            lamp(86, 484, 36, running && ignition >= 4, '#8fdb77', true);
            ctx.font = 'bold 68px monospace';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#dbbd91';
            ctx.fillText('RUN', 145, 489);
            ctx.globalAlpha = 0.24 + 0.76 * heat;
            ctx.fillStyle = '#ffac53';
            ctx.shadowColor = '#fa6100';
            ctx.shadowBlur = 16;
            ctx.fillText(mark, 376, 489);
            ctx.shadowBlur = 0;
            ctx.globalAlpha = 1;
            ctx.strokeStyle = '#94846c';
            ctx.lineWidth = 7;
            ctx.strokeRect(637, 449, 221, 68);
            ctx.fillStyle = '#94846c';
            ctx.fillRect(862, 467, 14, 32);
            for (let i = 0; i < 4; i++) lamp(673 + 50 * i, 483, 19, ignition > 4 + 2 * i && charge > 25 * i,
                charge <= 25 ? '#ff4b22' : '#ffae48');
            map.needsUpdate = true;
        };
    }

    const deckKeys = {
        playButton: ['play', 'Воспроизвести'],
        stopButton: ['stop', 'Остановить'],
        pauseButton: ['pause', 'Пауза'],
        repeatButton: ['repeat', 'С начала трека'],
        forwardButton: ['forward', 'Следующий трек · Удерживайте для перемотки'],
        backwardButton: ['backward', 'Предыдущий трек · Удерживайте для перемотки'],
        volupButton: ['volup', 'Громче'],
        voldownButton: ['voldown', 'Тише'],
        buttons: ['flip', 'Перевернуть кассету']
    };
    // Внешняя панель и клавиши модели работают с одной планкой фиксации.
    // Короткое касание должно попасть в кадр даже между двумя отрисовками.
    let panelKey=null,shownKey=null;
    function press(action){
        if(!Object.values(deckKeys).some(([key])=>key===action))return;
        panelKey={action,held:true,until:performance.now()+98};
    }
    function releaseKey(){if(panelKey)panelKey.held=false}
    function clearKeys(){
        panelKey=shownKey=null;
        api.onPressure?.(null);
    }

    function keyGlyph(c, action, knob, rocker, flip) {
        c.lineJoin = c.lineCap = 'round';
        c.lineWidth = 11;
        const fill = d => c.fill(new Path2D(d));
        const stroke = d => c.stroke(new Path2D(d));
        if (knob) {
            if (action === 'backward') c.scale(-1, 1);
            fill('M-42 -29 L-8 0 L-42 29Z M-6 -29 L28 0 L-6 29Z M32 -29 h10 v58 h-10Z');
        } else if (rocker) {
            // The original housing already carries + and − next to the rocker.
            if (action === 'voldown') c.scale(1, -1);
            fill('M0 -43 L32 -13 H-32Z');
        } else if (flip) {
            stroke('M-60 -42 Q-15 -96 54 -48 M60 42 Q15 96 -54 48');
            fill('M64 -35 L22 -40 L54 -75Z M-64 35 L-22 40 L-54 75Z');
            c.lineWidth = 8;
            c.strokeRect(-46, -26, 92, 52);
            for (const x of [-21, 21]) {
                c.beginPath(); c.arc(x, 0, 10, 0, 2 * Math.PI); c.fill();
            }
        } else if (action === 'repeat') {
            c.lineWidth = 16;
            stroke('M-29 40 A49 49 0 1 0 -46 -15');
            fill('M-48 18 L-80 -23 L-17 -23Z');
        } else if (action === 'play') {
            fill('M-36 -58 L60 0 L-36 58Z');
        } else if (action === 'pause') {
            c.fillRect(-42, -50, 29, 100);
            c.fillRect(13, -50, 29, 100);
        } else if (action === 'stop') {
            c.fillRect(-46, -46, 92, 92);
        }
    }

    // The upper part of the atlas covers the concave key face. A separate strip
    // keeps the fluted shank and the sides of each cap independent of the print.
    function paintKey(key, action) {
        const knob = action === 'forward' || action === 'backward';
        const rocker = action.startsWith('vol');
        const flip = action === 'flip';
        const w = knob ? 300 : rocker ? 152 : 246;
        const h = knob ? 300 : rocker ? 142 : 364;
        const canvas = document.createElement('canvas'), relief = document.createElement('canvas');
        canvas.width = relief.width = w;
        canvas.height = relief.height = h + 40;
        const c = canvas.getContext('2d', {willReadFrequently:true}), s = relief.getContext('2d');
        c.save();
        c.translate(w / 2, h / 2 - (knob || rocker ? 0 : 10));
        keyGlyph(c, action, knob, rocker, flip);
        c.restore();

        const random = finishRandom([...action].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 2147483647, 91));
        // Blue is free in the black ink mask. Use it for fine scoring in the paint.
        c.strokeStyle = '#0000ff';
        for (let i = 0; i < 75; i++) {
            const x = random() * w, y = random() * h;
            const length = 4 + 66 * random() ** 3;
            c.globalAlpha = 0.22 + random() * 0.6;
            c.lineWidth = 0.3 + random();
            c.beginPath();
            c.moveTo(x, y);
            c.quadraticCurveTo(x + 1, y + length * 0.35, x + length * (random() - 0.6), y + length);
            c.stroke();
        }
        const pigment = c.getImageData(0, 0, w, h + 40), surface = s.createImageData(w, h + 40);
        const rgb = pigment.data, data = surface.data;
        const broad = finishNoise(random, w, h, 5, 6), chips = finishNoise(random, w, h, 25, 33);
        const tooth = finishNoise(random, w, h, 92, 113);
        const offset = (random() - 0.5) * 44;
        const band = (distance, width) => Math.max(0, 1 - Math.abs(distance) / width);
        for (let y = 0, i = 0; y < h + 40; y++) {
            for (let x = 0; x < w; x++, i += 4) {
                const grit = random() - 0.5;
                if (y >= h) {
                    const flute = knob ? Math.cos(x * Math.PI * 54 / w) : 0;
                    const v = (flip ? 89 : 36) + 10 * grit + 10 * flute - (y - h) * 0.58;
                    rgb[i] = v + 3;
                    rgb[i+1] = flip ? v * 0.58 : v;
                    rgb[i+2] = flip ? v * 0.34 : v - 4;
                    data[i] = 126 + 65 * flute + 12 * grit;
                    data[i+1] = 157 - 25 * flute;
                    data[i+2] = 91;
                } else {
                    const dx = x + 0.5 - w / 2, dy = y + 0.5 - h / 2;
                    const r = knob ? Math.sqrt(dx * dx + dy * dy) : 0, flange = r > 74;
                    const u = w / 2 - Math.abs(dx), v = h / 2 - Math.abs(dy);
                    const edge = knob ? (flange ? 150 : 74) - r : Math.min(u, v);
                    const patina = broad(x,y), pit = tooth(x,y), flake = chips(x,y);
                    const grain = grit * 15 + pit * 16;
                    const damage = patina * 0.6 + flake + pit * 0.85 + grit * 0.42;
                    const distance = Math.sqrt((dx - offset) ** 2 + (dy - 16) ** 2);
                    const wear = clamp(1.16 - distance / (knob ? 68 : 126) + 0.28 * patina, 0, 1);
                    const scratch = rgb[i+2] * rgb[i+3] / 65025;
                    const ink = (rgb[i+3] / 255 - scratch) * (1 - 0.66 * clamp(damage * 4 - 2.15, 0, 1));
                    const rim = band(edge - 3, 4);
                    const groove = edge - (knob ? 15 : rocker ? 7 : 12);
                    const cut = band(groove, 2.5);
                    const pitting = clamp(damage * 3 - 1.65, 0, 1);
                    const chip = clamp((damage + rim + 0.52 * band(edge, 13) - 0.78) * 3 + scratch, 0, 1);
                    let shade = patina * 28 + flake * 14 + grain + 10 * wear - pitting * 31;
                    let height = 145 + grain * 1.6 - pitting * 54 - scratch * 66;
                    shade += rim * 22 - cut * 29 + band(groove - 2.6, 1.8) * 23;
                    height += 23 * rim - 76 * cut - 52 * band(edge, 5);
                    if (flange) {
                        const turning = Math.sin(r * 2.28) + Math.cos(r * 0.87);
                        const glint = Math.sin(Math.atan2(dy, dx) * 2 + 0.4) ** 6;
                        shade += 12 + turning * 5 + glint * 38 - 54 * band(r - 74, 24) - 22 * band(r - 92, 3);
                        height += 12 * turning - 42 * band(r - 92, 3);
                    } else if (!knob) {
                        const grip = rocker ? (action === 'volup' ? dy : -dy) - 24 : dy - 127;
                        const d = grip - clamp(Math.round(grip / 16), -1, 1) * 16;
                        const end = clamp(((rocker ? 56 : 75) - Math.abs(dx)) / 6, 0, 1);
                        shade += end * (band(d + 2, 4) * 30 - band(d - 2, 4) * 29);
                        height += end * band(d, 5) * 62;
                        shade -= 13 * band(v, 42);
                    }
                    const metal = 119 + grain + 33 * patina;
                    const value = (shade + (flange ? 60 : 46)) * (1 - chip) + metal * chip;
                    const blend = value * (1 - ink) + (grain * 0.85 + patina * 18) * ink;
                    rgb[i] = blend + (flip ? 124 * (1 - chip) : 1) * (1 - ink) + (flip ? 39 : 202) * ink;
                    rgb[i+1] = blend + (flip ? 42 * (1 - chip) : 0) * (1 - ink) + (flip ? 26 : 188) * ink;
                    rgb[i+2] = blend - (flip ? 17 : flange ? 7 : 3) * (1 - ink) + (flip ? 17 : 157) * ink;
                    data[i] = height - 33 * ink - 21 * chip;
                    data[i+1] = (flange ? 129 : 201) - wear * 83 - chip * 64 + patina * 48 + pitting * 70;
                    data[i+2] = (flange ? 124 : 26) + chip * 129 - ink * 25;
                }
                data[i+3] = rgb[i+3] = 255;
            }
        }
        c.putImageData(pigment, 0, 0);
        s.putImageData(surface, 0, 0);

        const geometry = key.geometry;
        geometry.computeBoundingBox();
        const { min, max } = geometry.boundingBox;
        const { position, normal, uv } = geometry.attributes;
        for (let i = 0; i < position.count; i++) {
            const x = (position.getY(i) - min.y) / (max.y - min.y);
            const y = (position.getX(i) - min.x) / (max.x - min.x);
            const z = (position.getZ(i) - min.z) / (max.z - min.z);
            if (normal.getZ(i) > 0.5) {
                uv.setXY(i, (2 + (w - 4) * x) / w, 1 - (2 + (h - 4) * y) / (h + 40));
            } else {
                const u = knob ? Math.atan2(Math.abs(y - 0.5), x - 0.5) / Math.PI : (x + y) / 2;
                uv.setXY(i, u, (5 + 28 * z) / (h + 40));
            }
        }
        uv.needsUpdate = true;
        const packed = finishTexture(relief);
        key.material = new THREE.MeshStandardMaterial({map:finishTexture(canvas, true), roughnessMap:packed,
            metalnessMap:packed, bumpMap:packed, bumpScale:0.0014, roughness:1, metalness:0.75});
    }

    function makeKeys(model) {
        const keys = new Map();
        for (const [name, [action, title]] of Object.entries(deckKeys)) {
            const key = model.getObjectByName(name);
            paintKey(key, action);
            const finish=key.material;
            const scale = key.parent.getWorldScale(new THREE.Vector3()).z;
            const home = key.position.clone();
            const zScale = key.scale.z;
            const {min, max} = key.geometry.boundingBox;
            const pivot = new THREE.Vector3(min.x, 0, max.z);
            const rocker = action.startsWith('vol');
            const knob = action === 'forward' || action === 'backward';
            function depress(depth) {
                if (knob) {
                    // Compress the stem about the mounting flange. The bezel stays put.
                    const ratio = 1 - 0.46 * depth;
                    key.scale.z = zScale * ratio;
                    key.position.z = home.z * ratio + 0.01657 / scale * (1 - ratio);
                } else if (rocker) {
                    key.position.z = home.z - 0.018 * depth / scale;
                } else {
                    // The long keys hinge at the rear edge, away from the finger.
                    key.rotation.y = 0.12 * depth;
                    key.position.copy(pivot).applyQuaternion(key.quaternion).negate().add(pivot).add(home);
                    key.position.z -= 0.023 * depth / scale;
                }
                finish.color.setScalar(1 - 0.49 * depth);
            }
            keys.set(key, {action, title, rocker, depress, depth: 0, speed: 0});
        }
        return keys;
    }

    function lockedKey(state, now) {
        if (!state.track || state.lid || state.motion || state.finished || state.error) return null;
        if (now < state.seekUntil) return state.direction > 0 ? 'forward' : 'backward';
        if (state.pauseLocked) return 'pause';
        return state.playing || state.loading ? 'play' : null;
    }

    function keyBlock(state, action) {
        if (action.startsWith('vol')) return '';
        if (!state.track) return 'Вставьте кассету';
        if (action === 'flip') return state.tape.sides.A.length && state.tape.sides.B.length ? '' : 'Односторонняя кассета';
        if (state.lid) return 'Закройте крышку';
        if (action === 'play' && (state.playing || state.loading)) return 'Пуск зафиксирован';
        if (action === 'pause' && !(state.playing || state.loading || state.pauseLocked)) return 'Сначала нажмите «Пуск»';
        return '';
    }

    function animateKeys(keys, state, pressed, dt, now) {
        if(panelKey&&!panelKey.held&&now>panelKey.until)panelKey=null;
        pressed=pressed||panelKey?.action||null;
        if(shownKey!==pressed){shownKey=pressed;api.onPressure?.(pressed)}
        const instant=paused();
        let changed=false;
        // The transport shares one locking bar. The volume rocker is independent.
        const latched = lockedKey(state, now);
        const active = pressed && !pressed.startsWith('vol') ? pressed : latched;
        for (const key of keys.values()) {
            const target = key.action === pressed ? 1 : !key.rocker && key.action === active ? 0.78 : 0;
            if (key.depth === target && !key.speed) continue;
            changed=true;
            if(instant){
                key.depth=target;key.speed=0;key.depress(target);continue;
            }
            // Damped key spring, integrated analytically even on a slow client.
            const offset = key.depth - target;
            const a = 38, w = 39;
            const b = (key.speed + a * offset) / w;
            const decay = Math.exp(-a * dt), c = Math.cos(w * dt), s = Math.sin(w * dt);
            key.depth = target + (offset * c + b * s) * decay;
            key.speed = (key.speed * c - (a * b + w * offset) * s) * decay;
            if (Math.abs(key.depth - target) < 0.002 && Math.abs(key.speed) < 0.1) {
                key.depth = target;
                key.speed = 0;
            }
            key.depress(key.depth);
        }
        return changed;
    }

    // reels
    // The third coordinate is the finish left by the cutting tool: darker inside
    // grooves and under shoulders, polished on the crests. The UVs of a lathe run
    // around the shaft so the grain follows the part as it spins.
    function machinedPart(profile, material, knurls = 0) {
        const finish = material.clone();
        finish.vertexColors = true;
        // Keep three segments per crest on the knurled jacket, fewer on the
        // screw heads and small rollers than on the broad hub flanges.
        const segments = knurls ? knurls * 3 : profile[0][0] > 0.05 ? 48 : 24;
        const points = profile.map(([r, y]) => new THREE.Vector2(r, y));
        const part = new THREE.Mesh(new THREE.LatheGeometry(points, segments), finish);
        const {position, uv} = part.geometry.attributes;
        const tone = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
        for (let i = 0; i < position.count; i++) {
            const row = profile[i % profile.length];
            const a = uv.getX(i) * Math.PI * 2;
            const crest = knurls && Math.cos(knurls * a) > 0;
            if (crest && row[3]) {
                position.setX(i, position.getX(i) * row[3]);
                position.setZ(i, position.getZ(i) * row[3]);
            }
            const wear = 0.96 + 0.04 * Math.sin(3 * a) + 0.026 * Math.cos(7 * a);
            const light = (row[2] ?? 1) * (crest ? 1.15 : 1) * wear;
            tone.setXYZ(i, light, light, light);
        }
        if (knurls) part.geometry.computeVertexNormals();
        part.geometry.setAttribute('color', tone);
        return part;
    }

    // Brushed faces use a full texture across the metal, independent of the tiny
    // scene units used by ExtrudeGeometry's default texture coordinates.
    function dressPlate(geometry, sideLight = 0.45) {
        geometry.computeBoundingBox();
        const {position, uv, normal} = geometry.attributes;
        const {min, max} = geometry.boundingBox;
        const shade = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
        for (let i = 0; i < position.count; i++) {
            const x = (position.getX(i) - min.x) / (max.x - min.x);
            const y = (position.getY(i) - min.y) / (max.y - min.y);
            const n = Math.abs(normal.getZ(i));
            if (n > 0.15) uv.setXY(i, x, y);
            const value = n > 0.96 ? 1 : sideLight + 1.55 * n;
            shade.setXYZ(i, value, value, value);
        }
        geometry.setAttribute('color', shade);
        return geometry;
    }

    // Diameters of the through holes and the shallow recesses come from cassette.glb.
    // The drive posts stay in the deck. The hollow hubs leave with the cassette.
    function makeReels(scene, model, tape) {
        const nylon = deckFinish(new THREE.MeshStandardMaterial({color: 0x493d28, roughness: 0.64}), 'plastic');
        const graphite = deckFinish(new THREE.MeshStandardMaterial({color: 0x060503, roughness: 0.61}), 'paint');
        const steel = deckFinish(new THREE.MeshStandardMaterial({color: 0x544d42, metalness: 0.55, roughness: 0.42}), 'steel');
        const index = deckFinish(new THREE.MeshStandardMaterial({color: 0x912005, roughness: 0.62}), 'paint');
        // The grooves are only a few thousandths wide. Keep tool marks shallower
        // than on the body or their specular highlights flicker during rewinds.
        nylon.bumpScale = graphite.bumpScale = index.bumpScale = 0.00015;
        steel.bumpScale = 0.00009;

        // One turned post with a recessed steel pin at its centre.
        const post = machinedPart([[0.071,-0.302,0.1],[0.071,-0.211,0.4],[0.064,-0.204,1.3],
            [0.057,-0.204],[0.055,-0.206,0.1],[0.052,-0.204,0.8],[0.043,-0.204,0.4],
            [0.036,-0.204,0.15],[0.030,-0.194,0.4],[0.030,-0.012,0.45],
            [0.028,-0.007,1.2],[0.026,-0.006,1.6],[0.023,-0.006],
            [0.019,-0.007,0.35],[0.017,-0.011,0.06],[0,-0.011,0.03]], graphite);
        post.add(machinedPart([[0.017,-0.012,0.08],[0.017,-0.010,0.25],[0.015,-0.0076,1.2],
            [0.014,-0.007,1.5],[0.012,-0.0072,0.80],[0.003,-0.0072,0.62],[0,-0.008,0.25]], steel));
        // Knurl peaks stay inside the 0.035 bore. Worn bands follow the contact
        // patches where each side of the cassette engages the post.
        const jacket = machinedPart([[0.030,-0.194,0.22],[0.032,-0.190,0.60],[0.032,-0.185,1.22],
            [0.031,-0.183,0.23],[0.031,-0.179,0.85,1.08],[0.031,-0.162,1.3,1.08],
            [0.031,-0.115,0.52,1.08],[0.031,-0.055,0.76,1.08],[0.031,-0.034,1.4,1.08],
            [0.031,-0.023,0.8,1.08],[0.031,-0.021,0.16],[0.032,-0.019,1.28],
            [0.032,-0.015,0.9],[0.03,-0.012,0.45]], steel, 16);
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.025,0.001,0.0035), graphite);
        slot.position.y = -0.00665;
        post.add(jacket, slot);

        const hub = new THREE.Group();
        // Six internal splines, bevelled top and bottom, in one extrusion.
        const spline = new THREE.Shape();
        for (let i = 0; i < 6; i++) {
            const a = i * Math.PI / 3;
            const polar = (r, angle) => [r * Math.cos(angle), r * Math.sin(angle)];
            if (!i) spline.moveTo(...polar(0.055, a - 0.18));
            spline.lineTo(...polar(0.037, a - 0.23));
            spline.lineTo(...polar(0.037, a + 0.23));
            spline.lineTo(...polar(0.055, a + 0.18));
            spline.absarc(0, 0, 0.055, a + 0.18, a + Math.PI / 3 - 0.18);
        }
        const rim = new THREE.Shape();
        rim.absarc(0, 0, 0.063, 0, Math.PI * 2);
        rim.holes.push(spline);
        const wall = nylon.clone();
        wall.vertexColors = true;
        const sleeve = new THREE.Mesh(new THREE.ExtrudeGeometry(rim, {
            depth: 0.171, curveSegments: 6, bevelSegments: 2, bevelSize: 0.0016, bevelThickness: 0.002
        }), wall);
        // Contact darkening inside each root and the polished end of every tooth.
        dressPlate(sleeve.geometry);
        const {position: vertices, color: shade} = sleeve.geometry.attributes;
        for (let i = 0; i < vertices.count; i++) {
            const depth = 0.0875 - Math.abs(vertices.getZ(i) - 0.0855);
            const r = Math.hypot(vertices.getX(i), vertices.getY(i));
            const value = (r < 0.041 ? 1.18 : 0.54) * (0.055 + 0.945 * Math.exp(-depth * 1700));
            shade.setXYZ(i, value, value, value * (r < 0.041 ? 1.04 : 0.9));
        }
        sleeve.geometry.setAttribute('color', shade);
        sleeve.rotation.x = -Math.PI / 2;
        sleeve.position.y = -0.0855;
        hub.add(sleeve);

        const face = new THREE.Group();
        face.add(machinedPart([[0.099,0.083,0.17],[0.099,0.088,0.52],[0.097,0.091,1.7],
            [0.095,0.091,0.76],[0.094,0.090,0.16],[0.093,0.091,0.83],
            [0.080,0.091],[0.078,0.090,0.16],[0.076,0.088,0.28],[0.076,0.083,0.05]], graphite));
        face.add(machinedPart([[0.075,0.090,0.19],[0.073,0.094,1.25],[0.071,0.094,1.05],
            [0.069,0.093,0.50],[0.068,0.092,0.31],[0.066,0.094,1.22],
            [0.064,0.094,1.1],[0.059,0.087,0.28]], nylon));
        // Inlaid arcs and one registration mark make the rotation readable at a distance.
        const arcs = [];
        for (let i = 0; i < 6; i++) {
            const a = i * Math.PI / 3;
            const arc = new THREE.Shape();
            const width = i ? 0.28 : 0.38;
            arc.absarc(0, 0, 0.092, a - width, a + width);
            arc.absarc(0, 0, 0.081, a + width, a - width, true);
            arcs.push(arc);
        }
        for (const [shapes, material] of [[arcs.slice(1), steel], [arcs[0], index]]) {
            const geometry = new THREE.ExtrudeGeometry(shapes, {
                depth: 0.0012, bevelSize: 0.0007, bevelThickness: 0.0005, bevelSegments: 1, curveSegments: 4
            });
            const finish = material.clone();
            finish.vertexColors = true;
            const trim = new THREE.Mesh(dressPlate(geometry), finish);
            trim.rotation.x = -Math.PI / 2;
            trim.position.y = 0.0905;
            face.add(trim);
        }
        const reverse = face.clone();
        reverse.rotation.z = Math.PI;
        hub.add(face, reverse);

        return ['snippell', 'snippelr'].map((name, i) => {
            // Retain the original drive as the mouse hit area in the hole.
            model.getObjectByName(name).material.visible = false;
            const x = i ? 0.276 : -0.276;
            const axle = post.clone();
            axle.name = name + 'Drive';
            axle.position.set(tape.position.x + x, 0, tape.position.z);
            scene.add(axle);
            const reel = hub.clone();
            reel.position.x = x;
            reel.rotation.y = i ? 0.35 : 2.45;
            tape.add(reel);
            return reel;
        });
    }

    function motorSpeed(current, target, dt) {
        // Fast brake on a reversal, slower run-up when starting under load.
        const tau = current * target < 0 ? 0.075 : Math.abs(target) > Math.abs(current) ? 0.145 : 0.106;
        const next = target + (current - target) * Math.exp(-dt / tau);
        return Math.abs(next - target) < 0.001 ? target : next;
    }

    // winding
    function paintWindow(c) {
        const reflection = c.createLinearGradient(0, 0, 0, 162);
        for (const [t,ink] of [[0,'#090704e6'],[0.24,'#180d0759'],[0.56,'#ffe7c108'],
            [0.83,'#110c0780'],[0.94,'#0e0704be'],[1,'#ffeac86b']]) reflection.addColorStop(t,ink);
        c.fillStyle = reflection;
        c.fillRect(0, 0, 400, 162);
        const beam = c.createLinearGradient(112, 0, 292, 108);
        for (const [t,ink] of [[0,'#ffffff00'],[0.28,'#ffffff00'],[0.3,'#fffae722'],[0.59,'#ffffff00']]) {
            beam.addColorStop(t, ink);
        }
        c.fillStyle = beam;
        c.fillRect(0,0,400,162);
        c.fillStyle = '#ead9bc';
        c.shadowColor = '#150c04';
        c.shadowBlur = 3;
        for (let n = 1; n < 20; n++) {
            const w = n % 2 ? 2 : 4;
            c.fillRect(20 * n - w / 2, 2, w, n === 10 ? 36 : n % 2 ? 9 : 18);
        }
        c.textAlign = 'center';
        c.font = 'bold 22px monospace';
        c.fillText('0', 37, 135);
        c.fillText('50', 200, 135);
        c.fillText('100', 357, 135);
    }

    // The tape rolls and the narrow viewing slot share the same physical geometry.
    function makePack(reel, oxide) {
        const core = turnedPart([[0.063,0.038],[0.063,-0.038],[0.112,-0.038],[0.117,-0.032],
            [0.117,0.032],[0.112,0.038],[0.063,0.038]],
            deckFinish(new THREE.MeshStandardMaterial({color: 0x22190f, roughness: 0.62}), 'plastic'));
        const roll = turnedPart([[0.116,-0.029],[0.255,-0.029],[0.255,0.029],[0.116,0.029]],
            oxide);
        reel.add(core, roll);
        const {position, uv} = roll.geometry.attributes;
        const points = position.clone();
        roll.geometry.computeBoundingSphere();
        return radius => {
            if (Math.abs(radius - reel.userData.radius) < 0.00004) return;
            reel.userData.radius = radius;
            // Only move the outside of the roll. A scaled cylinder would seal the bore.
            for (let i = 0; i < points.count; i++) {
                const scale = points.getX(i) ** 2 + points.getZ(i) ** 2 > 0.04 ? radius / 0.255 : 1;
                const x = points.getX(i) * scale, z = points.getZ(i) * scale;
                position.setXYZ(i, x, points.getY(i), z);
                uv.setXY(i, 0.5 + x / 0.52, 0.5 + z / 0.52);
            }
            position.needsUpdate = uv.needsUpdate = true;
        };
    }

    function tapeOxide() {
        // One pair of maps for both reels. The roll changes its outer UV radius as
        // it winds so each layer stays on the reel and retains its actual thickness.
        const canvas = document.createElement('canvas'), relief = document.createElement('canvas');
        canvas.width = canvas.height = relief.width = relief.height = 512;
        const c = canvas.getContext('2d'), s = relief.getContext('2d');
        const random = finishRandom(389);
        c.fillStyle = '#1c100c';
        s.fillStyle = '#789000';
        for (const ctx of [c, s]) {
            ctx.fillRect(0,0,512,512);
            ctx.translate(256,256);
        }
        for (let r = 112; r < 256; r += 1.65 + random() * 1.9) {
            const path = new Path2D();
            path.arc(random()-0.5,random()-0.5,r,0,Math.PI * 2);
            const v = Math.round(random() * 28);
            c.strokeStyle = 'rgb(' + (39+v) + ',' + (22+v*0.68) + ',' + (14+v*0.46) + ')';
            c.lineWidth = s.lineWidth = 1.2 + random() * 1.6;
            c.stroke(path);
            s.strokeStyle = 'rgb(' + (140+v*2) + ',' + (134-v*2) + ',0)';
            s.stroke(path);
        }
        const sheen = c.createLinearGradient(-115, -180, 115, 180);
        for (const [pos, color] of [[0,'#00000066'],[.25,'#4e230611'],[.43,'#bc8b562c'],
            [.53,'#370d0300'],[.86,'#00000044'],[1,'#48251211']]) sheen.addColorStop(pos,color);
        c.fillStyle = sheen;
        c.fillRect(-256,-256,512,512);
        const packed = finishTexture(relief);
        return new THREE.MeshStandardMaterial({map:finishTexture(canvas,true), roughness:0.94,
            roughnessMap:packed, bumpMap:packed, bumpScale:0.00024, metalness:0.08});
    }

    function makeWinding(tape, reels, state) {
        const oxide = tapeOxide();
        const packs = reels.map(reel => makePack(reel, oxide));
        tape.add(new THREE.Mesh(new THREE.BoxGeometry(0.315, 0.003, 0.128),
            deckFinish(new THREE.MeshStandardMaterial({color: 0x25231b, roughness: 0.78}), 'steel')));
        const radii = [0.117,0.117];
        let lastTape, lastSide, fraction = 0, speed = 0;
        function setPack(progress) {
            fraction = progress;
            const right = state.side === 'B' ? 1 - fraction : fraction;
            // Wound length is proportional to the cross-sectional area outside the core.
            for (let i = 0; i < 2; i++) {
                radii[i] = Math.sqrt(0.117 ** 2 + (i ? right : 1 - right) * (0.255 ** 2 - 0.117 ** 2));
                packs[i](radii[i]);
            }
        }
        function advance(distance) {
            const sign = state.side === 'B' ? -1 : 1;
            for (let i = 0; i < 2; i++) reels[i].rotation.y += sign * distance / radii[i];
        }
        function manual(index, radians) {
            // About fifteen seconds per turn at half tape. Both hubs follow the same
            // linear distance, clipped at the beginning and the end of the side.
            const actual = windSide(radians * radii[index] * 12);
            advance(actual / 12);
            setPack(state.progress);
            speed = 0;
            return actual / (12 * radii[index]);
        }
        function tick(dt, now) {
            const seeking = now < state.seekUntil;
            const progress = state.progress;
            if (state.tape !== lastTape || state.side !== lastSide || state.motion?.kind === 'insert') {
                lastTape = state.tape;
                lastSide = state.side;
                setPack(progress);
                speed = 0;
            }
            if (state.handWinding) {
                speed = 0;
                setPack(progress);
                return 0;
            }
            setPack(fraction + (progress - fraction) * (1 - Math.exp(-dt * (seeking ? 10 : 24))));
            const target = seeking ? state.direction * 3.8 : state.playing ? 0.31 : 0;
            const previous = speed;
            speed = motorSpeed(speed, target, dt);
            advance((previous + speed) * 0.5 * dt);
            return speed;
        }
        return {tick, manual};
    }

    // Short hexagonal pencil, eraser uppermost, only for a tape inserted while
    // carrying the configured item. The tip rests against one of the internal teeth.
    function makeWindingPencil(tape) {
        const pencil = new THREE.Group();
        pencil.name = 'windingPencil';
        const shaft = new THREE.Group();
        shaft.rotation.z = -0.34;
        pencil.add(shaft);
        function segment(lo, hi, r1, r2, color, metalness = 0, sides = 6) {
            const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, hi - lo, sides),
                deckFinish(new THREE.MeshStandardMaterial({color, metalness, roughness: 0.6}),
                    metalness ? 'steel' : sides === 6 ? 'paint' : 'rubber'));
            mesh.position.y = (lo + hi) / 2;
            shaft.add(mesh);
            return mesh;
        }
        segment(0,0.023,0.001,0.006,0x050504);
        segment(0.023,0.099,0.006,0.038,0x584127);
        const paint = document.createElement('canvas');
        paint.width = paint.height = 512;
        const c = paint.getContext('2d');
        c.fillStyle = '#cb7729';
        c.fillRect(0,0,512,512);
        c.rotate(Math.PI / 2);
        c.font = 'bold 42px Georgia';
        c.fillStyle = '#35271a';
        for (let i = 0; i < 6; i++) {
            const y = -(i + 0.5) * 512 / 6;
            if (i % 2 === 0) c.fillText('2  •  HB', 82, y + 15);
            c.fillRect(12, y - 42, 500, 3);
        }
        c.resetTransform();
        printGrain(c, 512, 512, 0.46, 8);
        const wood = segment(0.099,0.54,0.038,0.038,0x747474);
        wood.material.map = finishTexture(paint, true);
        segment(0.54,0.615,0.039,0.039,0x40382e,0.5,20);
        for (const y of [0.55,0.567,0.601]) segment(y,y+0.006,0.04,0.04,0x161310,0.3,20);
        segment(0.615,0.681,0.036,0.036,0x5d1b14,0,20);
        tape.add(pencil);
        return pencil;
    }

    // Angle in the plane of the cassette, independent of orbit, zoom and side.
    function reelContact(ray, tape, side, index) {
        const localRay = ray.clone().applyMatrix4(new THREE.Matrix4().copy(tape.matrixWorld).invert());
        const face = side === 'B' ? -1 : 1;
        const point = localRay.intersectPlane(new THREE.Plane(new THREE.Vector3(0,face,0), -0.09), new THREE.Vector3());
        if (!point) return;
        if (index == null) index = point.x > 0 ? 1 : 0;
        const dx = (point.x - (index ? 0.276 : -0.276)) * face;
        const radius = Math.hypot(dx, point.z);
        return {index, radius, angle: radius > 0.014 ? Math.atan2(-point.z, dx) : null};
    }

    // mechanism
    // Wear follows the edge of each opening, screw socket and finger rest. The
    // stamping and the actual mesh share the same outlines and coordinate system.
    function transportPlate(outline, options, stock, kind) {
        const geometry = dressPlate(new THREE.ExtrudeGeometry(outline, options), 0.32);
        const {min, max} = geometry.boundingBox;
        const plate = stock.clone();
        plate.vertexColors = true;
        const random = finishRandom(kind === 'ports' ? 71 : 317);
        const canvas = document.createElement('canvas');
        canvas.width = kind === 'ports' ? 1024 : 512;
        const scale = canvas.width / (max.x - min.x);
        canvas.height = Math.round((max.y - min.y) * scale);
        const c = canvas.getContext('2d');
        c.drawImage(stock.map.image, 0, 0, canvas.width, canvas.height);
        c.setTransform(scale, 0, 0, -scale, -min.x * scale, max.y * scale);
        const trace = (path, width, colour) => {
            const points = path.getPoints(8);
            c.beginPath();
            c.moveTo(points[0].x, points[0].y);
            for (const point of points) c.lineTo(point.x, point.y);
            c.closePath();
            c.lineWidth = width;
            c.strokeStyle = colour;
            c.stroke();
        };
        c.lineJoin = 'round';
        for (const slot of outline.holes) {
            trace(slot, 0.020, '#24130535');
            trace(slot, 0.011, '#160e0559');
            trace(slot, 0.0045, '#080504bc');
            trace(slot, 0.0025, '#e1c49b95');
        }
        trace(outline, 0.010, '#1a150f63');
        trace(outline, 0.003, '#ffffffae');
        if (kind === 'ports') {
            for (const sign of [-1, 1]) {
                const x = 0.157 * sign;
                const oil = c.createRadialGradient(x, -0.424, 0.010, x, -0.424, 0.024);
                oil.addColorStop(0, '#0f0803e8');
                oil.addColorStop(0.52, '#36150196');
                oil.addColorStop(1, '#3f230600');
                c.fillStyle = oil;
                c.fillRect(x - 0.024,-0.45,0.048,0.055);
                // Moulded grip ribs on the two outer lands.
                for (let n = 0; n < 7; n++) {
                    const y = -0.446 + n * 0.014;
                    const w = 0.063 - n * 0.006;
                    c.fillStyle = '#090603b8';
                    c.fillRect(sign * 0.352, y, sign * w, 0.005);
                    c.fillStyle = '#fff3ce99';
                    c.fillRect(sign * 0.352, y + 0.004, sign * w, 0.002);
                }
            }
        } else if (kind === 'meters') {
            // Oil and dirt collect under the rolled rims and around the screw heads.
            for (const sign of [-1, 1]) {
                for (const [x,y,r] of [[0.152,0.151,0.144], [0.283,0.272,0.017], [0.283,0.043,0.017]]) {
                    const stain = c.createRadialGradient(sign*x, y, r - 0.003, sign*x, y - 0.003, r + 0.018);
                    stain.addColorStop(0, '#0f0803e3');
                    stain.addColorStop(0.39, '#58200376');
                    stain.addColorStop(1, '#6d341200');
                    c.fillStyle = stain;
                    c.fillRect(min.x, min.y, max.x-min.x, max.y-min.y);
                }
            }
            c.save();
            c.resetTransform();
            c.fillStyle = '#5328044b';
            c.fillRect(0, 0, canvas.width, canvas.height);
            printGrain(c, canvas.width, canvas.height, 0.68, 32);
            c.restore();
        } else if (kind === 'key') {
            // Dark edges under the ribs, faded nickel where thumbs polish the key.
            for (let j = -1; j <= 1; j++) {
                const y = -0.299 + j * 0.014;
                c.fillStyle = '#170f09a6';
                c.fillRect(-0.049, y - 0.005, 0.098, 0.008);
                c.fillStyle = '#ffeac689';
                c.fillRect(-0.046, y + 0.002, 0.092, 0.0009);
            }
            const wear = c.createRadialGradient(0,-0.296,0,0,-0.296,0.06);
            wear.addColorStop(0,'#ffefe09c');
            wear.addColorStop(1,'#ffefe000');
            c.fillStyle = wear;
            c.fillRect(min.x,min.y,max.x-min.x,max.y-min.y);
        } else if (kind === 'head') {
            // Two fine witness lines on either side of the brass plate.
            c.fillStyle = '#100a0788';
            c.fillRect(-0.061,-0.205,0.122,0.016);
            for (const sign of [-1, 1]) {
                c.fillRect(sign * 0.067,-0.222,0.003,0.052);
                c.fillStyle = '#ffe5bc6b';
                c.fillRect(sign * 0.067,-0.222,0.0007,0.052);
                c.fillStyle = '#100a0788';
            }
        }
        for (let i = 0; i < 75; i++) {
            const x = min.x + random() * (max.x - min.x);
            const y = min.y + random() * (max.y - min.y);
            c.strokeStyle = i % 2 ? '#150d0a47' : '#fcedcd62';
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + 0.003 + random() * 0.031, y + random() * 0.009);
            c.lineWidth = 0.0003 + random() * 0.0006;
            c.stroke();
        }
        plate.map = finishTexture(canvas, stock.map.colorSpace === THREE.SRGBColorSpace);
        return new THREE.Mesh(geometry, plate);
    }

    // The moulded trapezoid on the original cassette is solid. Rebuild only this
    // strip with three service ports. Both halves share the same shell geometry.
    function makeTransportPorts(tape, material) {
        const shell = tape.getObjectByName('changeButton');
        const geometry = shell.geometry;
        const indices = geometry.index.array;
        const position = geometry.attributes.position;
        const point = new THREE.Vector3();
        const inside = [];
        shell.updateMatrix();
        for (let i = 0; i < position.count; i++) {
            point.fromBufferAttribute(position, i).applyMatrix4(shell.matrix);
            inside.push(point.z > 0.260 && Math.abs(point.x) < 0.434);
        }
        const keep = [];
        for (let i = 0; i < indices.length; i += 3) {
            const a = indices[i], b = indices[i + 1], c = indices[i + 2];
            if (!inside[a] || !inside[b] || !inside[c]) keep.push(a, b, c);
        }
        geometry.setIndex(keep);

        const plate = new THREE.Shape();
        plate.moveTo(-0.351, -0.260);
        plate.lineTo(0.351, -0.260);
        plate.lineTo(0.434, -0.431);
        plate.lineTo(0.434, -0.471);
        plate.lineTo(-0.434, -0.471);
        plate.lineTo(-0.434, -0.431);
        for (const x of [-0.26, 0, 0.26]) {
            const hole = new THREE.Path();
            const w = x ? 0.081 : 0.135;
            hole.moveTo(x - w, -0.455);
            hole.lineTo(x + w, -0.455);
            hole.lineTo(x + w, -0.297);
            hole.lineTo(x + w - 0.015, -0.282);
            hole.lineTo(x - w + 0.015, -0.282);
            hole.lineTo(x - w, -0.297);
            plate.holes.push(hole);
        }
        const surface = transportPlate(plate, {
            depth: 0.011, bevelSize: 0.0015, bevelThickness: 0.002, bevelSegments: 2
        }, material, 'ports');
        surface.rotation.x = -Math.PI / 2;
        surface.position.y = 0.076;
        const reverse = surface.clone();
        reverse.position.y = -0.076;
        reverse.scale.z = -1;
        tape.add(surface, reverse);
    }

    // Oxide ribbon from the changing pack radii over two guide pins, with a tiny
    // amount of slack between the capstans while the pressure rollers are off.
    function makeRibbon(tape, reels) {
        const guideX = 0.605, guideZ = 0.303, guideR = 0.038;
        const path = new THREE.BufferGeometry();
        const points = new THREE.BufferAttribute(new Float32Array(25 * 6), 3);
        const indices = [];
        for (let i = 0; i < 48; i += 2) indices.push(i,i+1,i+2,i+1,i+3,i+2);
        path.setIndex(indices);
        path.setAttribute('position', points);
        // Oxide has faint longitudinal polishing and a darker band at each edge.
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 128;
        const c = canvas.getContext('2d');
        const grad = c.createLinearGradient(0,0,0,128);
        for (const [t, ink] of [[0,'#160c08'],[0.07,'#6d4029'],[0.23,'#392017'],[0.64,'#532c19'],
            [0.87,'#281513'],[0.96,'#895634'],[1,'#130a08']]) grad.addColorStop(t,ink);
        c.fillStyle = grad;
        c.fillRect(0,0,32,128);
        const random = finishRandom(8952);
        for (let i = 0; i < 128; i++) {
            c.fillStyle = i % 2 ? '#f5bc8819' : '#10070424';
            c.fillRect(0, random() * 128, 32, 0.8);
        }
        const uv = new THREE.BufferAttribute(new Float32Array(50 * 2), 2);
        for (let i = 0; i < 50; i++) uv.setXY(i, Math.floor(i / 2) / 24, i % 2);
        path.setAttribute('uv', uv);
        const ribbon = new THREE.Mesh(path, new THREE.MeshStandardMaterial({
            map: finishTexture(canvas, true), roughness: 0.43, metalness: 0.22, side: THREE.DoubleSide
        }));
        ribbon.frustumCulled = false;
        tape.add(ribbon);
        const pin = turnedPart([[0,-0.065],[0.012,-0.065],[0.015,-0.069],[0.033,-0.069],
            [guideR,-0.064],[guideR,0.064],[0.033,0.069],[0.015,0.069],[0.012,0.065],[0,0.065]],
            new THREE.MeshStandardMaterial({color: 0x251d12, metalness: 0.39, roughness: 0.54}));
        for (const sign of [-1, 1]) {
            const guide = pin.clone();
            guide.position.set(sign * guideX, 0, guideZ);
            tape.add(guide);
        }
        function pair(i, x, z) {
            points.setXYZ(i * 2, x, -0.029, z);
            points.setXYZ(i * 2 + 1, x, 0.029, z);
        }
        const dx = guideX - 0.276;
        const distance = Math.hypot(dx, guideZ);
        let left, right, lastTension;
        return tension => {
            const l = reels[0].userData.radius ?? 0.117;
            const r = reels[1].userData.radius ?? 0.117;
            if (left === l && right === r && lastTension === tension) return;
            left = l;
            right = r;
            lastTension = tension;
            for (let i = 0; i < 2; i++) {
                const sign = i ? 1 : -1;
                const radius = i ? right : left;
                const a = Math.atan2(guideZ, dx) - Math.acos((radius - guideR) / distance);
                pair(i * 24, sign * (0.276 + radius * Math.cos(a)), radius * Math.sin(a));
                for (let j = 0; j <= 8; j++) {
                    const angle = a + (Math.PI / 2 - a) * j / 8;
                    pair(i * 24 - sign * (j + 1), sign * (guideX + guideR * Math.cos(angle)), guideZ + guideR * Math.sin(angle));
                }
                pair(i * 24 - sign * 10, sign * 0.26, guideZ + guideR);
                pair(i * 24 - sign * 11, sign * 0.13, guideZ + guideR + (1 - tension) * 0.005);
            }
            pair(12, 0, guideZ + guideR + (1 - tension) * 0.007);
            path.computeVertexNormals();
            points.needsUpdate = true;
        };
    }

    function makeMechanism(scene, model, tape, reels) {
        function stock(type, color, metalness, roughness) {
            const material = deckFinish(new THREE.MeshStandardMaterial({color, metalness, roughness}), type);
            material.bumpScale = type === 'rubber' ? 0.00024 : 0.00012;
            return material;
        }
        const steel = brushedSteel(), nickel = stock('steel', 0x514c41, 0.57, 0.38);
        const brass = stock('brass', 0x6a300a, 0.58, 0.42);
        const enamel = stock('paint', 0x100e0b, 0.12, 0.58), rubber = stock('rubber', 0x030302, 0, 0.79);
        steel.bumpScale = 0.00012;
        const unit = new THREE.BoxGeometry();
        function block(parent, material, x, y, z, width, height, depth) {
            const part = new THREE.Mesh(unit, material);
            part.scale.set(width, height, depth);
            part.position.set(x, y, z);
            parent.add(part);
            return part;
        }
        const assembly = new THREE.Group();
        assembly.position.x = tape.position.x;
        scene.add(assembly);
        makeTransportPorts(tape, enamel);
        const ribbon = makeRibbon(tape, reels);
        // Two pairs of spacers join the mouldings clear of the tape path.
        const bolt = machinedPart([[0.015,0.088,0.15],[0.014,0.090,0.2],[0.013,0.091,1.22],
            [0.012,0.091,0.22],[0.011,0.093,1.1],[0.009,0.094],[0,0.094,0.69]], nickel);
        block(bolt, rubber, 0,0.094,0, 0.017,0.001,0.003);
        for (const sign of [-1, 1]) {
            block(tape, enamel, sign * 0.157,0,0.425, 0.037,0.154,0.089);
            block(tape, enamel, sign * 0.372,0,0.430, 0.046,0.154,0.075);
            for (const face of [-1, 1]) {
                const screw = bolt.clone();
                screw.position.set(sign * 0.157,0,0.424);
                screw.rotation.y = sign * 0.55;
                if (face < 0) screw.rotation.z = Math.PI;
                tape.add(screw);
            }
        }

        // Both capstans are fixed in the chassis. The rubber tyres approach the
        // front of the tape on a sliding pressure bar. The tape plane is Z=0.14211.
        const slide = new THREE.Group();
        assembly.add(slide);
        const capstan = machinedPart([[0.031,-0.199,0.12],[0.031,-0.175,0.32],[0.028,-0.171,0.92],
            [0.022,-0.17,0.12],[0.02,-0.168,0.2],[0.02,-0.139,0.62],[0.02,-0.137,1.48],
            [0.02,-0.078,1.23],[0.02,-0.075,0.52],[0.02,-0.057,0.81],[0.017,-0.05,1.42],
            [0.015,-0.05,0.84],[0.014,-0.0504,0.21],[0.013,-0.05,0.87],[0,-0.05,0.66]], nickel);
        block(capstan, rubber, 0,-0.0497,0, 0.026,0.001,0.004);
        const roller = machinedPart([[0.033,-0.165,0.31],[0.042,-0.158,0.6],[0.042,-0.139,0.75],
            [0.042,-0.137,1.82],[0.042,-0.078,1.37],[0.042,-0.076,0.72],[0.042,-0.065],
            [0.038,-0.059,1.55],[0.035,-0.059,0.9],[0.033,-0.06,0.17],[0.031,-0.059],
            [0.023,-0.059],[0.021,-0.059,0.26],[0.018,-0.062,0.12],[0.018,-0.163,0.07]], rubber);
        roller.add(machinedPart([[0.018,-0.174,0.21],[0.018,-0.057,0.42],[0.016,-0.054,1.48],
            [0.014,-0.054,0.34],[0.013,-0.053,1.21],[0.011,-0.053,0.95],[0,-0.053,0.62]], brass));
        block(roller, rubber, 0,-0.0526,0, 0.023,0.001,0.004);
        block(roller, steel, 0,-0.0587,0.027, 0.005,0.001,0.015);
        const drives = ['snippell', 'snippelr'].map((name, i) => {
            const x = i ? 0.26 : -0.26;
            const spindle = scene.getObjectByName(name + 'Drive');
            const shaft = capstan.clone(), wheel = roller.clone();
            shaft.position.set(x, 0, 0.1216);
            wheel.position.set(x, 0, 0.1847);
            assembly.add(shaft);
            slide.add(wheel);
            block(slide, steel, x,-0.178,0.196, 0.085,0.012,0.063);
            return {spindle, shaft, wheel};
        });

        // Head carrier, two guides and a curved polished pole face. The narrow
        // dark line in the middle of the face is the gap in the magnetic circuit.
        block(assembly, steel, 0,-0.190,0.174, 0.261,0.012,0.15);
        const head = new THREE.Group();
        slide.add(head);
        block(head, enamel, 0,-0.123,0.190, 0.228,0.10,0.071);
        const shield = transportPlate(panelRect(new THREE.Shape(),0.17,0.053,0.196,0.006),
            {depth:0.04, bevelSize:0.004, bevelThickness:0.004, bevelSegments:2, curveSegments:3}, steel, 'head');
        shield.rotation.x = -Math.PI / 2;
        shield.position.y = -0.097;
        head.add(shield);
        const face = new THREE.Shape();
        face.moveTo(-0.085,-0.164);
        face.quadraticCurveTo(0,-0.1214,0.085,-0.164);
        face.lineTo(0.085,-0.181);
        face.lineTo(-0.085,-0.181);
        const polished = nickel.clone();
        polished.vertexColors = true;
        const pole = new THREE.Mesh(dressPlate(new THREE.ExtrudeGeometry(face, {
            depth: 0.1, bevelSize: 0.00045, bevelThickness: 0.001, bevelSegments: 1, curveSegments: 22
        }),0.85), polished);
        pole.rotation.x = -Math.PI / 2;
        pole.position.y = -0.158;
        head.add(pole);
        block(head, enamel, 0,-0.107,0.1435, 0.004,0.102,0.002);
        block(head, brass, 0,-0.052,0.197, 0.113,0.003,0.012);
        for (const sign of [-1, 1]) {
            const screw = bolt.clone();
            screw.scale.setScalar(0.8);
            screw.position.set(sign * 0.102,-0.144,0.191);
            screw.rotation.y = sign * 0.52;
            head.add(screw);
        }

        // The pawl lifts off the lip before the lid swings past it.
        const pawl = new THREE.Group();
        assembly.add(pawl);
        const bed = transportPlate(panelRect(new THREE.Shape(),0.192,0.12,0.365,0.018),
            {depth:0.018, bevelSize:0.005, bevelThickness:0.005, bevelSegments:2}, steel, 'bed');
        bed.rotation.x = -Math.PI / 2;
        bed.position.y = 0.02;
        assembly.add(bed);
        block(assembly, rubber, 0,0.043,0.362, 0.137,0.003,0.10);
        for (const sign of [-1, 1]) {
            block(assembly, steel, sign * 0.081,0.046,0.348, 0.014,0.017,0.072);
            const stud = bolt.clone();
            stud.position.set(0.081 * sign,-0.039,0.4);
            stud.rotation.y = 0.8 * sign;
            assembly.add(stud);
        }
        const key = transportPlate(panelRect(new THREE.Shape(),0.124,0.085,0.296,0.012),
            {depth:0.014, bevelSize:0.005, bevelThickness:0.004, bevelSegments:3}, steel, 'key');
        key.rotation.x = -Math.PI / 2;
        key.position.y = 0.043;
        pawl.add(key);
        block(pawl, brass, 0,0.032,0.258, 0.134,0.017,0.019);
        const rib = dressPlate(new THREE.ExtrudeGeometry(panelRect(new THREE.Shape(),0.092,0.004,0,0.002),
            {depth:0.0018, bevelSize:0.0012, bevelThickness:0.0012, bevelSegments:2, curveSegments:3}));
        const ridge = nickel.clone();
        ridge.vertexColors = true;
        for (let i = -1; i <= 1; i++) {
            const strip = new THREE.Mesh(rib, ridge);
            strip.rotation.x = -Math.PI / 2;
            strip.position.set(0,0.061,0.299 + i * 0.014);
            pawl.add(strip);
        }
        // Anchor the return spring in a lip behind the slider. The wire clears
        // the bed even when compressed by the cam as the door opens.
        block(assembly, steel, 0,0.05,0.408, 0.046,0.017,0.008);
        const coil = [];
        for (let i = 0; i <= 80; i++) {
            const a = i * Math.PI / 8;
            coil.push(new THREE.Vector3(Math.cos(a) * 0.0067, Math.sin(a) * 0.0067, 0.062 * i / 80));
        }
        const spring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil),80,0.0018,6), brass);
        spring.position.set(0,0.0535,0.343);
        assembly.add(spring);
        let engagement = 0;
        function update(state, dt, now, openness, speed = 0) {
            const loaded = tape.visible && tape.position.y < -0.106;
            const engage = loaded && state.playing && !state.handWinding && openness < 0.001 && now >= (state.seekUntil ?? 0);
            engagement += ((engage ? 1 : 0) - engagement) * (1 - Math.exp(-dt * 25));
            if (engagement < 0.001) engagement = 0;
            if (engagement > 0.999) engagement = 1;
            slide.position.z = (1 - engagement) * 0.021;
            head.position.y = (engagement - 1) * 0.010;
            for (let i = 0; i < 2; i++) {
                const {spindle, shaft, wheel} = drives[i];
                if (loaded) spindle.rotation.y = state.side === 'B' ? -reels[1 - i].rotation.y : reels[i].rotation.y;
                shaft.rotation.y += speed * dt / 0.02;
                wheel.rotation.y -= speed * dt / 0.042 * engagement;
            }
            if (tape.visible) ribbon(state.handWinding || speed !== 0 ? 1 : engagement);
            const release = Math.min(1, openness * 45);
            pawl.position.z = 0.046 * release - 0.019 * Math.min(1, openness * 2);
            pawl.position.y = 0.012 * Math.sin(Math.PI * release);
            spring.position.z = 0.343 + pawl.position.z;
            spring.scale.z = (0.405 - spring.position.z) / 0.062;
        }
        return {update, key, bed};
    }

    // lid
    // Fine wear on the window is fixed to the glass. Reflections follow the eye.
    function lidWear() {
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 512;
        const c = canvas.getContext('2d');
        const random = finishRandom(7243);
        c.strokeStyle = c.fillStyle = '#fff';
        // Smears are strongest against the seal, which is hard to wipe clean.
        for (let i = 0; i < 80; i++) {
            const x = random() * 1024, y = random() * 512;
            const rim = Math.min(x, 1024 - x, y, 512 - y);
            const smudge = c.createRadialGradient(x, y, 0, x, y, 12 + random() * 96);
            smudge.addColorStop(0, '#fff');
            smudge.addColorStop(1, '#fff0');
            c.fillStyle = smudge;
            c.globalAlpha = (rim < 42 ? 0.19 : 0.045) * random();
            c.fillRect(x-110, y-110, 220, 220);
        }
        c.fillStyle = '#fff';
        for (let i = 0; i < 1800; i++) {
            const x = random() * 1024, y = random() * 512;
            c.globalAlpha = 0.09 + random() * 0.53;
            if (i > 120) {
                c.fillRect(x, y, random() * 2 + 0.4, 1.2);
                continue;
            }
            const a = random() * Math.PI, length = 9 + random() ** 3 * 124;
            const dx = Math.cos(a) * length, dy = Math.sin(a) * length;
            c.beginPath();
            c.lineWidth = 0.56 + random() * 0.92;
            c.moveTo(x, y);
            c.quadraticCurveTo(x + dx * 0.36, y + dy * 0.51, x + dx, y + dy);
            c.stroke();
        }
        // Broken whorls near the edges where fingers catch the lid.
        for (const [x, y, angle] of [[890,430,0.75],[85,70,-0.43],[980,275,0.15]]) {
            c.save();
            c.translate(x, y);
            c.rotate(angle);
            c.lineWidth = 1.9;
            for (let i = 1; i < 22; i++) {
                c.globalAlpha = (1 - i / 22) * (0.22 + random() * 0.46);
                c.setLineDash([random() * 29 + 10, random() * 12 + 1, random() * 19 + 21, 3]);
                c.beginPath();
                c.ellipse(3 * Math.sin(i / 4), i, 4.1 * i, 6.4 * i, 0, random(), Math.PI * (1.45 + random() * 0.55));
                c.stroke();
            }
            c.restore();
        }
        return finishTexture(canvas);
    }

    function makeLidGlass(door) {
        // The lip is at y=.019. Seat the edges under it and bow the centre out.
        const pane = new THREE.PlaneGeometry(1.1, 0.526, 32, 16);
        const {position, uv} = pane.attributes;
        for (let i = 0; i < position.count; i++) {
            const x = 2 * uv.getX(i) - 1, y = 2 * uv.getY(i) - 1;
            position.setZ(i, 0.022 * (1 - x*x) * (1 - y*y));
        }
        pane.computeVertexNormals();
        const glass = new THREE.Mesh(pane, new THREE.ShaderMaterial({
            side: THREE.DoubleSide, transparent: true, depthWrite: false,
            uniforms: {wear: {value: lidWear()}, light: {value: 0}},
            vertexShader: `
                varying vec2 st;
                varying vec3 eye, surface;
                void main() {
                    vec4 pos = modelViewMatrix * vec4(position, 1.);
                    st = uv;
                    surface = normalMatrix * normal;
                    eye = -pos.xyz;
                    gl_Position = projectionMatrix * pos;
                }`,
            fragmentShader: `
                uniform sampler2D wear;
                uniform float light;
                varying vec2 st;
                varying vec3 eye, surface;
                void main() {
                    vec3 n = normalize(surface);
                    vec3 v = normalize(eye);
                    vec3 r = reflect(-v, n);
                    float grazing = pow(1. - abs(dot(n, v)), 2.);
                    vec2 edge = abs(st * 2. - 1.);
                    float rim = smoothstep(.83, 1., max(edge.x,edge.y));
                    float scar = texture2D(wear, st).a;
                    float band = st.x + st.y * .32 - r.x * .33 + r.y * .42;
                    float shine = smoothstep(.22,.235,band) * (1. - smoothstep(.25,.55,band))
                        + .45 * (1. - smoothstep(.003,.012,abs(band-.195)));
                    float bright = .018 + .095 * shine + .16 * grazing + scar * (.32 + .44 * shine + .24 * grazing);
                    vec2 f = (st - vec2(.085,.18) + r.xy * vec2(.08,.27)) * vec2(3.2,1.3);
                    float amber = light * .16 * exp(-6. * dot(f,f));
                    float shade = .055 + .23 * rim + .12 * grazing;
                    vec3 sum = vec3(.025,.034,.033) * shade + vec3(.82,.93,1.) * bright + vec3(1.,.44,.12) * amber;
                    float opacity = shade + bright + amber;
                    gl_FragColor = vec4(sum / opacity, min(opacity,.8));
                }`
        }));
        glass.rotation.x = -Math.PI / 2;
        glass.position.set(0.6725, 0.012, -0.22);
        glass.renderOrder = 6;
        door.attach(glass);
        return glass;
    }

    // meters
    function decodeLevels(buffer) {
        const start = 4 + new DataView(buffer).getUint32(0, true);
        const header = new TextDecoder().decode(new Uint8Array(buffer, 4, start - 4));
        const {hz, tracks} = JSON.parse(header);
        const samples = new Uint8Array(buffer, start);
        if (!(hz > 0) || !tracks) throw new Error('Invalid meter header');
        return (id, seconds, volume, channel) => {
            const row = tracks[id];
            if (!Array.isArray(row)) return 0;
            const [offset, count] = row;
            if (seconds < 0 || seconds * hz >= count || offset + count * 2 > samples.length) return 0;
            // Each stored value describes a window centred half a sample from its start.
            const frame = clamp(seconds * hz - 0.5, 0, count - 1);
            const i = Math.floor(frame);
            const a = offset + 2 * i + channel;
            const b = i + 1 < count ? a + 2 : a;
            return (samples[a] + (samples[b] - samples[a]) * (frame - i)) * volume / 255;
        };
    }

    const vuSweep = 1.045;
    const vuHeadroom = 10 ** (3 / 20);
    const vuAngle = level => (2 * level - 1) * vuSweep;

    function paintMeter(channel) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 512;
        const c = canvas.getContext('2d');
        const paper = c.createRadialGradient(252, 283, 37, 256, 256, 257);
        for (const [t, color] of [[0,'#ffe5af'],[0.57,'#f9d690'],[0.8,'#eab059'],
            [0.91,'#975222'],[0.98,'#442917'],[1,'#231406']]) paper.addColorStop(t, color);
        c.fillStyle = paper;
        c.fillRect(0, 0, 512, 512);
        const random = finishRandom(channel === 'L' ? 764 : 2068);
        for (let i = 0; i < 75; i++) {
            const a = random() * Math.PI * 2, r = 228 + random() * 24;
            const x = 256 + r * Math.cos(a), y = 256 + r * Math.sin(a);
            const foxing = c.createRadialGradient(x, y, 0, x, y, 6 + random() ** 3 * 68);
            foxing.addColorStop(0, '#6927016b');
            foxing.addColorStop(1, '#78451c00');
            c.fillStyle = foxing;
            c.fillRect(x-76,y-76,152,152);
        }
        printGrain(c, 512, 512, 0.39, channel === 'L' ? 17 : 141);
        c.translate(256, 320);
        const ink = '#322114', red = '#ad250f';
        const angleAt = db => vuAngle(10 ** (db / 20) / vuHeadroom);
        function arc(radius, start, end, width, color) {
            c.beginPath();
            c.arc(0, 0, radius, start - Math.PI / 2, end - Math.PI / 2);
            c.lineWidth = width;
            c.strokeStyle = color;
            c.stroke();
        }
        arc(199, -vuSweep, angleAt(0), 6, ink);
        arc(202, angleAt(0), vuSweep, 24, red);
        arc(146, -vuSweep, vuSweep, 2, '#723f24cc');
        arc(139, -vuSweep, vuSweep, 1.5, '#713f247a');
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = 'bold 49px Arial';
        for (const db of [-Infinity,-20,-15,-10,-8,-7,-6,-5,-4,-3,-2,-1,0,1,2,3]) {
            const label = [-20,-10,-5,0,3].includes(db);
            c.save();
            c.rotate(angleAt(db));
            c.fillStyle = db > 0 ? red : ink;
            c.fillRect(-4, -212, 8, label ? 52 : 26);
            if (label) c.fillText(db === 3 ? '+3' : String(db), 0, -240, 70);
            c.restore();
        }
        c.fillStyle = '#704020';
        c.font = 'bold 62px Georgia';
        c.fillText('VU', 0, -81);
        c.fillStyle = ink;
        c.font = 'bold 72px Arial';
        c.fillText(channel, 0, 95);
        for (const x of [-116, 54]) c.fillRect(x, 91, 62, 6);
        const socket = c.createRadialGradient(2, 6, 34, 3, 9, 76);
        socket.addColorStop(0, '#2f1506cc');
        socket.addColorStop(1, '#43230500');
        c.fillStyle = socket;
        c.fillRect(-82,-82,164,164);
        for (let i = 0; i < 550; i++) {
            c.fillStyle = i % 3 === 0 ? '#fff1be80' : '#57280570';
            c.fillRect(random() * 512 - 256, random() * 512 - 320, 1 + random() * 2.8, 1 + random());
        }
        // The inside edge of the bezel casts a shadow onto the paper.
        c.strokeStyle = '#281808';
        c.shadowColor = '#29130a';
        c.shadowBlur = 34;
        c.shadowOffsetY = 18;
        c.lineWidth = 19;
        c.beginPath();
        c.arc(0, -64, 259, 0, 2 * Math.PI);
        c.stroke();
        return finishTexture(canvas, true);
    }

    // Convex watch glass. The reflected highlights move over the curvature as the
    // viewer turns the deck, independently of the paper and the hand underneath.
    function instrumentGlass() {
        const radius = 0.335;
        return new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 10, 0, Math.PI * 2,
            0, Math.asin(0.118 / radius)), new THREE.ShaderMaterial({
            transparent: true, depthWrite: false,
            vertexShader: `
                varying vec3 eye;
                varying vec3 surface;
                void main() {
                    vec4 pos = modelViewMatrix * vec4(position, 1.);
                    eye = -pos.xyz;
                    surface = normalMatrix * normal;
                    gl_Position = projectionMatrix * pos;
                }`,
            fragmentShader: `
                varying vec3 eye;
                varying vec3 surface;
                void main() {
                    vec3 n = normalize(surface);
                    vec3 v = normalize(eye);
                    vec3 r = reflect(-v, n);
                    float bevel = pow(1. - max(dot(n, v), 0.), 2.);
                    float stripe = r.y - 0.36 * r.x;
                    float soft = smoothstep(0.26, 0.29, stripe) * (1. - smoothstep(0.34, 0.6, stripe));
                    float line = 1. - smoothstep(0.0, 0.018, abs(stripe - 0.64));
                    float glint = pow(max(0., dot(r, normalize(vec3(-0.41, 0.4, 0.84)))), 160.);
                    gl_FragColor = vec4(1., 0.96, 0.85, 0.024 + 0.14*soft + 0.18*line + 0.5*glint + 0.55*bevel);
                }`
        }));
    }

    function panelRect(path, w, h, z, r) {
        const l = -w / 2, right = w / 2, b = -z - h / 2, t = -z + h / 2;
        path.moveTo(l + r, b);
        path.lineTo(right - r, b);
        path.quadraticCurveTo(right, b, right, b + r);
        path.lineTo(right, t - r);
        path.quadraticCurveTo(right, t, right - r, t);
        path.lineTo(l + r, t);
        path.quadraticCurveTo(l, t, l, t - r);
        path.lineTo(l, b + r);
        path.quadraticCurveTo(l, b, l + r, b);
        return path;
    }

    function makeMeters(scene) {
        const panel = new THREE.Group();
        panel.position.set(-0.433, 0, -0.027);
        scene.add(panel);
        const steel = brushedSteel();
        const brass = deckFinish(new THREE.MeshStandardMaterial({color: 0x4d290b, roughness: 0.43, metalness: 0.54}), 'brass');
        const black = deckFinish(new THREE.MeshStandardMaterial({color: 0x030302, roughness: 0.64}), 'rubber');
        const shape = panelRect(new THREE.Shape(), 0.62, 0.598, 0, 0.026);
        const sockets = [-0.152, 0.152];
        for (const x of sockets) {
            const hole = new THREE.Path();
            hole.absarc(x, 0.151, 0.119, 0, Math.PI * 2, true);
            shape.holes.push(hole);
        }
        shape.holes.push(panelRect(new THREE.Path(), 0.58, 0.3, 0.139, 0.017));
        const plate = transportPlate(shape, {
            depth: 0.033, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 24
        }, steel, 'meters');
        plate.rotation.x = -Math.PI / 2;
        panel.add(plate);
        const screwMetal = deckFinish(new THREE.MeshStandardMaterial({color:0x28251e, roughness:0.54, metalness:0.65}), 'steel');
        const fastener = machinedPart([[0.019,0.038,0.2],[0.018,0.041,0.55],[0.016,0.042,0.1],
            [0.015,0.045,1.3],[0.012,0.049,2],[0.011,0.049],[0,0.049]], screwMetal);
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.001, 0.0045), black);
        slot.position.y = 0.049;
        fastener.add(slot);
        for (const x of [-0.283, 0.283]) {
            for (const z of [-0.272, -0.043]) {
                const screw = fastener.clone();
                screw.position.set(x, 0, z);
                screw.rotation.y = x * 14 + z * 8;
                panel.add(screw);
            }
        }
        const counter = makeCounter(panel);

        const dial = new THREE.Group();
        // Rolled outer rim, thin brass retainer, then a deep black well.
        dial.add(machinedPart([[0.144,0.038,0.22],[0.144,0.048,0.45],[0.142,0.058,1.1],
            [0.139,0.063,1.5],[0.137,0.065,2.4],[0.134,0.066,0.5],[0.132,0.067,0.28],
            [0.128,0.063],[0.127,0.04]], steel));
        dial.add(machinedPart([[0.133,0.063,0.4],[0.13,0.068,1.4],[0.126,0.069,1],
            [0.123,0.066,0.6],[0.121,0.061,0.3]], brass));
        dial.add(turnedPart([[0.124,0.066],[0.119,0.064],[0.116,0.058],[0.116,0.02]], black));
        const glass = instrumentGlass();
        glass.position.y = 0.083 - 0.335;
        dial.add(glass);
        const spindle = turnedPart([[0.021,0.036],[0.021,0.052],[0.018,0.057],[0,0.057]], black);
        spindle.add(turnedPart([[0.012,0.056],[0.011,0.06],[0.008,0.062],[0,0.062]], brass));
        spindle.position.z = 0.029;
        dial.add(spindle);
        const pointer = new THREE.Shape();
        pointer.moveTo(-0.005, -0.021);
        pointer.lineTo(-0.0031, 0.101);
        pointer.lineTo(0.0031, 0.101);
        pointer.lineTo(0.005, -0.021);
        const needle = new THREE.Mesh(new THREE.ShapeGeometry(pointer),
            new THREE.MeshBasicMaterial({color: 0x540300}));
        needle.rotation.x = -Math.PI / 2;
        needle.position.set(0, 0.046, 0.029);
        const shade = needle.clone();
        shade.material = new THREE.MeshBasicMaterial({color: 0x100600, transparent: true, opacity: 0.36, depthWrite: false});
        shade.position.set(0.005, 0.029, 0.035);
        shade.renderOrder = 1;
        glass.renderOrder = 2;
        const meters = sockets.map((x, channel) => {
            const instrument = dial.clone();
            instrument.position.set(x, 0, -0.151);
            const face = new THREE.Mesh(new THREE.CircleGeometry(0.118, 64),
                new THREE.MeshBasicMaterial({map: paintMeter(channel ? 'R' : 'L')}));
            face.rotation.x = -Math.PI / 2;
            face.position.y = 0.026;
            const mesh = needle.clone(), shadow = shade.clone();
            instrument.add(face, mesh, shadow);
            panel.add(instrument);
            return {mesh, shadow, face, channel, level: 0, velocity: 0};
        });

        return function update(state, dt, heat) {
            counter(state, heat);
            const audible = read && state.playing && !state.audio?.muted && !state.audio?.seeking;
            const seconds = state.seconds;
            for (const meter of meters) {
                const rms = audible ? read(state.track.id, seconds, state.volume, meter.channel) : 0;
                // 0 VU at 0.19 RMS, with 3 dB of headroom. Critically damped movement,
                // integrated analytically to keep the needles stable at low frame rates.
                const target = clamp(rms / (0.19 * vuHeadroom), 0, 1);
                const rate = target > meter.level ? 22 : 14;
                const offset = meter.level - target;
                const c = meter.velocity + rate * offset;
                const decay = Math.exp(-rate * dt);
                meter.level = target + (offset + c * dt) * decay;
                meter.velocity = (meter.velocity - rate * c * dt) * decay;
                meter.shadow.rotation.z = meter.mesh.rotation.z = -vuAngle(clamp(meter.level, 0, 1));
                meter.face.material.color.setRGB(0.24 + 0.76 * heat, 0.21 + 0.79 * heat, 0.19 + 0.81 * heat);
            }
            return (meters[0].level + meters[1].level) * 0.5;
        };
    }

    // deck
    // All dimensions below are in scene units after applying cassette.glb's root scale.
    // Top is +Y, the transport keys are at +Z. Artwork lives on the moving parts.
    function turnedPart(profile, material) {
        const points = profile.map(([radius, y]) => new THREE.Vector2(radius, y));
        return new THREE.Mesh(new THREE.LatheGeometry(points, 48), material);
    }

    function deckSurface(parent, x, y, z, width, height, pixels, rows) {
        const canvas = document.createElement('canvas');
        canvas.width = pixels;
        canvas.height = rows;
        const map = new THREE.CanvasTexture(canvas);
        map.colorSpace = THREE.SRGBColorSpace;
        map.generateMipmaps = false;
        map.minFilter = THREE.LinearFilter;
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
            new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
        plane.rotation.x = -Math.PI / 2;
        plane.position.set(x, y, z);
        parent.add(plane);
        return { plane, canvas, ctx: canvas.getContext('2d'), map };
    }

    // The original GLB only has moulded detail on the front. Reuse that half for
    // both sides, meeting at the seam in the local Z axis of the cassette mesh.
    function makeShell(tape, shell) {
        tape.attach(shell);
        const geometry = shell.geometry;
        geometry.computeBoundingBox();
        const seam = geometry.boundingBox.getCenter(new THREE.Vector3()).z;
        const pos = geometry.attributes.position;
        const indices = geometry.index.array;
        const front = [];
        for (let i = 0; i < indices.length; i += 3) {
            const a = indices[i], b = indices[i + 1], c = indices[i + 2];
            if (Math.max(pos.getZ(a), pos.getZ(b), pos.getZ(c)) > seam) front.push(a, b, c);
        }
        geometry.setIndex(front);
        for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.max(seam, pos.getZ(i)));
        const reverse = new THREE.Group();
        reverse.rotation.z = Math.PI;
        const back = shell.clone();
        reverse.add(back);
        tape.add(reverse);
        return back;
    }

    function makeTape(scene, model, state) {
        const tape = new THREE.Group();
        tape.position.set(0.65197, -0.10788, -0.19889);
        scene.add(tape);
        const shell = model.getObjectByName('changeButton');
        const back = makeShell(tape, shell);
        const finishShell = makeShellFinish(tape, shell, back);
        model.getObjectByName('nameoncas').visible = false;
        // Both prints stay on the shell through the entire turn.
        const faces = ['A', 'B'].map((side, i) => {
            const face = new THREE.Group();
            face.rotation.z = Math.PI * i;
            tape.add(face);
            const label = deckSurface(face, 0, 0.092, -0.209, 0.976, 0.164, 1400, 300);
            const stock = label.map;
            stock.generateMipmaps = true;
            stock.minFilter = THREE.LinearMipmapLinearFilter;
            stock.anisotropy = 4;
            label.plane.material = deckFinish(new THREE.MeshStandardMaterial({
                map: stock, color: 0x62615e, transparent: true, depthWrite: false, roughness: 0.94
            }), 'paper');
            label.plane.renderOrder = 3;
            const slot = deckSurface(face, 0, 0.072, 0, 0.314, 0.127, 400, 162);
            slot.plane.renderOrder = 3;
            paintWindow(slot.ctx);
            return { side, label };
        });
        function label() {
            if (!state.tape) return;
            let tint;
            for (const face of faces) {
                tint = drawTapeLabel(face.label.canvas, state.tape, face.side);
                face.label.map.needsUpdate = true;
            }
            finishShell(state.tape, tint);
        }
        label();

        const reels = makeReels(scene, model, tape);
        const wind = makeWinding(tape, reels, state);
        if (bench) {
            wind.tick(0, 0);
            return;
        }
        const mechanism = makeMechanism(scene, model, tape, reels);
        let pencil;
        function tool(index, angle) {
            if (index == null || !state.tape?.pencil) {
                if (pencil) pencil.visible = false;
                return;
            }
            pencil ??= makeWindingPencil(tape);
            const face = state.side === 'B' ? -1 : 1;
            pencil.visible = true;
            pencil.rotation.order = 'ZYX';
            pencil.rotation.z = face === 1 ? 0 : Math.PI;
            pencil.rotation.y = angle ?? 0;
            pencil.position.set((index ? 0.276 : -0.276) + face * 0.042 * Math.cos(angle ?? 0),
                face * 0.084, -0.042 * Math.sin(angle ?? 0));
        }
        // Keep the new transport ports clickable on both sides.
        const ports = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.176, 0.205),
            new THREE.MeshBasicMaterial({visible: false}));
        ports.position.z = 0.366;
        ports.name = 'changeButton';
        tape.add(ports);
        return {tape, shell, back, ports, wind, mechanism, label, tool};
    }

    function assembleDeck(body, model, state, parts) {
        model.position.set(0.65, 0, -0.2);
        model.scale.setScalar(15);
        body.add(model);
        model.updateMatrixWorld(true);
        model.traverse(part => {
            if (!part.isMesh) return;
            part.receiveShadow=true;
            parts?.push(part);
        });
        const door = model.getObjectByName('ejectButton');
        dressHousing(model, door);
        const closed = door.quaternion.clone();
        const glass = makeLidGlass(door);
        const keys = makeKeys(model);
        for(const [part,key] of keys){
            part.castShadow=true;
            key.center=part.geometry.boundingBox.getCenter(new THREE.Vector3());
        }
        const cassette = makeTape(body, model, state);
        parts?.push(glass, cassette.back, cassette.ports, cassette.mechanism.key, cassette.mechanism.bed);
        const meters = makeMeters(body);
        return {door,closed,glass,keys,cassette,meters};
    }

    async function benchModel() {
        const model=await unpackDeck();
        const body=new THREE.Group();
        try {
            const {glass, meters}=assembleDeck(body, model, state);
            meters(state,0,1);
            glass.material.uniforms.light.value=.7;
            // Система координат верстака. Лицевая панель смотрит по +Z, клавиши внизу.
            body.rotation.x=Math.PI/2;
            body.position.sub(new THREE.Box3().setFromObject(body).getCenter(new THREE.Vector3()));
            const root=new THREE.Group();
            root.add(body);
            root.updateMatrixWorld(true);
            return root;
        } catch(error) {
            release(body);
            throw error;
        }
    }

    function createDeck(canvas, state, onClick, refresh, failed) {
        const scene = new THREE.Scene();
        const body = new THREE.Group();
        scene.add(body);
        const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 32);
        const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        let disposed=false;
        const hint=canvas.parentNode.querySelector('.ct-hint');
        const parts=[];
        let door,glass,closed,cassette,keys,meters,loading=false;
        let lastFrame,hovered,down,pulse,grip;
        let ignition,hiddenAt=-Infinity;
        let shutdown,kickAt=-Infinity,moving=false;
        // Сохраняем яркость, заданную в сцене r128, при физическом освещении r160.
        scene.add(new THREE.HemisphereLight(0xfff8ea, 0xbcb2a7, 0.82));
        const keyLight = new THREE.DirectionalLight(0xfff3e1, 0.98);
        keyLight.position.set(-2, 4, 3);
        scene.add(keyLight);
        const rim = new THREE.DirectionalLight(0xccdaff, 0.64);
        rim.position.set(1, 2, -3);
        scene.add(rim);
        const tubeLight = new THREE.PointLight(0xff3308, 0, 0.58);
        tubeLight.position.set(-0.433, 0.17, 0.11);
        const dialLight = new THREE.PointLight(0xff771f, 0, 0.55);
        dialLight.position.set(-0.433, 0.2, -0.182);
        scene.add(tubeLight, dialLight);

        for(const light of [keyLight,rim,...scene.children.filter(n=>n.isHemisphereLight)])light.intensity*=Math.PI;
        // От клавиш падает тень на корпус и соседние колпачки. Пересчитываем
        // карту только во время хода пружин, чтобы не нагружать проигрывание.
        renderer.shadowMap.enabled=true;
        renderer.shadowMap.autoUpdate=false;
        renderer.shadowMap.type=THREE.PCFSoftShadowMap;
        keyLight.castShadow=true;
        keyLight.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?512:1024);
        keyLight.shadow.normalBias=.001;
        Object.assign(keyLight.shadow.camera,{left:-1.9,right:1.9,bottom:-1.9,top:1.9,near:2,far:8});
        keyLight.shadow.camera.updateProjectionMatrix();
        const keyGlow=new THREE.PointLight(0xffbb78,0,.33);
        scene.add(keyGlow);
        let jack,cleanupB;
        function load() {
            loading = true;
            Promise.all([unpackDeck(),lettering]).then(([model])=>{
                if(disposed){release(model);return;}
                loading = false;
                ({door,closed,glass,keys,cassette,meters}=assembleDeck(body, model, state, parts));
                renderer.shadowMap.needsUpdate=true;
                jack = api.makeJack?.(body, parts);
                state.ready = true;
                if (state.visible) show();
                refresh();
            }).catch(error=>{
                loading = false;
                failed(error);
            });
        }

        function resize(){
            const w=canvas.clientWidth,h=canvas.clientHeight;
            if(!w||!h||disposed)return;
            renderer.setPixelRatio(window.vmQuality?.resolution(canvas,2)??Math.min(2,Math.max(1.6,window.devicePixelRatio||1)));
            renderer.setSize(w,h,false);
            camera.aspect=w/h;
            camera.updateProjectionMatrix();
            radius=Math.max(4.44,5.67/camera.aspect);
        }
        const observer=new ResizeObserver(resize);
        observer.observe(canvas);
        window.addEventListener('vm-quality',resize);
        function show() {
            shutdown = null;
            if (!state.ready) {
                if (!loading) load();
                return;
            }
            resize();
            lastFrame = performance.now();
            if (ignition == null || (!state.playing && lastFrame - hiddenAt > 2000)) ignition = lastFrame;
            hiddenAt = Infinity;
            if(!cleanupB&&window.vollmondInspect){
                const redraw=()=>{if(!disposed&&state.visible)window.vmRenderModel(renderer,scene,camera)};
                cleanupB=window.vollmondInspect({T:THREE,root:body,renderer,camera,redraw,host:canvas.parentNode,kind:'device'})||(()=>{});
            }
            renderer.setAnimationLoop(frame);
        }
        function finish() {
            const { done } = state.motion;
            state.motion = null;
            done?.();
            refresh();
        }
        function hide() {
            cleanupB?.();cleanupB=null;
            endWinding();
            if (shutdown != null) ignition = null;
            shutdown = null;
            hiddenAt = performance.now();
            renderer.setAnimationLoop(null);
            down = pulse = null;
            drag.clear();
            clearHover();
            if (!disposed && state.motion) finish();
        }
        function move(kind, ms, done) {
            endWinding();
            clearHover();
            state.motion = { kind, ms, done, start: performance.now() };
        }
        const smooth = t => t * t * (3 - 2 * t);
        function animateDeck(now, dt) {
            if (state.motion && now - state.motion.start >= state.motion.ms) finish();
            if (down?.direction && now >= down.next && !state.motion) {
                if (!down.held) effect(state.buttons[down.action + 'Button']?.sound);
                down.held = true;
                seek(down.direction, now - down.start > 2300 ? 30 : 10);
                down.next = now + 225;
            }
            const m = state.motion;
            const t = m ? clamp((now - m.start) / m.ms, 0, 1) : 1;
            const animate = !paused();
            jack?.(state.speaker, dt, animate);
            let openness = state.lid ? 1 : 0;
            if (m?.kind === 'lid') {
                if (!animate) openness = state.lid ? smooth(t) : 1 - smooth(t);
                else if (state.lid) {
                    // Spring-loaded hinge, with a short rebound at its travel stop.
                    const u = smooth(t) - 1;
                    openness = 1 + 2.04 * u ** 3 + 1.04 * u ** 2;
                } else {
                    openness = t < 0.78 ? 1 - smooth(t / 0.78) : 0.014 * Math.sin(Math.PI * (t - 0.78) / 0.22) ** 2;
                }
            }
            door.quaternion.copy(closed);
            door.rotateY(-Math.PI * 0.54 * openness);
            const motor = state.playing || now < state.seekUntil;
            if (motor && !moving) kickAt = now;
            moving = motor;
            const age = Math.min(now - kickAt, 400);
            const kick = animate && age < 400 ? (1 - age / 400) ** 2 : 0;
            const pressed=animate&&(down?.key||pulse?.action||shownKey);
            const weight=pressed?.009:0;
            body.position.x = 0.003 * kick * Math.sin(age * 0.08);
            body.rotation.z = 0.002 * kick * Math.sin(age * 0.067)+weight;
            if (pulse && now > pulse.until) pulse = null;
            if(animateKeys(keys, state, down?.key || pulse?.action, dt, now)){
                renderer.shadowMap.needsUpdate=true;
                keyGlow.intensity=0;
                for(const [part,key] of keys)if(key.depth>0&&key.action===shownKey){
                    part.localToWorld(keyGlow.position.copy(key.center));
                    keyGlow.position.y+=.115;
                    keyGlow.intensity=key.depth*.022;
                }
            }
            if(!shownKey)keyGlow.intensity=0;
            const {tape, wind, mechanism} = cassette;
            tape.visible = !!state.tape;
            let speed = 0;
            if (tape.visible) {
                const side = state.side === 'B' ? 1 : 0;
                let turn = side, lift = 0, slide = 0;
                if (state.feed!=null) {
                    const f=1-state.feed;
                    lift=.76*smooth(clamp(f*3,0,1));
                    slide=.59*smooth(clamp((f-.25)/.75,0,1));
                } else if (m?.kind === 'flip') {
                    const f = smooth(clamp((t - 0.24) / 0.52, 0, 1));
                    turn = side ? f : 1 - f;
                    lift = 0.96 * smooth(clamp(Math.min(t, 1 - t) / 0.31, 0, 1));
                } else if (m?.kind === 'insert' || m?.kind === 'remove') {
                    const f = m.kind === 'insert' ? 1 - t : t;
                    lift = 0.78 * smooth(clamp(f * 2, 0, 1));
                    slide = 3.2 * smooth(clamp((f - 0.34) / 0.66, 0, 1));
                }
                tape.position.y = -0.10788 + lift;
                tape.position.z = -0.19889 + slide;
                tape.rotation.z = Math.PI * turn;
                const sway = animate && (m?.kind === 'insert' || m?.kind === 'remove') ? lift * Math.sin(t * 2 * Math.PI) : 0;
                tape.rotation.x = 0.085 * sway+(state.feed!=null?.21*lift:0);
                tape.rotation.y = -0.054 * sway;
                speed = wind.tick(dt, now);
            }
            mechanism.update(state, dt, now, openness, speed);
            const fade = shutdown == null ? 1 : 1 - smooth(clamp((now - shutdown) / 280, 0, 1));
            const heat = animate ? fade * smooth(clamp((now - ignition) / 1080, 0, 1)) : 1;
            const level = meters(state, dt, heat);
            const energy = paused() ? 0 : level;
            tubeLight.intensity = .115 * heat * (3.4 + 2.65 * energy);
            dialLight.intensity = .115 * heat * (1.45 + 1.1 * energy);
            glass.material.uniforms.light.value = heat * (1 - clamp(openness, 0, 1)) * (0.7 + 0.5 * energy);
        }

        const allowFrame=window.vmQuality?.gate(canvas)??(()=>true);
        function frame(now) {
            if(!allowFrame(now))return;
            const dt = clamp((now - lastFrame) / 1000, 0, 0.1);
            lastFrame = now;
            cameraUpdate(now,dt);
            animateDeck(now, dt);
            if(!disposed) window.vmRenderModel(renderer,scene,camera);
        }

        function pointRay(event) {
            const bounds = canvas.getBoundingClientRect();
            pointer.set((event.clientX - bounds.left) * 2 / bounds.width - 1,
                1 - (event.clientY - bounds.top) * 2 / bounds.height);
            raycaster.setFromCamera(pointer, camera);
            return raycaster.ray;
        }
        function pick(event) {
            if (!state.ready || state.motion || !state.visible || shutdown != null) return;
            const ray = pointRay(event);
            const hit = raycaster.intersectObjects(parts, false).find(({object}) =>
                object.visible && (object.name !== 'changeButton' || cassette.tape.visible));
            if (!hit) return;
            const part = hit.object;
            if (part.userData.jack) return {part, action:'jack', text:state.speaker ? 'Подключить наушники' : 'Вынуть штекер'};
            const key = keys.get(part);
            if (key) {
                const blocked = keyBlock(state, key.action);
                const title = key.action === 'pause' && state.pauseLocked ? 'Продолжить' : key.title;
                return {part, action: key.action, text: blocked || title, blocked};
            }
            const tapeHit = ['changeButton', 'snippell', 'snippelr'].includes(part.name);
            if (part === door || part === glass || part === cassette.mechanism.key ||
                part === cassette.mechanism.bed || (tapeHit && !state.lid)) {
                return {part: door, action: 'eject', text: state.lid ? 'Закрыть крышку' : 'Открыть крышку'};
            }
            if (tapeHit && state.tape) {
                const contact = reelContact(ray, cassette.tape, state.side);
                if (contact?.radius < 0.11 && state.track?.lengthOnSide) {
                    return {part: cassette.shell, action: 'wind', contact, text: 'Вращайте бобину · против часовой стрелки — вперёд'};
                }
                return {part: cassette.shell, action: 'remove', text: 'Извлечь кассету'};
            }
        }
        function clearHover() {
            if (hovered) hovered.material.emissive.setHex(0);
            hovered = null;
            canvas.style.cursor = 'grab';
            hint.hidden = true;
        }
        function hover(event) {
            const item = pick(event);
            if (!item) return clearHover();
            if (hovered !== item.part) {
                clearHover();
                hovered = item.part;
                hovered.material.emissive.setHex(0x261506);
            }
            canvas.style.cursor = item.blocked ? 'not-allowed' : item.contact ? 'grab' : 'pointer';
            showHint(event, item.text);
        }
        function showHint(event, text) {
            hint.textContent = text;
            hint.hidden = false;
            const box=canvas.getBoundingClientRect();
            hint.style.left=clamp(event.clientX-box.left+12,4,box.width-hint.offsetWidth-5)+'px';
            hint.style.top=clamp(event.clientY-box.top+15,4,box.height-hint.offsetHeight-5)+'px';
        }

        // Координаты камеры зависят от размера карточки, в том числе в полноэкранном режиме.
        const target=new THREE.Vector3(), aim=new THREE.Vector3(), pan=new THREE.Vector3();
        const drag=new Map(), spherical=new THREE.Spherical(), marker=new THREE.Vector3();
        const inspection=[0,0];
        let radius=5, yaw=0, pitch=0, zoom=1, until=0;
        function center(){
            zoom=1; yaw=pitch=until=0;
            pan.set(0,0,0);
        }
        function cameraUpdate(now,dt){
            const [tape,keys]=inspection, rest=1-tape-keys;
            if(!drag.size&&!grip&&now>until&&(yaw||pitch||pan.lengthSq()||zoom!==1)){
                const k=paused()?0:Math.exp(-5*dt);
                yaw*=k;pitch*=k;pan.multiplyScalar(k);zoom=1+(zoom-1)*k;
                if(Math.abs(yaw)+Math.abs(pitch)+Math.abs(zoom-1)+pan.length()<.001)center();
            }
            aim.set(.65*tape+.58*keys,0,-.10*rest-.20*tape+.68*keys);
            target.copy(aim).add(pan);
            const dist=radius*rest+tape*Math.max(2.48,2.77/camera.aspect)+keys*Math.max(1.65,3.0/camera.aspect);
            spherical.set(dist*zoom,clamp(.19+pitch,.009,Math.PI-.009),yaw);
            camera.position.setFromSpherical(spherical).add(target);
            camera.lookAt(target);
            camera.updateMatrixWorld();
            if(tape||keys){
                if(tape>keys)marker.set(.93,-.016,-.20);
                else marker.set(.44,0,.69);
                marker.project(camera);
                point((marker.x+1)/2,(1-marker.y)/2);
            }
        }
        function gap(){
            const [a,b]=drag.values();
            return b?Math.hypot(a.x-b.x,a.y-b.y):0;
        }
        function releaseDrag(e){
            drag.delete(e.pointerId);
            until=performance.now()+5500;
        }
        canvas.addEventListener('contextmenu',e=>e.preventDefault());
        canvas.addEventListener('pointerdown',e=>{
            if(grip || (e.button!==0 && e.button!==2))return;
            drag.set(e.pointerId,{x:e.clientX,y:e.clientY,move:e.button===2});
            canvas.setPointerCapture(e.pointerId);
            if(drag.size>1)down=null;
        });
        canvas.addEventListener('pointermove',e=>{
            const old=drag.get(e.pointerId);
            if(!old||grip)return;
            const dx=e.clientX-old.x,dy=e.clientY-old.y,prev=gap();
            old.x=e.clientX;old.y=e.clientY;
            if(prev>0){
                zoom=clamp(zoom*prev/Math.max(1,gap()),.43,2);
                down=null;
            }else if(old.move){
                const unit=zoom*radius*.52/canvas.clientHeight;
                pan.addScaledVector(marker.setFromMatrixColumn(camera.matrixWorld,0),-dx*unit);
                pan.addScaledVector(marker.setFromMatrixColumn(camera.matrixWorld,1),dy*unit);
                pan.clampLength(0,1.8);
            }else{
                yaw-=dx*4/canvas.clientHeight;
                pitch=clamp(pitch-dy*3/canvas.clientHeight,-.18,Math.PI-.2);
            }
        });
        for(const ev of ['pointerup','lostpointercapture','pointercancel'])canvas.addEventListener(ev,releaseDrag);
        canvas.addEventListener('wheel',e=>{
            if(!state.ready||!state.visible||e.ctrlKey||grip)return;
            e.preventDefault();
            zoom=clamp(zoom*Math.exp(Math.sign(e.deltaY)*.10),.43,2);
            until=performance.now()+5500;
        },{passive:false});
        function endWinding() {
            if (!grip) return;
            const id = grip.id;
            grip = null;
            until=performance.now()+5500;
            state.handWinding = false;
            cassette.tool();
            atmosphere.hand(state, 0);
            if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
            clearHover();
            remember();
            refresh();
        }
        // Capture before OrbitControls so a twist never rotates the camera or ejects the tape.
        canvas.addEventListener('pointerdown', event => {
            if (event.button !== 0 || grip || !state.lid || !state.tape) return;
            const contact = pick(event)?.contact;
            if (!contact) return;
            event.stopImmediatePropagation();
            event.preventDefault();
            down = pulse = null;
            grip = {...contact, id: event.pointerId, time: performance.now()};
            state.handWinding = true;
            cassette.tool(grip.index, grip.angle);
            canvas.setPointerCapture(event.pointerId);
            canvas.style.cursor = 'grabbing';
            drag.clear();
        }, true);
        function rotateByHand(event) {
            if (grip.id !== event.pointerId) return;
            if (!state.track || !state.lid || !(event.buttons & 1)) return endWinding();
            const angle = reelContact(pointRay(event), cassette.tape, state.side, grip.index)?.angle;
            const previous = grip.angle;
            grip.angle = angle;
            if (previous == null || angle == null) return;
            cassette.tool(grip.index, angle);
            const delta = angle - previous;
            const moved = cassette.wind.manual(grip.index, Math.atan2(Math.sin(delta), Math.cos(delta)));
            const now = performance.now();
            atmosphere.hand(state, moved * 1000 / (2 * Math.PI * Math.max(8, now - grip.time)));
            grip.time = now;
            const mark = state.side + String(state.track.sideIndex).padStart(2, '0');
            showHint(event, mark + '  ·  ' + clock(state.seconds) + ' / ' + clock(state.track.duration));
        }
        canvas.addEventListener('pointerdown', event => {
            down = null;
            if (event.button !== 0 || drag.size>1) return;
            const item = pick(event);
            if (!item || item.blocked) return;
            const {action} = item;
            const start = performance.now();
            pulse = null;
            down = { x: event.clientX, y: event.clientY, action, key: keys.get(item.part)?.action, start, next: start + 420 };
            if (state.track && !state.lid && (action === 'forward' || action === 'backward')) {
                down.direction = action === 'forward' ? 1 : -1;
            }
        });
        canvas.addEventListener('pointermove', event => {
            if (grip) return rotateByHand(event);
            if (event.buttons) {
                if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 5) down = null;
                return clearHover();
            }
            hover(event);
        });
        canvas.addEventListener('pointerleave', () => { if (!grip) { down = null; clearHover(); } });
        canvas.addEventListener('lostpointercapture', event => { if (grip?.id === event.pointerId) endWinding(); });
        canvas.addEventListener('pointercancel', () => { down = null; endWinding(); clearHover(); });
        canvas.addEventListener('pointerup', event => {
            if (grip?.id === event.pointerId) return endWinding();
            if (down?.held) {
                remember();
                down = null;
                refresh();
            }
        });
        window.addEventListener('blur', () => { drag.clear();down=null;endWinding();clearHover(); },{signal});
        canvas.addEventListener('click', event => {
            if (!down) return;
            const action = down.action;
            down = null;
            const item = pick(event);
            if (!item || item.blocked || action !== item.action) return;
            const key = keys.get(item.part);
            if (key) pulse = {action, until: performance.now() + 95};
            onClick(item.action);
            if (!state.motion) hover(event);
        });
        function fadeOut() {
            if (!state.ready || state.playing || state.loading || state.motion || paused()) return 0;
            shutdown = performance.now();
            return 280;
        }
        canvas.addEventListener('webglcontextlost',event=>{
            event.preventDefault();
            if(!disposed)failed(Error('WebGL context lost'));
        },{signal});
        return {
            show,hide,move,endWinding,center,fadeOut,
            focus(t,k){center();inspection[0]=t;inspection[1]=k;},
            label:()=>cassette?.label(),
            dispose(){
                if(disposed)return;
                cleanupB?.();cleanupB=null;
                disposed=true;
                observer.disconnect();
                window.removeEventListener('vm-quality',resize);
                renderer.setAnimationLoop(null);
                endWinding();
                keyLight.shadow.dispose();
                release(scene);
                renderer.dispose();
                renderer.forceContextLoss();
            }
        };
    }

    // Orthographic front for browsers with no GPU. Reuse the printed faces, materials,
    // switch springs and spool dimensions of the 3D assembly in the same coordinate frame.
    function createFlat(canvas,state,onClick,refresh,point){
      const c=canvas.getContext('2d'), hint=canvas.parentElement.querySelector('.ct-hint');
      const abort=new AbortController(), listen=(name,fn)=>canvas.addEventListener(name,fn,{signal:abort.signal});
      canvas.hidden=false;
      const layer=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;};
      const pi=Math.PI, smooth=t=>t*t*(3-2*t);
      function rect(ctx,x,y,w,h,r,ink,edge,width=1){
        ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=ink;ctx.fill();
        if(edge){ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke();}
      }
      function grad(ctx,x,y,dx,dy,...colors){
        const g=ctx.createLinearGradient(x,y,x+dx,y+dy);
        colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
      }
      function disk(ctx,x,y,r,color){
        ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,2*pi);ctx.fill();
      }
      function metal(ctx,x,y,r){
        return grad(ctx,x-r,y-r,2*r,2*r,'#2a2520','#928672','#f6e1ba','#4a443d','#211f1e','#a69b83','#332d29');
      }
      function bolt(ctx,x,y,r){
        disk(ctx,x,y,r+2,'#191716');disk(ctx,x,y,r,metal(ctx,x,y,r));
        ctx.save();ctx.translate(x,y);ctx.rotate(x*.076);
        ctx.fillStyle='#25221e';ctx.fillRect(-r*.8,-1,r*1.6,2);ctx.fillRect(-1,-r*.8,2,r*1.6);ctx.restore();
      }
      function print(tex){const image=tex.image;tex.dispose();return image;}
      const panel=new THREE.Group(), counter=makeCounter(panel);
      const surface=panel.children[0], tubes=print(surface.material.map);
      surface.material.dispose();surface.geometry.dispose();
      const faces=['L','R'].map(name=>print(paintMeter(name)));
      const windowPrint=layer(400,162), smears=print(lidWear());
      paintWindow(windowPrint.getContext('2d'));
      const keys=[];
      function button(id,x,y,w,h,knob=false){
        const [action,title]=deckKeys[id], tile={geometry:new THREE.PlaneGeometry(1,1)};
        paintKey(tile,action);
        const cap=print(tile.material.map);tile.material.bumpMap?.dispose();tile.material.dispose();tile.geometry.dispose();
        keys.push({x,y,w,h,action,title,cap,knob,rocker:action.startsWith('vol'),depth:0,speed:0,depress(){}});
      }
      ['repeatButton','stopButton','pauseButton','playButton','buttons'].forEach((id,i)=>button(id,560+i*104.5,584,98,144));
      button('volupButton',1119,590,60,55);button('voldownButton',1119,647,60,55);
      button('forwardButton',154,312,120,120,true);button('backwardButton',154,519,120,120,true);
      const metalCase=layer(1260,790);
      function buildCase(){
        const b=metalCase.getContext('2d'), noise=finishRandom(3457);
        b.shadowColor='#030405';b.shadowBlur=22;b.shadowOffsetY=16;
        rect(b,41,40,1177,702,25,'#1b1916','#100e0b',6);
        b.shadowColor='transparent';
        rect(b,42,44,1175,696,23,grad(b,40,15,1130,20,'#413934','#161616','#302a27','#141516','#241e1b','#110e0d'));
        rect(b,41,40,1177,689,21,grad(b,240,40,406,670,'#6f6960','#383733','#49443e','#282824','#3e3a34','#292824'),'#211f1a',3);
        b.save();b.clip();
        for(let i=0;i<3700;i++){
          b.fillStyle=i%2?'#e1cfb919':'#08080125';
          b.fillRect(40+noise()*1178,40+noise()*690,1+noise()**5*110,.5+noise()*1.5);
        }
        for(const y of [42,722])for(let i=0;i<440;i++){
          b.fillStyle=i%4?'#b8b2a25e':'#262019aa';b.fillRect(41+noise()*1177,y+noise()**4*9,noise()**6*33+1,noise()*3);
        }
        for(let i=0;i<5;i++){
          const y=86+i*24;
          rect(b,101,y,438,12,6,'#151616','#938573',2);
          for(let x=112;x<531;x+=8)rect(b,x,y+1,3,7,1,'#030301');
          rect(b,101,y,438,5,3,'#10100f');
        }
        rect(b,95,223,230,453,12,grad(b,95,235,230,440,'#2a2823','#161615','#39332b'),'#726758',2);
        rect(b,97,225,226,449,10,'transparent','#151410',3);
        b.textAlign='center';b.fillStyle='#ded0ae';b.font='bold 22px monospace';b.fillText('STEREO',210,271);
        b.font='18px monospace';b.fillText('FWD',214,469);b.fillText('REW',214,657);
        b.fillStyle='#d3c4a4';b.font='bold 26px monospace';b.fillText('+',1194,627);b.fillText('−',1194,684);
        rect(b,338,242,258,252,11,'#211d19','#19130c',4);
        rect(b,341,245,252,244,10,grad(b,340,245,260,244,'#766858','#c4b8a0','#776c61','#4c4842','#8a8172','#39332e'),'#d3c5a6');
        rect(b,349,362,236,121,7,'#151312');
        for(const x of [406,528]){
          disk(b,x,309,59,'#171614');disk(b,x,309,57,metal(b,x,309,57));
          disk(b,x,309,53,'#392c1b');disk(b,x,309,51,metal(b,x,309,51));disk(b,x,309,49,'#171310');
        }
        for(const x of [353,580])bolt(b,x,257,5);
        for(const x of [67,1191])for(const y of [66,706])bolt(b,x,y,9);
        rect(b,552,579,532,152,7,'#141311','#8a8074',2);
        rect(b,1113,580,72,131,12,'#171614','#8a8074',2);
        rect(b,595,92,614,409,12,'#080806','#927d63',4);
        rect(b,602,101,601,390,10,grad(b,900,110,0,385,'#10100e','#353431','#171718'));
        for(const x of [790,1010]){
          disk(b,x,300,88,'#151411');disk(b,x,300,83,'#383532');
          disk(b,x,300,40,metal(b,x,300,40));disk(b,x,300,28,'#151411');
          bolt(b,x,300,12);
        }
        for(const x of [646,1154])for(const y of [135,454])bolt(b,x,y,7);
        for(let x=353;x<528;x+=9)rect(b,x,578,5,93,2,'#171514','#7c7368');
        printGrain(b,1260,790,.52,444);b.restore();
      }
      buildCase();
      const shell=layer(1500,1072),labels=[layer(1400,300),layer(1400,300)];
      let edition;
      function label(){
        if(!state.tape)return;
        const t=state.tape;edition=tapeEdition(t);
        const tint=drawTapeLabel(labels[0],t,'A');drawTapeLabel(labels[1],t,'B');
        const ink=shell.getContext('2d');ink.clearRect(0,0,1500,1072);
        paintShell(ink,t.id,edition,tint);
      }
      const theta=[0,0], radii=[.117,.117], vu=[0,0], velocity=[0,0];
      let busy=false, frameId, stamp=0, heatStart=0, speed=0, press, grip, hover, pulse, lastTape, lastSide;
      let tapeZoom=0,keyZoom=0, scale=1, tx=0,ty=0;
      function advance(distance){
        radii.forEach((radius,i)=>theta[i]-=distance/radius);
      }
      function reels(){
        for(let i=0;i<2;i++){
          c.save();c.translate(i?110:-110,0);c.rotate(theta[i]);
          const r=radii[i]*400;
          disk(c,0,0,r,grad(c,-r,0,2*r,0,'#1e120b','#5b3820','#2b1d13','#704d2e','#281910'));
          for(let j=49;j<r;j+=2){
            c.beginPath();c.arc(0,0,j,0,pi*2);c.strokeStyle='#05020059';c.lineWidth=.85;c.stroke();
          }
          disk(c,0,0,47,'#181310');disk(c,0,0,43,'#dfd2b6');disk(c,0,0,34,'#1c1813');
          for(let k=0;k<6;k++){c.rotate(pi/3);rect(c,-5,24,10,13,1,'#d7cdb5');}
          c.restore();
        }
      }
      function cassette(now){
        const m=state.motion, t=m?clamp((now-m.start)/m.ms,0,1):1;
        let back=state.side==='B', lift=0, slide=0, turn=1;
        if(state.feed!=null){
          const f=1-state.feed;
          lift=smooth(Math.min(1,f*3));slide=.28*smooth(clamp((f-.25)/.75,0,1));
        }else if(m?.kind==='flip'){
          const u=smooth(clamp((t-.24)/.52,0,1)); if(u<.5)back=!back;
          turn=Math.abs(Math.cos(pi*u));lift=smooth(Math.min(1,Math.min(t,1-t)/.31));
        }else if(m?.kind==='insert'||m?.kind==='remove'){
          const u=m.kind==='insert'?1-t:t;
          lift=smooth(Math.min(1,u*2));slide=smooth(clamp((u-.34)/.66,0,1));
        }
        c.save();c.translate(900,300+slide*860-9*lift);c.scale(1+.22*lift,1+.22*lift);
        if(!paused())c.rotate(.05*Math.sin(t*pi*2)*lift);
        rect(c,-299*turn-9,-188,598*turn+18,380,10,'#1c1916','#716358',3);
        c.scale(Math.max(.001,turn),1);
        rect(c,-298,-187,596,374,9,'#292822');c.save();c.clip();reels();
        c.globalAlpha=edition==='clear'?.53:1;
        c.drawImage(shell,0,0,1500,944,-300,-189,600,378);c.globalAlpha=1;
        c.drawImage(labels[+back],-195,-116,390,65);
        c.drawImage(windowPrint,-63,-25,126,50);
        c.beginPath();for(const x of [-110,110]){c.moveTo(x+42,0);c.arc(x,0,42,0,pi*2);}
        c.clip();reels();
        c.restore();c.restore();
        if(grip && state.tape?.pencil){
          c.save();c.translate(grip.i?1010:790,300);c.rotate(grip.angle);c.translate(14,0);
          rect(c,-6,-10,52,21,6,grad(c,0,-10,0,20,'#3f210f','#ffca53','#a46c24','#562c0a'));
          disk(c,42,0,16,metal(c,42,0,16));disk(c,42,0,13,'#a6604b');disk(c,40,-2,11,'#cb8f77');c.restore();
        }
      }
      function cover(now){
        const m=state.motion, t=m?clamp((now-m.start)/m.ms,0,1):1;
        let open=state.lid?1:0;
        if(m?.kind==='lid'){
          const u=smooth(t)-1;
          open=state.lid?1+2.04*u**3+1.04*u**2:1-smooth(Math.min(1,t/.8));
        }
        const dy=Math.cos(open*pi*.54);
        c.save();c.translate(900,99);c.scale(1,dy||.001);
        c.save();
        c.beginPath();c.roundRect(-300,0,618,389,12);c.roundRect(-220,75,440,210,12);c.clip('evenodd');
        rect(c,-300,0,618,389,10,grad(c,-289,0,538,410,'#777168','#54524b','#46453e','#393731','#21201f','#35342f'),'#151413',6);
        c.drawImage(smears,-299,1,616,385);
        rect(c,-227,68,454,224,16,'#131211','#a89b81',4);
        c.fillStyle='#ded0b6';c.textAlign='left';c.font='bold 20px monospace';c.fillText('AUTO STOP',-221,347);
        c.textAlign='right';c.font='16px monospace';c.fillText('STEREO  /  4.76 cm/s',220,345);
        c.restore();
        for(const x of [-270,285])for(const y of [26,357])bolt(c,x,y,8);
        rect(c,-220,75,440,210,12,grad(c,-185,60,345,230,'#100d0b77','#f7edd819','#fff6db51','#faf2c60e','#24141138','#100a0977'),'#090807',5);
        c.drawImage(smears,-219,76,438,208);
        rect(c,-218,75,436,206,11,grad(c,0,75,0,209,'#060404ad','#271d1206','#200b0004','#140a0066'));
        if(hover==='eject')rect(c,-299,0,616,386,10,'#fe780c13','#fd9336',2);
        c.restore();
        rect(c,602,95+389*dy,614,6+Math.sin(open*1.6)*26,3,grad(c,0,95+389*dy,0,30,'#70655a','#1c1917','#0e0e0b'));
        for(const x of [646,1066]){
          rect(c,x,88,92,21,4,grad(c,0,88,0,21,'#272421','#b5a994','#615b51','#1e1b18'),'#211a15',2);
          for(const dx of [19,72])rect(c,x+dx,89,2,20,0,'#1d1916');
        }
        // Sliding latch at the front of the cassette bay.
        rect(c,855,494,90,64,7,'#221f1b','#73685b',3);
        const y=481+open*18;
        rect(c,870,y,60,40,4,metal(c,903,y+14,31),'#171615',3);
        for(let i=0;i<4;i++)rect(c,878,y+7+i*7,44,3,1,'#2c2721');
        for(let i=0;i<5;i++)rect(c,890,526+i*5,20,4,1,metal(c,900,520,16));
      }
      function keycap(key){
        const {x,y,w,h,depth,action,cap,knob}=key;
        c.save();c.translate(x,y);
        const height=6*(1-depth);
        if(knob){
          disk(c,60,60,62,'#090806');
        }else{
          rect(c,0,0,w,h,5,'#100f0e','#100e0d',3);
          rect(c,0,h-2-height,w,height+2,1,'#241f1a');
        }
        c.translate(0,-height);
        c.beginPath();c.roundRect(0,0,w,h,knob?w/2:5);c.clip();
        c.drawImage(cap,0,0,cap.width,cap.height-40,0,0,w,h);
        rect(c,0,0,w,h,0,grad(c,0,0,0,h,'#faedcd37','#fff0e20a','#0000001c','#110e090f','#40281326'));
        if(knob){
          const g=c.createRadialGradient(60,60,0,60,60,60);
          for(const [a,ink] of [[0,'#b3a68e20'],[.46,'#e1ccac38'],[.50,'#3025164d'],[.54,'#040404aa'],[.67,'#110e0d33'],[.96,'#03020110'],[1,'#070504bb']])g.addColorStop(a,ink);
          disk(c,60,60,60,g);
        }
        if(depth>0){c.globalAlpha=.46*depth;c.fillStyle='#17120e';c.fillRect(0,0,w,h);c.globalAlpha=1;}
        rect(c,1,1,w-2,h-2,knob?w/2:4,hover===action?'#f68d142c':'transparent',hover===action?'#ffa452':'#c3b69965',2);
        c.restore();
      }
      function readouts(dt,heat){
        counter(state,heat);
        c.drawImage(tubes,349,362,236,123);
        const signal=levels(state);
        for(let i=0;i<2;i++){
          const target=state.playing ? clamp(signal[i],0,1):0, rate=target>vu[i]?22:14;
          const d=vu[i]-target, v=velocity[i]+rate*d, decay=Math.exp(-rate*dt);
          vu[i]=target+(d+v*dt)*decay;velocity[i]=(velocity[i]-rate*v*dt)*decay;
          const x=i?528:406,y=309;
          c.save();disk(c,x,y,47,'#170e08');c.clip();c.globalAlpha=.23+.77*heat;
          c.drawImage(faces[i],x-47,y-47,94,94);c.globalAlpha=1;
          c.save();c.translate(x,y+11);c.rotate((vu[i]*2-1)*1.045);
          rect(c,1,-39,3,50,1,'#2d16078d');rect(c,-1.7,-41,3,49,1,'#570905');c.restore();
          disk(c,x,y+11,8,'#22160b');disk(c,x,y+11,4,metal(c,x,y+11,4));
          rect(c,x-48,y-48,96,96,0,grad(c,x-40,y-24,28,63,'#32110029','#fffde64a','#fef1d500','#fff9ec02'));
          c.restore();
        }
      }
      function resize(){
        const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
        const dpr=window.vmQuality?.resolution(canvas,2)??Math.min(2.5,Math.max(1.7,window.devicePixelRatio||1));
        canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
        render(performance.now());
      }
      function render(now){
        if(!busy||!state.visible||!canvas.width||!canvas.height)return;
        const w=canvas.width,h=canvas.height,dt=clamp((now-stamp)/1000,0,.1);stamp=now;
        const rest=1-tapeZoom-keyZoom;
        scale=rest*Math.min(w/1260,h/790)+tapeZoom*Math.min(w/668,h/445)+keyZoom*Math.min(w/610,h/259);
        tx=w/2-(rest*630+tapeZoom*900+keyZoom*817)*scale;
        ty=h/2-(rest*395+tapeZoom*291+keyZoom*638)*scale;
        c.resetTransform();c.clearRect(0,0,w,h);
        c.setTransform(scale,0,0,scale,tx,ty);
        c.drawImage(metalCase,0,0);
        const stopped=paused(),heat=stopped?1:smooth(clamp((now-heatStart)/1080,0,1));
        readouts(dt,heat);
        if(press?.direction && now>=press.next && !state.motion){
          if(!press.held)effect(state.buttons[press.action+'Button']?.sound);
          press.held=true;seek(press.direction,now-press.start>2300?30:10);press.next=now+225;
        }
        if(pulse&&pulse.until<now)pulse=null;
        animateKeys(keys,state,press?.action||pulse?.action,dt,now);
        keys.forEach(keycap);
        if(state.tape){
          if(lastTape!==state.tape){lastTape=state.tape;label();}
          if(lastSide!==state.side){lastSide=state.side;speed=0;}
          for(let i=0;i<2;i++)radii[i]=Math.sqrt(.117**2+(i?state.progress:1-state.progress)*(.255**2-.117**2));
          const target=now<state.seekUntil?state.direction*3.8:state.playing ? .31 : 0;
          speed=stopped||state.handWinding?0:motorSpeed(speed,target,dt);
          advance(speed*dt);
          cassette(now);
        }
        cover(now);
        if(point && (tapeZoom||keyZoom))point((tx+scale*(tapeZoom>keyZoom?1010:817))/w,(ty+scale*(tapeZoom>keyZoom?300:640))/h);
      }
      const allowFrame=window.vmQuality?.gate(canvas)??(()=>true);
      function tick(now){
        if(!busy)return;
        if(!allowFrame(now)){frameId=requestAnimationFrame(tick);return}
        const move=state.motion;
        if(move&&now-move.start>=move.ms){
          state.motion=null;move.done?.();refresh();
        }
        const active=state.feed!=null||state.motion||state.playing||grip||press||pulse||speed||now<state.seekUntil+350||now<heatStart+1400;
        if(active||now-stamp>=100)render(now);
        frameId=requestAnimationFrame(tick);
      }
      function coords(event){
        const r=canvas.getBoundingClientRect();
        return [(canvas.width*(event.clientX-r.left)/r.width-tx)/scale,(canvas.height*(event.clientY-r.top)/r.height-ty)/scale];
      }
      function pick(e){
        if(!state.ready||state.motion)return;
        const [x,y]=coords(e);
        const key=keys.find(k=>x>=k.x-2&&x<=k.x+k.w+2&&y>=k.y-6&&y<=k.y+k.h);
        if(key){
          const blocked=keyBlock(state,key.action);
          return {action:key.action,blocked,text:blocked||(key.action==='pause'&&state.pauseLocked?'Продолжить':key.title)};
        }
        if(x>=592&&x<=1218&&y>=30&&y<=488){
          if(state.lid&&state.tape&&x>600&&x<1200&&y>111&&y<489){
            for(let i=0;i<2;i++){
              const dx=x-(i?1010:790),dy=y-300;
              if(Math.hypot(dx,dy)<58&&state.track?.lengthOnSide)
                return {action:'wind',text:'Вращайте бобину · против часовой стрелки — вперёд',i,angle:Math.atan2(dy,dx)};
            }
            return {action:'remove',text:'Извлечь кассету'};
          }
        }else if(x<842||x>959||y<484||y>561)return;
        return {action:'eject',text:state.lid?'Закрыть крышку':'Открыть крышку'};
      }
      function feedback(e,item){
        hover=item?.action;
        canvas.style.cursor=item?.blocked?'not-allowed':grip?'grabbing':item?'pointer':'default';
        if(!hint)return;
        hint.hidden=!item;
        if(item){
          const r=canvas.getBoundingClientRect();
          hint.textContent=item.text;
          hint.style.left=clamp(e.clientX-r.left+12,0,Math.max(0,r.width-hint.offsetWidth-6))+'px';
          hint.style.top=Math.max(0,e.clientY-r.top-hint.offsetHeight-16)+'px';
        }
      }
      function endWinding(){
        if(!grip)return;
        state.handWinding=false;grip=null;speed=0;
        atmosphere.hand(state,0);feedback();remember();refresh();
      }
      function cancel(){
        if(press?.held)remember();press=null;endWinding();feedback();
      }
      listen('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0||grip)return;
        const item=pick(e);feedback(e,item);
        if(!item||item.blocked)return;
        e.preventDefault();canvas.setPointerCapture(e.pointerId);
        const now=performance.now();
        if(item.action==='wind'){
          grip={...item,id:e.pointerId,time:now};state.handWinding=true;speed=0;
        }else{
          const a=item.action;
          press={action:a,start:now,id:e.pointerId,x:e.clientX,y:e.clientY,next:now+420,direction:a==='forward'?1:a==='backward'?-1:0};
        }
      });
      listen('pointermove',e=>{
        if(grip && grip.id===e.pointerId){
          if(!(e.buttons&1)||!state.track||!state.lid)return endWinding();
          const [x,y]=coords(e),dx=x-(grip.i?1010:790),dy=y-300;
          if(Math.hypot(dx,dy)<4)return;
          const a=Math.atan2(dy,dx),delta=grip.angle-a,now=performance.now();grip.angle=a;
          const distance=windSide(Math.atan2(Math.sin(delta),Math.cos(delta))*radii[grip.i]*12)/12;
          advance(distance);
          atmosphere.hand(state,distance*1000/(radii[grip.i]*2*pi*Math.max(8,now-grip.time)));
          grip.time=now;feedback(e,{text:state.side+String(state.track.sideIndex).padStart(2,'0')+' · '+clock(state.seconds)+' / '+clock(state.track.duration)});
        }else if(press){
          if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>7)cancel();
        }else if(!e.buttons)feedback(e,pick(e));
      });
      listen('pointerup',e=>{
        if(grip?.id===e.pointerId)return endWinding();
        if(!press||press.id!==e.pointerId)return;
        const {action,held}=press;press=null;
        if(held){remember();refresh();}
        else if(action===pick(e)?.action){pulse={action,until:performance.now()+95};onClick(action);}
        feedback();
      });
      listen('pointercancel',cancel);listen('lostpointercapture',cancel);
      listen('pointerleave',()=>{if(!grip&&!press)feedback();});
      window.addEventListener('blur',cancel,{signal:abort.signal});
      const observer=new ResizeObserver(resize);observer.observe(canvas);
      window.addEventListener('vm-quality',resize,{signal:abort.signal});
      function hide(){
        busy=false;cancelAnimationFrame(frameId);cancel();
      }
      function focus(tape,keys){
        tapeZoom=tape;keyZoom=keys;render(performance.now());
      }
      return {
        show(){
          if(busy)return;
          busy=true;state.ready=true;heatStart=performance.now();stamp=heatStart;
          resize();frameId=requestAnimationFrame(tick);
        },
        hide,focus,endWinding,center(){focus(0,0);},
        label(){lastTape=state.tape;label();},
        move(kind,ms,done){
          cancel();state.motion={kind,ms:paused()?1:ms,start:performance.now(),done};
        },
        dispose(){hide();abort.abort();observer.disconnect();}
      };
    }

    if (bench) return benchModel();
    let view, dead=false, zoom=[0,0];
    function useFlat(error) {
        if(dead || signal.aborted || canvas.dataset.view==='flat')return;
        if(error)console.warn('Резервный вид плеера',error);
        if(view)view.dispose();
        const previous=canvas;
        canvas=previous.cloneNode(false);
        canvas.dataset.view='flat';
        previous.replaceWith(canvas);
        canvas.parentElement.querySelector('.ct-hint').hidden=true;
        const motion=state.motion;
        state.motion=null;
        view=createFlat(canvas,state,onClick,refresh,point);
        state.ready=true;
        view.show();
        view.focus(...zoom);
        lettering.then(()=>{if(!dead)view.label()});
        if(motion)motion.done?.();
        refresh();
    }
    function show(){
        if(view)return view.show();
        if(!canvas.getContext('webgl2',{alpha:true,antialias:true}))return useFlat();
        canvas.dataset.view='3d';
        try{
            view=createDeck(canvas,state,onClick,refresh,useFlat);
            view.show();
        }catch(error){useFlat(error)}
    }
    return {
        show,press,releaseKey,fadeOut:()=>view?.fadeOut?.()||0,hide(){clearKeys();view?.hide()},endWinding:()=>view?.endWinding(),
        label:()=>view?.label(), center:()=>view?.center(),
        focus(t,k){zoom=[t,k];view?.focus(t,k)},
        move(kind,ms,done){view.move(kind,paused()?1:ms,done);},
        dispose(){dead=true;clearKeys();view?.dispose();view=null;finishCache.clear();}
    };
}
})();
