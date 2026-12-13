/* ==========================================================
   audio.js — 사운드
   assets/audio/ 에 mp3 가 있으면 그것을 쓰고,
   없으면 WebAudio 로 합성한 소리를 사용합니다. (파일이 없어도 정상 작동)
   첫 사용자 인터랙션(Sound.init) 이후에만 재생됩니다.
   ========================================================== */
window.Sound = (function () {
  const cfg = CONFIG.sound;
  let ctx = null, master = null, ambBus = null, started = false, muted = false;
  const IS_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let streamEl = null;
  let sparkleTimer = 0, synthAmbient = [], files = {}, ok = {};
  try { muted = localStorage.getItem('wish27-muted') === '1'; } catch (e) {}

  const R = (a, b) => a + Math.random() * (b - a);

  function init() {
    if (started) return;
    started = true;
    if (!cfg.enabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
      /* iOS: 무음 스위치는 WebAudio 만 막고 <audio> 재생은 막지 않는다.
         그래서 소리를 MediaStream 으로 보내 <audio> 요소로 재생한다. */
      if (IS_IOS && ctx.createMediaStreamDestination) {
        const msd = ctx.createMediaStreamDestination();
        master.connect(msd);
        streamEl = new Audio(); streamEl.setAttribute('playsinline', ''); streamEl.srcObject = msd.stream;
      } else master.connect(ctx.destination);
      ambBus = ctx.createGain(); ambBus.gain.value = 1; ambBus.connect(master);
    } catch (e) { ctx = null; }
    loadFiles();
    startAmbient();
    unlock();
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend(); else ctx.resume().catch(() => {});
    });
  }

  /* 모바일(특히 iOS) 대응
     - AudioContext 는 사용자 제스처 안에서 resume() 해야 소리가 난다.
     - iOS 무음 스위치가 켜져 있어도 나도록 '미디어 재생' 오디오 세션으로 전환한다. */
  function silentWavUrl() {                                  // 거의 들리지 않는 1초짜리 wav (완전 무음은 무시되는 기기가 있음)
    const n = 8000, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
    const w = (o, t) => { for (let k = 0; k < t.length; k++) v.setUint8(o + k, t.charCodeAt(k)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
    for (let k = 0; k < n; k++) v.setUint8(44 + k, 128 + (k % 2));
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }
  let silentEl = null;
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    try {
      if (!silentEl) { silentEl = new Audio(silentWavUrl()); silentEl.loop = true; silentEl.setAttribute('playsinline', ''); }
      silentEl.play().catch(() => {});
    } catch (e) {}
    if (!ctx) return;
    unlockSfx();
    if (streamEl && streamEl.paused) streamEl.play().catch(() => {});
    if (ok.ambient && files.ambient && files.ambient.paused && !document.hidden) files.ambient.play().catch(() => {});
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    try {                                                   // 무음 버퍼 한 번 재생(iOS 잠금 해제)
      const b = ctx.createBuffer(1, 1, 22050), src = ctx.createBufferSource();
      src.buffer = b; src.connect(ctx.destination); src.start(0);
    } catch (e) {}
  }

  /* 음원 파일 (assets/audio/*.mp3) — <audio> 요소로 재생하므로 iOS 무음 모드에서도 소리가 난다.
     iOS 는 '사용자 제스처 안에서 소리 내어 재생해 본' 요소만 이후 타이머(공개 연출 등)에서의 재생을 허용한다.
       · 효과음용 요소 2개(A: 놓침·포획 / B: 긴장·공개)를 첫 제스처에서 실제로(음소거 없이) 한 번 재생해 두고
         이후에는 src 만 바꿔 가며 재사용한다.
       · 버튼음은 항상 버튼을 누르는 제스처 안에서 재생되므로 전용 요소를 쓴다.
     파일이 없거나 재생이 거부되면 합성음으로 대신한다. (iOS 는 volume 속성을 무시함) */
  const SFX_OF = { click: 'A', catch: 'A', tension: 'B', reveal: 'B' };
  const sfx = {};
  let btnEl = null, silentUrl = '';

  function loadFiles() {
    const f = cfg.files || {};
    try {
      sfx.A = new Audio(); sfx.B = new Audio();
      [sfx.A, sfx.B].forEach((e) => { e.preload = 'auto'; e.setAttribute('playsinline', ''); });
      if (f.btn) { btnEl = new Audio(f.btn); btnEl.preload = 'auto'; btnEl.setAttribute('playsinline', ''); }
      if (f.ambient) {
        const a = new Audio(f.ambient);
        a.preload = 'auto'; a.setAttribute('playsinline', ''); a.loop = true; a.volume = 0.5; a.muted = muted;
        files.ambient = a;
        a.play().then(() => { ok.ambient = true; stopSynthAmbient(); }).catch(() => { ok.ambient = false; });
        a.addEventListener('error', () => { ok.ambient = false; });
      }
      Object.keys(f).forEach((k) => { try { fetch(f[k], { cache: 'force-cache' }).catch(() => {}); } catch (e) {} });   // 미리 받아 두기(지연 방지)
    } catch (e) {}
  }

  /* 효과음 요소 잠금 해제: 제스처 안에서 무음 아닌 짧은 소리를 실제로 재생 */
  function unlockSfx() {
    try { if (!silentUrl) silentUrl = silentWavUrl(); } catch (e) { return; }
    Object.keys(sfx).forEach((n) => {
      const el = sfx[n];
      if (el.__unlocked || el.__busy || el.__k) return;
      try { el.muted = false; el.loop = false; el.src = silentUrl; el.play().then(() => { el.__unlocked = true; }).catch(() => {}); } catch (e) {}
    });
  }

  function playSfx(key, fb) {
    const el = sfx[SFX_OF[key]], url = (cfg.files || {})[key];
    if (!el || !url) return false;
    try {
      el.__busy = true; el.muted = muted; el.loop = false;
      if (el.__k !== key) { el.src = url; el.__k = key; } else { try { el.currentTime = 0; } catch (e) {} }
      el.onended = () => { el.__busy = false; };
      el.onerror = () => { el.__busy = false; el.__k = null; if (fb) fb(); };
      const p = el.play();
      if (p && p.catch) p.catch((e) => { el.__busy = false; if (e && e.name === 'AbortError') return; if (fb) fb(); });
      return true;
    } catch (e) { return false; }
  }

  /* 놓쳤을 때(빈 곳을 눌렀을 때) 소리 */
  let lastClick = 0;
  function click() {
    const now = Date.now(); if (now - lastClick < 70) return; lastClick = now;
    if (!playSfx('click', synthClick)) synthClick();
  }
  function synthClick() { if (!ctx || muted) return; bell(1760, .22, .16, 0); bell(2637, .08, .1, 0); }

  /* 버튼 누르는 소리 ('밤하늘 바라보기', '소원 빌기') — 놓쳤을 때 소리와 다른 소리 */
  let lastBtn = 0;
  function btn() {
    const now = Date.now(); if (now - lastBtn < 200) return; lastBtn = now;
    if (btnEl) {
      try { btnEl.currentTime = 0; btnEl.muted = muted; const p = btnEl.play(); if (p && p.catch) p.catch(() => synthBtn()); return; } catch (e) {}
    }
    synthBtn();
  }
  function synthBtn() { if (!ctx || muted) return; bell(659, .22, .3, 0); bell(988, .16, .3, .09); }

  /* ---------- 합성 소리 ---------- */
  function bell(freq, vol, dur, when, dest) {
    if (!ctx) return;
    const t = ctx.currentTime + (when || 0);
    [[1, 1], [2.01, .35], [2.76, .22], [5.4, .1]].forEach(([r, a]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = freq * r;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + .008);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur / (r > 1 ? r * .6 : 1));
      o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + .1);
    });
  }

  function startAmbient() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const drone = ctx.createGain();
    drone.gain.setValueAtTime(0, t); drone.gain.linearRampToValueAtTime(.6, t + 5); drone.connect(ambBus);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 720; lp.connect(drone);
    [110, 164.81, 220.4, 329.6].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * (i % 2 ? 1.002 : .998);
      g.gain.value = [.09, .06, .035, .02][i];
      lfo.frequency.value = .05 + i * .03; lg.gain.value = g.gain.value * .55;
      lfo.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(lp);
      o.start(); lfo.start(); synthAmbient.push(o, lfo);
    });
    const notes = [784, 880, 1175, 1319, 1568];
    sparkleTimer = setInterval(() => {
      if (muted || document.hidden || Math.random() < .25) return;
      bell(notes[Math.floor(Math.random() * notes.length)], .028, 3.4, 0, ambBus);
    }, 3800);
    synthAmbient.push({ stop() { clearInterval(sparkleTimer); } });
  }
  function stopSynthAmbient() {
    synthAmbient.forEach((n) => { try { n.stop(); } catch (e) {} });
    synthAmbient = [];
  }

  /* 포획: 맑은 종소리 */
  function catchBell() {
    const syn = () => { bell(1318.5, .34, 2.6, 0); bell(1975.5, .18, 3, .06); bell(2637, .08, 3.2, .12); };
    if (playSfx('catch', syn)) return;
    syn();
  }

  /* 결과 공개 직전: 긴장감이 고조되는 웅장한 사운드 */
  function tension(sec) {
    if (playSfx('tension', () => synthTension(sec))) return;
    synthTension(sec);
  }
  function synthTension(sec) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.2, t + sec * .92); g.gain.linearRampToValueAtTime(0, t + sec + .2);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(240, t); f.frequency.exponentialRampToValueAtTime(3600, t + sec);
    f.connect(g); g.connect(master);
    [110, 165, 220, 330.5].forEach((fr, i) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = i % 2 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(fr * .9, t); o.frequency.exponentialRampToValueAtTime(fr * 1.12, t + sec);
      og.gain.value = .26; o.connect(og); og.connect(f); o.start(t); o.stop(t + sec + .3);
    });
    for (let i = 0; i < 6; i++) bell(880 * Math.pow(1.26, i % 4), .03 + i * .006, 2, sec * (i / 7));
  }

  /* 결과 공개: 신성하고 극적인 효과음 (코믹/실패음 금지) */
  function reveal() {
    if (playSfx('reveal', synthReveal)) return;
    synthReveal();
  }
  function synthReveal() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 1.6);
    g.gain.setValueAtTime(.55, t); g.gain.exponentialRampToValueAtTime(.001, t + 2.6);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 2.8);
    [261.6, 329.6, 392, 523.3, 659.3, 784].forEach((fr, i) => {
      const c = ctx.createOscillator(), cg = ctx.createGain();
      c.type = i < 3 ? 'triangle' : 'sine'; c.frequency.value = fr * (i % 2 ? 1.003 : .997);
      cg.gain.setValueAtTime(0, t); cg.gain.linearRampToValueAtTime(.06, t + .35); cg.gain.exponentialRampToValueAtTime(.0008, t + 4.2);
      c.connect(cg); cg.connect(master); c.start(t); c.stop(t + 4.4);
    });
    [1046.5, 1318.5, 1568, 2093, 2637].forEach((fr, i) => bell(fr, .1, 2.8, .12 + i * .13));
  }

  /* 연출 중 앰비언트 줄이기 / 복구 */
  function duck(on) {
    if (ambBus) { ambBus.gain.cancelScheduledValues(ctx.currentTime); ambBus.gain.linearRampToValueAtTime(on ? .12 : 1, ctx.currentTime + 1.2); }
    if (files.ambient && ok.ambient) { try { files.ambient.volume = on ? .1 : .5; } catch (e) {} }
  }

  function setMuted(m) {
    muted = !!m;
    try { localStorage.setItem('wish27-muted', muted ? '1' : '0'); } catch (e) {}
    if (master) master.gain.value = muted ? 0 : 1;
    [files.ambient, sfx.A, sfx.B, btnEl].forEach((e) => { if (e) e.muted = muted; });
  }

  return { init, unlock, click, btn, catchBell, tension, reveal, duck, setMuted, isMuted: () => muted };
})();
