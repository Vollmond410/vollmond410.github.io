(() => {
  'use strict';
  // В игре это три разные кассеты. У сборника отдельные закладки и обе стороны.
  const songs = [
    {id:'cassette3t2',name:'Ex Machina',duration:172.321,url:'assets/audio/music/HTA_ExMachina.ogg'},
    {id:'cassette6t7',name:'Plenka 1987 — Луна',duration:257.541,url:'assets/audio/music/YA_Plenka1987Luna.ogg'},
    {id:'cassette22t1',name:'Король и Шут — Валет и Дама',duration:211.667,url:'assets/audio/music/YA_KiShValetIDama.ogg'}
  ];
  const catalogue=[
    ['mix','Сборник Vollmond','Демо · A + B',[[0,'A',1],[1,'A',2],[2,'B',1]]],
    ['cassette3','Кассета В никуда','Повреждённая',[[0,'B',1]]],
    ['cassette6','Личная кассета','Самописная',[[1,'B',2]]],
    ['cassette22','Кассета Панка','Прозрачная',[[2,'A',1]]]
  ].map(([id,name,edition,tracks])=>({id,name,edition,pencil:true,
    songs:tracks.map(([i,side,sideIndex])=>({...songs[i],side,sideIndex}))}));
  const fx={
    ejectOpen:'assets/audio/cassette/casseteextract.ogg',
    ejectClose:'assets/audio/cassette/casseteclose.ogg',
    cassetteInsert:'assets/audio/cassette/casseteinout.ogg',
    key:'assets/audio/cassette/playerbuttons.ogg',
    stop:'assets/audio/cassette/cassetestop.ogg',
    adjust:'assets/audio/cassette/soundset.ogg'
  };
  fx.cassetteEject=fx.cassetteInsert;
  const clock=t=>[Math.floor((t||0)/60),Math.floor((t||0)%60)].map(n=>String(n).padStart(2,'0')).join(':');
  function text(tag,cls,value) {
    const el=document.createElement(tag);
    el.className=cls;
    el.textContent=value;
    return el;
  }
  let suspended=null;

  const symbols={
    backward:'M10 3v14L1 10zm10 0v14l-9-7z',
    forward:'M1 3v14l9-7zm10 0v14l9-7z',
    play:'M4 2v16l14-8z',pause:'M4 3h4v14H4zm8 0h4v14h-4z',
    stop:'M3 3h14v14H3z', repeat:'M2 3h3v14H2zm16 0v14L6 10z'
  };

  const labels={repeat:'С начала трека',backward:'Предыдущий трек · Удерживай для перемотки',play:'Пуск',pause:'Пауза',stop:'Стоп',forward:'Следующий трек · Удерживай для перемотки'};
  const key=k=>`<button type="button" data-act="${k}" title="${labels[k]}" aria-label="${labels[k]}"><svg viewBox="0 0 21 20" aria-hidden="true"><path d="${symbols[k]}"/></svg></button>`;

  window.mountCassette=(host,_id,mediaTail,inspectModel)=>{
    if(window.vmChannel?.hasTape() && !catalogue.some(t=>t.id==='channel03')) {
      catalogue.push({id:'channel03',name:'После смены',edition:'Канал 03',pencil:true,
        songs:[{id:'habitat',name:'Jack Folkner — Habitat Inhumanity',duration:133.207,
          url:'assets/audio/music/channel03.ogg?v=2',side:'A',sideIndex:1}]});
    }
    if(suspended)return suspended(host);
    const node=document.createElement('div');
    node.className='ct-player';
    node.innerHTML=`
      <div class="ct-body">
        <div class="ct-column"><div class="ct-view">
          <canvas aria-label="Плеер. Нажми на крышку, клавишу или кассету. Потяни за корпус для поворота."></canvas>
          <div class="ct-hint" hidden></div>
          <div class="ct-buffer" role="status" hidden><span></span><progress class="vm-progress" aria-label="Загрузка плеера"></progress></div>
          <button type="button" data-act="center" title="Вернуть исходный ракурс" aria-label="Сбросить вид">↺</button>
        </div></div>
        <div class="ct-menu">
          <header><span>Кассетный плеер</span><output></output></header>
          <button type="button" class="ct-title" data-act="browse" aria-controls="ct-library" aria-expanded="false"></button>
          <div class="ct-sides" role="group" aria-label="Сторона кассеты">
            <button type="button" data-side="A">Сторона A<small></small></button>
            <button type="button" data-side="B">Сторона B<small></small></button>
          </div>
          <div class="ct-guide"><span class="ct-mode" role="status"></span><span class="ct-time"></span></div>
          <div class="ct-playlist" aria-label="Песни на стороне"></div>
          <div class="ct-library" id="ct-library" aria-label="Доступные кассеты" hidden></div>
          <div class="ct-access"><button type="button" data-act="eject"></button>
            <button type="button" data-act="remove">Извлечь</button>
            <button type="button" data-act="flip">Перевернуть</button>
          </div>
          <button type="button" data-act="minimize" title="При воспроизведении музыка останется в фоне">Убрать плеер ↘</button>
        </div>
      </div>
      <div class="ct-keys">
        <div class="ct-progress"><i></i></div>
        <div class="ct-transport">${Object.keys(labels).map(key).join('')}</div>
        <div class="ct-volume">
          <button type="button" data-act="voldown" aria-label="Тише на 5 процентов">−</button>
          <button type="button" data-act="volup" aria-label="Громче на 5 процентов">+</button>
        </div>
      </div>`;
    host.replaceChildren(node);
    const $=q=>node.querySelector(q),btn=k=>$('[data-act="'+k+'"]');
    const stage=$('.ct-view'),list=$('.ct-library'),playlist=$('.ct-playlist');
    const abort=new AbortController(), {signal}=abort;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const paused=()=>reduce.matches||document.documentElement.classList.contains('paused');
    const sounds=new Map();
    const prefix='vollmond.deck.v2.';
    let deck,inspection,held,timer,skipClick=null,resumeAfterFlip=false;
    const pref=(name,value)=>{
      try{
        if(value===undefined)return localStorage.getItem(prefix+name);
        localStorage.setItem(prefix+name,value);
      }catch{}
    };
    function effect(file){
      if(!file || !player.volume || !player.visible || document.hidden)return;
      mediaTail?.stop();
      const sound=sounds.get(file)||new Audio(file);
      sounds.set(file,sound);
      sound.volume=player.volume;
      sound.currentTime=0;
      sound.play().catch(()=>{});
    }
    function positionKey(){return prefix+'mark.'+player.tape.id;}
    function doubleSided(){return !!(player.tape?.sides.A.length && player.tape.sides.B.length);}

    const atmosphere = (() => {
        let context, loops, voices, timer, idle, pitch, observed, lastState;
        let handSpeed = 0, handUntil = 0, gapUntil = 0;
        const strength = (n, fallback) => Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback;

        function unlock() {
            if (lastState?.atmosphere?.enabled === false || !window.AudioContext) return;
            try {
                context ??= new AudioContext();
                if (context.state === 'suspended') context.resume().catch(() => {});
                if (lastState) sync(lastState);
            } catch {
                // An unavailable audio device must not interrupt the song.
            }
        }

        // Two seconds of band-limited noise, motor harmonics and a toothed drive.
        // All tonal components complete whole periods. Taper only the noise seam.
        function makeLoops() {
            const buffers = Array.from({length: 3}, () => context.createBuffer(1, 48000, 24000));
            const [hiss, motor, gears] = buffers.map(b => b.getChannelData(0));
            let low = 0, mid = 0;
            for (let i = 0; i < hiss.length; i++) {
                const phase = i * 2 * Math.PI / 24000;
                const noise = Math.random() * 2 - 1;
                const taper = Math.min(1, i / 36, (hiss.length - i - 1) / 36);
                low += 0.08 * (noise - low);
                mid += 0.75 * (noise - mid);
                hiss[i] = Math.tanh(mid - low) * taper;
                const rotor = 93 * phase + 0.19 * Math.sin(2.5 * phase);
                motor[i] = 0.52 * Math.sin(rotor) + 0.23 * Math.sin(rotor * 2) + 0.2 * low * taper;
                const tooth = Math.pow(0.5 + 0.5 * Math.cos(9 * phase), 14);
                gears[i] = (0.32 + tooth * 0.5) * hiss[i] + tooth * 0.17 * Math.sin(840 * phase)
                    + 0.11 * Math.sin(212 * phase + 0.6 * Math.sin(4 * phase));
            }
            return buffers;
        }

        function startVoice(buffer) {
            const source = context.createBufferSource();
            const gain = context.createGain();
            source.buffer = buffer;
            source.loop = true;
            gain.gain.value = 0;
            source.connect(gain).connect(context.destination);
            source.start();
            return {source, gain, level: 0};
        }

        function stopVoices() {
            for (const voice of voices || []) {
                voice.source.stop();
                voice.gain.disconnect();
            }
            voices = null;
            idle = null;
        }

        function mix(levels, speed) {
            if (!context) return;
            const active = levels.some(level => level > 0);
            if (active) {
                clearTimeout(idle);
                idle = null;
                loops ??= makeLoops();
                voices ??= loops.map(startVoice);
            } else if (voices && !idle) {
                idle = setTimeout(stopVoices, 140);
            }
            if (!voices) return;
            const now = context.currentTime;
            voices.forEach((v, i) => {
                if (v.level === levels[i]) return;
                v.level = levels[i];
                v.gain.gain.setTargetAtTime(v.level, now, 0.018);
            });
            const rate = voices[2].source.playbackRate;
            if (speed !== voices[2].speed) {
                rate.setTargetAtTime(speed, now, speed > 1.8 ? 0.14 : 0.05);
                voices[2].speed = speed;
            }
        }

        function flutter(audio, amount) {
            if (pitch && pitch.audio !== audio) {
                pitch.audio.playbackRate = pitch.rate;
                pitch.audio.preservesPitch = pitch.preserve;
                pitch = null;
            }
            if (!audio) return;
            if (!pitch) {
                pitch = {audio, rate: audio.playbackRate, preserve: audio.preservesPitch};
                audio.preservesPitch = false;
            }
            const t = audio.currentTime * Math.PI * 2;
            const drift = 0.0035 * Math.sin(0.64 * t) + 0.001 * Math.sin(3.2 * t);
            audio.playbackRate = pitch.rate * (1 + drift * amount);
        }

        const refresh = () => sync(lastState);
        function sync(state, betweenTracks = false) {
            clearTimeout(timer);
            lastState = state;
            const {audio, visible, lid, track, playing, loading} = state;
            if (observed !== audio) {
                observed?.removeEventListener('volumechange', refresh);
                observed = audio;
                observed?.addEventListener('volumechange', refresh);
                gapUntil = 0;
            }
            const options = state.atmosphere || {};
            const now = performance.now();
            if (betweenTracks) gapUntil = now + 360;
            const volume = options.enabled === false || !track || state.motion || state.error || audio?.muted
                ? 0 : strength(state.volume, 0);
            if (!visible || !lid || !volume) handUntil = 0;
            if (lid || !volume || !(playing || loading)) gapUntil = 0;
            const manual = handUntil > now;
            const winding = visible && !lid && volume && state.seekUntil > now;
            const gap = gapUntil > now;
            const running = volume && !lid && !winding && playing && !audio?.paused;
            const depth = strength(options.flutter, 0.35);
            flutter(running && depth ? audio : null, depth);
            const turns = Math.min(3, Math.abs(handSpeed));
            const rate = manual ? 0.33 + turns * 0.43 : winding ? (state.direction > 0 ? 2.85 : 2.32) : 0.75;
            mix([
                volume * strength(options.hiss, 0.35) * (gap ? 0.15 : running ? 0.038 : 0),
                volume * strength(options.motor, 0.35) * (running || gap ? 0.036 : 0),
                volume * strength(options.wind, 0.55) * (manual ? 0.064 + turns * 0.044 : winding ? 0.19 : 0)
            ], rate);
            // No animation loop or idle polling.
            const next = Math.min(pitch ? now + 50 : Infinity, winding ? state.seekUntil : Infinity,
                manual ? handUntil : Infinity, gap ? gapUntil : Infinity);
            if (Number.isFinite(next)) timer = setTimeout(refresh, Math.max(1, Math.ceil(next - now)));
        }

        function hand(state, turnsPerSecond) {
            handSpeed = Number.isFinite(turnsPerSecond) ? turnsPerSecond : 0;
            handUntil = handSpeed ? performance.now() + 140 : 0;
            sync(state);
        }

        function between(state) {
            sync(state, true);
        }

        function reset() {
            clearTimeout(timer);
            clearTimeout(idle);
            observed?.removeEventListener('volumechange', refresh);
            observed = lastState = null;
            handSpeed = handUntil = gapUntil = 0;
            flutter(null, 0);
            stopVoices();
            context?.close().catch(() => {});
            context = loops = null;
        }

        return {unlock, sync, between, hand, reset};
    })();

    const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
    const player = {
        visible: false, ready: false, lid: false, motion: null, profile: null,
        tape: null, side: 'A', index: 0, offset: 0, finished: false,
        audio: null, playing: false, loading: false, pauseLocked: false, error: '', seekUntil: 0, direction: 1,
        battery: 100, volume: 0.5, step: 0.05, buttons: {}, sounds: {}, handWinding: false,
        get songs() { return this.tape?.sides[this.side] || []; },
        get track() { return this.songs[this.index]; },
        get seconds() { return this.audio?.readyState ? this.audio.currentTime : this.offset; },
        get progress() {
            if (!this.track) return 0;
            const fraction = clamp(this.seconds / (this.track.duration || 1), 0, 1);
            if (!this.track.lengthOnSide) return (this.index + fraction) / this.songs.length;
            return (this.track.start + this.track.duration * fraction) / this.track.lengthOnSide;
        }
    };

    function remember() {
        if (!player.track) return;
        const marks = player.tape.marks;
        marks.side = player.side;
        marks[player.side] = { id: player.track.id, time: player.seconds, finished: player.finished };
        if (player.profile) {
            try { localStorage.setItem(positionKey(), JSON.stringify(marks)); } catch {}
        }
    }

    function releaseAudio() {
        const old = player.audio;
        player.audio = null;
        player.playing = player.loading = player.pauseLocked = false;
        player.error = '';
        player.seekUntil = 0;
        atmosphere.sync(player);
        if (old) {
            old.pause();
            old.removeAttribute('src');
            old.load();
        }
    }

    function selectSide(side) {
        releaseAudio();
        player.side = side;
        const mark = player.tape.marks[side];
        const index = player.songs.findIndex(song => song.id === mark?.id);
        player.index = Math.max(0, index);
        player.offset = index >= 0 && Number.isFinite(mark.time) ? Math.max(0, mark.time) : 0;
        player.finished = index === player.songs.length - 1 && !!mark?.finished;
        remember();
    }

    function loadTape(tape) {
        tape.sides = { A: [], B: [] };
        for (const song of tape.songs) tape.sides[song.side].push(song);
        for (const side of Object.values(tape.sides)) {
            const length = side.every(song => song.duration > 0) ?
                side.reduce((n, song) => n + song.duration, 0) : 0;
            let elapsed = 0;
            for (const song of side) {
                song.start = elapsed;
                song.lengthOnSide = length;
                elapsed += song.duration || 0;
            }
        }
        player.tape = tape;
        tape.marks = {};
        if (player.profile) {
            try {
                const saved = JSON.parse(localStorage.getItem(positionKey()));
                if (saved && !Array.isArray(saved) && typeof saved === 'object') tape.marks = saved;
            } catch {}
        }
        pref('selected',tape.id);
        selectSide(!tape.sides.A.length || (tape.marks.side === 'B' && tape.sides.B.length) ? 'B' : 'A');
    }

    function unloadTape() {
        remember();
        releaseAudio();
        player.tape = null;
        player.side = 'A';
        player.index = player.offset = 0;
        player.finished = false;
    }

    function stopMotor() {
        player.audio?.pause();
        player.playing = player.loading = player.pauseLocked = false;
        player.seekUntil = 0;
        atmosphere.sync(player);
        remember();
    }

    function chooseSong(index, autoplay) {
        if (!player.songs[index]) return;
        releaseAudio();
        player.index = index;
        player.finished = false;
        player.offset = 0;
        remember();
        if (autoplay && !player.lid) playTape();
        updateDisplay();
    }

    function endTrack() {
        if (player.index + 1 < player.songs.length) {
            chooseSong(player.index + 1, true);
            atmosphere.between(player);
        } else {
            player.finished = true;
            stopMotor();
            effect(player.buttons.stopButton?.sound);
            updateDisplay();
        }
    }

    function playTape() {
        if (!player.track || player.lid || player.motion || (document.hidden&&!parked) || !player.visible) return;
        mediaTail?.stop();
        player.pauseLocked = false;
        if (player.finished) return chooseSong(0, true);
        if (player.error) releaseAudio();
        const audio = player.audio || new Audio();
        function failed(error) {
            if (audio !== player.audio || error?.name === 'AbortError') return;
            player.playing = player.loading = player.pauseLocked = false;
            player.seekUntil = 0;
            player.error = 'Запись недоступна. Нажмите «Пуск» для повтора.';
            updateDisplay();
        }
        if (!player.audio) {
            player.audio = audio;
            audio.volume = player.volume;
            let checkpoint = performance.now();
            audio.addEventListener('loadedmetadata', () => {
                if (audio !== player.audio) return;
                if (player.offset && Number.isFinite(audio.duration)) {
                    audio.currentTime = clamp(player.offset, 0, Math.max(0, audio.duration - 0.1));
                }
            });
            audio.addEventListener('progress', () => {
                if (audio === player.audio && player.loading) updateBuffer();
            });
            audio.addEventListener('timeupdate', () => {
                if (audio !== player.audio) return;
                if (performance.now() - checkpoint > 12000) {
                    remember();
                    checkpoint = performance.now();
                }
                if (player.visible) updateReadout();
            });
            audio.addEventListener('playing', () => {
                if (audio !== player.audio || audio.paused) return;
                player.playing = true;
                player.loading = false;
                updateDisplay();
            });
            audio.addEventListener('waiting', () => {
                if (audio !== player.audio || audio.paused) return;
                player.playing = false;
                player.loading = true;
                updateDisplay();
            });
            audio.addEventListener('pause', () => {
                if (audio !== player.audio || !audio.paused || audio.ended) return;
                player.playing = player.loading = false;
                updateDisplay();
            });
            audio.addEventListener('ended', () => { if (audio === player.audio && !player.lid) endTrack(); });
            audio.addEventListener('error', failed);
            audio.src = player.track.url;
        }
        if (!player.playing) player.loading = true;
        updateBuffer();
        audio.play().catch(failed);
    }

    function seek(direction, seconds) {
        if (!player.visible || player.lid || player.motion || !player.track) return;
        const duration = player.track.duration;
        if (!Number.isFinite(duration)) return;
        player.direction = direction;
        player.seekUntil = performance.now() + 320;
        player.finished = false;
        player.offset = clamp(player.seconds + direction * seconds, 0, Math.max(0, duration - 0.1));
        if (player.audio?.readyState) player.audio.currentTime = player.offset;
        atmosphere.sync(player);
        updateReadout();
    }

    // Rotating either hub with the lid up scrubs the whole side, including track
    // boundaries. No new audio element or web request until the user presses play.
    function windSide(seconds) {
        const {track, songs} = player;
        if (!player.handWinding || !player.lid || !track?.lengthOnSide || !Number.isFinite(seconds)) return 0;
        const from = player.progress * track.lengthOnSide;
        const to = clamp(from + seconds, 0, track.lengthOnSide);
        if (to === from) return 0;
        if (player.audio || player.error) releaseAudio();
        const index = songs.findIndex(song => to < song.start + song.duration);
        player.finished = index < 0;
        player.index = player.finished ? songs.length - 1 : index;
        player.offset = to - player.track.start;
        if (player.track !== track) updateDisplay();
        else updateReadout();
        return to - from;
    }

    function transport(action) {
        if (action === 'volup' || action === 'voldown') {
            player.volume = clamp(Math.round((player.volume + (action === 'volup' ? 1 : -1) * player.step)*100)/100, 0, 1);
            if (player.audio) player.audio.volume = player.volume;
        } else {
            if (!player.track || player.lid || player.motion) return;
            switch (action) {
                case 'play':
                    if (player.playing || player.loading) return;
                    player.seekUntil = 0;
                    playTape();
                    break;
                case 'repeat': chooseSong(player.index, true); break;
                case 'pause':
                    if (player.pauseLocked) {
                        player.seekUntil = 0;
                        playTape();
                    } else if (player.playing || player.loading) {
                        stopMotor();
                        player.pauseLocked = true;
                    } else return;
                    break;
                case 'stop': chooseSong(player.index, false); break;
                case 'forward':
                case 'backward': {
                    const direction = action === 'forward' ? 1 : -1;
                    const index = player.index + direction;
                    if (index >= player.songs.length) return;
                    chooseSong(Math.max(0, index), player.playing || player.loading);
                    player.direction = direction;
                    player.seekUntil = performance.now() + 450;
                    break;
                }
                default: return;
            }
        }
        effect(player.buttons[action + 'Button']?.sound);
        updateDisplay();
    }

    function door(open, done) {
        clearList();
        stopMotor();
        player.lid = open;
        effect(open ? player.sounds.ejectOpen : player.sounds.ejectClose);
        deck.move('lid', 520, done);
    }

    function flip() {
        if (!doubleSided()) return;
        const closeAgain = !player.lid;
        resumeAfterFlip = closeAgain && (player.playing || player.loading);
        const turn = () => {
            if (!player.visible) return;
            clearList();
            remember();
            selectSide(player.side === 'A' ? 'B' : 'A');
            effect(player.sounds.cassetteEject);
            deck.move('flip', 1450, () => {
                if (!player.visible) return;
                effect(player.sounds.cassetteInsert);
                if (closeAgain) door(false, () => {
                    if (resumeAfterFlip && player.visible) playTape();
                    resumeAfterFlip = false;
                });
            });
        };
        if (closeAgain) door(true, turn);
        else turn();
    }

    function clickDeck(action, browse = false) {
        if (!player.visible || !player.ready || player.motion || player.handWinding) return;
        endSeek();
        if (action === 'eject') {
            door(!player.lid, !player.lid && (browse || !player.tape) ? () => library() : null);
        } else if (action === 'remove' && player.lid && player.tape) {
            clearList();
            effect(player.sounds.cassetteEject);
            deck.move('remove', 500, () => { unloadTape(); library(); });
        } else if (action === 'flip') {
            flip();
        } else {
            transport(action);
        }
        updateDisplay();
    }

    function insertTape(tape) {
        clearList();
        const insert = () => {
            unloadTape();
            loadTape(tape);
            deck.label();
            if (player.visible) {
                effect(player.sounds.cassetteInsert);
                deck.move('insert', 520);
            }
        };
        if (player.tape) {
            effect(player.sounds.cassetteEject);
            deck.move('remove', 450, insert);
        } else insert();
        updateDisplay();
    }

    function populateLibrary(){
      for(const tape of catalogue.slice(list.childElementCount)){
        const b=text('button','ct-choice','');
        b.type='button';
        b.dataset.tape=tape.id;
        const subtitle=tape.id==='mix'?tape.edition:tape.songs[0].name;
        b.append(text('strong','',tape.name),text('small','',subtitle));
        list.append(b);
      }
    }
    populateLibrary();
    function clearList(){ list.hidden=true; }
    function library(){
      if(!player.visible||!player.ready||!player.lid||player.motion)return;
      list.hidden=false;
      updateDisplay();
    }
    function updateBuffer(){
      const view=$('.ct-buffer'),meter=view.querySelector('progress'),label=view.firstElementChild;
      const busy=!player.ready || player.loading;
      view.hidden=!busy;
      stage.setAttribute('aria-busy',String(busy));
      if(!busy)return;
      const a=player.audio;
      let seconds=0;
      if(a)for(let i=0;i<a.buffered.length;i++)seconds+=a.buffered.end(i)-a.buffered.start(i);
      const buffered=player.ready && seconds>0 && Number.isFinite(a.duration) && a.duration>0;
      if(buffered)meter.value=Math.min(1,seconds/a.duration);
      else meter.removeAttribute('value');
      const title=player.ready?'Буфер аудио':'Сборка плеера';
      meter.setAttribute('aria-label',title);
      label.textContent=title+(buffered?' · '+Math.floor(meter.value*100)+'%':'…');
    }
    function updateReadout(){
      remoteStatus();
      const {track,seconds,index}=player;
      if(!player.visible)return;
      const time=$('.ct-time'),value=track&&!player.motion&&list.hidden?
        clock(seconds)+' / '+clock(track.duration):'';
      if(time.textContent!==value)time.textContent=value;
      $('.ct-progress i').style.transform='scaleX('+clamp(player.progress,0,1)+')';
      Array.from(playlist.children).forEach((el,i)=>el.setAttribute('aria-current',String(i===index)));
    }
    function updateDisplay(){
      if(!player.visible)return;
      atmosphere.sync(player);
      const {tape,lid,motion,playing,loading,finished,side,track,volume,pauseLocked,error}=player;
      updateBuffer();
      const blocked=!player.ready||!!motion||player.handWinding;
      $('.ct-menu output').textContent='Звук '+Math.round(volume*100)+'%';
      const browse=btn('browse');
      browse.textContent=tape?.name||'Выбрать кассету';
      browse.setAttribute('aria-expanded',String(!list.hidden));
      browse.disabled=blocked;
      list.querySelectorAll('button').forEach(b=>{
        b.disabled=blocked;
        b.setAttribute('aria-pressed',String(b.dataset.tape===tape?.id));
      });
      $('.ct-sides').hidden=!tape||!list.hidden;
      for(const b of node.querySelectorAll('[data-side]')){
        const key=b.dataset.side, songs=tape?.sides[key];
        b.hidden=!songs?.length;
        b.disabled=blocked||key===side;
        b.setAttribute('aria-pressed',String(key===side));
        b.querySelector('small').textContent=clock(songs?.[0]?.lengthOnSide);
      }
      const mode=$('.ct-mode');
      const moving={remove:'Извлечение…',insert:'Установка…',flip:'Переворот…',lid:lid?'Открытие…':'Закрытие…'};
      const message=!player.ready?'Загрузка плеера…':motion?moving[motion.kind]:error?error:
        !list.hidden?'Кассеты':!tape?'Выбери кассету':lid?'Крути бобины вручную':finished?
        (doubleSided()?'Конец стороны. Переверни кассету.':'Конец записи'):
        loading?'Загрузка…':playing?'Играет':player.audio||player.seconds?'Пауза':'Готово';
      if(message!==mode.textContent)mode.textContent=message;
      mode.classList.toggle('ct-error',!!error);
      playlist.hidden=!tape||!list.hidden;
      const group=tape?tape.id+side:'';
      if(playlist.dataset.key!==group){
        playlist.dataset.key=group;
        playlist.replaceChildren(...player.songs.map((song,i)=>{
          const b=text('button','ct-song','');
          b.type='button';
          b.dataset.song=i;
          b.append(text('small','',String(song.sideIndex).padStart(2,'0')),text('span','',song.name),
            text('small','',clock(song.duration)));
          return b;
        }));
      }
      for(const b of playlist.children)b.disabled=blocked;
      const eject=btn('eject');
      eject.disabled=blocked;
      btn('minimize').disabled=blocked;
      eject.textContent=lid?'Закрыть крышку':'Открыть крышку';
      eject.setAttribute('aria-expanded',String(lid));
      btn('remove').hidden=!lid||!tape;
      btn('remove').disabled=blocked;
      btn('flip').hidden=!doubleSided()||!list.hidden;
      btn('flip').disabled=blocked;
      btn('voldown').disabled=blocked||volume<=0;
      btn('volup').disabled=blocked||volume>=1;
      for(const b of node.querySelectorAll('.ct-transport button')){
        const k=b.dataset.act;
        b.disabled=blocked||lid||!track||(k==='pause'&&!playing&&!loading&&!pauseLocked);
        b.classList.toggle('ct-lit',k==='play'&&(playing||loading)||k==='pause'&&pauseLocked);
      }
      btn('pause').title=pauseLocked?'Продолжить':'Пауза';
      btn('pause').setAttribute('aria-label',btn('pause').title);
      updateReadout();
    }

    function point(x,y){
      const pin=stage.querySelector('.detail-pin');
      if(!pin||pin.hidden)return;
      pin.style.visibility=x<0||x>1||y<0||y>1?'hidden':'';
      pin.style.left=Math.min(stage.clientWidth-32,x*stage.clientWidth+35)+'px';
      pin.style.top=Math.max(2,y*stage.clientHeight-50)+'px';
    }
    function endSeek(){
      clearTimeout(timer);
      if(held?.moved)remember();
      held?.button.classList.remove('ct-hold');
      held=null;
    }
    node.addEventListener('pointerdown',e=>{
      atmosphere.unlock();
      skipClick=null;
      const button=e.target.closest('[data-act=forward],[data-act=backward]');
      if(!button||button.disabled||e.button!==0||!e.isPrimary)return;
      button.setPointerCapture(e.pointerId);
      endSeek();
      const direction=button.dataset.act==='forward'?1:-1,start=performance.now();
      held={button,moved:false};
      function tick(){
        if(!held||player.lid||player.motion||button.disabled)return endSeek();
        if(!held.moved)effect(fx.adjust);
        skipClick=button;
        held.moved=true;
        button.classList.add('ct-hold');
        seek(direction,performance.now()-start>2300?30:10);
        timer=setTimeout(tick,225);
      }
      timer=setTimeout(tick,420);
    },true);
    for(const name of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(name,endSeek);
    window.addEventListener('blur',endSeek,{signal});
    node.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')atmosphere.unlock()});
    node.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled||!player.visible)return;
      if(skipClick===b&&e.detail){skipClick=null;return;}
      if(b.dataset.act==='center'){inspection.reset();deck.center();return;}
      if(!player.ready||player.motion||player.handWinding)return;
      if(b.dataset.tape){
        const tape=catalogue.find(t=>t.id===b.dataset.tape);
        if(tape&&player.lid)insertTape(tape);
      }else if(b.dataset.song!==undefined)chooseSong(+b.dataset.song,!player.lid);
      else if(b.dataset.side)clickDeck('flip');
      else if(b.dataset.act==='browse'){
        if(!player.lid)clickDeck('eject',true);
        else if(list.hidden)library();
        else{clearList();updateDisplay();}
      }else if(b.dataset.act)clickDeck(b.dataset.act);
    });
    function silence(){
      endSeek();
      resumeAfterFlip=false;
      stopMotor();
      for(const s of sounds.values())s.pause();
      updateDisplay();
    }
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&!parked)silence();},{signal});
    window.addEventListener('pagehide',silence,{signal});

    const dialog=host.closest('dialog');
    const remote=document.createElement('aside');
    remote.className='ct-remote';
    remote.setAttribute('aria-label','Свёрнутый плеер');
    remote.innerHTML=`
      <a href="#demo-cassette" title="Вернуться к плееру"><small></small><strong></strong></a>
      <button type="button" class="ct-toggle"></button>
      <button type="button" class="ct-end" title="Убрать и остановить" aria-label="Убрать и остановить">×</button>`;
    let minimize=false,parked=false,closeTimer;
    const remoteToggle=remote.querySelector('.ct-toggle');
    function remoteStatus(){
      if(!parked)return;
      remote.querySelector('strong').textContent=player.track?.name||'Кассетный плеер';
      remote.querySelector('small').textContent=player.error?'Ошибка записи':player.finished?'Конец стороны':
        'Лента '+player.side+' · '+clock(player.seconds)+' / '+clock(player.track?.duration)+' ↗';
      const run=player.playing||player.loading;
      remoteToggle.textContent=run?'Ⅱ':'▶';
      remoteToggle.title=run?'Пауза':'Пуск';
      remoteToggle.setAttribute('aria-label',remoteToggle.title);
    }
    function resume(host){
      populateLibrary();
      parked=false;
      suspended=null;
      remote.remove();
      host.replaceChildren(node);
      deck.show();
      updateDisplay();
      return leave;
    }
    function leave(){
      clearTimeout(closeTimer);
      if(!minimize||!player.track||player.lid||player.motion||(!player.playing&&!player.loading))return dispose();
      minimize=false;
      parked=true;
      endSeek();
      deck.hide();
      suspended=resume;
      document.body.append(remote);
      remoteStatus();
      remote.querySelector('a').focus({preventScroll:true});
    }
    function dispose(){
      if(!player.visible)return;
      parked=false;
      suspended=null;
      remote.remove();
      clearTimeout(closeTimer);
      endSeek();
      abort.abort();
      inspection.dispose();
      remember();
      player.visible=false;
      player.motion=null;
      deck.dispose();
      atmosphere.reset();
      const audio=player.audio;
      player.audio=null;
      if(mediaTail)mediaTail.leave(audio,sounds.values());
      else{audio?.pause();for(const s of sounds.values())s.pause();}
      sounds.clear();
      node.remove();
    }
    remoteToggle.onclick=()=>{
      atmosphere.unlock();
      clickDeck(player.playing||player.loading?'pause':'play');
    };
    remote.querySelector('.ct-end').onclick=dispose;
    // При входе в другой пример даём записи затихнуть, как при перелистывании.
    const watch=new MutationObserver(()=>{
      if(parked&&dialog.open&&dialog.dataset.example!=='cassette')dispose();
    });
    watch.observe(dialog,{attributes:true,attributeFilter:['open','data-example']});
    signal.addEventListener('abort',()=>watch.disconnect(),{once:true});
    btn('minimize').onclick=()=>{
      if(player.motion||player.handWinding||!player.ready)return;
      minimize=player.playing||player.loading;
      const delay=minimize?0:deck.fadeOut();
      if(delay){
        node.inert=true;
        closeTimer=setTimeout(()=>dialog.close(),delay);
      }else dialog.close();
    };
    player.visible=true;
    player.profile='browser';
    player.sounds=fx;
    player.buttons=Object.fromEntries([...Object.keys(labels),'volup','voldown'].map(k=>[
      k+'Button',{sound:k==='stop'?fx.stop:['play','pause','repeat'].includes(k)?fx.key:fx.adjust}
    ]));
    player.atmosphere={enabled:true,hiss:.35,motor:.35,wind:.55,flutter:.35};
    const remembered=pref('selected');
    loadTape(catalogue.find(t=>t.id===remembered)||catalogue[0]);
    deck=window.createCassetteView($('canvas'),player,clickDeck,updateDisplay,point,
      {atmosphere,clock,windSide,remember,seek,effect,paused,signal});
    inspection=inspectModel(stage,[
      ['Кассета','Открой крышку и вращай бобину. Против часовой стрелки лента идёт вперёд.'],
      ['Клавиши','Треугольник запускает ленту. Оранжевая клавиша переворачивает кассету.']
    ],(t,k)=>deck.focus(t,k));
    updateDisplay();
    deck.show();
    return leave;
  };
})();
