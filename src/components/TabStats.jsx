import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  MapPin,
  Star,
  Stamp,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_META, todayISO } from '../utils/placeUtils';

const PERIOD_TABS = [
  { id: 'day', label: '일간' },
  { id: 'week', label: '주간' },
  { id: 'month', label: '월간' },
  { id: 'year', label: '연간' },
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toIso(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseIso(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function shiftDateByPeriod(periodType, baseDate, delta) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  if (periodType === 'day') {
    d.setDate(d.getDate() + delta);
  } else if (periodType === 'week') {
    d.setDate(d.getDate() + delta * 7);
  } else if (periodType === 'month') {
    d.setDate(1);
    d.setMonth(d.getMonth() + delta);
  } else if (periodType === 'year') {
    d.setDate(1);
    d.setMonth(0);
    d.setFullYear(d.getFullYear() + delta);
  }
  return d;
}

function getPeriodRange(periodType, baseDate, todayStr) {
  const y = baseDate.getFullYear();
  const m = baseDate.getMonth() + 1;
  const day = baseDate.getDate();
  const daysKo = ['일', '월', '화', '수', '목', '금', '토'];

  if (periodType === 'day') {
    const iso = toIso(baseDate);
    return {
      startIso: iso,
      endIso: iso,
      label: `${y}년 ${m}월 ${day}일 (${daysKo[baseDate.getDay()]})`,
      isAtCurrent: iso >= todayStr,
    };
  }

  if (periodType === 'week') {
    const dow = baseDate.getDay(); // 0(Sun)~6(Sat)
    const diffToMon = dow === 0 ? -6 : 1 - dow;
    const mon = new Date(y, baseDate.getMonth(), day + diffToMon);
    const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
    const startIso = toIso(mon);
    const endIso = toIso(sun);
    const label = `${mon.getFullYear()}년 ${mon.getMonth() + 1}.${mon.getDate()} ~ ${
      sun.getMonth() + 1
    }.${sun.getDate()}`;
    return {
      startIso,
      endIso,
      label,
      isAtCurrent: endIso >= todayStr,
    };
  }

  if (periodType === 'month') {
    const startIso = `${y}-${pad2(m)}-01`;
    const lastDay = new Date(y, m, 0).getDate();
    const endIso = `${y}-${pad2(m)}-${pad2(lastDay)}`;
    const todayYm = todayStr.slice(0, 7);
    return {
      startIso,
      endIso,
      label: `${y}년 ${m}월`,
      isAtCurrent: `${y}-${pad2(m)}` >= todayYm,
    };
  }

  // year
  const startIso = `${y}-01-01`;
  const endIso = `${y}-12-31`;
  const todayYear = Number(todayStr.slice(0, 4));
  return {
    startIso,
    endIso,
    label: `${y}년`,
    isAtCurrent: y >= todayYear,
  };
}

function computePeriodStats(places, startIso, endIso) {
  let totalVisits = 0;
  let uniquePlaces = 0;
  const catVisitCounts = {};
  const byCategory = {};
  CATEGORIES.forEach((c) => {
    catVisitCounts[c] = 0;
    byCategory[c] = [];
  });

  places.forEach((p) => {
    const matchedVisits = (p.visits || []).filter(
      (v) => v.date && v.date >= startIso && v.date <= endIso
    );
    if (matchedVisits.length === 0) return;

    const count = matchedVisits.length;
    const latestDate = matchedVisits.reduce(
      (max, v) => (v.date > max ? v.date : max),
      ''
    );
    const cat = CATEGORIES.includes(p.category) ? p.category : '기타';

    totalVisits += count;
    uniquePlaces += 1;
    catVisitCounts[cat] = (catVisitCounts[cat] || 0) + count;
    byCategory[cat].push({
      place: p,
      periodCount: count,
      latestDate,
    });
  });

  // Sort each category by most visited in this period -> rating -> latest date
  CATEGORIES.forEach((cat) => {
    byCategory[cat].sort((a, b) => {
      if (b.periodCount !== a.periodCount) return b.periodCount - a.periodCount;
      const rDiff = (b.place.rating || 0) - (a.place.rating || 0);
      if (rDiff !== 0) return rDiff;
      return b.latestDate.localeCompare(a.latestDate);
    });
  });

  return {
    totalVisits,
    uniquePlaces,
    catVisitCounts,
    byCategory,
  };
}

export default function TabStats({ places, todaySignal = 0, onOpenPlaceDetail }) {
  const todayStr = todayISO();
  const [periodType, setPeriodType] = useState('month'); // 'day' | 'week' | 'month' | 'year'
  const [refDate, setRefDate] = useState(() => parseIso(todayStr));
  const [selectedCat, setSelectedCat] = useState('전체');

  useEffect(() => {
    if (todaySignal > 0) {
      setRefDate(parseIso(todayISO()));
      setDragOffsetX(0);
      setTrackPercent(0);
      setAnimateTrack(false);
    }
  }, [todaySignal]);

  // Seamless swipe state
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [trackPercent, setTrackPercent] = useState(0);
  const [animateTrack, setAnimateTrack] = useState(false);
  const animatingRef = useRef(false);
  const touchRef = useRef({
    active: false,
    locked: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    lastX: 0,
  });

  // Overall cumulative stats
  const overallStats = useMemo(() => {
    let totalVisits = 0;
    const catCounts = {};
    CATEGORIES.forEach((c) => (catCounts[c] = 0));
    const region1Counts = {};
    const region2Counts = {};

    places.forEach((p) => {
      const vCount = p.visits?.length || 0;
      totalVisits += vCount;
      const cat = CATEGORIES.includes(p.category) ? p.category : '기타';
      catCounts[cat] = (catCounts[cat] || 0) + vCount;
      if (p.region1) {
        region1Counts[p.region1] = (region1Counts[p.region1] || 0) + vCount;
      }
      if (p.region1 && p.region2) {
        const key = `${p.region1} ${p.region2}`;
        region2Counts[key] = (region2Counts[key] || 0) + vCount;
      }
    });

    return {
      uniquePlaces: places.length,
      totalVisits,
      catCounts,
      topRegion1: Object.entries(region1Counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3),
      topRegion2: Object.entries(region2Counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3),
    };
  }, [places]);

  const currentRange = useMemo(
    () => getPeriodRange(periodType, refDate, todayStr),
    [periodType, refDate, todayStr]
  );

  const currentPeriodStats = useMemo(
    () => computePeriodStats(places, currentRange.startIso, currentRange.endIso),
    [places, currentRange.startIso, currentRange.endIso]
  );

  const prevDate = useMemo(
    () => shiftDateByPeriod(periodType, refDate, -1),
    [periodType, refDate]
  );
  const nextDate = useMemo(
    () => shiftDateByPeriod(periodType, refDate, 1),
    [periodType, refDate]
  );

  const panels = useMemo(
    () =>
      currentRange.isAtCurrent
        ? [prevDate, refDate]
        : [prevDate, refDate, nextDate],
    [prevDate, refDate, nextDate, currentRange.isAtCurrent]
  );

  const handlePeriodTypeChange = (nextType) => {
    setPeriodType(nextType);
    setRefDate(parseIso(todayStr));
    setDragOffsetX(0);
    setTrackPercent(0);
    setAnimateTrack(false);
  };

  const triggerSlide = (delta) => {
    if (animatingRef.current) return;
    if (delta > 0 && currentRange.isAtCurrent) return;
    animatingRef.current = true;
    setAnimateTrack(true);
    setDragOffsetX(0);
    setTrackPercent(delta > 0 ? -100 : 100);

    setTimeout(() => {
      setAnimateTrack(false);
      setRefDate((prev) => shiftDateByPeriod(periodType, prev, delta));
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
      if (currentRange.isAtCurrent && dx < 0) {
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
      if (dx < 0 && currentRange.isAtCurrent) {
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

  return (
    <div className="px-4 pt-2 pb-8 space-y-4">
      {/* Overall Cumulative Summary */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="paper-card rounded-2xl p-3.5 text-center">
          <p className="text-[11px] font-bold text-[#78716C]">총 누적 스탬프</p>
          <p className="mt-1 text-2xl font-extrabold text-[#7C4A2D] tabular-nums">
            {overallStats.totalVisits}
            <span className="ml-0.5 text-xs font-bold text-[#78716C]">회</span>
          </p>
        </div>

        <div className="paper-card rounded-2xl p-3.5 text-center">
          <p className="text-[11px] font-bold text-[#78716C]">총 다녀온 곳</p>
          <p className="mt-1 text-2xl font-extrabold text-[#2B4C7E] tabular-nums">
            {overallStats.uniquePlaces}
            <span className="ml-0.5 text-xs font-bold text-[#78716C]">곳</span>
          </p>
        </div>
      </div>

      {/* Period Controls: 일간 / 주간 / 월간 / 연간 + Prev/Next */}
      <section className="space-y-3">
        <div className="grid grid-cols-4 p-1 rounded-2xl bg-[#EFE9E0] border border-[#E2D9CC]">
          {PERIOD_TABS.map((tab) => {
            const active = periodType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handlePeriodTypeChange(tab.id)}
                className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                  active
                    ? 'bg-white text-[#2B2623] shadow-sm'
                    : 'text-[#78716C]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Period Header */}
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => triggerSlide(-1)}
            className="p-1.5 rounded-xl bg-white border border-[#E5DDD1] text-[#2B2623] active:scale-95"
            aria-label="이전 기간"
          >
            <ChevronLeft size={16} />
          </button>

          <button
            type="button"
            onClick={() => handlePeriodTypeChange(periodType)}
            className="text-sm font-extrabold text-[#2B2623] whitespace-nowrap"
            title="오늘 기간으로 이동"
          >
            {currentRange.label}
          </button>

          <button
            type="button"
            disabled={currentRange.isAtCurrent}
            onClick={() => triggerSlide(1)}
            className="p-1.5 rounded-xl bg-white border border-[#E5DDD1] text-[#2B2623] active:scale-95 disabled:opacity-35"
            aria-label="다음 기간"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Fixed Summary & Category Filter Card + Swipeable List Below */}
        <div className="paper-card rounded-3xl p-4 space-y-3.5">
          {/* Period Summary Row (Fixed, only counts update) */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F2ECE3]">
            <span className="text-xs font-extrabold text-[#78716C]">
              기간 내 방문 현황
            </span>
            <span className="text-xs font-extrabold text-[#7C4A2D] tabular-nums">
              총 {currentPeriodStats.totalVisits}회 · {currentPeriodStats.uniquePlaces}곳
            </span>
          </div>

          {/* Category Tag Filter Pills (Fixed, only counts update) */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {['전체', ...CATEGORIES].map((cat) => {
              const active = selectedCat === cat;
              const meta = CATEGORY_META[cat];
              const cnt =
                cat === '전체'
                  ? currentPeriodStats.totalVisits
                  : currentPeriodStats.catVisitCounts[cat] || 0;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCat(cat)}
                  className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 border transition-colors whitespace-nowrap ${
                    active
                      ? 'text-white border-transparent'
                      : 'bg-[#FAF8F5] text-[#57504B] border-[#E5DDD1]'
                  }`}
                  style={
                    active
                      ? { backgroundColor: meta ? meta.color : '#2B2623' }
                      : undefined
                  }
                >
                  {cat} {cnt > 0 ? `(${cnt})` : ''}
                </button>
              );
            })}
          </div>

          {/* Swipeable History List ONLY */}
          <div
            className="overflow-hidden touch-pan-y"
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
              {panels.map((panelDate, panelIdx) => {
                const panelPosClass =
                  panelIdx === 0
                    ? 'absolute top-0 left-0 w-full -translate-x-full'
                    : panelIdx === 2
                    ? 'absolute top-0 left-0 w-full translate-x-full'
                    : 'relative w-full';

                const range = getPeriodRange(periodType, panelDate, todayStr);
                const pStats = computePeriodStats(
                  places,
                  range.startIso,
                  range.endIso
                );

                const targetCats =
                  selectedCat === '전체' ? CATEGORIES : [selectedCat];
                const visibleCats = targetCats.filter(
                  (cat) => (pStats.byCategory[cat]?.length || 0) > 0
                );

                return (
                  <div
                    key={`stats-panel-${periodType}-${range.startIso}`}
                    className={panelPosClass}
                  >
                    </div>

                    {/* Category-Separated Most-Visited Places */}
                    {visibleCats.length === 0 ? (
                      <div className="py-6 text-center text-xs text-[#78716C]">
                        이 기간에는 방문 기록이 없어요. (좌우 스와이프로 기간 이동)
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {visibleCats.map((cat) => {
                          const meta =
                            CATEGORY_META[cat] || CATEGORY_META['기타'];
                          const list = pStats.byCategory[cat] || [];

                          return (
                            <div
                              key={`period-cat-${cat}`}
                              className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-2"
                            >
                              <div className="flex items-center justify-between">
                                <span
                                  className="px-2 py-0.5 rounded-md text-[11px] font-extrabold whitespace-nowrap"
                                  style={{
                                    backgroundColor: meta.lightBg,
                                    color: meta.color,
                                  }}
                                >
                                  {cat}
                                </span>
                                <span className="text-[11px] font-bold text-[#78716C]">
                                  {list.length}곳 · {pStats.catVisitCounts[cat]}회
                                </span>
                              </div>

                              <div className="space-y-1.5">
                                {list.map(({ place, periodCount }, idx) => (
                                  <button
                                    key={`pstat-${place.id}`}
                                    type="button"
                                    onClick={() => onOpenPlaceDetail(place)}
                                    className="w-full text-left px-3 py-2 rounded-xl bg-white border border-[#EAE2D6] flex items-center justify-between gap-2 active:scale-[0.99]"
                                  >
                                    <div className="min-w-0 flex-1 flex items-center gap-1.5">
                                      <span className="text-[11px] font-extrabold text-[#78716C] shrink-0">
                                        {idx + 1}.
                                      </span>
                                      <span className="text-xs font-extrabold text-[#2B2623] truncate">
                                        {place.name}
                                      </span>
                                      <span className="text-[11px] text-[#78716C] whitespace-nowrap shrink-0">
                                        {place.region1} {place.region2}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {place.rating > 0 && (
                                        <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[#D97706]">
                                          <Star size={11} fill="#F59E0B" />
                                          {place.rating.toFixed(1)}
                                        </span>
                                      )}
                                      <span className="px-2 py-0.5 rounded-full bg-[#2B2623] text-white text-[11px] font-extrabold">
                                        {periodCount}회
                                      </span>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Overall Category Ratio */}
      <section className="paper-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Stamp size={16} className="text-[#7C4A2D]" />
          <h3 className="text-sm font-extrabold text-[#2B2623]">
            전체 카테고리별 비율
          </h3>
        </div>

        <div className="space-y-2.5">
          {CATEGORIES.map((cat) => {
            const count = overallStats.catCounts[cat] || 0;
            const pct =
              overallStats.totalVisits > 0
                ? Math.round((count / overallStats.totalVisits) * 100)
                : 0;
            const meta = CATEGORY_META[cat];

            return (
              <div key={cat} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#2B2623]">{cat}</span>
                  <span className="font-bold text-[#78716C] tabular-nums">
                    {count}회 ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#F3EFE8] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: meta.color,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Top Regions */}
      <section className="paper-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <MapPin size={16} className="text-[#2B4C7E]" />
          <h3 className="text-sm font-extrabold text-[#2B2623]">
            가장 많이 방문한 지역 TOP 3
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-2">
            <p className="text-[11px] font-extrabold text-[#78716C]">시 / 도 기준</p>
            {overallStats.topRegion1.length === 0 ? (
              <p className="text-xs text-[#A8A29E]">데이터 없음</p>
            ) : (
              overallStats.topRegion1.map(([reg, cnt], idx) => (
                <div key={reg} className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#2B2623]">
                    {idx + 1}. {reg}
                  </span>
                  <span className="font-extrabold text-[#2B4C7E]">{cnt}회</span>
                </div>
              ))
            )}
          </div>

          <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-2">
            <p className="text-[11px] font-extrabold text-[#78716C]">시 / 군 / 구 기준</p>
            {overallStats.topRegion2.length === 0 ? (
              <p className="text-xs text-[#A8A29E]">데이터 없음</p>
            ) : (
              overallStats.topRegion2.map(([reg, cnt], idx) => (
                <div key={reg} className="flex items-center justify-between text-xs gap-1">
                  <span className="font-bold text-[#2B2623] truncate">
                    {idx + 1}. {reg}
                  </span>
                  <span className="font-extrabold text-[#7C4A2D] shrink-0">{cnt}회</span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
