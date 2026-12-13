import React, { useMemo, useState } from 'react';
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

export default function TabCalendar({
  places,
  kakaoKey,
  onOpenPlaceDetail,
  onSelectPlaceForDate,
}) {
  const today = todayISO();
  const [viewYear, setViewYear] = useState(() => Number(today.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(() => Number(today.slice(5, 7))); // 1~12
  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' | 'list'
  const [selectedDate, setSelectedDate] = useState(today);
  const [listOrder, setListOrder] = useState('desc'); // 'desc' | 'asc'

  // Inline retroactive search state
  const [inlineQuery, setInlineQuery] = useState('');
  const [inlineResults, setInlineResults] = useState([]);
  const [inlineSearching, setInlineSearching] = useState(false);

  const monthPrefix = `${viewYear}-${String(viewMonth).padStart(2, '0')}`;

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

  // All visits in current viewed month
  const monthVisits = useMemo(() => {
    const list = [];
    visitsByDate.forEach((items, date) => {
      if (date.startsWith(monthPrefix)) {
        items.forEach((item) => list.push({ ...item, date }));
      }
    });
    list.sort((a, b) =>
      listOrder === 'desc'
        ? b.date.localeCompare(a.date)
        : a.date.localeCompare(b.date)
    );
    return list;
  }, [visitsByDate, monthPrefix, listOrder]);

  // Calendar grid cells
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth - 1, 1).getDay(); // 0(Sun)~6(Sat)
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(
        d
      ).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const moveMonth = (delta) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setViewYear(y);
    setViewMonth(m);
  };

  const selectedDayVisits = visitsByDate.get(selectedDate) || [];

  const handleInlineSearch = async (e) => {
    e.preventDefault();
    const q = inlineQuery.trim();
    if (!q) return;
    setInlineSearching(true);

    // Local saved places matching query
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
        const remote = await searchKakaoKeyword(kakao, q);
        const seen = new Set(localMatches.map((m) => m.place_name));
        const merged = [
          ...localMatches,
          ...remote.filter((r) => !seen.has(r.place_name)),
        ];
        setInlineResults(merged.slice(0, 8));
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
    <div className="px-4 pt-2 pb-8 space-y-4">
      {/* Top Month Nav + View Toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => moveMonth(-1)}
            className="p-2 rounded-xl bg-white border border-[#E5DDD1] text-[#2B2623] active:scale-95"
            aria-label="이전 달"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="px-2 text-base font-extrabold text-[#2B2623] tabular-nums">
            {viewYear}년 {viewMonth}월
          </span>
          <button
            type="button"
            onClick={() => moveMonth(1)}
            className="p-2 rounded-xl bg-white border border-[#E5DDD1] text-[#2B2623] active:scale-95"
            aria-label="다음 달"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="flex p-1 rounded-xl bg-[#EFE9E0] border border-[#E2D9CC]">
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
              viewMode === 'calendar'
                ? 'bg-white text-[#2B2623] shadow-sm'
                : 'text-[#78716C]'
            }`}
          >
            <CalIcon size={13} /> 달력
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
              viewMode === 'list'
                ? 'bg-white text-[#2B2623] shadow-sm'
                : 'text-[#78716C]'
            }`}
          >
            <List size={13} /> 목록
          </button>
        </div>
      </div>

      {viewMode === 'calendar' ? (
        <>
          {/* Calendar Grid */}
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
              {calendarCells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="h-12" />;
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
                    className={`h-12 rounded-xl flex flex-col items-center justify-start pt-1.5 transition-all ${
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

          {/* Selected Date Panel + Retroactive Search */}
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
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="px-2 py-0.5 rounded-md text-[10px] font-extrabold"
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
                      <span className="text-[11px] font-bold text-[#78716C] shrink-0">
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
                <div className="relative flex-1">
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
        </>
      ) : (
        /* Monthly Timeline List View */
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-[#78716C]">
              {viewMonth}월 전체 방문 {monthVisits.length}건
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
              {viewYear}년 {viewMonth}월에는 아직 방문 기록이 없어요.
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
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-extrabold"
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
      )}
    </div>
  );
}
