/* ==========================================================
   data.js — 문구, 소원 11개, 결과 15종 (각각 독립 관리)
   - id 는 assets/stars/{id}.png 파일명과 1:1 대응합니다.
   - bg  : 공유용 포스터 이미지의 단색 배경 / 결과 팝업 강조색
   ========================================================== */
window.COPY = {
  wishTitle: (n) => `${n}님, 당신의 소원은 무엇인가요?`,
  revealCaught: '별똥별을 잡았습니다.',
  revealWish: '당신의 소원이 이루어집니다.',
  congratsNormal: '축하합니다. 당신의 소원이 이루어졌습니다.',
  congratsJunk: '축하합니다. 특별한 무언가를 잡았습니다.',
  ownerNormal: (n) => `${n}님의 별`,
  ownerJunk: (n, obj) => `${n}님의 ${obj}`,
  againNormal: '다시?',
  againJunk: '다시 잡기',
  share: '공유',
  save: '이미지 저장',
  posterTitle: '2027년, 소원을 빌어보세요.',
  toastLinkCopied: '링크를 복사했어요. 이미지는 ‘이미지 저장’으로 받을 수 있어요.',
  toastSaved: '이미지를 저장했어요.',
  toastFail: '이미지를 만들지 못했어요. 잠시 후 다시 시도해 주세요.'
};

window.WISHES = [
  { id: 1,  name: '다이어트' },
  { id: 2,  name: '부자 되기' },
  { id: 3,  name: '피부 좋아지기' },
  { id: 4,  name: '연애하기' },
  { id: 5,  name: '세계 여행' },
  { id: 6,  name: '팔자 펴기' },
  { id: 7,  name: '주식 떡상' },
  { id: 8,  name: '예뻐지기' },
  { id: 9,  name: '인기 많아지기' },
  { id: 10, name: '대박 나기' },
  { id: 11, name: '머리 좋아지기' }
];

window.RESULTS = [
  /* ---------- 일반 별똥별 (소원 → 결과) ---------- */
  { id: '001', wishId: 1,  type: 'normal', name: '지갑 다이어트', message: '지갑이 홀쭉해졌습니다.',
    alt: '몸이 홀쭉하고 빈 지갑을 벌리고 있는 별', bg: '#7FD6FF' },
  { id: '002', wishId: 2,  type: 'normal', name: '털부자', message: '누구보다 풍성한 털을 갖게 되었습니다.',
    alt: '온몸에 털이 수북한 별', bg: '#FFF6DC' },
  { id: '003', wishId: 3,  type: 'normal', name: '두꺼워진 낯짝', message: '낯짝이 두꺼워졌습니다.',
    alt: '뻔뻔하고 못생긴 표정의 별', bg: '#FFD0E4' },
  { id: '004', wishId: 4,  type: 'normal', name: '장거리 연애', message: '애인이 생겼습니다. 4.2광년 떨어져 있습니다.',
    alt: '꽃다발과 망원경을 들고 있는 별', bg: '#FFE45C' },
  { id: '005', wishId: 5,  type: 'normal', name: '세계 여행', message: '지구는 원래 공전합니다.',
    alt: '지구 모양의 별', bg: '#FFF6DC' },
  { id: '006', wishId: 6,  type: 'normal', name: '펴진 8', message: '팔자가 펴졌습니다.',
    alt: '숫자 8을 힘겹게 잡아당기는 별', bg: '#BDF5C8' },
  { id: '007', wishId: 7,  type: 'normal', name: '떡상', message: '오늘부터 당신의 주식은 떡입니다.',
    alt: '말랑말랑한 하얀 별 모양 떡', bg: '#FFB3C7' },
  { id: '008', wishId: 8,  type: 'normal', name: '원거리 미인', message: '멀리서 보면 예쁩니다. 1광년 밖에서 봐주세요.',
    alt: '과도한 화장과 긴 속눈썹을 가진 별', bg: '#CFE3FF' },
  { id: '009', wishId: 9,  type: 'normal', name: '스팸 인기스타', message: '스팸 연락과 문자가 끊이지 않습니다.',
    alt: '알림이 가득한 휴대폰 모양 별', bg: '#FFF6DC' },
  { id: '010', wishId: 10, type: 'normal', name: '대박', message: '아주 큰 박이 생겼습니다.',
    alt: '박처럼 배가 불룩한 별', bg: '#FFD1A6' },
  { id: '011', wishId: 11, type: 'normal', name: '찰랑이는 머릿결', message: '머릿결이 좋아졌습니다.',
    alt: '몸보다 긴 생머리를 가진 별', bg: '#FFF6DC' },

  /* ---------- 꽝 별똥별 (소원과 무관) ---------- */
  { id: '012', wishId: null, type: 'junk', name: '우주 쓰레기', message: '우주 환경 보호에 기여하셨습니다.',
    alt: '고철과 전선이 엉켜 있는 덩어리', bg: '#FFF6DC' },
  { id: '013', wishId: null, type: 'junk', name: '인공위성', message: '잡으시면 안 되는 것을 잡으셨습니다.',
    alt: '비뚤어진 태양광 패널의 인공위성', bg: '#FFB3C7' },
  { id: '014', wishId: null, type: 'junk', name: '외계인 UFO', message: '누군가의 출근길을 방해하셨습니다.',
    alt: '당황한 외계인이 탑승한 비행접시', bg: '#FFE45C' },
  { id: '015', wishId: null, type: 'junk', name: '불가사리', message: '별이긴 별입니다.',
    alt: '축 처진 다리와 멍청한 표정의 불가사리', bg: '#A8E6FF' }
];
