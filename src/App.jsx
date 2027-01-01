import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Map as MapIcon, BookOpen, CalendarDays, BarChart3, Cloud, Settings, Search } from 'lucide-react';
import TabMapStamp from './components/TabMapStamp';
import TabStampbook from './components/TabStampbook';
import TabCalendar from './components/TabCalendar';
import TabStats from './components/TabStats';
import StampBottomSheet from './components/StampBottomSheet';
import StampThumpOverlay from './components/StampThumpOverlay';
import PlaceDetailModal from './components/PlaceDetailModal';
import SettingsModal from './components/SettingsModal';
import SearchModal from './components/SearchModal';
import {
  getEffectiveKakaoKey,
  loadFontScale,
  loadLocalPlaces,
  loadReminders,
  loadSavedTags,
  loadStayAlertConfig,
  loadTheme,
  resetLocalToMockPlaces,
  saveAndApplyFontScale,
  saveAndApplyTheme,
  saveLocalPlaces,
  saveReminders,
  saveSavedTags,
  saveStayAlertConfig,
} from './services/storage';
import {
  deletePlaceCloud,
  saveUserRemindersCloud,
  saveUserTagsCloud,
  saveUserThemeCloud,
  subscribeAuth,
  subscribeUserMeta,
  subscribeUserPlaces,
  syncAllPlacesCloud,
  upsertPlaceCloud,
} from './services/firebase';
import {
  PRESET_TAGS,
  createVisitId,
  parseRegion,
  randomStampRotation,
  todayISO,
} from './utils/placeUtils';
import {
  AUTO_BACKUP_FILE,
  AUTO_BACKUP_PATH,
  buildLifeStampBackupJson,
  currentSeoulMonth,
  downloadAutoBackupInBrowser,
  hasBackupRecords,
  loadAutoBackupSettings,
  markAutoBackupDone,
  nativeAutoBackupBridge,
  saveAutoBackupEnabled,
  writeAutoBackupNative,
} from './services/autoBackup';

