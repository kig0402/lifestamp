import { MOCK_PLACES } from '../data/mockPlaces';
import { PRESET_TAGS } from '../utils/placeUtils';

const LS_PLACES_KEY = 'lifestamp_places_v1';
const LS_INIT_KEY = 'lifestamp_initialized_v1';
const LS_KAKAO_KEY = 'lifestamp_kakao_key_v1';
const LS_FONT_SCALE_KEY = 'lifestamp_font_scale_v1';
const LS_TAGS_KEY = 'lifestamp_tags_v1';
const LS_THEME_KEY = 'lifestamp_theme_v1';
const LS_REMINDERS_KEY = 'lifestamp_reminders_v1';
const LS_STAY_ALERT_KEY = 'lifestamp_stay_alert_v1';

export const DEFAULT_STAY_ALERT = {
  enabled: false,
  dwellMinutes: 10,
  categories: ['카페', '음식점', '관광지', '문화', '사찰'],
  kakaoRestKey: '',
  excludedZones: [],
};

export function loadStayAlertConfig() {
  try {
    const raw = localStorage.getItem(LS_STAY_ALERT_KEY);
    if (!raw) return { ...DEFAULT_STAY_ALERT };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STAY_ALERT,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
      categories: Array.isArray(parsed?.categories)
        ? parsed.categories
        : DEFAULT_STAY_ALERT.categories,
      excludedZones: Array.isArray(parsed?.excludedZones)
        ? parsed.excludedZones
        : [],
    };
  } catch {
    return { ...DEFAULT_STAY_ALERT };
  }
}

export function saveStayAlertConfig(config) {
  const merged = {
    ...DEFAULT_STAY_ALERT,
    ...(config && typeof config === 'object' ? config : {}),
  };
  try {
    localStorage.setItem(LS_STAY_ALERT_KEY, JSON.stringify(merged));
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && window.LifeStampAndroid?.syncStayAlertConfig) {
    try {
      window.LifeStampAndroid.syncStayAlertConfig(JSON.stringify(merged));
    } catch {
      // ignore
    }
  }
  return merged;
}

export function loadReminders() {
  try {
    const raw = localStorage.getItem(LS_REMINDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveReminders(reminders) {
  try {
    localStorage.setItem(LS_REMINDERS_KEY, JSON.stringify(reminders));
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && window.LifeStampAndroid?.syncReminders) {
    try {
      window.LifeStampAndroid.syncReminders(JSON.stringify(reminders));
    } catch {
      // ignore
    }
  }
}

export function loadTheme() {
  try {
    return localStorage.getItem(LS_THEME_KEY) || 'paper';
  } catch {
    return 'paper';
  }
}

export function isSystemDarkMode(nativeOverride) {
  if (typeof nativeOverride === 'boolean') return nativeOverride;
  if (typeof window !== 'undefined' && window.LifeStampAndroid?.isSystemDark) {
    try {
      return Boolean(window.LifeStampAndroid.isSystemDark());
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

export function resolveEffectiveTheme(themeId, nativeOverride) {
  if (themeId === 'auto') {
    return isSystemDarkMode(nativeOverride) ? 'dark' : 'white';
  }
  return themeId || 'paper';
}

export function saveAndApplyTheme(themeId, nativeOverride) {
  const clean = themeId || 'paper';
  const effective = resolveEffectiveTheme(clean, nativeOverride);
  try {
    localStorage.setItem(LS_THEME_KEY, clean);
  } catch {
    // ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', effective);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        effective === 'dark' ? '#0F141A' : effective === 'white' ? '#F4F6F9' : '#EFE6D5'
      );
    }
  }
  if (typeof window !== 'undefined' && window.LifeStampAndroid?.setAppTheme) {
    try {
      window.LifeStampAndroid.setAppTheme(clean);
    } catch {
      // ignore
    }
  }
  return effective;
}

export function loadSavedTags() {
  try {
    const raw = localStorage.getItem(LS_TAGS_KEY);
    if (!raw) {
      localStorage.setItem(LS_TAGS_KEY, JSON.stringify(PRESET_TAGS));
      return [...PRESET_TAGS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...PRESET_TAGS];
  } catch {
    return [...PRESET_TAGS];
  }
}

export function saveSavedTags(tags) {
  try {
    const clean = Array.from(new Set(tags.map((t) => String(t).trim()).filter(Boolean)));
    localStorage.setItem(LS_TAGS_KEY, JSON.stringify(clean));
  } catch {
    // ignore
  }
}

export const FONT_SCALE_OPTIONS = [
  { id: 'sm', label: '작게', px: 14.5 },
  { id: 'md', label: '보통', px: 16 },
  { id: 'lg', label: '크게', px: 18 },
  { id: 'xl', label: '아주 크게', px: 20 },
];

export function loadFontScale() {
  try {
    const saved = localStorage.getItem(LS_FONT_SCALE_KEY);
    if (FONT_SCALE_OPTIONS.some((o) => o.id === saved)) return saved;
  } catch {
    // ignore
  }
  return 'md';
}

export function saveAndApplyFontScale(scaleId) {
  const opt =
    FONT_SCALE_OPTIONS.find((o) => o.id === scaleId) || FONT_SCALE_OPTIONS[1];
  try {
    localStorage.setItem(LS_FONT_SCALE_KEY, opt.id);
  } catch {
    // ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.style.fontSize = `${opt.px}px`;
  }
  return opt.id;
}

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
