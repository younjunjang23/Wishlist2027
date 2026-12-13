/* ==========================================================
   share.js — 공유용 포스터 PNG 생성 / 이미지 저장 / Web Share
   - 결과 팝업을 캡처하지 않고 Canvas 로 포스터를 새로 그립니다.
   - 닉네임은 이미지 안에만 들어가며 공유 링크에는 포함하지 않습니다.
   ========================================================== */
window.Share = (function () {
  const FORMATS = {
    post:  { w: 1080, h: 1350, top: 84,  bottom: 70 },
    story: { w: 1080, h: 1920, top: 250, bottom: 250 }   // 스토리 UI 안전 영역 확보
  };
  const FONT_TITLE = '"Jua", "Gaegu", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const FONT_SERIF = '"Nanum Myeongjo", "Noto Serif KR", "Apple SD Gothic Neo", serif';

  function siteUrl() {
    if (location.protocol === 'file:' || !location.host) return CONFIG.SITE_URL;
    return location.origin + location.pathname.replace(/index\.html$/, '');   // 쿼리·닉네임 미포함
  }
  const displayUrl = () => siteUrl().replace(/^https?:\/\//, '').replace(/\/$/, '');

  async function ensureFonts() {
    try {
      await Promise.all(['400 40px "Jua"', '400 40px "Nanum Myeongjo"'].map((f) => document.fonts.load(f, '가나다 2027 0123')));
      await document.fonts.ready;
    } catch (e) {}
  }
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

  function fit(c, text, family, start, maxW, min) {
    let s = start; c.font = `${s}px ${family}`;
    while (c.measureText(text).width > maxW && s > (min || 30)) { s -= 2; c.font = `${s}px ${family}`; }
    return s;
  }
  function wrapLines(c, text, maxW) {
    const words = text.split(' '), lines = []; let cur = '';
    const push = () => { if (cur) lines.push(cur); cur = ''; };
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (c.measureText(t).width <= maxW) { cur = t; continue; }
      push();
      if (c.measureText(w).width <= maxW) cur = w;
      else for (const ch of w) { if (c.measureText(cur + ch).width > maxW) push(); cur += ch; }
    }
    push(); return lines;
  }
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}. ${p(d.getMonth() + 1)}. ${p(d.getDate())}`; };

  async function render(result, ownerText, fmtKey) {
    await ensureFonts();
    const F = FORMATS[fmtKey] || FORMATS.post;
    const cv = document.createElement('canvas'); cv.width = F.w; cv.height = F.h;
    const c = cv.getContext('2d');
    const img = await loadImg(await Art.url(result.id));

    c.fillStyle = result.bg; c.fillRect(0, 0, F.w, F.h);
    c.strokeStyle = '#111'; c.lineWidth = 12; c.lineJoin = 'round';
    c.strokeRect(36, 36, F.w - 72, F.h - 72);

    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#111';
    const cx = F.w / 2;

    // 상단 문구
    let y = F.top + 44;
    c.font = `400 38px ${FONT_SERIF}`; c.fillText(COPY.posterTitle, cx, y);

    // 하단 영역 높이 계산
    const footerY = F.h - F.bottom;
    c.font = `400 42px ${FONT_TITLE}`;
    const msgLines = wrapLines(c, result.message, F.w - 220);
    const msgH = msgLines.length * 58;
    const blockH = 130 + 74 + 24 + msgH;                   // 결과명 + 소유자 + 여백 + 메시지
    const artTop = y + 34, artBottom = footerY - 56 - blockH;
    const artSize = Math.min(F.w - 100, artBottom - artTop);
    const ax = cx - artSize / 2, ay = artTop + (artBottom - artTop - artSize) / 2;
    c.drawImage(img, ax, ay, artSize, artSize);            // 캐릭터가 가장 큰 비중

    // 결과명
    let by = artBottom + 118;
    const s = fit(c, result.name, FONT_TITLE, 132, F.w - 140, 56);
    c.font = `400 ${s}px ${FONT_TITLE}`; c.fillText(result.name, cx, by);

    // 소유자
    by += 76; c.font = `400 50px ${FONT_TITLE}`; c.fillText(ownerText, cx, by);

    // 메시지
    by += 22; c.font = `400 42px ${FONT_TITLE}`;
    msgLines.forEach((ln, i) => c.fillText(ln, cx, by + 52 + i * 58));

    // 하단: 날짜 / 주소
    c.font = `400 28px ${FONT_SERIF}`; c.textAlign = 'left'; c.fillText(today(), 84, footerY + 12);
    c.textAlign = 'right'; c.fillText(displayUrl(), F.w - 84, footerY + 12);
    return cv;
  }

  const toBlob = (cv) => new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), 'image/png'));

  /* 결과가 공개될 때 포스터 PNG 를 미리 만들어 둔다.
     (저장·공유 버튼을 누르는 순간 곧바로 동작해야 아이폰 사파리가 '다운로드'로 인정한다.
      버튼을 누른 뒤에 이미지를 만들면 사용자 제스처가 끝나 이미지 화면이 열려 버린다.) */
  let lastUrl = '';
  async function prepare(result, ownerText) {
    const blob = await toBlob(await render(result, ownerText, 'post'));
    if (lastUrl) { try { URL.revokeObjectURL(lastUrl); } catch (e) {} }
    lastUrl = URL.createObjectURL(blob);
    const name = `wish2027-${result.id}.png`;
    return { blob, url: lastUrl, name, file: new File([blob], name, { type: 'image/png' }) };
  }

  /* 이미지 저장: 이미 만들어 둔 PNG 를 같은 제스처 안에서 바로 내려받는다. */
  function save(prep) {
    if (window.claude && window.claude.use) {                 // Claude 아티팩트 안에서는 downloads 기능 사용
      return window.claude.use('downloads').then((dl) => {
        if (!dl) throw new Error('downloads unavailable');
        return dl.save({ filename: prep.name, data: prep.blob });
      });
    }
    const a = document.createElement('a');
    a.href = prep.url; a.download = prep.name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    return Promise.resolve();
  }

  async function copyLink() {
    const url = siteUrl();
    try { await navigator.clipboard.writeText(url); return true; } catch (e) {}
    try {
      const t = document.createElement('textarea'); t.value = url; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok;
    } catch (e) { return false; }
  }

  /* 공유: navigator.share 를 버튼을 누른 제스처 안에서 바로 호출. 반환: 'shared' | 'copied' | 'cancelled' */
  function share(prep) {
    const url = siteUrl(), title = COPY.posterTitle;
    const fallback = async () => ((await copyLink()) ? 'copied' : 'cancelled');
    if (navigator.share) {
      const withFile = navigator.canShare && navigator.canShare({ files: [prep.file] });
      const data = withFile ? { files: [prep.file], title, text: title, url } : { title, text: title, url };
      return navigator.share(data).then(() => 'shared').catch((e) => (e && e.name === 'AbortError' ? 'cancelled' : fallback()));
    }
    return fallback();
  }

  return { render, prepare, save, share, copyLink, siteUrl };
})();
