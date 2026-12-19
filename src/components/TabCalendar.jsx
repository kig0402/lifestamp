import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalIcon,
  List,
  Search,
  Stamp,
  MapPin,
  Loader2,
} from 'lucide-react';
import {
  CATEGORY_META,
  formatKoreanDate,
  todayISO,
} from '../utils/placeUtils';
import { loadKakaoSdk, searchKakaoKeyword } from '../services/kakaoMap';

function shiftYearMonth(year, month, delta) {
  let m = month + delta;
  let y = year;
  if (m < 1) {
    m = 12;
    y -= 1;
  } else if (m > 12) {
    m = 1;
    y += 1;
  }
  return { year: y, month: m };
}

function buildCalendarCells(year, month) {
  const firstDay = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, iso });
  }
  return cells;
}

export default function TabCalendar({
  places,
  kakaoKey,
  todaySignal = 0,
  onOpenPlaceDetail,
  onSelectPlaceForDate,
}) {
  const today = todayISO();
  const currentYear = Number(today.slice(0, 4));
  const currentMonth = Number(today.slice(5, 7));
  const [viewYear, setViewYear] = useState(currentYear);
  const [viewMonth, setViewMonth] = useState(currentMonth); // 1~12
  const isAtCurrentMonth =
    viewYear > currentYear || (viewYear === currentYear && viewMonth >= currentMonth);
  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' | 'list'
  const [selectedDate, setSelectedDate] = useState(today);
  const [listOrder, setListOrder] = useState('desc'); // 'desc' | 'asc'

  // Inline retroactive search state
  const [inlineQuery, setInlineQuery] = useState('');
  const [inlineResults, setInlineResults] = useState([]);
  const [inlineSearching, setInlineSearching] = useState(false);

  // Seamless non-bouncy horizontal swipe state
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [trackPercent, setTrackPercent] = useState(0);
  const [animateTrack, setAnimateTrack] = useState(false);
  const touchRef = useRef({
    active: false,
    locked: null, // 'h' | 'v' | null
    startX: 0,
    startY: 0,
    startTime: 0,
    lastX: 0,
  });
  const animatingRef = useRef(false);

  // Map date -> array of { place, visit }
  const visitsByDate = useMemo(() => {
    const map = new Map();
    places.forEach((place) => {
      (place.visits || []).forEach((visit) => {
        if (!visit.date) return;
        if (!map.has(visit.date)) map.set(visit.date, []);
        map.get(visit.date).push({ place, visit });
      });
    });
    return map;
  }, [places]);

  const prevYM = useMemo(() => shiftYearMonth(viewYear, viewMonth, -1), [viewYear, viewMonth]);
  const nextYM = useMemo(() => shiftYearMonth(viewYear, viewMonth, 1), [viewYear, viewMonth]);
  const panels = useMemo(
    () =>
      isAtCurrentMonth
        ? [prevYM, { year: viewYear, month: viewMonth }]
        : [prevYM, { year: viewYear, month: viewMonth }, nextYM],
    [prevYM, viewYear, viewMonth, nextYM, isAtCurrentMonth]
  );

  const jumpToToday = () => {
    const nowIso = todayISO();
    setViewYear(Number(nowIso.slice(0, 4)));
    setViewMonth(Number(nowIso.slice(5, 7)));
    setSelectedDate(nowIso);
    setInlineResults([]);
  };

  useEffect(() => {
    if (todaySignal > 0) {
      jumpToToday();
    }
  }, [todaySignal]);

  const moveMonth = (delta) => {
    const next = shiftYearMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);

    const nextPrefix = `${next.year}-${String(next.month).padStart(2, '0')}`;
    const datesInNextMonth = [];
    visitsByDate.forEach((_, d) => {
      if (d.startsWith(nextPrefix)) datesInNextMonth.push(d);
    });
    datesInNextMonth.sort((a, b) => b.localeCompare(a));

    if (datesInNextMonth.length > 0) {
      setSelectedDate(datesInNextMonth[0]);
    } else if (today.startsWith(nextPrefix)) {
      setSelectedDate(today);
    } else {
      setSelectedDate(`${nextPrefix}-01`);
    }
    setInlineResults([]);
  };

  const triggerSlide = (delta) => {
    if (animatingRef.current) return;
    if (delta > 0 && isAtCurrentMonth) return;
    animatingRef.current = true;
    setAnimateTrack(true);
    setDragOffsetX(0);
    setTrackPercent(delta > 0 ? -100 : 100);

    setTimeout(() => {
      setAnimateTrack(false);
      moveMonth(delta);
      setTrackPercent(0);
      animatingRef.current = false;
    }, 220);
  };

  const handleTouchStart = (e) => {
    if (animatingRef.current) return;
    const t = e.touches[0];
    touchRef.current = {
      active: true,
      locked: null,
      startX: t.clientX,
      startY: t.clientY,
      startTime: Date.now(),
      lastX: t.clientX,
    };
    setAnimateTrack(false);
  };

  const handleTouchMove = (e) => {
    const st = touchRef.current;
    if (!st.active || animatingRef.current) return;
    const t = e.touches[0];
    const dx = t.clientX - st.startX;
    const dy = t.clientY - st.startY;
    st.lastX = t.clientX;

    if (!st.locked) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.1) {
        st.locked = 'h';
      } else if (Math.abs(dy) > 8) {
        st.locked = 'v';
      }
    }

    if (st.locked === 'h') {
      if (isAtCurrentMonth && dx < 0) {
        setDragOffsetX(dx * 0.22);
      } else {
        setDragOffsetX(dx);
      }
    }
  };

  const handleTouchEnd = () => {
    const st = touchRef.current;
    if (!st.active) return;
    st.active = false;

    if (st.locked !== 'h') {
      setDragOffsetX(0);
      return;
    }

    const dx = st.lastX - st.startX;
    const dt = Math.max(1, Date.now() - st.startTime);
    const velocity = Math.abs(dx) / dt;

    if (Math.abs(dx) > 52 || velocity > 0.35) {
      if (dx < 0 && isAtCurrentMonth) {
        setAnimateTrack(true);
        setDragOffsetX(0);
        setTrackPercent(0);
        setTimeout(() => setAnimateTrack(false), 220);
        return;
      }
      triggerSlide(dx < 0 ? 1 : -1);
    } else {
      setAnimateTrack(true);
      setDragOffsetX(0);
      setTrackPercent(0);
      setTimeout(() => setAnimateTrack(false), 220);
    }
  };

  const getMonthVisits = (y, m) => {
    const prefix = `${y}-${String(m).padStart(2, '0')}`;
    const list = [];
    visitsByDate.forEach((items, date) => {
      if (date.startsWith(prefix)) {
        items.forEach((item) => list.push({ ...item, date }));
      }
    });
    list.sort((a, b) =>
      listOrder === 'desc' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
    );
    return list;
  };

  const selectedDayVisits = visitsByDate.get(selectedDate) || [];
  const currentMonthVisits = useMemo(
    () => getMonthVisits(viewYear, viewMonth),
    [visitsByDate, viewYear, viewMonth, listOrder]
  );

  const handleInlineSearch = async (e) => {
    e.preventDefault();
    const q = inlineQuery.trim();
    if (!q) return;
    setInlineSearching(true);

    const localMatches = places
      .filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
      .map((p) => ({
        id: p.id,
        place_name: p.name,
        address_name: p.address,
        category_name: p.category,
        x: String(p.lng || ''),
        y: String(p.lat || ''),
        place_url: p.placeUrl,
        _isLocal: true,
      }));

    try {
      if (kakaoKey) {
        const kakao = await loadKakaoSdk(kakaoKey);
        const remote = await searchKakaoKeyword(kakao, q, { maxPages: 3 });
        const seen = new Set(localMatches.map((m) => m.place_name));
        const merged = [
          ...localMatches,
          ...remote.filter((r) => !seen.has(r.place_name)),
        ];
        setInlineResults(merged);
      } else {
        setInlineResults(localMatches);
      }
    } catch {
      setInlineResults(localMatches);
    } finally {
      setInlineSearching(false);
    }
  };

  return (
    <div className="px-4 pb-8 space-y-4">
      {/* Top Month Nav + View Toggle (sticky below header, single-line) */}
      <div className="sticky top-0 z-20 -mx-4 px-4 py-2.5 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#EAE2D6]/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => triggerSlide(-1)}
            className="p-1.5 rounded-xl bg-white border border-[#E5DDD1] text-[#2B2623] active:scale-95"
            aria-label="이전 달"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="px-1.5 text-sm font-extrabold text-[#2B2623] tabular-nums whitespace-nowrap">
            {viewYear}년 {viewMonth}월
          </span>
          <button
            type="button"
            disabled={isAtCurrentMonth}
            onClick={() => triggerSlide(1)}
            className="p-1.5 rounded-xl bg-white border border-[#E5DDD1] text-[#2B2623] active:scale-95 disabled:opacity-35"
            aria-label="다음 달"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="flex p-1 rounded-xl bg-[#EFE9E0] border border-[#E2D9CC] shrink-0">
          <button
            type="button"
            onClick={() => {
              if (viewMode === 'calendar') {
                jumpToToday();
              } else {
                setViewMode('calendar');
              }
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 whitespace-nowrap ${
              viewMode === 'calendar'
                ? 'bg-white text-[#2B2623] shadow-sm'
                : 'text-[#78716C]'
            }`}
          >
            <CalIcon size={12} /> 달력
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 whitespace-nowrap ${
              viewMode === 'list'
                ? 'bg-white text-[#2B2623] shadow-sm'
                : 'text-[#78716C]'
            }`}
          >
            <List size={12} /> 목록
          </button>
        </div>
      </div>

      {/* Swipeable Carousel Viewport (Calendar or List) */}
      <div
        className="overflow-hidden touch-pan-y rounded-3xl"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        <div
          className="relative w-full will-change-transform"
          style={{
            transform: `translate3d(calc(${trackPercent}% + ${dragOffsetX}px), 0, 0)`,
            transition: animateTrack
              ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
              : 'none',
          }}
        >
          {panels.map(({ year, month }, panelIdx) => {
            const panelPosClass =
              panelIdx === 0
                ? 'absolute top-0 left-0 w-full -translate-x-full'
                : panelIdx === 2
                ? 'absolute top-0 left-0 w-full translate-x-full'
                : 'relative w-full';

            if (viewMode === 'calendar') {
              const cells = buildCalendarCells(year, month);
              return (
                <div key={`cal-${year}-${month}`} className={panelPosClass}>
                  <div className="paper-card rounded-3xl p-3.5">
                    <div className="grid grid-cols-7 text-center text-[11px] font-bold text-[#78716C] pb-2">
                      <span className="text-[#A63A3A]">일</span>
                      <span>월</span>
                      <span>화</span>
                      <span>수</span>
                      <span>목</span>
                      <span>금</span>
                      <span className="text-[#2B4C7E]">토</span>
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {cells.map((cell, idx) => {
                        if (!cell) {
                          return <div key={`empty-${year}-${month}-${idx}`} className="h-12" />;
                        }
                        const dayVisits = visitsByDate.get(cell.iso) || [];
                        const isSelected = selectedDate === cell.iso;
                        const isToday = today === cell.iso;
                        const dayOfWeek = idx % 7;

                        return (
                          <button
                            key={cell.iso}
                            type="button"
                            onClick={() => {
                              setSelectedDate(cell.iso);
                              setInlineResults([]);
                            }}
                            className={`h-12 rounded-xl flex flex-col items-center justify-start pt-1.5 transition-colors ${
                              isSelected
                                ? 'bg-[#2B2623] text-white shadow-sm'
                                : isToday
                                ? 'bg-[#F6ECE5] text-[#7C4A2D] font-extrabold'
                                : 'hover:bg-[#FAF8F5]'
                            }`}
                          >
                            <span
                              className={`text-xs font-bold tabular-nums ${
                                isSelected
                                  ? 'text-white'
                                  : dayOfWeek === 0
                                  ? 'text-[#A63A3A]'
                                  : dayOfWeek === 6
                                  ? 'text-[#2B4C7E]'
                                  : 'text-[#2B2623]'
                              }`}
                            >
                              {cell.day}
                            </span>

                            {dayVisits.length > 0 && (
                              <div className="mt-1 flex items-center gap-0.5">
                                {dayVisits.slice(0, 3).map((item, i) => {
                                  const meta =
                                    CATEGORY_META[item.place.category] ||
                                    CATEGORY_META['기타'];
                                  return (
                                    <span
                                      key={`${item.visit.id}-${i}`}
                                      className="w-1.5 h-1.5 rounded-full"
                                      style={{
                                        backgroundColor: isSelected ? '#FBBF24' : meta.color,
                                      }}
                                    />
                                  );
                                })}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            }

            // Monthly List Panel
            const monthVisits = getMonthVisits(year, month);
            return (
              <div key={`list-${year}-${month}`} className={`${panelPosClass} space-y-3`}>
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-[#78716C]">
                    {month}월 전체 방문 {monthVisits.length}건
                  </span>
                  <button
                    type="button"
                    onClick={() => setListOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#E5DDD1] text-[11px] font-bold text-[#2B2623]"
                  >
                    {listOrder === 'desc' ? '최신순 ↓' : '과거순 ↑'}
                  </button>
                </div>

                {monthVisits.length === 0 ? (
                  <div className="paper-card rounded-2xl p-8 text-center text-xs text-[#78716C]">
                    {year}년 {month}월에는 아직 방문 기록이 없어요.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {monthVisits.map(({ place, visit, date }) => {
                      const meta =
                        CATEGORY_META[place.category] || CATEGORY_META['기타'];
                      return (
                        <button
                          key={visit.id}
                          type="button"
                          onClick={() => onOpenPlaceDetail(place)}
                          className="w-full text-left paper-card rounded-2xl p-3.5 flex items-start gap-3 active:scale-[0.99]"
                        >
                          <div
                            className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: meta.color }}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold text-[#78716C]">
                              {formatKoreanDate(date)}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                              <span
                                className="px-1.5 py-0.5 rounded text-[10px] font-extrabold whitespace-nowrap shrink-0"
                                style={{ backgroundColor: meta.lightBg, color: meta.color }}
                              >
                                {place.category}
                              </span>
                              <span className="text-sm font-extrabold text-[#2B2623] truncate">
                                {place.name}
                              </span>
                            </div>
                            {visit.memo && (
                              <p className="mt-1 text-xs text-[#57504B]">{visit.memo}</p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Date Panel + Retroactive Search (Calendar View) */}
      {viewMode === 'calendar' && (
        <div className="paper-card rounded-3xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-extrabold text-[#2B2623]">
              {formatKoreanDate(selectedDate)}
            </h4>
            <span className="text-xs font-bold text-[#7C4A2D]">
              {selectedDayVisits.length}건의 기록
            </span>
          </div>

          {selectedDayVisits.length > 0 ? (
            <div className="space-y-2">
              {selectedDayVisits.map(({ place, visit }) => {
                const meta =
                  CATEGORY_META[place.category] || CATEGORY_META['기타'];
                return (
                  <button
                    key={visit.id}
                    type="button"
                    onClick={() => onOpenPlaceDetail(place)}
                    className="w-full text-left p-3 rounded-2xl bg-[#FAF8F5] border border-[#EAE2D6] flex items-center justify-between gap-2 active:scale-[0.99]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-extrabold whitespace-nowrap shrink-0"
                          style={{
                            backgroundColor: meta.lightBg,
                            color: meta.color,
                          }}
                        >
                          {place.category}
                        </span>
                        <span className="text-sm font-extrabold text-[#2B2623] truncate">
                          {place.name}
                        </span>
                      </div>
                      {visit.memo && (
                        <p className="mt-1 text-xs text-[#57504B] line-clamp-1">
                          {visit.memo}
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] font-bold text-[#78716C] whitespace-nowrap shrink-0">
                      {place.region1} {place.region2}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#78716C] py-1">
              이 날에 찍힌 스탬프가 없습니다. 아래에서 장소를 검색해 바로 사후 기록을 남겨보세요!
            </p>
          )}

          {/* Inline Retroactive Stamp Search */}
          <div className="pt-3 border-t border-[#F2ECE3] space-y-2.5">
            <label className="block text-xs font-extrabold text-[#2B2623]">
              이 날짜({selectedDate})로 바로 사후 스탬프 찍기
            </label>
            <form onSubmit={handleInlineSearch} className="flex gap-2">
              <div className="relative flex-1 min-w-0">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#78716C]"
                />
                <input
                  type="text"
                  value={inlineQuery}
                  onChange={(e) => setInlineQuery(e.target.value)}
                  placeholder="다녀온 상호명 검색..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-xs focus:outline-none focus:border-[#7C4A2D]"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2.5 rounded-xl bg-[#7C4A2D] text-white text-xs font-extrabold shrink-0"
              >
                {inlineSearching ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  '검색'
                )}
              </button>
            </form>

            {inlineResults.length > 0 && (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {inlineResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPlaceForDate(item, selectedDate)}
                    className="w-full text-left p-2.5 rounded-xl bg-white border border-[#E5DDD1] flex items-center justify-between gap-2 active:scale-[0.99]"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#2B2623] truncate">
                        {item.place_name}
                      </p>
                      <p className="text-[11px] text-[#78716C] truncate flex items-center gap-1">
                        <MapPin size={10} />
                        {item.road_address_name || item.address_name}
                      </p>
                    </div>
                    <span className="px-2.5 py-1.5 rounded-lg bg-[#F6ECE5] text-[#7C4A2D] text-[11px] font-extrabold flex items-center gap-1 shrink-0">
                      <Stamp size={12} /> 스탬프 찍기
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Current Month Summary List (updates automatically on swipe!) */}
      {viewMode === 'calendar' && (
        <div className="paper-card rounded-3xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-extrabold text-[#2B2623]">
              {viewMonth}월 전체 다녀온 곳
            </h4>
            <span className="text-xs font-bold text-[#7C4A2D]">
              총 {currentMonthVisits.length}건
            </span>
          </div>

          {currentMonthVisits.length === 0 ? (
            <p className="text-xs text-[#78716C] py-1">
              {viewYear}년 {viewMonth}월에는 아직 다녀온 기록이 없어요.
            </p>
          ) : (
            <div className="space-y-2">
              {currentMonthVisits.map(({ place, visit, date }) => {
                const meta =
                  CATEGORY_META[place.category] || CATEGORY_META['기타'];
                return (
                  <button
                    key={`month-sum-${visit.id}`}
                    type="button"
                    onClick={() => onOpenPlaceDetail(place)}
                    className="w-full text-left p-3 rounded-2xl bg-[#FAF8F5] border border-[#EAE2D6] flex items-start gap-2.5 active:scale-[0.99]"
                  >
                    <div
                      className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: meta.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-extrabold whitespace-nowrap shrink-0"
                            style={{ backgroundColor: meta.lightBg, color: meta.color }}
                          >
                            {place.category}
                          </span>
                          <span className="text-xs font-extrabold text-[#2B2623] truncate">
                            {place.name}
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold text-[#78716C] shrink-0">
                          {date.slice(5).replace('-', '.')}
                        </span>
                      </div>
                      {visit.memo && (
                        <p className="mt-1 text-[11px] text-[#57504B] line-clamp-1">
                          {visit.memo}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
