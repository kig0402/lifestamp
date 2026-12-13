import { MOCK_PLACES } from '../data/mockPlaces';

const LS_PLACES_KEY = 'lifestamp_places_v1';
const LS_INIT_KEY = 'lifestamp_initialized_v1';
const LS_KAKAO_KEY = 'lifestamp_kakao_key_v1';

export function loadLocalPlaces() {
  try {
    const initialized = localStorage.getItem(LS_INIT_KEY);
    const raw = localStorage.getItem(LS_PLACES_KEY);
    if (!initialized && !raw) {
      localStorage.setItem(LS_PLACES_KEY, JSON.stringify(MOCK_PLACES));
      localStorage.setItem(LS_INIT_KEY, '1');
      return MOCK_PLACES;
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalPlaces(places) {
  try {
    localStorage.setItem(LS_PLACES_KEY, JSON.stringify(places));
    localStorage.setItem(LS_INIT_KEY, '1');
  } catch (e) {
    console.warn('LocalStorage save failed:', e);
  }
}

export function resetLocalToMockPlaces() {
  saveLocalPlaces(MOCK_PLACES);
  return MOCK_PLACES;
}

export function getEnvKakaoKey() {
  return (import.meta.env.VITE_KAKAO_MAP_KEY || '').trim();
}

export function getEffectiveKakaoKey() {
  const envKey = getEnvKakaoKey();
  if (envKey) return envKey;
  try {
    return (localStorage.getItem(LS_KAKAO_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveLocalKakaoKey(key) {
  try {
    const clean = String(key || '').trim();
    if (clean) {
      localStorage.setItem(LS_KAKAO_KEY, clean);
    } else {
      localStorage.removeItem(LS_KAKAO_KEY);
    }
  } catch {
    // ignore
  }
}
