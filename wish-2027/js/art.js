/* ==========================================================
   art.js — 임시 SVG 일러스트 15종 + PNG 자동 교체 로직
   ----------------------------------------------------------
   Art.url(id) 는 다음 순서로 이미지를 찾습니다.
     1) assets/stars/{id}.png  (최종 일러스트가 있으면 이것을 사용)
     2) 이 파일의 임시 SVG     (PNG 가 없을 때)
   → 최종 PNG 를 폴더에 넣기만 하면 코드 수정 없이 교체됩니다.
   ========================================================== */
(function () {
  const INK = '#111';
  const S = `stroke="${INK}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"`;

  /* ---------- 도우미 ---------- */
  function rnd(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function starPts(o) {
    const d = Object.assign({ cx: 200, cy: 200, o: [150, 150, 150, 150, 150], i: [70, 70, 70, 70, 70], rot: -90, sx: 1, sy: 1, aj: [0, 0, 0, 0, 0], ij: [0, 0, 0, 0, 0] }, o);
    const out = [];
    for (let k = 0; k < 5; k++) {
      const a1 = (d.rot + k * 72 + d.aj[k]) * Math.PI / 180;
      const a2 = (d.rot + k * 72 + 36 + d.ij[k]) * Math.PI / 180;
      out.push([d.cx + Math.cos(a1) * d.o[k] * d.sx, d.cy + Math.sin(a1) * d.o[k] * d.sy]);
      out.push([d.cx + Math.cos(a2) * d.i[k] * d.sx, d.cy + Math.sin(a2) * d.i[k] * d.sy]);
    }
    return out;
  }
  const pts = (a) => a.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  /* 속성 병합: extra 로 넘긴 속성이 기본값을 덮어쓰도록 (중복 속성은 XML 오류) */
  const attrs = (base, extra) => {
    const m = Object.assign({}, base);
    String(extra || '').replace(/([\w:-]+)="([^"]*)"/g, (_, k, v) => { m[k] = v; });
    return Object.keys(m).map((k) => `${k}="${m[k]}"`).join(' ');
  };
  const STROKE = (w) => ({ stroke: INK, 'stroke-width': w, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
  const poly = (a, fill, extra = '') => `<polygon points="${pts(a)}" ${attrs(Object.assign({ fill }, STROKE(9)), extra)}/>`;
  const path = (d, fill = 'none', w = 9, extra = '') => `<path d="${d}" ${attrs(Object.assign({ fill }, STROKE(w)), extra)}/>`;
  const circ = (x, y, r, fill, w = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
  const ell = (x, y, rx, ry, fill, w = 7, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${attrs({ fill, stroke: INK, 'stroke-width': w }, extra)}/>`;
  const dot = (x, y, r, fill = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const eye = (x, y, r, px = 0, py = 0, pr) => circ(x, y, r, '#fff', 6) + dot(x + px, y + py, pr || r * 0.42);
  const heart = (x, y, s, fill) => path(`M${x} ${y + s * 0.9} C${x - s * 1.6} ${y - s * 0.2} ${x - s * 0.5} ${y - s * 1.1} ${x} ${y - s * 0.3} C${x + s * 0.5} ${y - s * 1.1} ${x + s * 1.6} ${y - s * 0.2} ${x} ${y + s * 0.9}Z`, fill, 5);
  const smooth = (p) => {
    const n = p.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let d = 'M' + m(p[0], p[1]).join(' ');
    for (let i = 1; i <= n; i++) { const c = p[i % n], e = m(p[i % n], p[(i + 1) % n]); d += ` Q${c[0]} ${c[1]} ${e[0]} ${e[1]}`; }
    return d + 'Z';
  };
  function fur(p, h, seed) {
    const R = rnd(seed), out = [];
    const cx = p.reduce((a, q) => a + q[0], 0) / p.length, cy = p.reduce((a, q) => a + q[1], 0) / p.length;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
      const sign = ((a[0] + b[0]) / 2 - cx) * nx + ((a[1] + b[1]) / 2 - cy) * ny >= 0 ? 1 : -1;
      nx *= sign; ny *= sign;
      const seg = Math.max(2, Math.round(len / (h * 1.0)));
      for (let k = 0; k < seg; k++) {
        const t0 = k / seg, t1 = (k + 0.5) / seg, hh = h * (0.7 + R() * 0.9);
        out.push([a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0]);
        out.push([a[0] + (b[0] - a[0]) * t1 + nx * hh + (R() - 0.5) * 8, a[1] + (b[1] - a[1]) * t1 + ny * hh + (R() - 0.5) * 8]);
      }
    }
    return out;
  }
  const wrap = (inner, seed) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><defs><filter id="r" x="-6%" y="-6%" width="112%" height="112%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter></defs><g filter="url(#r)">${inner}</g></svg>`;

  /* ---------- 일러스트 15종 ---------- */
  const ART = {
    /* 001 지갑 다이어트 — 비쩍 마른 노란 별 + 텅 빈 지갑 */
    '001'() {
      const b = starPts({ cx: 165, cy: 200, o: [175, 160, 150, 165, 150], i: [62, 72, 56, 68, 60], sx: 0.58, sy: 1.02, aj: [0, -5, 6, -6, 4] });
      return poly(b, '#FFD400')
        + path('M138 262 L180 262 M142 282 L176 282 M148 302 L172 302', 'none', 6)
        + path('M122 215 Q130 235 138 225 M205 215 Q197 238 189 226', 'none', 5)
        + eye(143, 150, 16, 6, 4) + eye(190, 147, 12, 6, 3)
        + path('M140 207 Q165 190 194 208', 'none', 7)
        + path('M208 238 Q246 236 270 270', 'none', 10)
        + poly([[262, 270], [388, 262], [394, 352], [270, 358]], '#E8392B')
        + poly([[262, 270], [388, 262], [382, 300], [268, 308]], '#FFF6DC', 'stroke-width="6"')
        + poly([[262, 270], [236, 296], [264, 322]], '#C42A1E', 'stroke-width="7"')
        + path('M286 294 q8 -9 16 0 q8 -9 16 0', 'none', 3)
        + path('M318 238 l10 -10 l10 10 l-10 7z', '#111', 3)
        + dot(340, 330, 5, '#FFF6DC');
    },

    /* 002 털부자 — 털이 수북한 주황 별 */
    '002'() {
      const b = starPts({ cx: 200, cy: 208, o: [135, 128, 138, 122, 132], i: [80, 76, 84, 74, 80], aj: [3, -4, 5, -3, 2] });
      const f = fur(b, 15, 7);
      const R = rnd(21); let ticks = '';
      for (let i = 0; i < 46; i++) { const x = 100 + R() * 200, y = 120 + R() * 200, a = (R() - 0.5) * 1.6 + 1.2; ticks += `M${x.toFixed(0)} ${y.toFixed(0)} l${(Math.cos(a) * 14).toFixed(0)} ${(Math.sin(a) * 14).toFixed(0)} `; }
      return poly(f, '#FF7A00')
        + path(ticks, 'none', 4)
        + eye(170, 192, 17, 3, 4) + eye(228, 188, 13, -2, 4)
        + path('M150 168 Q170 150 192 166 M212 160 Q232 146 252 162', 'none', 10)
        + path('M168 238 Q200 224 236 238 Q214 262 168 238Z', '#B8350F', 6)
        + path('M178 256 Q200 300 226 258 Z', '#FF2D55', 6)
        + dot(200, 230, 6);
    },

    /* 003 두꺼워진 낯짝 — 퍼진 초록 별, 뻔뻔한 표정 */
    '003'() {
      const b = starPts({ cx: 200, cy: 215, o: [150, 128, 118, 130, 152], i: [66, 72, 78, 70, 64], sx: 1.3, sy: 0.85, aj: [-6, 5, 0, -4, 6] });
      return poly(b, '#2CC76B')
        + path('M138 150 Q200 128 262 150 M150 168 Q200 150 252 168', 'none', 5)
        + circ(148, 200, 15, '#fff', 6) + path('M126 193 L172 193', 'none', 8) + dot(152, 205, 6)
        + circ(256, 200, 15, '#fff', 6) + path('M234 193 L280 193', 'none', 8) + dot(252, 205, 6)
        + path('M112 172 L186 184 M214 184 L292 168', 'none', 16)
        + path('M184 228 Q200 214 218 228 Q212 246 190 246 Z', '#1FA356', 6)
        + dot(194, 234, 4) + dot(210, 234, 4)
        + path('M128 262 Q215 316 288 246', 'none', 9)
        + poly([[196, 280], [226, 286], [224, 312], [196, 306]], '#FFF6DC', 'stroke-width="6"')
        + path('M138 296 Q205 340 272 292', 'none', 7)
        + path('M160 316 Q205 350 250 314', 'none', 6)
        + path('M96 238 Q104 258 116 250 M300 244 Q310 262 322 250', 'none', 6);
    },

    /* 004 장거리 연애 — 하트 눈, 꽃다발, 망원경, 저 멀리 작은 별 */
    '004'() {
      const b = starPts({ cx: 170, cy: 235, o: [130, 142, 122, 138, 126], i: [60, 70, 58, 66, 62], aj: [-5, 3, -3, 6, 0] });
      return poly(b, '#1E6BFF')
        + heart(140, 222, 15, '#FF3E9A') + heart(194, 218, 15, '#FF3E9A')
        + path('M138 262 Q168 300 205 258 Z', '#fff', 6)
        + path('M150 262 L152 272 M168 268 L170 280 M186 266 L188 276', 'none', 3)
        /* 꽃다발 */
        + path('M88 300 L20 265 L50 335 Z', '#12C24A', 7)
        + circ(30, 252, 17, '#FF3E9A', 6) + circ(58, 238, 16, '#FF2D2D', 6) + circ(76, 262, 16, '#FFD400', 6) + dot(30, 252, 5, '#FFF6DC') + dot(58, 238, 5, '#FFF6DC')
        + path('M104 262 Q90 280 78 288', 'none', 9)
        /* 망원경 */
        + path('M205 250 Q240 250 252 222', 'none', 10)
        + `<g transform="rotate(-32 270 200)">` + `<rect x="235" y="182" width="120" height="36" rx="6" fill="#FFD400" ${S}/><rect x="338" y="172" width="42" height="56" rx="6" fill="#FF8A00" ${S}/><rect x="262" y="176" width="10" height="48" fill="#111"/></g>`
        /* 멀리 있는 작은 별 */
        + poly(starPts({ cx: 365, cy: 70, o: [20, 20, 20, 20, 20], i: [9, 9, 9, 9, 9] }), '#FFD400', 'stroke-width="5"')
        + path('M300 120 L338 88', 'none', 3, 'stroke-dasharray="3 9"');
    },

    /* 005 세계 여행 — 지구 모양 별, 빙글빙글 */
    '005'() {
      const b = starPts({ cx: 200, cy: 205, o: [140, 134, 140, 132, 138], i: [96, 100, 94, 102, 96], aj: [2, -3, 4, -2, 1] });
      return `<clipPath id="cp5"><polygon points="${pts(b)}"/></clipPath>`
        + `<g transform="rotate(-18 200 205)">` + ell(200, 205, 188, 56, 'none', 5, 'stroke-dasharray="2 12"') + `</g>`
        + poly(b, '#1E6BFF')
        + `<g clip-path="url(#cp5)">` + path('M92 150 Q130 120 168 150 Q186 176 154 190 Q120 180 92 150Z', '#12C24A', 6)
        + path('M232 250 Q290 220 322 262 Q316 304 262 306 Q222 290 232 250Z', '#12C24A', 6)
        + path('M130 262 Q160 252 178 280 Q160 306 128 292Z', '#12C24A', 6) + `</g>`
        + path('M150 168 q10 -12 20 0 q8 12 -6 14 q-14 0 -10 -10', 'none', 5, 'stroke="#111"')
        + circ(162, 178, 24, '#fff', 6) + path('M162 178 m-3 0 a3 3 0 1 1 6 0 a8 8 0 1 1 -14 0 a14 14 0 1 1 26 0', 'none', 4)
        + circ(244, 176, 22, '#fff', 6) + path('M244 176 m-3 0 a3 3 0 1 1 6 0 a8 8 0 1 1 -14 0 a14 14 0 1 1 26 0', 'none', 4)
        + path('M148 238 Q172 262 196 236 Q222 262 252 234', 'none', 8)
        + path('M232 246 Q252 280 238 288 Q222 280 226 252Z', '#FF3E9A', 5)
        + circ(352, 90, 26, '#FFD400', 7) + path('M352 52 v-14 M352 128 v14 M314 90 h-14 M390 90 h10', 'none', 6);
    },

    /* 006 펴진 8 — 낑낑대며 8을 잡아당기는 별 */
    '006'() {
      const b = starPts({ cx: 125, cy: 225, o: [115, 108, 124, 100, 112], i: [52, 60, 48, 56, 58], sx: 0.92, aj: [6, -5, 4, -8, 3] });
      const eight = 'M300 200 C238 170 244 40 300 40 C356 40 362 170 300 200 C232 236 238 352 300 352 C362 352 368 236 300 200Z';
      return path(eight, 'none', 42) + `<path d="${eight}" fill="none" stroke="#7A2CFF" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>`
        + path('M168 200 Q222 150 246 96', 'none', 10) + path('M150 286 Q230 330 252 336', 'none', 10) + path('M368 70 l16 -14 M372 120 l18 0 M368 310 l16 14 M372 262 l18 0', 'none', 6)
        + poly(b, '#FF5A1F')
        + path('M96 205 L126 218 L96 230 M158 205 L130 218 L158 230', 'none', 8)
        + path('M96 252 h60 v30 h-60Z', '#fff', 6) + path('M110 252 v30 M126 252 v30 M142 252 v30', 'none', 4)
        + path('M62 160 q-8 18 0 24 q8 -6 0 -24Z', '#4FC3FF', 4) + path('M170 150 q-8 18 0 24 q8 -6 0 -24Z', '#4FC3FF', 4)
        + path('M92 168 L110 176 M152 170 L136 178', 'none', 7);
    },

    /* 007 떡상 — 말랑한 하얀 별 떡, 빨간 화살표 꼬치 */
    '007'() {
      const b = starPts({ cx: 195, cy: 222, o: [140, 134, 140, 128, 136], i: [100, 106, 98, 106, 100], aj: [3, -3, 4, -4, 2] });
      const R = rnd(5); let sesame = '';
      for (let i = 0; i < 7; i++) { const x = 130 + R() * 130, y = 230 + R() * 80; sesame += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="4" ry="2.4" transform="rotate(${(R() * 180).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})" fill="#111"/>`; }
      return `<path d="${smooth(b)}" fill="#FFFFFF" ${S}/>`
        + sesame
        + path('M150 214 Q164 224 178 214 M214 212 Q228 222 242 212', 'none', 7)
        + ell(136, 238, 17, 11, '#FF8FB1', 0) + ell(256, 236, 17, 11, '#FF8FB1', 0)
        + path('M180 244 Q196 262 214 244', 'none', 6) + path('M214 250 q4 22 12 20 q6 -6 -2 -20', '#9BE3FF', 4)
        + path('M262 130 L336 40', 'none', 7)
        + poly([[336, 24], [366, 66], [344, 58], [330, 80]], '#FF1E1E', 'stroke-width="6"');
    },

    /* 008 원거리 미인 — 과한 화장과 속눈썹 */
    '008'() {
      const b = starPts({ cx: 200, cy: 212, o: [152, 138, 132, 142, 148], i: [78, 84, 72, 82, 76], aj: [-3, 4, -5, 3, -2] });
      let lashes = '';
      [[160, 190], [242, 190]].forEach(([x, y], s) => { for (let k = 0; k < 6; k++) { const a = (-160 + k * 28) * Math.PI / 180 + (s ? 0.12 : -0.12); lashes += `M${(x + Math.cos(a) * 26).toFixed(0)} ${(y + Math.sin(a) * 26).toFixed(0)} L${(x + Math.cos(a) * 50).toFixed(0)} ${(y + Math.sin(a) * 50).toFixed(0)} `; } });
      return poly(b, '#FF3E9A')
        + ell(160, 170, 36, 15, '#1E6BFF', 6) + ell(242, 170, 36, 15, '#1E6BFF', 6)
        + path(lashes, 'none', 6)
        + eye(160, 194, 25, 3, 3, 12) + eye(242, 194, 25, -3, 3, 12) + dot(166, 188, 4, '#fff') + dot(248, 188, 4, '#fff')
        + path('M120 140 Q158 116 190 138 M214 138 Q246 116 284 140', 'none', 6)
        + ell(116, 236, 22, 14, '#FF8A00', 0) + ell(286, 236, 22, 14, '#FF8A00', 0)
        + path('M160 268 Q182 252 200 262 Q218 252 244 268 Q222 306 200 308 Q178 306 160 268Z', '#FF1E1E', 6)
        + path('M168 270 Q200 280 236 270', 'none', 4) + dot(262, 252, 5);
    },

    /* 009 스팸 인기스타 — 알림 폭탄 휴대폰 별 */
    '009'() {
      const badge = (x, y, w, t, c) => `<rect x="${x}" y="${y}" width="${w}" height="30" rx="15" fill="${c}" stroke="${INK}" stroke-width="5"/><text x="${x + w / 2}" y="${y + 22}" text-anchor="middle" font-family="Jua, 'Apple SD Gothic Neo', sans-serif" font-size="19" font-weight="700" fill="#fff">${t}</text>`;
      return poly([[120, 150], [52, 112], [74, 168], [60, 214], [122, 196]], '#FFD400')
        + poly([[280, 150], [350, 98], [330, 160], [352, 204], [280, 200]], '#FFD400')
        + poly([[150, 322], [128, 386], [186, 330]], '#FFD400') + poly([[214, 330], [276, 384], [252, 322]], '#FFD400')
        + poly([[168, 78], [190, 18], [214, 70], [250, 28], [244, 82]], '#FFD400')
        + `<rect x="118" y="68" width="164" height="266" rx="26" fill="#FFD400" ${S}/>`
        + `<rect x="134" y="98" width="132" height="206" rx="8" fill="#fff" stroke="${INK}" stroke-width="6"/>`
        + eye(172, 128, 13, 3, 3) + eye(226, 128, 13, -3, 3) + path('M176 156 Q200 176 224 156 Z', '#FF2D55', 5)
        + badge(140, 186, 60, '99+', '#FF2D2D') + badge(200, 214, 60, 'SPAM', '#FF2D2D')
        + badge(140, 240, 52, '!!', '#FF8A00') + badge(196, 268, 64, '1,024', '#FF2D2D')
        + circ(262, 98, 16, '#FF2D2D', 5) + `<text x="262" y="105" text-anchor="middle" font-size="18" font-weight="700" fill="#fff" font-family="Jua, sans-serif">!</text>`;
    },

    /* 010 대박 — 박처럼 배가 불룩한 별 */
    '010'() {
      const gourd = 'M158 108 C160 62 240 62 242 108 C244 134 226 152 248 178 C340 206 336 346 200 374 C64 346 60 206 152 178 C174 152 156 134 158 108Z';
      return poly([[84, 238], [20, 212], [52, 262], [28, 308], [90, 290]], '#B5E61D')
        + poly([[318, 236], [384, 204], [356, 260], [380, 312], [312, 292]], '#B5E61D')
        + poly([[142, 360], [120, 396], [176, 378]], '#B5E61D') + poly([[226, 376], [284, 396], [262, 356]], '#B5E61D')
        + path(gourd, '#B5E61D')
        + path('M200 70 Q206 40 232 28', 'none', 9) + poly([[222, 30], [268, 12], [262, 56], [236, 52]], '#12A04A', 'stroke-width="7"')
        + path('M164 262 Q178 246 192 262 M214 262 Q228 246 242 262', 'none', 8)
        + path('M162 286 Q202 352 244 286 Z', '#FF2D55', 7) + path('M184 322 Q204 340 224 322', 'none', 5)
        + circ(200, 366, 0.1, '#111', 1) + path('M110 238 q-6 18 0 30 M296 236 q6 18 0 30', 'none', 5)
        + ell(134, 300, 14, 9, '#FF8FB1', 0) + ell(274, 300, 14, 9, '#FF8FB1', 0);
    },

    /* 011 찰랑이는 머릿결 — 작은 별 몸통, 몸보다 긴 생머리 */
    '011'() {
      const hair = 'M142 96 C78 150 120 300 96 372 Q104 396 126 380 Q150 396 176 378 Q200 398 226 380 Q252 396 276 372 C250 300 326 150 260 96 Z';
      let strands = ''; for (let x = 124; x <= 282; x += 19) strands += `M${x} 160 Q${x + (x < 200 ? -14 : 14)} 270 ${x + (x < 200 ? 6 : -6)} 372 `;
      const b = starPts({ cx: 201, cy: 104, o: [78, 68, 80, 66, 74], i: [38, 42, 37, 41, 38], aj: [4, -3, 5, -4, 2] });
      return path(hair, '#7A2CFF', 9) + path(strands, 'none', 3, 'stroke="#fff" stroke-opacity=".55"')
        + poly(b, '#FFD400')
        + path('M170 100 q10 -10 22 0 M210 100 q10 -10 22 0', 'none', 6) + path('M190 124 Q202 134 216 124', 'none', 6) + path('M138 190 Q130 250 140 320', 'none', 10, 'stroke="#fff" stroke-opacity=".7"')
        + poly([[330, 160], [340, 130], [350, 160], [340, 190]], '#fff', 'stroke-width="5"') + poly([[60, 230], [68, 208], [76, 230], [68, 252]], '#fff', 'stroke-width="5"')
        + poly([[310, 280], [316, 262], [322, 280], [316, 298]], '#fff', 'stroke-width="4"');
    },

    /* 012 우주 쓰레기 — 고철과 전선 덩어리 */
    '012'() {
      return poly([[88, 156], [150, 96], [232, 112], [304, 88], [336, 160], [312, 240], [346, 292], [262, 332], [190, 302], [120, 336], [78, 252]], '#9AA3AD')
        + `<g transform="rotate(18 175 168)"><rect x="130" y="140" width="90" height="56" fill="#1E6BFF" ${S}/></g>`
        + poly([[250, 244], [292, 232], [300, 268], [262, 280]], '#FFD400', 'stroke-width="7"')
        + path('M100 270 C70 220 150 230 118 290 C100 330 190 330 200 290 C210 250 140 270 170 310', 'none', 14)
        + path('M100 270 C70 220 150 230 118 290 C100 330 190 330 200 290 C210 250 140 270 170 310', 'none', 6, 'stroke="#FF2D2D"')
        + path('M312 96 L338 36 L352 40', 'none', 8) + circ(354, 40, 9, '#FF2D2D', 5)
        + circ(222, 188, 30, '#fff', 7) + dot(212, 196, 12)
        + path('M284 150 l20 -14 l8 22 l-22 8z', '#E8E8E8', 5) + path('M126 214 l60 8', 'none', 4)
        + path('M246 296 q16 14 30 0', 'none', 6);
    },

    /* 013 인공위성 — 비뚤어진 태양광 패널 */
    '013'() {
      const grid = (x, y, w, h) => { let g = ''; for (let i = 1; i < 4; i++) g += `M${x + w * i / 4} ${y} v${h} `; return g + `M${x} ${y + h / 2} h${w}`; };
      return `<g transform="rotate(-24 120 220)"><rect x="22" y="182" width="116" height="76" fill="#1E6BFF" ${S}/>` + path(grid(22, 182, 116, 76), 'none', 3, 'stroke="#fff"') + `</g>`
        + `<g transform="rotate(20 285 210)"><polygon points="262,196 380,200 372,238 360,258 262,262" fill="#1E6BFF" ${S}/>` + path(grid(262, 198, 112, 60), 'none', 3, 'stroke="#fff"') + `</g>`
        + path('M140 226 L158 222 M250 218 L268 226', 'none', 10)
        + `<g transform="rotate(-8 200 215)"><rect x="152" y="162" width="100" height="104" fill="#FFD400" ${S}/>` + eye(184, 208, 17, -4, 4) + eye(224, 212, 11, 4, -2) + path('M178 240 Q200 256 226 238', 'none', 7) + path('M206 244 q4 18 12 16 q4 -8 -2 -18', '#FF2D55', 4) + `</g>`
        + path('M196 160 L190 120', 'none', 8) + path('M156 112 Q196 86 232 124 Z', '#fff', 7, 'transform="rotate(-12 196 120)"')
        + circ(236, 96, 7, '#FF2D2D', 4) + path('M196 112 L236 96', 'none', 4)
        + dot(164, 176, 4) + dot(240, 176, 4) + path('M120 300 l20 12 M280 306 l-14 16', 'none', 6);
    },

    /* 014 외계인 UFO — 넥타이 맨 외계인, 출근길 */
    '014'() {
      let lights = ''; [78, 128, 178, 222, 272, 322].forEach((x, i) => { lights += circ(x, 262 + Math.abs(i - 2.5) * 0, 9, i % 2 ? '#FFD400' : '#FF2D55', 5); });
      return path('M104 232 A96 112 0 0 1 296 232 Z', '#BDF5FF', 8)
        + ell(200, 160, 50, 62, '#12C24A', 7)
        + eye(180, 150, 17, 2, 4, 6) + eye(222, 150, 17, -2, 4, 6) + path('M185 190 Q202 176 220 192 Q202 206 185 190Z', '#8B1A1A', 5)
        + path('M176 108 q-6 -22 -2 -38 M228 108 q6 -22 2 -38', 'none', 6) + circ(173, 66, 8, '#12C24A', 5) + circ(230, 66, 8, '#12C24A', 5)
        + poly([[192, 214], [212, 214], [220, 228], [202, 252], [186, 228]], '#FF2D2D', 'stroke-width="6"')
        + `<rect x="232" y="196" width="34" height="34" rx="4" fill="#fff" ${S}/>` + path('M266 204 q18 2 8 18 q-4 4 -8 2', 'none', 6) + path('M240 188 q-4 -8 2 -14 M252 188 q-4 -8 2 -14', 'none', 4)
        + ell(200, 252, 170, 52, '#2D7BFF', 8) + lights
        + path('M120 232 Q200 270 280 232', 'none', 5)
        + path('M156 300 L132 360 M200 304 L200 372 M244 300 L268 360', 'none', 6, 'stroke-dasharray="2 12"')
        + path('M88 150 q-6 16 0 22 q6 -6 0 -22Z', '#4FC3FF', 4);
    },

    /* 015 불가사리 — 축 처진 다리, 멍청한 표정 */
    '015'() {
      const arm = (d) => path(d, 'none', 58) + `<path d="${d}" fill="none" stroke="#FF5A1F" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>`;
      const arms = ['M200 205 Q196 120 252 80', 'M200 205 Q268 170 350 220 Q372 260 340 296', 'M200 205 Q250 280 262 352', 'M200 205 Q150 290 108 340 Q84 360 70 330', 'M200 205 Q120 170 56 200 Q34 150 62 124'];
      const R = rnd(11); let spots = '';
      for (let i = 0; i < 9; i++) { const a = R() * 6.28, rr = 38 + R() * 20; spots += dot((200 + Math.cos(a) * rr).toFixed(0), (205 + Math.sin(a) * rr).toFixed(0), 3 + R() * 3, '#B8350F'); }
      return arms.map(arm).join('')
        + `<circle cx="200" cy="205" r="62" fill="#FF5A1F"/>` + spots
        + eye(176, 190, 21, -5, 5, 9) + eye(226, 196, 16, 5, -4, 7)
        + path('M168 160 L186 172 M238 170 L222 178', 'none', 7)
        + path('M170 232 Q198 252 232 232 Q220 250 200 252 Q180 252 170 232Z', '#fff', 6)
        + path('M200 246 q4 30 16 28 q8 -10 0 -30Z', '#FF2D55', 5);
    }
  };

  /* ---------- 공개 API ---------- */
  const svgText = (id) => wrap(ART[id](), parseInt(id, 10) * 3 + 1);
  const svgUri = (id) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText(id));
  const cache = {};

  window.Art = {
    svg: svgText,
    /* PNG 가 있으면 PNG 주소, 없으면 SVG data URI 를 돌려주는 Promise */
    url(id) {
      if (cache[id]) return cache[id];
      cache[id] = new Promise((resolve) => {
        const im = new Image();
        im.onload = () => resolve(im.src);
        im.onerror = () => resolve(svgUri(id));
        im.src = `assets/stars/${id}.png`;
      });
      return cache[id];
    }
  };
})();
