/* ==========================================================
   config.js — 난이도·확률·연출 타이밍 등 모든 수치 설정
   숫자만 바꾸면 게임 느낌이 달라집니다. (단위: 초 / px)
   ========================================================== */
window.CONFIG = {
  /* 공유 링크·이미지에 들어가는 웹사이트 주소.
     실제 서버에서 열면 현재 주소를 자동 사용하고,
     파일을 직접 열었을 때(file://)만 이 값을 사용합니다. */
  SITE_URL: 'https://example.com/wish-2027/',

  nicknameMax: 16,

  /* ---- 별똥별 ---- */
  meteor: {
    durationMin: 0.8,      // 이동 시간(초)
    durationMax: 1.2,
    spawnMin: 0.4,         // 등장 간격(초)
    spawnMax: 1.5,
    maxConcurrent: 3,      // 동시 등장 최대 개수
    headMin: 4,            // 머리 지름(px)
    headMax: 8,
    tailMin: 80,           // 꼬리 길이(px)
    tailMax: 160,
    hitRadiusMouse: 14,    // PC 클릭 판정 반경(px)
    hitRadiusTouch: 24,    // 모바일 터치 판정 반경(px)
    travelMin: 0.55,       // 이동 거리 = 화면 대각선 × (min~max)
    travelMax: 0.85,
    angleMin: 28,          // 대각선 각도(도, 수평 기준)
    angleMax: 62
  },

  /* ---- 점점 빨라지는 속도 ----
     게임(또는 '다시 잡기') 시작 시점부터 별똥별 속도가 startFactor 에서 endFactor 까지
     seconds 초에 걸쳐 서서히 빨라집니다. (1.0 = 위 meteor 설정 그대로)
     끄려면 startFactor 와 endFactor 를 둘 다 1 로 두세요. */
  ramp: { startFactor: 0.7, endFactor: 1.15, seconds: 40 },

  /* ---- 모바일(터치 기기) 난이도 ----
     터치 기기(pointer: coarse)에서는 위 meteor 값 위에 아래 값이 덮어써집니다.
     화면이 작은 모바일은 같은 시간 동안 이동하는 픽셀 거리가 짧아 더 쉬워지므로
     이동 거리를 늘려 체감 속도를 PC 에 가깝게 맞추고, 터치 판정 반경을 줄였습니다.
     바꾸고 싶은 항목만 남기고 나머지는 지워도 됩니다. */
  mobile: {
    meteor: {
      hitRadiusTouch: 20,    // 기본 24px → 20px
      travelMin: 0.85,       // 기본 0.55~0.85 → 0.85~1.25 (더 빠르게 가로지름)
      travelMax: 1.25,
      durationMin: 0.75,     // 이동 시간도 약간 짧게
      durationMax: 1.05,
      spawnMin: 0.35,
      spawnMax: 1.3
    }
  },

  /* ---- 별똥별 종류 확률 (합계 1.0) ---- */
  chance: {
    normal: 0.70,
    junk: 0.075,       // 우주 쓰레기
    satellite: 0.075,  // 인공위성
    ufo: 0.075,        // 외계인 UFO
    starfish: 0.075    // 불가사리
  },
  /* 꽝 종류 → 결과 ID (data.js 의 RESULTS 와 연결) */
  junkIds: { junk: '012', satellite: '013', ufo: '014', starfish: '015' },

  /* ---- 결과 공개 타임라인 (포획 시점 = 0초) ---- */
  reveal: {
    moveStart: 0.5,    // 잡은 별이 화면 중앙으로 이동 시작
    caughtText: 1.5,   // '별똥별을 잡았습니다.'
    wishText: 2.5,     // '당신의 소원이 이루어집니다.'
    result: 3.5,       // 결과 팝업 공개
    lightRise: 0.7     // 공개 직전 빛이 차오르는 시간
  },

  /* ---- 배경 별 ---- */
  sky: { starCount: 230 },

  /* ---- 사운드 ----
     assets/audio/ 에 파일을 넣으면 자동으로 우선 사용하고,
     없으면 브라우저에서 합성한 사운드를 사용합니다. */
  sound: {
    enabled: true,
    files: {
      ambient: 'assets/audio/ambient.mp3',
      catch:   'assets/audio/catch.mp3',
      tension: 'assets/audio/tension.mp3',
      reveal:  'assets/audio/reveal.mp3',
      click:   'assets/audio/click.mp3'     // 버튼 누르는 소리 · 별을 놓쳤을 때(빈 곳을 눌렀을 때)
    }
  }
};
