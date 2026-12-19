export const THEMES = [
  {
    id: 'white',
    name: '화이트',
    emoji: '🤍',
    description: '깔끔한 순백색 배경과 선명한 컬러 도장',
    stampPalette: {
      카페: { color: '#8B4513', bg: '#FFF4EB' },
      사찰: { color: '#2D6A4F', bg: '#EBF7F1' },
      음식점: { color: '#C92A2A', bg: '#FFF0F0' },
      관광지: { color: '#1864AB', bg: '#EDF5FF' },
      문화: { color: '#6741D9', bg: '#F4F0FF' },
      기타: { color: '#495057', bg: '#F1F3F5' },
    },
    stampBgOpacity: 0.45,
    stampStrokeOpacity: 0.94,
  },
  {
    id: 'paper',
    name: '종이 수첩',
    emoji: '☀️',
    description: '따뜻한 미색 종이와 아날로그 잉크 도장',
    stampPalette: {
      카페: { color: '#7C4A2D', bg: '#F6ECE5' },
      사찰: { color: '#3B5249', bg: '#E7EFEA' },
      음식점: { color: '#A63A3A', bg: '#F8E8E8' },
      관광지: { color: '#2B4C7E', bg: '#E8EEF7' },
      문화: { color: '#6B3FA0', bg: '#F2ECF8' },
      기타: { color: '#5A626A', bg: '#ECEEF0' },
    },
    stampBgOpacity: 0.45,
    stampStrokeOpacity: 0.92,
  },
  {
    id: 'dark',
    name: '야간 다크',
    emoji: '🌙',
    description: '어두운 밤하늘에 선명하게 빛나는 메탈릭 도장',
    stampPalette: {
      카페: { color: '#E8A87C', bg: '#3A281E' },
      사찰: { color: '#7CC49E', bg: '#1D3228' },
      음식점: { color: '#F08A8A', bg: '#3B1F22' },
      관광지: { color: '#7BAEF0', bg: '#1C2B42' },
      문화: { color: '#C29DF5', bg: '#2D2140' },
      기타: { color: '#B4BCC4', bg: '#282B2E' },
    },
    stampBgOpacity: 0.55,
    stampStrokeOpacity: 0.96,
  },
  {
    id: 'auto',
    name: '시스템',
    emoji: '🌓',
    description: '스마트폰 주간·야간 설정에 맞춰 자동 전환',
    stampPalette: {
      카페: { color: '#7C4A2D', bg: '#F6ECE5' },
      사찰: { color: '#3B5249', bg: '#E7EFEA' },
      음식점: { color: '#A63A3A', bg: '#F8E8E8' },
      관광지: { color: '#2B4C7E', bg: '#E8EEF7' },
      문화: { color: '#6B3FA0', bg: '#F2ECF8' },
      기타: { color: '#5A626A', bg: '#ECEEF0' },
    },
    stampBgOpacity: 0.45,
    stampStrokeOpacity: 0.92,
  },
];

export function getThemeById(themeId) {
  if (themeId === 'auto') {
    return THEMES.find((t) => t.id === 'paper') || THEMES[0];
  }
  return THEMES.find((t) => t.id === themeId) || THEMES[0];
}
