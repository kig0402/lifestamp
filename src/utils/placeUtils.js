export const CATEGORIES = ['카페', '사찰', '음식점', '관광지', '문화', '기타'];

export const CATEGORY_META = {
  카페: {
    color: '#7C4A2D',
    lightBg: '#F6ECE5',
    border: '#DEC5B4',
    dotClass: 'bg-[#7C4A2D]',
    kakaoCode: 'CE7',
  },
  사찰: {
    color: '#3B5249',
    lightBg: '#E7EFEA',
    border: '#B9CFC3',
    dotClass: 'bg-[#3B5249]',
    kakaoCode: null,
  },
  음식점: {
    color: '#A63A3A',
    lightBg: '#F8E8E8',
    border: '#E4BFBF',
    dotClass: 'bg-[#A63A3A]',
    kakaoCode: 'FD6',
  },
  관광지: {
    color: '#2B4C7E',
    lightBg: '#E8EEF7',
    border: '#BCCBE2',
    dotClass: 'bg-[#2B4C7E]',
    kakaoCode: 'AT4',
  },
  문화: {
    color: '#6B3FA0',
    lightBg: '#F2ECF8',
    border: '#D4C2E8',
    dotClass: 'bg-[#6B3FA0]',
    kakaoCode: 'CT1',
  },
  기타: {
    color: '#5A626A',
    lightBg: '#ECEEF0',
    border: '#CFD4D9',
    dotClass: 'bg-[#5A626A]',
    kakaoCode: null,
  },
};

export const PRESET_TAGS = [
  '주차편함',
  '뷰맛집',
  '조용함',
  '재방문각',
  '가족추천',
  '아이와함께',
  '가성비',
];

export function parseRegion(addressName = '') {
  const parts = String(addressName).trim().split(/\s+/).filter(Boolean);
  return {
    region1: parts[0] || '기타',
    region2: parts[1] || '',
  };
}

export function mapKakaoCategory(categoryGroupCode = '', categoryName = '') {
  const name = String(categoryName);
  if (
    name.includes('사찰') ||
    name.includes('절') ||
    name.includes('암자') ||
    name.includes('불교')
  ) {
    return '사찰';
  }
  if (categoryGroupCode === 'CE7' || name.includes('카페') || name.includes('커피') || name.includes('찻집')) {
    return '카페';
  }
  if (categoryGroupCode === 'FD6' || name.includes('음식점') || name.includes('식당') || name.includes('맛집')) {
    return '음식점';
  }
  if (
    categoryGroupCode === 'CT1' ||
    name.includes('문화') ||
    name.includes('공연') ||
    name.includes('전시') ||
    name.includes('미술관') ||
    name.includes('박물관') ||
    name.includes('극장') ||
    name.includes('영화') ||
    name.includes('아트센터') ||
    name.includes('콘서트') ||
    name.includes('관람')
  ) {
    return '문화';
  }
  if (
    categoryGroupCode === 'AT4' ||
    name.includes('관광') ||
    name.includes('공원') ||
    name.includes('해수욕장') ||
    name.includes('명소') ||
    name.includes('유적')
  ) {
    return '관광지';
  }
  return '기타';
}

export function randomStampRotation() {
  return Math.floor(Math.random() * 13) - 6; // -6 ~ +6
}

export function createVisitId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `v_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDotDate(isoDate = '') {
  if (!isoDate) return '';
  return isoDate.replace(/-/g, '.');
}

export function formatKoreanDate(isoDate = '') {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dateObj = new Date(y, m - 1, d);
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${y}년 ${m}월 ${d}일 (${days[dateObj.getDay()]})`;
}

export function getLatestVisitDate(place) {
  if (!place?.visits?.length) return '';
  return place.visits.reduce((latest, v) => (v.date > latest ? v.date : latest), '');
}

export function getLatestVisitMemo(place) {
  if (!place?.visits?.length) return '';
  const sorted = [...place.visits].sort((a, b) => b.date.localeCompare(a.date));
  const withMemo = sorted.find((v) => v.memo && v.memo.trim());
  return withMemo ? withMemo.memo.trim() : '';
}

export function sortPlaces(places, sortBy = 'latest') {
  const list = [...places];
  if (sortBy === 'rating') {
    return list.sort((a, b) => {
      const diff = (b.rating || 0) - (a.rating || 0);
      if (diff !== 0) return diff;
      return getLatestVisitDate(b).localeCompare(getLatestVisitDate(a));
    });
  }
  if (sortBy === 'visits') {
    return list.sort((a, b) => {
      const diff = (b.visits?.length || 0) - (a.visits?.length || 0);
      if (diff !== 0) return diff;
      return getLatestVisitDate(b).localeCompare(getLatestVisitDate(a));
    });
  }
  // default: latest
  return list.sort((a, b) => getLatestVisitDate(b).localeCompare(getLatestVisitDate(a)));
}
