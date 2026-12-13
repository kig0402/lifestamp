import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Navigation,
  Search,
  MapPin,
  KeyRound,
  AlertCircle,
  Loader2,
  Stamp,
} from 'lucide-react';
import {
  loadKakaoSdk,
  searchKakaoCategory,
  searchKakaoKeyword,
} from '../services/kakaoMap';
import { saveLocalKakaoKey } from '../services/storage';
import { CATEGORY_META, mapKakaoCategory } from '../utils/placeUtils';

const NEARBY_FILTERS = ['전체', '카페', '사찰', '음식점', '관광지', '문화'];

// 기본 중심 좌표 (부산 해운대/기장 방면) 또는 마지막 저장 좌표
const DEFAULT_CENTER = { lat: 35.1631, lng: 129.1635 };
const LS_LAST_CENTER_KEY = 'lifestamp_last_center_v1';

function loadLastCenter() {
  try {
    const raw = localStorage.getItem(LS_LAST_CENTER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.lat === 'number' && typeof parsed?.lng === 'number') {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_CENTER;
}

export default function TabMapStamp({
  kakaoKey,
  onKakaoKeySaved,
  existingPlacesMap,
  onSelectPlace,
}) {
  const [mode, setMode] = useState('nearby'); // 'nearby' | 'search'
  const [nearbyFilter, setNearbyFilter] = useState('전체');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchSort, setSearchSort] = useState('distance'); // 'distance' | 'accuracy'

  const [sdkState, setSdkState] = useState('idle'); // 'idle' | 'loading' | 'ready' | 'nokey' | 'error'
  const [keyInput, setKeyInput] = useState('');
  const [gpsStatus, setGpsStatus] = useState('');
  const [center, setCenter] = useState(() => loadLastCenter());
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const kakaoRef = useRef(null);
  const markersRef = useRef([]);

  const clearMarkers = () => {
    markersRef.current.forEach((m) => {
      try {
        m.setMap(null);
      } catch {
        // ignore
      }
    });
    markersRef.current = [];
  };

  const renderMarkers = useCallback(
    (items) => {
      const kakao = kakaoRef.current;
      const map = mapRef.current;
      if (!kakao || !map) return;

      clearMarkers();
      const bounds = new kakao.maps.LatLngBounds();

      items.forEach((item) => {
        const lat = parseFloat(item.y);
        const lng = parseFloat(item.x);
        if (Number.isNaN(lat) || Number.isNaN(lng)) return;

        const pos = new kakao.maps.LatLng(lat, lng);
        bounds.extend(pos);

        const marker = new kakao.maps.Marker({
          map,
          position: pos,
          title: item.place_name,
        });

        kakao.maps.event.addListener(marker, 'click', () => {
          map.panTo(pos);
          onSelectPlace(item);
        });

        markersRef.current.push(marker);
      });

      if (items.length > 0 && mode === 'search') {
        map.setBounds(bounds);
      }
    },
    [mode, onSelectPlace]
  );

  const fetchNearby = useCallback(
    async (lat, lng, filterCat) => {
      const kakao = kakaoRef.current;
      if (!kakao) return;
      setSearching(true);
      try {
        let collected = [];
        if (filterCat === '전체') {
          const [cafes, foods, tours, cultures, temples] = await Promise.all([
            searchKakaoCategory(kakao, 'CE7', lat, lng, 2500),
            searchKakaoCategory(kakao, 'FD6', lat, lng, 2500),
            searchKakaoCategory(kakao, 'AT4', lat, lng, 3500),
            searchKakaoCategory(kakao, 'CT1', lat, lng, 4000),
            searchKakaoKeyword(kakao, '사찰', {
              location: new kakao.maps.LatLng(lat, lng),
              radius: 4000,
              sort: kakao.maps.services.SortBy.DISTANCE,
            }),
          ]);
          collected = [
            ...cafes,
            ...temples,
            ...foods,
            ...tours,
            ...cultures,
          ];
        } else if (filterCat === '카페') {
          collected = await searchKakaoCategory(kakao, 'CE7', lat, lng, 3000);
        } else if (filterCat === '음식점') {
          collected = await searchKakaoCategory(kakao, 'FD6', lat, lng, 3000);
        } else if (filterCat === '관광지') {
          collected = await searchKakaoCategory(kakao, 'AT4', lat, lng, 5000);
        } else if (filterCat === '문화') {
          collected = await searchKakaoCategory(kakao, 'CT1', lat, lng, 5000);
        } else if (filterCat === '사찰') {
          collected = await searchKakaoKeyword(kakao, '사찰', {
            location: new kakao.maps.LatLng(lat, lng),
            radius: 6000,
            sort: kakao.maps.services.SortBy.DISTANCE,
          });
        }

        // Deduplicate by id
        const seen = new Set();
        const unique = collected.filter((p) => {
          if (!p?.id || seen.has(p.id)) return false;
          seen.add(p.id);
          return true;
        });

        setResults(unique);
        renderMarkers(unique);
      } finally {
        setSearching(false);
      }
    },
    [renderMarkers]
  );

  // Initialize Kakao Map
  useEffect(() => {
    if (!kakaoKey) {
      setSdkState('nokey');
      return;
    }

    let cancelled = false;
    setSdkState('loading');

    loadKakaoSdk(kakaoKey)
      .then((kakao) => {
        if (cancelled) return;
        kakaoRef.current = kakao;
        if (!mapContainerRef.current) return;

        const map = new kakao.maps.Map(mapContainerRef.current, {
          center: new kakao.maps.LatLng(center.lat, center.lng),
          level: 5,
        });
        mapRef.current = map;
        setSdkState('ready');
      })
      .catch(() => {
        if (!cancelled) setSdkState('error');
      });

    return () => {
      cancelled = true;
    };
  }, [kakaoKey]);

  // 수동 [내 위치] 버튼 클릭 시에만 GPS 1회 조회 (배터리 절약)
  const locateMe = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS를 지원하지 않는 환경입니다.');
      fetchNearby(center.lat, center.lng, nearbyFilter);
      return;
    }
    setGpsStatus('현재 위치 확인 중...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCenter(next);
        try {
          localStorage.setItem(LS_LAST_CENTER_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        setGpsStatus('');
        if (mapRef.current && kakaoRef.current) {
          mapRef.current.panTo(new kakaoRef.current.maps.LatLng(next.lat, next.lng));
        }
        fetchNearby(next.lat, next.lng, nearbyFilter);
      },
      () => {
        setGpsStatus('위치 권한이 없어 현재 지도 중심 주변을 표시합니다.');
        fetchNearby(center.lat, center.lng, nearbyFilter);
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  }, [center.lat, center.lng, fetchNearby, nearbyFilter]);

  useEffect(() => {
    if (sdkState === 'ready' && mode === 'nearby') {
      fetchNearby(center.lat, center.lng, nearbyFilter);
    }
  }, [sdkState, nearbyFilter, mode]);

  const runKeywordSearch = useCallback(
    async (sortType = searchSort) => {
      const q = searchQuery.trim();
      if (!q || !kakaoRef.current) return;
      const kakao = kakaoRef.current;
      setSearching(true);
      try {
        const opts =
          sortType === 'distance'
            ? {
                maxPages: 3,
                location: new kakao.maps.LatLng(center.lat, center.lng),
                sort: kakao.maps.services.SortBy.DISTANCE,
              }
            : {
                maxPages: 3,
                sort: kakao.maps.services.SortBy.ACCURACY,
              };
        let list = await searchKakaoKeyword(kakao, q, opts);

        // 1차 거리순 검색 결과가 없으면 전국 정확도순으로 자동 재검색
        if (list.length === 0 && sortType === 'distance') {
          list = await searchKakaoKeyword(kakao, q, {
            maxPages: 3,
            sort: kakao.maps.services.SortBy.ACCURACY,
          });
        }

        // 2차 다중 단어(예: "샤브온당 울산대점")로 못 찾으면 첫 키워드("샤브온당")로 재검색
        if (list.length === 0 && q.includes(' ')) {
          const firstWord = q.split(/\s+/)[0];
          if (firstWord.length >= 2) {
            list = await searchKakaoKeyword(kakao, firstWord, {
              maxPages: 3,
              sort: kakao.maps.services.SortBy.ACCURACY,
            });
          }
        }

        setResults(list);
        renderMarkers(list);
      } finally {
        setSearching(false);
      }
    },
    [searchQuery, searchSort, center.lat, center.lng, renderMarkers]
  );

  const handleKeywordSearch = async (e) => {
    e.preventDefault();
    await runKeywordSearch(searchSort);
  };

  const handleQuickSaveKey = (e) => {
    e.preventDefault();
    if (!keyInput.trim()) return;
    saveLocalKakaoKey(keyInput.trim());
    onKakaoKeySaved(keyInput.trim());
  };

  return (
    <div className="flex flex-col h-full">
      {/* Top Mode Switcher */}
      <div className="px-4 pt-2 pb-3 space-y-2.5">
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#EFE9E0] border border-[#E2D9CC]">
          <button
            type="button"
            onClick={() => setMode('nearby')}
            className={`py-2.5 rounded-xl text-xs font-extrabold transition-all ${
              mode === 'nearby'
                ? 'bg-white text-[#2B2623] shadow-sm'
                : 'text-[#78716C]'
            }`}
          >
            내 주변 장소
          </button>
          <button
            type="button"
            onClick={() => setMode('search')}
            className={`py-2.5 rounded-xl text-xs font-extrabold transition-all ${
              mode === 'search'
                ? 'bg-white text-[#2B2623] shadow-sm'
                : 'text-[#78716C]'
            }`}
          >
            장소 검색 (사후 등록)
          </button>
        </div>

        {mode === 'nearby' ? (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {NEARBY_FILTERS.map((cat) => {
              const active = nearbyFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setNearbyFilter(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border transition-colors ${
                    active
                      ? 'bg-[#2B2623] text-white border-[#2B2623]'
                      : 'bg-white text-[#57504B] border-[#E5DDD1]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            <form onSubmit={handleKeywordSearch} className="flex gap-2">
              <div className="relative flex-1 min-w-0">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#78716C]"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="상호명, 지역명 검색 (예: 기장 탄티카페)"
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-white border border-[#E5DDD1] text-sm focus:outline-none focus:border-[#7C4A2D]"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#7C4A2D] text-white text-xs font-extrabold whitespace-nowrap shrink-0 active:scale-95"
              >
                검색
              </button>
            </form>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSearchSort('distance');
                  if (searchQuery.trim()) runKeywordSearch('distance');
                }}
                className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                  searchSort === 'distance'
                    ? 'bg-[#2B2623] text-white border-[#2B2623]'
                    : 'bg-white text-[#57504B] border-[#E5DDD1]'
                }`}
              >
                내 위치 가까운 순
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchSort('accuracy');
                  if (searchQuery.trim()) runKeywordSearch('accuracy');
                }}
                className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                  searchSort === 'accuracy'
                    ? 'bg-[#2B2623] text-white border-[#2B2623]'
                    : 'bg-white text-[#57504B] border-[#E5DDD1]'
                }`}
              >
                전국 정확도 순
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Map Area or API Key Guide */}
      <div className="px-4">
        {sdkState === 'nokey' || sdkState === 'error' ? (
          <div className="paper-card rounded-2xl p-5 space-y-3 border-[#DEC5B4]">
            <div className="flex items-start gap-2.5">
              {sdkState === 'nokey' ? (
                <KeyRound size={22} className="text-[#7C4A2D] shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={22} className="text-[#A63A3A] shrink-0 mt-0.5" />
              )}
              <div>
                <h3 className="text-sm font-extrabold text-[#2B2623]">
                  {sdkState === 'nokey'
                    ? '카카오맵 API 키 설정이 필요해요'
                    : '카카오맵을 불러오지 못했어요'}
                </h3>
                <p className="mt-1 text-xs text-[#78716C] leading-relaxed">
                  {sdkState === 'nokey'
                    ? '내 주변 지도와 장소 검색을 사용하려면 카카오 개발자 센터의 JavaScript 키를 입력해 주세요. (.env의 VITE_KAKAO_MAP_KEY 또는 아래 직접 입력)'
                    : 'API 키가 올바른지, 그리고 카카오 개발자 콘솔 플랫폼(Web)에 현재 도메인이 등록되어 있는지 확인해 주세요.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleQuickSaveKey} className="flex gap-2">
              <input
                type="text"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="카카오 JavaScript 키 입력"
                className="flex-1 px-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-xs font-mono"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#7C4A2D] text-white text-xs font-extrabold shrink-0"
              >
                적용하기
              </button>
            </form>
            <p className="text-[11px] text-[#78716C]">
              ※ 하단의 <strong>스탬프북 · 캘린더 · 통계</strong> 탭은 샘플 데이터로 바로 체험해 보실 수 있어요!
            </p>
          </div>
        ) : (
          <div className="relative rounded-2xl overflow-hidden border border-[#E5DDD1] shadow-sm bg-[#EFE9E0]">
            <div ref={mapContainerRef} className="w-full h-56 sm:h-64" />

            {sdkState === 'loading' && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#FAF8F5]/80">
                <Loader2 className="animate-spin text-[#7C4A2D]" size={26} />
              </div>
            )}

            {mode === 'nearby' && sdkState === 'ready' && (
              <button
                type="button"
                onClick={locateMe}
                className="absolute bottom-3 right-3 z-10 flex items-center gap-1 px-3 py-2 rounded-full bg-white/95 border border-[#E5DDD1] shadow-md text-xs font-bold text-[#2B2623] active:scale-95"
              >
                <Navigation size={14} className="text-[#2B4C7E]" />
                내 위치
              </button>
            )}
          </div>
        )}

        {gpsStatus && (
          <p className="mt-1.5 text-[11px] text-[#78716C] px-1">{gpsStatus}</p>
        )}
      </div>

      {/* Place Results List */}
      <div className="flex-1 px-4 pt-3 pb-6 space-y-2">
        <div className="flex items-center justify-between px-1">
          <h4 className="text-xs font-extrabold text-[#78716C]">
            {mode === 'nearby'
              ? `주변 장소 ${results.length}곳`
              : `검색 결과 ${results.length}곳`}
          </h4>
          {searching && <Loader2 size={14} className="animate-spin text-[#7C4A2D]" />}
        </div>

        {results.length === 0 && !searching && sdkState === 'ready' && (
          <div className="paper-card rounded-2xl p-6 text-center space-y-3">
            <p className="text-xs text-[#78716C]">
              {mode === 'search'
                ? '검색 결과가 없습니다. 띄어쓰기를 줄이거나 아래 버튼으로 직접 등록할 수 있어요.'
                : '주변 검색 결과가 없습니다. 다른 카테고리를 선택해 보세요.'}
            </p>
            {mode === 'search' && searchQuery.trim() && (
              <button
                type="button"
                onClick={() =>
                  onSelectPlace({
                    id: `custom_${Date.now()}`,
                    place_name: searchQuery.trim(),
                    address_name: '',
                    _isCustom: true,
                  })
                }
                className="px-4 py-2.5 rounded-xl bg-[#7C4A2D] text-white text-xs font-extrabold"
              >
                “{searchQuery.trim()}” 직접 스탬프 등록하기
              </button>
            )}
          </div>
        )}

        {mode === 'search' && results.length > 0 && searchQuery.trim() && (
          <button
            type="button"
            onClick={() =>
              onSelectPlace({
                id: `custom_${Date.now()}`,
                place_name: searchQuery.trim(),
                address_name: '',
                _isCustom: true,
              })
            }
            className="w-full py-2.5 rounded-xl bg-[#FAF8F5] border border-dashed border-[#C7BBAE] text-xs font-bold text-[#7C4A2D]"
          >
            + 찾는 장소가 목록에 없나요? “{searchQuery.trim()}” 직접 등록하기
          </button>
        )}

        <div className="space-y-2">
          {results.map((item) => {
            const cat = mapKakaoCategory(item.category_group_code, item.category_name);
            const meta = CATEGORY_META[cat];
            const existing = existingPlacesMap.get(`kakao_${item.id}`) || existingPlacesMap.get(item.id);
            const visitCount = existing?.visits?.length || 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPlace(item)}
                className="w-full text-left paper-card rounded-2xl p-3.5 flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="px-2 py-0.5 rounded-md text-[10px] font-extrabold shrink-0"
                      style={{ backgroundColor: meta.lightBg, color: meta.color }}
                    >
                      {existing ? existing.category : cat}
                    </span>
                    <span className="text-sm font-extrabold text-[#2B2623] truncate">
                      {item.place_name}
                    </span>
                    {visitCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#2B2623] text-white text-[10px] font-extrabold shrink-0">
                        ×{visitCount}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#78716C] truncate flex items-center gap-1">
                    <MapPin size={12} className="shrink-0" />
                    {item.road_address_name || item.address_name}
                  </p>
                </div>

                <div
                  className="shrink-0 px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1"
                  style={{ backgroundColor: meta.lightBg, color: meta.color }}
                >
                  <Stamp size={14} />
                  찍기
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
