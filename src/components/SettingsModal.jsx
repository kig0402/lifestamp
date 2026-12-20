import React, { useState } from 'react';
import {
  X,
  Cloud,
  KeyRound,
  RotateCcw,
  Download,
  Upload,
  LogOut,
  RefreshCw,
  Type,
  Tag,
  Plus,
  Palette,
  Bell,
  Trash2,
} from 'lucide-react';
import { THEMES } from '../utils/themes';
import {
  FONT_SCALE_OPTIONS,
  getEnvKakaoKey,
  getEffectiveKakaoKey,
  saveLocalKakaoKey,
} from '../services/storage';
import {
  loginWithEmail,
  registerWithEmail,
  logoutFirebase,
  friendlyFirebaseError,
} from '../services/firebase';

export default function SettingsModal({
  isOpen,
  mode = 'all', // 'all' | 'cloud'
  onClose,
  user,
  syncStatus,
  onManualSync,
  places,
  onResetMock,
  onImportPlaces,
  onKakaoKeySaved,
  fontScale,
  onChangeFontScale,
  theme = 'paper',
  resolvedTheme,
  onChangeTheme,
  availableTags = [],
  onAddTag,
  onDeleteTag,
  onResetTags,
  reminders = [],
  onAddReminder,
  onDeleteReminder,
}) {
  const [newTagInput, setNewTagInput] = useState('');
  const [remTime, setRemTime] = useState('21:00');
  const [remLabel, setRemLabel] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const envKey = getEnvKakaoKey();
  const [kakaoInput, setKakaoInput] = useState(() => getEffectiveKakaoKey());
  const [kakaoSavedMsg, setKakaoSavedMsg] = useState('');

  const handleHardRefresh = async () => {
    try {
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
    } catch {
      // ignore
    }
    if (window.LifeStampAndroid?.reloadLatest) {
      window.LifeStampAndroid.reloadLatest();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set('_r', String(Date.now()));
    window.location.replace(url.toString());
  };

  if (!isOpen) return null;

  const handleAuth = async (mode) => {
    if (!email.trim() || !password) {
      setAuthError('이메일과 비밀번호를 입력해 주세요.');
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail(email, password);
      }
      setPassword('');
    } catch (err) {
      setAuthError(friendlyFirebaseError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveKakaoKey = () => {
    saveLocalKakaoKey(kakaoInput);
    setKakaoSavedMsg('저장되었습니다! 지도를 다시 불러옵니다.');
    onKakaoKeySaved(kakaoInput.trim());
    setTimeout(() => setKakaoSavedMsg(''), 2500);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      {
        app: 'LifeStamp',
        exportedAt: new Date().toISOString(),
        places,
      },
      null,
      2
    );
    const fileName = `lifestamp-backup-${new Date().toISOString().slice(0, 10)}.json`;

    // 갤럭시 S25 APK 안드로이드 브릿지 지원
    if (window.LifeStampAndroid?.saveToDownloads) {
      const res = window.LifeStampAndroid.saveToDownloads(fileName, payload);
      if (res === 'ok') {
        alert(`내 파일 > Download 폴더에 저장되었습니다.\n(${fileName})`);
        return;
      }
    }

    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const list = Array.isArray(parsed) ? parsed : parsed.places;
        if (!Array.isArray(list)) {
          alert('올바른 라이프 스탬프 백업 파일이 아닙니다.');
          return;
        }
        onImportPlaces(list);
        alert(`${list.length}개의 장소 데이터를 불러왔습니다.`);
      } catch {
        alert('JSON 파일을 읽는 중 오류가 발생했습니다.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FAF8F5] border border-[#E5DDD1] shadow-2xl max-h-[90vh] overflow-y-auto pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-[#FAF8F5]/95 backdrop-blur border-b border-[#EAE2D6]">
          <h3 className="text-base font-extrabold text-[#2B2623]">
            {mode === 'cloud' ? 'Firebase 클라우드 동기화' : '설정 및 동기화'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-[#EFE9E0] text-[#57504B]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {mode === 'all' && (
            <button
              type="button"
              onClick={handleHardRefresh}
              className="w-full py-3 px-4 rounded-2xl paper-card flex items-center justify-between active:scale-[0.99] transition-transform"
            >
              <div className="flex items-center gap-2.5 text-left">
                <RefreshCw size={18} className="text-[#2B4C7E] shrink-0" />
                <div>
                  <p className="text-sm font-extrabold text-[#2B2623]">
                    앱 새로고침
                  </p>
                  <p className="text-[11px] text-[#78716C]">
                    앱을 끄지 않고 최신 업데이트 화면을 바로 불러옵니다
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-[#F3EFE8] text-xs font-bold text-[#2B2623] whitespace-nowrap shrink-0">
                실행
              </span>
            </button>
          )}

          {mode === 'all' && (
            <a
              href="https://github.com/kig0402/lifestamp/releases/download/latest-apk/lifestamp.apk"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 px-4 rounded-2xl paper-card flex items-center justify-between active:scale-[0.99] transition-transform"
            >
              <div className="flex items-center gap-2.5 text-left">
                <Download size={18} className="text-[#2B4C7E] shrink-0" />
                <div>
                  <p className="text-sm font-extrabold text-[#2B2623]">
                    최신 APK 다운로드
                  </p>
                  <p className="text-[11px] text-[#78716C]">
                    안드로이드 앱 최신 설치 파일을 내려받습니다
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-[#F3EFE8] text-xs font-bold text-[#2B2623] whitespace-nowrap shrink-0">
                다운로드
              </span>
            </a>
          )}

          {/* Firebase Cloud Sync */}
          <section className="paper-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Cloud size={18} className="text-[#2B4C7E]" />
              <h4 className="text-sm font-extrabold text-[#2B2623]">
                Firebase 클라우드 동기화
              </h4>
            </div>

            {user ? (
              <div
                className={`p-3 rounded-xl border space-y-2.5 ${
                  (resolvedTheme || theme) === 'dark'
                    ? 'bg-[#1C2B42] border-[#2E4568]'
                    : 'bg-[#E8EEF7] border-[#BCCBE2]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-extrabold truncate ${
                        (resolvedTheme || theme) === 'dark' ? 'text-[#7BAEF0]' : 'text-[#2B4C7E]'
                      }`}
                    >
                      {user.email}
                    </p>
                    <p
                      className={`text-[11px] ${
                        (resolvedTheme || theme) === 'dark' ? 'text-[#B8CCE8]' : 'text-[#4A628A]'
                      }`}
                    >
                      {syncStatus}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => logoutFirebase()}
                    className="px-2.5 py-1.5 rounded-lg bg-white text-xs font-bold text-[#57504B] flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <LogOut size={13} /> 로그아웃
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onManualSync}
                  className="w-full py-2.5 rounded-xl bg-[#2B4C7E] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <RefreshCw size={14} /> 지금 전체 클라우드 동기화
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="이메일"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-sm"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="비밀번호"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-sm"
                />
                {authError && (
                  <p className="text-xs font-semibold text-[#A63A3A]">{authError}</p>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => handleAuth('login')}
                    className="flex-1 py-2.5 rounded-xl bg-[#2B4C7E] text-white text-xs font-bold"
                  >
                    {authLoading ? '연결 중...' : '로그인'}
                  </button>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => handleAuth('register')}
                    className="flex-1 py-2.5 rounded-xl bg-[#EFE9E0] text-[#2B2623] text-xs font-bold"
                  >
                    신규 가입
                  </button>
                </div>
              </div>
            )}
          </section>

          {mode === 'all' && (
          <>
          {/* Kakao Map Key */}
          <section className="paper-card rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <KeyRound size={18} className="text-[#7C4A2D]" />
              <h4 className="text-sm font-extrabold text-[#2B2623]">
                카카오맵 JavaScript API 키
              </h4>
            </div>
            {envKey ? (
              <p className="text-xs font-semibold text-[#3B5249]">
                환경변수(VITE_KAKAO_MAP_KEY)가 설정되어 있습니다.
              </p>
            ) : (
              <>
                <p className="text-xs text-[#78716C] leading-relaxed">
                  카카오 개발자 콘솔의 JavaScript 키를 입력해 주세요. 플랫폼(Web) 도메인에{' '}
                  <code className="bg-[#F3EFE8] px-1 rounded">https://kig0402.github.io</code> 와{' '}
                  <code className="bg-[#F3EFE8] px-1 rounded">http://localhost:5173</code> 이 등록되어 있어야 합니다.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={kakaoInput}
                    onChange={(e) => setKakaoInput(e.target.value)}
                    placeholder="JavaScript 키 붙여넣기"
                    className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleSaveKakaoKey}
                    className="px-4 py-2.5 rounded-xl bg-[#7C4A2D] text-white text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    저장
                  </button>
                </div>
                {kakaoSavedMsg && (
                  <p className="text-xs font-bold text-[#3B5249]">{kakaoSavedMsg}</p>
                )}
              </>
            )}
          </section>

          {/* Theme Selector */}
          <section className="paper-card rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <Palette size={18} className="text-[#6B3FA0]" />
              <h4 className="text-sm font-extrabold text-[#2B2623]">
                화면 · 스탬프 테마
              </h4>
            </div>
            <p className="text-xs text-[#78716C]">
              선택한 테마에 맞춰 앱 배경과 스탬프 도장 디자인이 함께 바뀝니다.
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {THEMES.map((t) => {
                const active = theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChangeTheme(t.id)}
                    className={`px-1.5 py-2.5 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-0.5 min-w-0 ${
                      active
                        ? 'bg-[#7C4A2D] text-white border-[#7C4A2D] shadow-sm'
                        : 'bg-[#FAF8F5] text-[#2B2623] border-[#E5DDD1]'
                    }`}
                  >
                    <span className="text-base leading-none">{t.emoji}</span>
                    <span className="text-[11px] font-extrabold leading-tight break-keep">
                      {t.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Font Size */}
          <section className="paper-card rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <Type size={18} className="text-[#3B5249]" />
              <h4 className="text-sm font-extrabold text-[#2B2623]">
                화면 글자 크기
              </h4>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {FONT_SCALE_OPTIONS.map((opt) => {
                const active = fontScale === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeFontScale(opt.id)}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition-colors ${
                      active
                        ? 'bg-[#3B5249] text-white border-[#3B5249]'
                        : 'bg-[#FAF8F5] text-[#57504B] border-[#E5DDD1]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Stamp Daily Reminders */}
          <section className="paper-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Bell size={18} className="text-[#D97706]" />
              <h4 className="text-sm font-extrabold text-[#2B2623]">
                스탬프 알림 ({reminders.length}개)
              </h4>
            </div>
            <p className="text-xs text-[#78716C]">
              매일 정해진 시간에 &ldquo;스탬프 찍을 시간입니다&rdquo; 푸시 알림을 보내드려요. (안드로이드 앱 전용)
            </p>

            {reminders.length > 0 && (
              <div className="space-y-1.5">
                {reminders.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6]"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-extrabold text-[#7C4A2D] tabular-nums">
                        {r.time}
                      </span>
                      <span className="ml-2 text-xs text-[#2B2623] truncate">
                        {r.label || '스탬프 찍을 시간입니다'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`${r.time} 스탬프 알림을 삭제하시겠습니까?`)) {
                          onDeleteReminder(r.id);
                        }
                      }}
                      className="p-1.5 rounded-lg text-[#A63A3A] shrink-0"
                      aria-label="알림 삭제"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!remTime) return;
                onAddReminder(remTime, remLabel.trim() || '스탬프 찍을 시간입니다');
                setRemLabel('');
              }}
              className="space-y-2"
            >
              <div className="flex gap-2">
                <input
                  type="time"
                  value={remTime}
                  onChange={(e) => setRemTime(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-xs font-bold shrink-0"
                  required
                />
                <input
                  type="text"
                  value={remLabel}
                  onChange={(e) => setRemLabel(e.target.value)}
                  placeholder="스탬프 찍을 시간입니다"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-xs"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-[#2B2623] text-white text-xs font-bold whitespace-nowrap shrink-0"
                >
                  추가
                </button>
              </div>
            </form>
          </section>

          {/* Tag Management */}
          <section className="paper-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag size={18} className="text-[#7C4A2D]" />
                <h4 className="text-sm font-extrabold text-[#2B2623]">
                  태그 관리 ({availableTags.length}개)
                </h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('태그 목록을 기본 태그로 복원하시겠습니까?')) {
                    onResetTags();
                  }
                }}
                className="text-[11px] font-bold text-[#78716C] underline"
              >
                기본 태그 복원
              </button>
            </div>
            <p className="text-xs text-[#78716C]">
              스탬프를 찍을 때 새로 추가한 태그가 여기에 자동 저장됩니다. 태그를 눌러 삭제하거나 새 태그를 미리 추가할 수 있어요.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {availableTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    if (window.confirm(`"#${tag}" 태그를 삭제하시겠습니까?`)) {
                      onDeleteTag(tag);
                    }
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E5DDD1] text-xs font-semibold text-[#2B2623] active:scale-95 flex items-center gap-1"
                  title="누르면 태그 삭제"
                >
                  <span>#{tag}</span>
                  <span className="text-[#A63A3A] font-bold">×</span>
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = newTagInput.trim().replace(/^#/, '');
                if (!clean) return;
                onAddTag(clean);
                setNewTagInput('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                placeholder="새 태그 추가 (예: 반려견동반)"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-xs focus:outline-none focus:border-[#7C4A2D]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-[#7C4A2D] text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Plus size={14} /> 추가
              </button>
            </form>
          </section>

          {/* Data Backup & Reset */}
          <section className="paper-card rounded-2xl p-4 space-y-2.5">
            <h4 className="text-sm font-extrabold text-[#2B2623]">데이터 관리</h4>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="py-2.5 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-xs font-bold text-[#2B2623] flex items-center justify-center gap-1.5"
              >
                <Download size={14} /> JSON 백업
              </button>
              <label className="py-2.5 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-xs font-bold text-[#2B2623] flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload size={14} /> JSON 복원
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJson}
                  className="hidden"
                />
              </label>
            </div>
          </section>
          </>
          )}
        </div>
      </div>
    </div>
  );
}