const TABS = [
  { id: 'map', label: '스탬프 찍기', Icon: MapIcon },
  { id: 'book', label: '스탬프북', Icon: BookOpen },
  { id: 'calendar', label: '캘린더', Icon: CalendarDays },
  { id: 'stats', label: '통계', Icon: BarChart3 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('tab');
      if (param && ['map', 'book', 'calendar', 'stats'].includes(param)) {
        return param;
      }
    }
    return 'book';
  });
  const [places, setPlaces] = useState(() => loadLocalPlaces());
  const [kakaoKey, setKakaoKey] = useState(() => getEffectiveKakaoKey());
  const [fontScale, setFontScale] = useState(() => loadFontScale());
  const [theme, setTheme] = useState(() => loadTheme());
  const [effectiveTheme, setEffectiveTheme] = useState(() =>
    saveAndApplyTheme(loadTheme())
  );
  const [availableTags, setAvailableTags] = useState(() => loadSavedTags());
  const [reminders, setReminders] = useState(() => loadReminders());
  const [stayAlert, setStayAlert] = useState(() => loadStayAlertConfig());

  useEffect(() => {
    saveStayAlertConfig(stayAlert);
  }, [stayAlert]);

  useEffect(() => {
    saveAndApplyFontScale(fontScale);
  }, [fontScale]);

  useEffect(() => {
    setEffectiveTheme(saveAndApplyTheme(theme));
  }, [theme]);

  useEffect(() => {
    const handleSystemTheme = (nativeDark) => {
      if (theme === 'auto') {
        setEffectiveTheme(saveAndApplyTheme('auto', nativeDark));
      }
    };

    window.__onNativeThemeChange = (isDark) => {
      handleSystemTheme(Boolean(isDark));
    };

    const mql = window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;
    const onMqlChange = (e) => handleSystemTheme(e.matches);
    if (mql?.addEventListener) {
      mql.addEventListener('change', onMqlChange);
    }

    return () => {
      delete window.__onNativeThemeChange;
      if (mql?.removeEventListener) {
        mql.removeEventListener('change', onMqlChange);
      }
    };
  }, [theme]);

  useEffect(() => {
    saveReminders(reminders);
  }, [reminders]);

  useEffect(() => {
    saveSavedTags(availableTags);
  }, [availableTags]);

  // Firebase state
  const [fbUser, setFbUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('로컬 저장소 사용 중');
  const initialCloudMergeDone = useRef(false);

  // 매월 1일 자동 JSON 덮어쓰기 백업 상태
  const [autoBackup, setAutoBackup] = useState(() => loadAutoBackupSettings());
  const [toast, setToast] = useState(null);
  const toastSeqRef = useRef(0);
  const autoBackupTryRef = useRef('');
  const [authResolved, setAuthResolved] = useState(false);
  const [cloudInitialLoaded, setCloudInitialLoaded] = useState(false);
  const [foregroundTick, setForegroundTick] = useState(0);

  const showToast = useCallback((msg, duration = 2800) => {
    toastSeqRef.current += 1;
    setToast({ id: toastSeqRef.current, msg, duration });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = window.setTimeout(() => setToast(null), toast.duration || 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // 로그인 상태 확인이 네트워크 지연으로 끝나지 않아도 자동 백업이 멈추지 않게 하는 안전장치
  useEffect(() => {
    const t = window.setTimeout(() => setAuthResolved(true), 4000);
    return () => window.clearTimeout(t);
  }, []);

  // 앱이 다시 포그라운드로 돌아올 때마다 자동 백업 조건을 다시 확인
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') setForegroundTick((n) => n + 1);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const backupDataReady = authResolved && (!fbUser || cloudInitialLoaded);

  // 매월 1일(또는 이번 달 첫 실행) 자동 덮어쓰기 백업. 성공 시에만 lastAutoBackupMonth 저장 + 토스트.
  const tryAutoBackup = useCallback(
    ({ resetAttempt = false } = {}) => {
      if (!backupDataReady) return false;
      const ym = currentSeoulMonth();
      const st = loadAutoBackupSettings();
      if (!st.enabled) return false;
      if (st.lastMonth === ym) return false;
      if (!nativeAutoBackupBridge()) return false;
      if (!hasBackupRecords(places)) return false;
      if (!resetAttempt && autoBackupTryRef.current === ym) return false;
      autoBackupTryRef.current = ym;
      const json = buildLifeStampBackupJson(places);
      if (!writeAutoBackupNative(json)) return false;
      setAutoBackup(markAutoBackupDone(ym, new Date().toISOString()));
      showToast(`매월 1일 자동 백업 완료 · ${AUTO_BACKUP_PATH}`, 3600);
      return true;
    },
    [backupDataReady, places, showToast]
  );

  useEffect(() => {
    tryAutoBackup();
  }, [tryAutoBackup, autoBackup.enabled, foregroundTick]);

  const handleToggleAutoBackup = useCallback(
    (enabled) => {
      const nextEnabled = Boolean(enabled);
      saveAutoBackupEnabled(nextEnabled);
      setAutoBackup((prev) => ({ ...prev, enabled: nextEnabled }));
      if (!nextEnabled) {
        showToast('매월 1일 자동 백업을 껐어요');
        return;
      }
      autoBackupTryRef.current = '';
      if (tryAutoBackup({ resetAttempt: true })) return;
      const st = loadAutoBackupSettings();
      if (st.lastMonth === currentSeoulMonth()) {
        showToast('매월 1일 자동 백업을 켰어요 · 이번 달 자동 백업은 이미 끝났어요');
      } else if (!nativeAutoBackupBridge()) {
        showToast('매월 1일 자동 백업을 켰어요 · Android 앱에서 자동 저장돼요');
      } else if (!hasBackupRecords(places)) {
        showToast('매월 1일 자동 백업을 켰어요 · 스탬프 기록이 생기면 이번 달 첫 실행 때 백업해요');
      } else if (!backupDataReady) {
        showToast('매월 1일 자동 백업을 켰어요 · 데이터를 불러오면 자동으로 백업해요');
      } else {
        showToast('자동 백업을 저장하지 못했어요 · 저장 공간을 확인해 주세요');
      }
    },
    [tryAutoBackup, places, backupDataReady, showToast]
  );

  // 수동 1탭: 지금 바로 JSON 덮어쓰기 백업 (브라우저/구 APK는 일반 다운로드 폴백)
  const handleManualOverwriteBackup = useCallback(() => {
    if (!hasBackupRecords(places)) {
      showToast('백업할 스탬프 기록이 없어요');
      return;
    }
    const json = buildLifeStampBackupJson(places);
    if (nativeAutoBackupBridge()) {
      if (writeAutoBackupNative(json)) {
        showToast(`JSON 덮어쓰기 백업 완료 · ${AUTO_BACKUP_PATH}`, 3400);
      } else {
        showToast('백업 파일을 저장하지 못했어요 · 저장 공간을 확인해 주세요');
      }
      return;
    }
    downloadAutoBackupInBrowser(AUTO_BACKUP_FILE, json);
    showToast(`백업 파일 다운로드됨: ${AUTO_BACKUP_FILE}`);
  }, [places, showToast]);

  // Modals & Sheets
  const [sheetState, setSheetState] = useState({
    isOpen: false,
    kakaoPlace: null,
    fixedDate: null,
  });
  const [detailPlaceId, setDetailPlaceId] = useState(null);
  const [settingsMode, setSettingsMode] = useState(null); // null | 'all' | 'cloud'
  const [searchOpen, setSearchOpen] = useState(false);
  const [stampThumpEvent, setStampThumpEvent] = useState(null);
  const [calendarTodaySignal, setCalendarTodaySignal] = useState(0);
  const [statsTodaySignal, setStatsTodaySignal] = useState(0);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  // Hide bottom tab bar when virtual keyboard opens on mobile
  useEffect(() => {
    const isTextInput = (el) => {
      if (!el) return false;
      const tag = el.tagName;
      if (tag === 'TEXTAREA') return true;
      if (tag === 'INPUT') {
        const type = (el.getAttribute('type') || 'text').toLowerCase();
        return !['date', 'file', 'checkbox', 'radio', 'button', 'submit'].includes(type);
      }
      return false;
    };

    const onFocusIn = (e) => {
      if (isTextInput(e.target)) setIsKeyboardOpen(true);
    };
    const onFocusOut = () => {
      setTimeout(() => {
        if (!isTextInput(document.activeElement)) {
          setIsKeyboardOpen(false);
        }
      }, 60);
    };

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  // Map id -> place for O(1) lookup
  const placesMap = useMemo(() => {
    const map = new Map();
    places.forEach((p) => {
      if (p?.id) map.set(p.id, p);
    });
    return map;
  }, [places]);

  const detailPlace = useMemo(
    () => (detailPlaceId ? placesMap.get(detailPlaceId) || null : null),
    [detailPlaceId, placesMap]
  );

  // Save to LocalStorage whenever places changes
  useEffect(() => {
    saveLocalPlaces(places);
  }, [places]);

  // Sync today's stamp summary to Android Home Screen Widget
  useEffect(() => {
    const syncWidget = () => {
      if (typeof window === 'undefined' || !window.LifeStampAndroid?.syncWidgetSummary) {
        return;
      }
      const today = todayISO();
      const todayPlaces = [];
      const todayPlaceIds = [];
      let todayCount = 0;
      let totalCount = 0;

      places.forEach((p) => {
        const visits = p.visits || [];
        totalCount += visits.length;
        visits.forEach((v) => {
          if (v.date === today) {
            todayCount += 1;
            if (p.id && !todayPlaceIds.includes(p.id)) {
              todayPlaceIds.push(p.id);
              if (p.id.startsWith('kakao_')) {
                todayPlaceIds.push(p.id.slice(6));
              }
            }
            if (p.name && !todayPlaces.includes(p.name)) {
              todayPlaces.push(p.name);
            }
          }
        });
      });

      try {
        window.LifeStampAndroid.syncWidgetSummary(
          JSON.stringify({
            date: today,
            todayCount,
            todayPlaces: todayPlaces.slice(0, 5),
            todayPlaceIds,
            totalCount,
          })
        );
      } catch {
        // ignore
      }
    };

    syncWidget();
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncWidget();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [places]);

  // Android Widget & Stay-Alert deep-link handlers
  useEffect(() => {
    window.__lifestampOpenTab = (tabId) => {
      if (['map', 'book', 'calendar', 'stats'].includes(tabId)) {
        setActiveTab(tabId);
        setSettingsMode(null);
        setSearchOpen(false);
        setDetailPlaceId(null);
      }
    };
    window.__lifestampOpenStampPlace = (raw) => {
      try {
        const placeObj = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (!placeObj || !placeObj.place_name) return;
        setActiveTab('map');
        setSettingsMode(null);
        setSearchOpen(false);
        setDetailPlaceId(null);
        setSheetState({
          isOpen: true,
          kakaoPlace: placeObj,
          fixedDate: null,
        });
      } catch {
        // ignore
      }
    };
    return () => {
      delete window.__lifestampOpenTab;
      delete window.__lifestampOpenStampPlace;
    };
  }, []);

  // Android Back Button modal handler
  useEffect(() => {
    window.__lifestampCloseModal = () => {
      if (stampThumpEvent) {
        setStampThumpEvent(null);
        return 'closed';
      }
      if (settingsMode) {
        setSettingsMode(null);
        return 'closed';
      }
      if (searchOpen) {
        setSearchOpen(false);
        return 'closed';
      }
      if (detailPlaceId) {
        setDetailPlaceId(null);
        return 'closed';
      }
      if (sheetState.isOpen) {
        setSheetState({ isOpen: false, kakaoPlace: null, fixedDate: null });
        return 'closed';
      }
      return 'none';
    };
    return () => {
      delete window.__lifestampCloseModal;
    };
  }, [stampThumpEvent, settingsMode, searchOpen, detailPlaceId, sheetState.isOpen]);

  // Firebase Auth & Firestore Realtime Sync
  useEffect(() => {
    const unsubAuth = subscribeAuth((user) => {
      setFbUser(user);
      setAuthResolved(true);
      initialCloudMergeDone.current = false;
      if (!user) {
        setCloudInitialLoaded(true);
        setSyncStatus('로컬 저장소 사용 중');
      } else {
        setCloudInitialLoaded(false);
        setSyncStatus('클라우드 연결 중...');
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!fbUser) return undefined;
    let alive = true;
    // 클라우드 첫 스냅샷이 늦거나 실패해도 로컬 데이터로 자동 백업을 진행할 수 있게 하는 안전장치
    const cloudFallback = window.setTimeout(() => {
      if (alive) setCloudInitialLoaded(true);
    }, 6000);
    const unsubSnap = subscribeUserPlaces(
      fbUser.uid,
      (cloudPlaces) => {
        if (!initialCloudMergeDone.current) {
          initialCloudMergeDone.current = true;
          if (cloudPlaces.length === 0) {
            // Cloud is empty -> upload local places
            setPlaces((localNow) => {
              if (localNow.length > 0) {
                syncAllPlacesCloud(fbUser.uid, localNow).catch(() => {});
              }
              return localNow;
            });
            setCloudInitialLoaded(true);
            setSyncStatus('실시간 동기화 활성');
            return;
          }
        }
        if (cloudPlaces.length > 0) {
          setPlaces(cloudPlaces);
        }
        setCloudInitialLoaded(true);
        setSyncStatus('실시간 동기화 활성');
      },
      () => {
        setCloudInitialLoaded(true);
        setSyncStatus('동기화 일시 오류 (로컬 저장됨)');
      }
    );
    const unsubMeta = subscribeUserMeta(fbUser.uid, (meta) => {
      if (Array.isArray(meta?.tags) && meta.tags.length > 0) {
        setAvailableTags(meta.tags);
      }
      if (meta?.theme) {
        setTheme(meta.theme);
      }
      if (Array.isArray(meta?.reminders)) {
        setReminders(meta.reminders);
      }
    });
    return () => {
      alive = false;
      window.clearTimeout(cloudFallback);
      unsubSnap();
      unsubMeta();
    };
  }, [fbUser]);

  // Open Stamp Bottom Sheet
  const handleSelectKakaoPlace = useCallback((kakaoPlace, fixedDate = null) => {
    setSheetState({
      isOpen: true,
      kakaoPlace,
      fixedDate,
    });
  }, []);

  // Confirm Stamp (Create or Append Visit)
  const handleConfirmStamp = ({
    kakaoPlace,
    category,
    visitDate,
    rating,
    tags,
    memo,
  }) => {
    const rawId = String(kakaoPlace.id || '');
    const placeId =
      rawId.startsWith('kakao_') || rawId.startsWith('custom_')
        ? rawId
        : `kakao_${rawId}`;
    const existing = placesMap.get(placeId) || placesMap.get(rawId);

    const newVisit = {
      id: createVisitId(),
      date: visitDate,
      memo,
    };

    let updatedPlace;
    if (existing) {
      const mergedTags = Array.from(
        new Set([...(existing.tags || []), ...(tags || [])])
      );
      updatedPlace = {
        ...existing,
        category,
        rating: rating > 0 ? rating : existing.rating || 0,
        tags: mergedTags,
        visits: [newVisit, ...(existing.visits || [])],
      };
      setPlaces((prev) =>
        prev.map((p) => (p.id === existing.id ? updatedPlace : p))
      );
    } else {
      const address =
        kakaoPlace.road_address_name ||
        kakaoPlace.address_name ||
        kakaoPlace.address ||
        '';
      const { region1, region2 } = parseRegion(
        kakaoPlace.address_name || address
      );
      updatedPlace = {
        id: placeId,
        name: kakaoPlace.place_name || kakaoPlace.name,
        category,
        region1,
        region2,
        address,
        lat: parseFloat(kakaoPlace.y) || 0,
        lng: parseFloat(kakaoPlace.x) || 0,
        placeUrl: kakaoPlace.place_url || '',
        rating: rating || 0,
        tags: tags || [],
        stampRotation: randomStampRotation(),
        visits: [newVisit],
      };
      setPlaces((prev) => [updatedPlace, ...prev]);
    }

    if (fbUser) {
      upsertPlaceCloud(fbUser.uid, updatedPlace).catch(() => {});
    }

    setSheetState({ isOpen: false, kakaoPlace: null, fixedDate: null });
    setStampThumpEvent({
      place: updatedPlace,
      visitCount: updatedPlace.visits.length,
    });
  };

  const handleUpdatePlace = (updated) => {
    setPlaces((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (fbUser) {
      upsertPlaceCloud(fbUser.uid, updated).catch(() => {});
    }
  };

  const handleDeletePlace = (placeId) => {
    setPlaces((prev) => prev.filter((p) => p.id !== placeId));
    setDetailPlaceId(null);
    if (fbUser) {
      deletePlaceCloud(fbUser.uid, placeId).catch(() => {});
    }
  };

  const handleRegisterTag = (tag) => {
    const clean = String(tag || '').trim().replace(/^#/, '');
    if (!clean) return;
    setAvailableTags((prev) => {
      if (prev.includes(clean)) return prev;
      const next = [...prev, clean];
      if (fbUser) saveUserTagsCloud(fbUser.uid, next).catch(() => {});
      return next;
    });
  };

  const handleDeleteTag = (tag) => {
    setAvailableTags((prev) => {
      const next = prev.filter((t) => t !== tag);
      if (fbUser) saveUserTagsCloud(fbUser.uid, next).catch(() => {});
      return next;
    });
  };

  const handleResetTags = () => {
    const next = [...PRESET_TAGS];
    setAvailableTags(next);
    if (fbUser) saveUserTagsCloud(fbUser.uid, next).catch(() => {});
  };

  const handleAddReminder = (time, label) => {
    const newItem = { id: createVisitId(), time, label };
    setReminders((prev) => {
      const next = [...prev, newItem].sort((a, b) => a.time.localeCompare(b.time));
      if (fbUser) saveUserRemindersCloud(fbUser.uid, next).catch(() => {});
      return next;
    });
  };

  const handleDeleteReminder = (id) => {
    setReminders((prev) => {
      const next = prev.filter((r) => r.id !== id);
      if (fbUser) saveUserRemindersCloud(fbUser.uid, next).catch(() => {});
      return next;
    });
  };

  const handleResetMock = () => {
    const seeded = resetLocalToMockPlaces();
    setPlaces(seeded);
    if (fbUser) {
      syncAllPlacesCloud(fbUser.uid, seeded).catch(() => {});
    }
  };

  const handleImportPlaces = (importedList) => {
    setPlaces(importedList);
    if (fbUser) {
      syncAllPlacesCloud(fbUser.uid, importedList).catch(() => {});
    }
  };

  const handleManualSync = async () => {
    if (!fbUser) return;
    setSyncStatus('클라우드 저장 중...');
    try {
      await syncAllPlacesCloud(fbUser.uid, places);
      setSyncStatus('동기화 완료');
    } catch {
      setSyncStatus('동기화 실패');
    }
  };

  const existingForSheet = sheetState.kakaoPlace
    ? placesMap.get(`kakao_${sheetState.kakaoPlace.id}`) ||
      placesMap.get(sheetState.kakaoPlace.id) ||
      null
    : null;

  return (
    <div className="paper-surface h-dvh overflow-hidden flex flex-col max-w-lg mx-auto relative">
      {/* Top Header */}
      <header className="shrink-0 z-30 bg-[#FAF8F5]/92 backdrop-blur-md border-b border-[#EAE2D6] px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="icon.svg"
            alt="라이프 스탬프"
            className="w-9 h-9 rounded-xl shadow-sm border border-[#E5DDD1]"
          />
          <h1 className="text-base font-extrabold text-[#2B2623] leading-tight tracking-tight">
            라이프 스탬프
          </h1>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="p-2.5 rounded-full bg-white border border-[#E5DDD1] text-[#57504B] active:scale-95"
            aria-label="다녀온 곳 검색"
          >
            <Search size={18} />
          </button>
          <button
            type="button"
            onClick={() => setSettingsMode('cloud')}
            className="relative p-2.5 rounded-full bg-white border border-[#E5DDD1] text-[#57504B] active:scale-95"
            aria-label="클라우드 동기화"
          >
            <Cloud
              size={18}
              className={
                fbUser
                  ? effectiveTheme === 'dark'
                    ? 'text-[#7BAEF0]'
                    : 'text-[#2B4C7E]'
                  : effectiveTheme === 'dark'
                  ? 'text-[#D2C9BE]'
                  : 'text-[#78716C]'
              }
            />
            <span
              className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
                fbUser
                  ? effectiveTheme === 'dark'
                    ? 'bg-[#7CC49E]'
                    : 'bg-[#3B5249]'
                  : 'bg-[#D6CEC2]'
              }`}
            />
          </button>
          <button
            type="button"
            onClick={() => setSettingsMode('all')}
            className="p-2.5 rounded-full bg-white border border-[#E5DDD1] text-[#57504B] active:scale-95"
            aria-label="설정"
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto pb-20">
        {activeTab === 'map' && (
          <TabMapStamp
            kakaoKey={kakaoKey}
            onKakaoKeySaved={(k) => setKakaoKey(k)}
            existingPlacesMap={placesMap}
            onSelectPlace={(item) => handleSelectKakaoPlace(item, null)}
          />
        )}

        {activeTab === 'book' && (
          <TabStampbook
            places={places}
            onOpenPlaceDetail={(p) => setDetailPlaceId(p.id)}
          />
        )}

        {activeTab === 'calendar' && (
          <TabCalendar
            places={places}
            kakaoKey={kakaoKey}
            todaySignal={calendarTodaySignal}
            onOpenPlaceDetail={(p) => setDetailPlaceId(p.id)}
            onSelectPlaceForDate={(item, date) =>
              handleSelectKakaoPlace(item, date)
            }
          />
        )}

        {activeTab === 'stats' && (
          <TabStats
            places={places}
            todaySignal={statsTodaySignal}
            onOpenPlaceDetail={(p) => setDetailPlaceId(p.id)}
          />
        )}
      </main>

      {/* Bottom 4-Tab Navigation (hidden while keyboard is open) */}
      {!isKeyboardOpen && (
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg z-30 bg-[#FAF8F5]/95 backdrop-blur-md border-t border-[#E5DDD1] px-2 pt-1.5 pb-safe">
        <div className="grid grid-cols-4 gap-1">
          {TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === 'calendar' && activeTab === 'calendar') {
                    setCalendarTodaySignal((n) => n + 1);
                  } else if (id === 'stats' && activeTab === 'stats') {
                    setStatsTodaySignal((n) => n + 1);
                  } else {
                    setActiveTab(id);
                  }
                }}
                className={`flex flex-col items-center justify-center py-2 rounded-2xl transition-colors active:scale-95 ${
                  active
                    ? effectiveTheme === 'dark'
                      ? 'text-[#E8A87C] bg-[#3A281E]'
                      : 'text-[#7C4A2D] bg-[#F6ECE5]/80'
                    : effectiveTheme === 'dark'
                    ? 'text-[#A89F95]'
                    : 'text-[#78716C]'
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
                <span
                  className={`mt-1 text-[11px] ${
                    active ? 'font-extrabold' : 'font-semibold'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
      )}

      {/* Stamp Bottom Sheet */}
      <StampBottomSheet
        isOpen={sheetState.isOpen}
        kakaoPlace={sheetState.kakaoPlace}
        existingPlace={existingForSheet}
        fixedDate={sheetState.fixedDate}
        availableTags={availableTags}
        onRegisterTag={handleRegisterTag}
        onClose={() =>
          setSheetState({ isOpen: false, kakaoPlace: null, fixedDate: null })
        }
        onConfirm={handleConfirmStamp}
      />

      {/* Place Detail Modal */}
      <PlaceDetailModal
        place={detailPlace}
        availableTags={availableTags}
        onRegisterTag={handleRegisterTag}
        onClose={() => setDetailPlaceId(null)}
        onUpdatePlace={handleUpdatePlace}
        onDeletePlace={handleDeletePlace}
      />

      {/* Settings / Cloud Sync Modal */}
      <SettingsModal
        isOpen={Boolean(settingsMode)}
        mode={settingsMode || 'all'}
        onClose={() => setSettingsMode(null)}
        user={fbUser}
        syncStatus={syncStatus}
        onManualSync={handleManualSync}
        places={places}
        onResetMock={handleResetMock}
        onImportPlaces={handleImportPlaces}
        onKakaoKeySaved={(k) => setKakaoKey(k)}
        fontScale={fontScale}
        onChangeFontScale={(id) => setFontScale(id)}
        theme={theme}
        resolvedTheme={effectiveTheme}
        onChangeTheme={(id) => {
          setTheme(id);
          if (fbUser) saveUserThemeCloud(fbUser.uid, id).catch(() => {});
        }}
        availableTags={availableTags}
        onAddTag={handleRegisterTag}
        onDeleteTag={handleDeleteTag}
        onResetTags={handleResetTags}
        reminders={reminders}
        onAddReminder={handleAddReminder}
        onDeleteReminder={handleDeleteReminder}
        stayAlert={stayAlert}
        onChangeStayAlert={setStayAlert}
        autoBackup={autoBackup}
        onToggleAutoBackup={handleToggleAutoBackup}
        onManualOverwriteBackup={handleManualOverwriteBackup}
      />

      {/* Global Search Modal */}
      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        places={places}
        onSelectPlace={(p) => {
          setSearchOpen(false);
          setDetailPlaceId(p.id);
        }}
      />

      {/* Stamp Thump Animation Overlay */}
      <StampThumpOverlay
        stampEvent={stampThumpEvent}
        onDone={() => setStampThumpEvent(null)}
      />

      {/* 은은한 토스트 (자동/수동 백업 결과 안내) */}
      {toast && (
        <div
          className="fixed left-1/2 -translate-x-1/2 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-[70] w-[calc(100%-2rem)] max-w-sm pointer-events-none"
          data-testid="app-toast"
          role="status"
          aria-live="polite"
        >
          <div className="px-4 py-2.5 rounded-2xl bg-[#2B2623]/90 text-[#FAF8F5] text-[11px] font-semibold text-center shadow-lg leading-relaxed break-words">
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}
