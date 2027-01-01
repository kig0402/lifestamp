// 매월 1일 자동 JSON 덮어쓰기 백업 (라이프 스탬프)
//
// - Android 앱(신규 APK): window.LifeStampAndroid.saveBackupJSON(folder, fileName, content)
//   → Download/LifeStamp/lifestamp-latest-backup.json 으로 기존 사본을 지우고 다시 써서 항상 최신 1벌만 유지
// - 브라우저/구 APK: 자동 실행은 하지 않고, 수동 1탭 버튼에서만 일반 다운로드로 폴백
// - 빈 데이터(기록 0건) 덮어쓰기 금지 · 같은 달(Asia/Seoul YYYY-MM) 중복 실행 금지

export const AUTO_BACKUP_FOLDER = 'LifeStamp';
export const AUTO_BACKUP_FILE = 'lifestamp-latest-backup.json';
export const AUTO_BACKUP_PATH = `Download/${AUTO_BACKUP_FOLDER}/${AUTO_BACKUP_FILE}`;

const LS_LAST_MONTH = 'lastAutoBackupMonth';
const LS_ENABLED = 'autoBackupEnabled';
const LS_LAST_AT = 'lastAutoBackupAt';

/** Asia/Seoul(UTC+9 고정) 기준 현재 연-월 "YYYY-MM" */
export function currentSeoulMonth(now = new Date()) {
  const seoul = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return `${seoul.getUTCFullYear()}-${String(seoul.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** localStorage에서 자동 백업 설정을 읽는다. 스위치는 기본 ON(값이 없으면 켜짐). */
export function loadAutoBackupSettings() {
  let enabled = true;
  let lastMonth = '';
  let lastAt = '';
  try {
    const rawEnabled = localStorage.getItem(LS_ENABLED);
    if (rawEnabled === '0' || rawEnabled === 'false') enabled = false;
    lastMonth = localStorage.getItem(LS_LAST_MONTH) || '';
    lastAt = localStorage.getItem(LS_LAST_AT) || '';
  } catch {
    // ignore
  }
  return { enabled, lastMonth, lastAt };
}

export function saveAutoBackupEnabled(enabled) {
  try {
    localStorage.setItem(LS_ENABLED, enabled ? '1' : '0');
  } catch {
    // ignore
  }
  return loadAutoBackupSettings();
}

/** 자동 백업이 성공했을 때만 호출: 이번 달 실행 기록 + 최근 일시 저장 */
export function markAutoBackupDone(month, iso) {
  try {
    localStorage.setItem(LS_LAST_MONTH, month);
    localStorage.setItem(LS_LAST_AT, iso);
  } catch {
    // ignore
  }
  return loadAutoBackupSettings();
}

export function buildLifeStampBackupPayload(places) {
  return {
    app: 'LifeStamp',
    exportedAt: new Date().toISOString(),
    places: Array.isArray(places) ? places : [],
  };
}

export function buildLifeStampBackupJson(places) {
  return JSON.stringify(buildLifeStampBackupPayload(places), null, 2);
}

/**
 * 실제 기록(방문 스탬프) 수 — 빈 데이터 백업 방지 가드에 사용.
 * 앱 첫 실행 때 자동으로 채워지는 샘플(데모) 스탬프(mock_v_*)는 실제 기록으로 치지 않는다
 * — 재설치 직후 데모 데이터로 기존 실제 백업을 덮어쓰는 사고를 막기 위해서다.
 */
export function countVisitRecords(places) {
  if (!Array.isArray(places)) return 0;
  let n = 0;
  for (const p of places) {
    const visits = Array.isArray(p?.visits) ? p.visits : [];
    for (const v of visits) {
      if (String(v?.id || '').startsWith('mock_v_')) continue;
      n += 1;
    }
  }
  return n;
}

export function hasBackupRecords(places) {
  return Array.isArray(places) && places.length > 0 && countVisitRecords(places) > 0;
}

export function nativeAutoBackupBridge() {
  if (typeof window === 'undefined') return null;
  const bridge = window.LifeStampAndroid;
  if (!bridge || typeof bridge.saveBackupJSON !== 'function') return null;
  return bridge;
}

/** 네이티브 Download/LifeStamp/ 덮어쓰기 저장. 성공하면 true. */
export function writeAutoBackupNative(json) {
  const bridge = nativeAutoBackupBridge();
  if (!bridge) return false;
  try {
    const res = bridge.saveBackupJSON(AUTO_BACKUP_FOLDER, AUTO_BACKUP_FILE, json);
    return res === 'ok' || res === true;
  } catch {
    return false;
  }
}

/** 브라우저/구 APK 폴백: 일반 파일 다운로드 */
export function downloadAutoBackupInBrowser(fileName, json) {
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function formatAutoBackupTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
  } catch {
    return d.toISOString();
  }
}
