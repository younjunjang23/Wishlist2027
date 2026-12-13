/* ==========================================================
   main.js — 화면 흐름(인트로 → 소원 선택 → 게임 → 연출 → 결과)
   ========================================================== */
(function () {
  const $ = (s) => document.querySelector(s);
  const pages = { intro: $('#page-intro'), wish: $('#page-wish'), game: $('#page-game') };
  const state = { nick: '', wishId: null, result: null, busy: false, prep: null, prepReady: null };
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 타이머는 한곳에서 관리해서 재도전 시 확실히 초기화 */
  let timers = [];
  const after = (ms, fn) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const sleep = (ms) => new Promise((r) => after(ms, r));

  function show(name) {
    Object.entries(pages).forEach(([k, el]) => { el.classList.toggle('active', k === name); el.setAttribute('aria-hidden', k === name ? 'false' : 'true'); });
    $('#mute').classList.remove('paper');
  }

  /* 화면이 자연스럽게 어두워졌다가 전환 */
  async function darkTransition(fn) {
    const f = $('#fade'); f.classList.add('on');
    await sleep(1000);
    fn();
    await sleep(150);
    f.classList.remove('on');
  }

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove('show'), 2800);
  }

  /* ---------- Page 01 ---------- */
  const nickEl = $('#nick'), introGo = $('#introGo');
  const cleanNick = () => nickEl.value.replace(/\s+/g, ' ').trim().slice(0, CONFIG.nicknameMax);
  nickEl.maxLength = CONFIG.nicknameMax;
  nickEl.addEventListener('input', () => { introGo.disabled = !cleanNick(); });
  $('#introForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = cleanNick(); if (!n || state.busy) return;
    state.nick = n;                                        // 이후 반복하는 동안 유지 (서버로 전송하지 않음)
    Sound.init(); Sound.btn();
    $('#wishTitle').textContent = COPY.wishTitle(n);
    show('wish');
  });

  /* ---------- Page 02 ---------- */
  const list = $('#wishList'), wishGo = $('#wishGo');
  WISHES.forEach((w, i) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.dataset.id = w.id;
    b.innerHTML = `<span class="num">${String(i + 1).padStart(2, '0')}</span><span class="name"></span><span class="mark" aria-hidden="true">✦</span>`;
    b.querySelector('.name').textContent = w.name;
    li.appendChild(b); list.appendChild(li);
  });
  list.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    list.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', x === b ? 'true' : 'false'));
    state.wishId = Number(b.dataset.id); wishGo.disabled = false;
  });
  function resetWishPage() {
    state.wishId = null; wishGo.disabled = true;
    list.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', 'false'));
  }
  wishGo.addEventListener('click', async () => {
    if (state.wishId == null || state.busy) return;
    Sound.btn();
    state.busy = true;
    await darkTransition(startGame);
    state.busy = false;
  });

  /* ---------- Page 03 ---------- */
  function startGame() {
    clearTimers(); hideResult(true);
    resetReveal();
    $('#wishTag').textContent = WISHES.find((w) => w.id === state.wishId).name;
    show('game');
    Sound.duck(false);
    Sky.setOnMiss(() => Sound.click());                    // 별을 못 잡아도 소리만 난다 (실패 안내 없음)
    Sky.startGame(onCatch);
  }

  /* ---------- Page 04 — 결과 공개 ---------- */
  function resetReveal() {
    ['#revealA', '#revealB'].forEach((s) => $(s).classList.remove('show', 'gone'));
    $('#flash').classList.remove('on', 'out');
  }
  function resolveResult(kind) {
    if (kind === 'normal') return RESULTS.find((r) => r.wishId === state.wishId);
    return RESULTS.find((r) => r.id === CONFIG.junkIds[kind]);
  }
  function onCatch(kind) {
    const res = resolveResult(kind); state.result = res;
    const T = CONFIG.reveal, rd = reduce();
    Art.url(res.id).then((u) => { const i = new Image(); i.src = u; });   // 미리 로딩
    const safe = (fn) => { try { fn(); } catch (e) { console.error(e); } };    // 소리 오류가 화면 연출을 막지 않도록
    safe(() => { Sound.catchBell(); Sound.duck(true); });
    after((T.moveStart) * 1000, () => safe(() => Sound.tension(T.result - T.moveStart)));
    after(T.caughtText * 1000, () => { $('#revealA').textContent = COPY.revealCaught; $('#revealA').classList.add('show'); });
    after(T.wishText * 1000, () => { $('#revealB').textContent = COPY.revealWish; $('#revealB').classList.add('show'); });
    if (!rd) after((T.result - T.lightRise) * 1000, () => $('#flash').classList.add('on'));   // 부드럽게 차오르는 빛 (점멸 없음)
    after(T.result * 1000, () => revealResult(res, rd));
  }
  async function revealResult(res, rd) {
    try { Sound.reveal(); } catch (e) { console.error(e); }
    await fillResult(res);
    state.prepReady = null;                                // 공유용 포스터를 미리 생성 (저장 버튼이 즉시 동작하도록)
    state.prep = Share.prepare(res, $('#rOwner').textContent).then((p) => { state.prepReady = p; return p; }).catch((e) => { console.error(e); return null; });
    Sky.setMode('still');
    $('#revealA').classList.add('gone'); $('#revealB').classList.add('gone');
    $('#mute').classList.add('paper');
    const r = $('#result'); r.classList.add('show'); r.setAttribute('aria-hidden', 'false');
    r.scrollTop = 0;
    const f = $('#flash'); f.classList.add('out'); f.classList.remove('on');       // 빛이 사라지며 결과가 드러남
    $('#btnAgain').focus({ preventScroll: true });
  }

  /* ---------- 결과 팝업 ---------- */
  async function fillResult(res) {
    const junk = res.type === 'junk';
    document.documentElement.style.setProperty('--accent', res.bg === '#FFF6DC' ? '#FFE45C' : res.bg);
    $('#rCongrats').textContent = junk ? COPY.congratsJunk : COPY.congratsNormal;
    $('#rName span').textContent = res.name;
    $('#rOwner').textContent = junk ? COPY.ownerJunk(state.nick, res.name) : COPY.ownerNormal(state.nick);
    $('#rMsg').textContent = res.message;
    $('#btnAgain').textContent = junk ? COPY.againJunk : COPY.againNormal;
    $('#btnShare').textContent = COPY.share; $('#btnSave').textContent = COPY.save;
    const img = $('#rArt'); img.alt = res.alt;
    const url = await Art.url(res.id);
    await Promise.race([new Promise((ok) => { img.onload = img.onerror = ok; img.src = url; }), new Promise((ok) => setTimeout(ok, 1500))]);   // 이미지가 늦어도 연출이 멈추지 않게
  }
  function hideResult(instant) {
    const r = $('#result');
    r.classList.remove('show'); r.setAttribute('aria-hidden', 'true');
    if (instant) { r.style.transition = 'none'; void r.offsetWidth; r.style.transition = ''; }
  }
  const ownerText = () => $('#rOwner').textContent;

  $('#btnAgain').addEventListener('click', async () => {
    if (state.busy || !state.result) return;
    state.busy = true;
    const junk = state.result.type === 'junk';
    await darkTransition(() => {
      clearTimers(); Sky.stopGame(); hideResult(true); resetReveal();
      if (junk) { startGame(); }                           // 다시 잡기: 닉네임·소원 유지
      else { resetWishPage(); Sky.setMode('ambient'); Sound.duck(false); show('wish'); }   // 다시?: 닉네임 유지, 소원 선택으로
    });
    state.busy = false;
  });

  /* 이미지 저장 / 공유 — 포스터는 결과 공개 때 미리 만들어 두고, 버튼을 누르면 바로 저장·공유한다. */
  async function guarded(btn, fn) {
    if (btn.disabled) return; btn.disabled = true;
    try { await fn(); } catch (e) { console.error(e); if (!(e && e.code === 'declined')) toast(COPY.toastFail); }
    btn.disabled = false;
  }
  $('#btnSave').addEventListener('click', () => guarded($('#btnSave'), () => {
    if (state.prepReady) return Share.save(state.prepReady).then(() => toast(COPY.toastSaved));   // 동기적으로 바로 저장
    return state.prep.then((p) => { if (!p) throw new Error('prepare'); return Share.save(p); }).then(() => toast(COPY.toastSaved));
  }));
  $('#btnShare').addEventListener('click', () => guarded($('#btnShare'), () => {
    if (state.prepReady) return Share.share(state.prepReady).then((r) => { if (r === 'copied') toast(COPY.toastLinkCopied); });
    return state.prep.then((p) => { if (!p) throw new Error('prepare'); return Share.share(p); }).then((r) => { if (r === 'copied') toast(COPY.toastLinkCopied); });
  }));

  /* ---------- 음소거 ---------- */
  const muteBtn = $('#mute');
  const paint = () => { const m = Sound.isMuted(); muteBtn.setAttribute('aria-pressed', String(m)); muteBtn.setAttribute('aria-label', m ? '소리 켜기' : '소리 끄기'); };
  muteBtn.addEventListener('click', () => { Sound.init(); Sound.setMuted(!Sound.isMuted()); paint(); });
  paint();
  /* 첫 인터랙션 이후 사운드 허용 */
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach((ev) =>
    window.addEventListener(ev, () => { Sound.init(); Sound.unlock(); }, { passive: true }));   // 모바일은 제스처마다 오디오를 깨워줘야 안전
})();
