/* ==========================================================
   sky.js — 밤하늘 / 별똥별 / 포획 판정 / 결과 공개 캔버스 연출
   - 모든 이동은 프레임 수가 아닌 경과 시간(ms) 기준입니다.
   - 포획 판정은 클릭·터치 시점의 별똥별 머리 위치로 계산합니다.
   mode: 'ambient'(반짝임만) | 'play'(게임) | 'reveal'(연출) | 'still'(정지)
   ========================================================== */
window.Sky = (function () {
  const C = CONFIG;
  const cv = document.getElementById('sky');
  const ctx = cv.getContext('2d');
  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarseMQ = window.matchMedia('(pointer: coarse)');
  /* 터치 기기에서는 CONFIG.mobile.meteor 값으로 덮어쓴 난이도를 사용 */
  const MC = () => (coarseMQ.matches && C.mobile && C.mobile.meteor) ? Object.assign({}, C.meteor, C.mobile.meteor) : C.meteor;
  let onMiss = null, gameStart = 0;
  const speedFactor = (now) => { const r = C.ramp || { startFactor: 1, endFactor: 1, seconds: 1 }; return r.startFactor + (r.endFactor - r.startFactor) * clamp((now - gameStart) / (r.seconds * 1000), 0, 1); };

  let W = 0, H = 0, dpr = 1;
  let mode = 'ambient', raf = 0;
  let stars = [], meteors = [], nextSpawn = 0;
  let caught = null, onCatch = null;
  let skyT = 0, lastNow = 0, frozenT = 0;
  let rv = null;           // reveal 상태
  let seq = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  /* ---------- 초기화 ---------- */
  function makeStars() {
    stars = [];
    for (let i = 0; i < C.sky.starCount; i++) {
      const big = Math.random() < .07;
      stars.push({ x: Math.random(), y: Math.random(), r: big ? rand(1.2, 1.9) : rand(.35, 1.05),
        base: big ? rand(.65, 1) : rand(.25, .8), ph: rand(0, 6.28), sp: rand(.5, 2.2), big,
        warm: Math.random() < .25 });
    }
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (mode === 'still') drawFrame(frozenT);
  }

  /* ---------- 배경 ---------- */
  function drawSky(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#01030a'); g.addColorStop(.6, '#050b20'); g.addColorStop(1, '#0b1634');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const amp = reduceMQ.matches ? .12 : .45;
    for (const s of stars) {
      const a = s.base * (1 - amp + amp * (.5 + .5 * Math.sin(t * s.sp + s.ph)));
      const x = s.x * W, y = s.y * H;
      ctx.fillStyle = s.warm ? `rgba(255,236,200,${a})` : `rgba(220,232,255,${a})`;
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, 6.283); ctx.fill();
      if (s.big) {
        ctx.strokeStyle = `rgba(220,232,255,${a * .35})`; ctx.lineWidth = .6;
        ctx.beginPath(); ctx.moveTo(x - s.r * 5, y); ctx.lineTo(x + s.r * 5, y); ctx.moveTo(x, y - s.r * 5); ctx.lineTo(x, y + s.r * 5); ctx.stroke();
      }
    }
  }

  /* ---------- 별똥별 ---------- */
  function pickKind() {
    const c = C.chance; let r = Math.random();
    if ((r -= c.normal) < 0) return 'normal';
    for (const k of ['junk', 'satellite', 'ufo', 'starfish']) { if ((r -= c[k]) < 0) return k; }
    return 'starfish';
  }
  function spawn(now) {
    const m = MC(), diag = Math.hypot(W, H);
    const right = Math.random() < .5;
    const ang = rand(m.angleMin, m.angleMax) * Math.PI / 180;
    const dx = (right ? 1 : -1) * Math.cos(ang), dy = Math.sin(ang);
    let x, y;
    if (Math.random() < .62) { y = -8; x = right ? rand(-.05 * W, .7 * W) : rand(.3 * W, 1.05 * W); }   // 위쪽 가장자리
    else { y = rand(0, H * .45); x = right ? -8 : W + 8; }                                              // 옆쪽 가장자리
    const kind = pickKind();
    meteors.push({ x, y, dx, dy, dist: diag * rand(m.travelMin, m.travelMax), dur: rand(m.durationMin, m.durationMax) * 1000 / speedFactor(now),
      t0: now, headR: rand(m.headMin, m.headMax) / 2, tail: rand(m.tailMin, m.tailMax), kind });
  }
  function head(m, now) {
    const u = (now - m.t0) / m.dur;
    const e = u > 0 ? Math.pow(u, MC().accel || 1) : u;      // 한 개의 별똥별 안에서: 처음엔 느리게, 갈수록 빠르게
    const d = m.dist * e;
    return { x: m.x + m.dx * d, y: m.y + m.dy * d, u };
  }
  function drawMeteor(m, hx, hy, alpha, tailScale) {
    const tl = m.tail * (tailScale == null ? 1 : tailScale);
    const tx = hx - m.dx * tl, ty = hy - m.dy * tl;
    const g = ctx.createLinearGradient(hx, hy, tx, ty);
    g.addColorStop(0, `rgba(255,255,255,${.92 * alpha})`); g.addColorStop(.25, `rgba(190,215,255,${.45 * alpha})`); g.addColorStop(1, 'rgba(150,185,255,0)');
    const nx = -m.dy, ny = m.dx, w = m.headR * .85;
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(hx + nx * w, hy + ny * w); ctx.lineTo(tx, ty); ctx.lineTo(hx - nx * w, hy - ny * w); ctx.closePath(); ctx.fill();
    glowHead(hx, hy, m.headR, alpha);
  }
  function glowHead(x, y, r, alpha, glowScale) {
    const gr = r * (glowScale || 5);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, gr);
    rg.addColorStop(0, `rgba(255,255,255,${.95 * alpha})`); rg.addColorStop(.3, `rgba(200,222,255,${.38 * alpha})`); rg.addColorStop(1, 'rgba(150,185,255,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, gr, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${alpha})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  }

  /* ---------- 포획 ---------- */
  function onPointer(e) {
    if (mode !== 'play' || caught) return;
    e.preventDefault();
    const now = performance.now(), r = cv.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    const mc = MC(), R = e.pointerType === 'mouse' ? mc.hitRadiusMouse : mc.hitRadiusTouch;
    let best = null, bd = Infinity, bp = null;
    for (const m of meteors) {
      const p = head(m, now);
      if (p.u < 0 || p.u > 1) continue;
      const d = Math.hypot(p.x - px, p.y - py);        // 머리 부분만 판정 (꼬리·배경 별은 제외)
      if (d <= R && d < bd) { best = m; bd = d; bp = p; }
    }
    if (best) doCatch(best, bp, now);
    else if (onMiss) onMiss();                          // 놓쳤을 때: 안내 문구 없이 소리만
  }
  function doCatch(m, p, now) {
    if (caught) return;                                 // 중복 포획 방지
    const others = meteors.filter((o) => o !== m).map((o) => { const q = head(o, now); return { m: o, x: q.x, y: q.y, a: Math.min(1, q.u / .08) * Math.min(1, (1 - q.u) / .14) }; })
      .filter((o) => o.a > 0);                          // 다른 별똥별은 그 자리에서 멈춘다
    caught = m; mode = 'reveal'; meteors = []; frozenT = skyT;
    rv = { t0: now, x0: p.x, y0: p.y, m, others,
      parts: Array.from({ length: 110 }, () => ({ a: rand(0, 6.283), r0: rand(Math.min(W, H) * .3, Math.max(W, H) * .65), d: rand(0, 1.3), s: rand(.8, 2.4) })) };
    if (onCatch) { const cb = onCatch; onCatch = null; try { cb(m.kind); } catch (e) { console.error(e); } }
  }

  /* ---------- 결과 공개 캔버스 연출 ---------- */
  function drawReveal(now) {
    const T = C.reveal, rt = (now - rv.t0) / 1000, reduce = reduceMQ.matches;
    const cx = W / 2, cy = H * .46;
    let x = rv.x0, y = rv.y0, a = 1;
    const m = rv.m;
    const fo = clamp(1 - (rt - T.moveStart) / (T.caughtText - T.moveStart), 0, 1);   // 멈춰 있던 별똥별은 서서히 사라진다
    if (fo > 0) for (const o of rv.others) drawMeteor(o.m, o.x, o.y, o.a * fo);
    if (rt < T.moveStart) {                              // 0.0~0.5s : 정지, 머리와 꼬리가 그대로
      drawMeteor(m, x, y, 1);
      return;
    }
    const u = clamp((rt - T.moveStart) / (T.caughtText - T.moveStart), 0, 1);
    if (reduce) { x = cx; y = cy; a = easeOut(u); }
    else {
      const e = ease(u); x = rv.x0 + (cx - rv.x0) * e; y = rv.y0 + (cy - rv.y0) * e;
      // 빛의 잔상: 지나온 경로를 따라 흐릿해지는 꼬리
      const N = 44;
      for (let k = N; k >= 1; k--) {
        const ek = ease(clamp(u - k * .013, 0, 1)), tx = rv.x0 + (cx - rv.x0) * ek, ty = rv.y0 + (cy - rv.y0) * ek;
        const al = (1 - k / N) * .5 * (u < 1 ? 1 : clamp(1 - (rt - T.caughtText) / .9, 0, 1));
        ctx.fillStyle = `rgba(190,215,255,${al})`; ctx.beginPath(); ctx.arc(tx, ty, m.headR * (1 - k / N * .6) * 1.3, 0, 6.283); ctx.fill();
      }
      const old = clamp(1 - (rt - T.moveStart) / .35, 0, 1);
      if (old > 0) drawMeteor(m, rv.x0, rv.y0, old);       // 처음 꼬리는 빠르게 사라짐
    }
    // 점점 밝아지는 별
    const g = clamp((rt - T.caughtText) / (T.result - T.caughtText), 0, 1), gg = g * g * (3 - 2 * g);
    const bright = 1 + gg * 3.2;
    glowHead(x, y, m.headR * bright * (reduce ? 1 : 1) + gg * 4, a, 6 + gg * 18);
    if (!reduce && rt > T.caughtText - .2) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rt * .15); ctx.strokeStyle = `rgba(215,230,255,${.25 * gg})`; ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(-60 - gg * 220, 0); ctx.lineTo(60 + gg * 220, 0); ctx.stroke(); }
      ctx.restore();
    }
    // 주변에 모여드는 빛의 입자
    if (!reduce && rt > T.caughtText - .3) {
      for (const p of rv.parts) {
        const k = clamp((rt - (T.caughtText - .3) - p.d) / 1.9, 0, 1); if (k <= 0 || k >= 1) continue;
        const r = p.r0 * (1 - easeOut(k)), al = Math.sin(k * Math.PI) * .8;
        ctx.fillStyle = `rgba(235,242,255,${al})`;
        ctx.beginPath(); ctx.arc(x + Math.cos(p.a + k * 1.4) * r, y + Math.sin(p.a + k * 1.4) * r, p.s, 0, 6.283); ctx.fill();
      }
    }
  }

  /* ---------- 루프 ---------- */
  function drawFrame(t, now) {
    drawSky(t);
    if (mode === 'play') {
      for (const m of meteors) {
        const p = head(m, now); if (p.u < 0 || p.u > 1) continue;
        const a = Math.min(1, p.u / .08) * Math.min(1, (1 - p.u) / .14);
        drawMeteor(m, p.x, p.y, a);
      }
    } else if (mode === 'reveal' && rv) drawReveal(now);
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(now - lastNow, 100); lastNow = now;
    if (mode !== 'reveal') skyT += dt / 1000;           // 연출 중에는 밤하늘이 멈춘다
    if (mode === 'play' && !caught) {
      for (let i = meteors.length - 1; i >= 0; i--) if (now - meteors[i].t0 > meteors[i].dur) meteors.splice(i, 1);
      if (now >= nextSpawn) {
        const mc = MC();
        if (meteors.length < mc.maxConcurrent) { spawn(now); nextSpawn = now + rand(mc.spawnMin, mc.spawnMax) * 1000; }
        else nextSpawn = now + 80;
      }
    }
    drawFrame(mode === 'reveal' ? frozenT : skyT, now);
  }
  function loop(on) {
    cancelAnimationFrame(raf); raf = 0;
    if (on) { lastNow = performance.now(); raf = requestAnimationFrame(tick); }
  }

  /* ---------- 공개 API ---------- */
  function setMode(m) {
    mode = m;
    if (m === 'still') { loop(false); drawFrame(skyT, performance.now()); frozenT = skyT; }
    else loop(true);
  }
  function startGame(cb) {                                // 새 게임 시작 (재도전 시 완전 초기화)
    meteors = []; caught = null; rv = null; onCatch = cb; seq++;
    gameStart = performance.now(); nextSpawn = gameStart + 700;
    setMode('play');
  }
  function stopGame() { meteors = []; caught = null; rv = null; onCatch = null; }

  cv.addEventListener('pointerdown', onPointer, { passive: false });
  window.addEventListener('resize', resize);
  makeStars(); resize(); setMode('ambient');

  return {
    setMode, startGame, stopGame, setOnMiss(fn) { onMiss = fn; },
    /* 테스트·디버그용: 현재 머리 위치 */
    heads() { const now = performance.now(); return meteors.map((m) => { const p = head(m, now); return { x: p.x, y: p.y, u: p.u, kind: m.kind }; }); }
  };
})();
