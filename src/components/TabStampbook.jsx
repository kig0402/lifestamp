import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Star,
  MapPin,
  Calendar,
  ListFilter,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import StampSvg from './StampSvg';
import {
  CATEGORIES,
  CATEGORY_META,
  formatDotDate,
  getLatestVisitDate,
  getLatestVisitMemo,
  sortPlaces,
} from '../utils/placeUtils';

const PAGE_SIZE = 6;

export default function TabStampbook({ places, onOpenPlaceDetail }) {
  const [catFilter, setCatFilter] = useState('전체');
  const [regionFilter, setRegionFilter] = useState('전체');
  const [sortBy, setSortBy] = useState('latest'); // 'latest' | 'rating' | 'visits'
  const [pageIndex, setPageIndex] = useState(0);

  // Seamless non-bouncy swipe state
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [animateTrack, setAnimateTrack] = useState(false);
  const touchRef = useRef({
    active: false,
    locked: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    lastX: 0,
  });

  const regionOptions = useMemo(() => {
    const set = new Set();
    places.forEach((p) => {
      if (p.region1) set.add(p.region1);
    });
    return ['전체', ...Array.from(set)];
  }, [places]);

  const filteredPlaces = useMemo(() => {
    const filtered = places.filter((p) => {
      if (catFilter !== '전체' && p.category !== catFilter) return false;
      if (regionFilter !== '전체' && p.region1 !== regionFilter) return false;
      return true;
    });
    return sortPlaces(filtered, sortBy);
  }, [places, catFilter, regionFilter, sortBy]);

  const pages = useMemo(() => {
    const chunks = [];
    for (let i = 0; i < filteredPlaces.length; i += PAGE_SIZE) {
      chunks.push(filteredPlaces.slice(i, i + PAGE_SIZE));
    }
    return chunks.length > 0 ? chunks : [[]];
  }, [filteredPlaces]);

  const totalPages = pages.length;

  useEffect(() => {
    setPageIndex(0);
    setDragOffsetX(0);
  }, [catFilter, regionFilter, sortBy]);

  useEffect(() => {
    if (pageIndex >= totalPages) {
      setPageIndex(Math.max(0, totalPages - 1));
    }
  }, [pageIndex, totalPages]);

  const totalVisitsCount = useMemo(
    () => filteredPlaces.reduce((sum, p) => sum + (p.visits?.length || 0), 0),
    [filteredPlaces]
  );

  const currentPagePlaces = pages[pageIndex] || [];

  const goToPage = (nextIdx) => {
    const clamped = Math.max(0, Math.min(totalPages - 1, nextIdx));
    setAnimateTrack(true);
    setDragOffsetX(0);
    setPageIndex(clamped);
    setTimeout(() => setAnimateTrack(false), 240);
  };

  const handleTouchStart = (e) => {
    if (totalPages <= 1) return;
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
    if (!st.active || totalPages <= 1) return;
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
      // Prevent dragging past first/last page
      if ((pageIndex === 0 && dx > 0) || (pageIndex === totalPages - 1 && dx < 0)) {
        setDragOffsetX(dx * 0.2);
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

    if (Math.abs(dx) > 50 || velocity > 0.35) {
      if (dx < 0 && pageIndex < totalPages - 1) {
        goToPage(pageIndex + 1);
        return;
      }
      if (dx > 0 && pageIndex > 0) {
        goToPage(pageIndex - 1);
        return;
      }
    }

    setAnimateTrack(true);
    setDragOffsetX(0);
    setTimeout(() => setAnimateTrack(false), 200);
  };

  return (
    <div className="px-4 pt-2 pb-8 space-y-5">
      {/* Top Filter & Sort Bar */}
      <div className="paper-card rounded-2xl p-3.5 space-y-2.5">
        {/* Category Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {['전체', ...CATEGORIES].map((cat) => {
            const active = catFilter === cat;
            const meta = CATEGORY_META[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 border transition-colors ${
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
                {cat}
              </button>
            );
          })}
        </div>

        {/* Region Filter + Sort */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#F2ECE3]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {regionOptions.map((reg) => {
              const active = regionFilter === reg;
              return (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setRegionFilter(reg)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                    active
                      ? 'bg-[#2B2623] text-white'
                      : 'bg-[#F3EFE8] text-[#57504B]'
                  }`}
                >
                  {reg}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <ListFilter size={13} className="text-[#78716C]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-[#FAF8F5] border border-[#E5DDD1] rounded-lg px-2 py-1 text-[11px] font-bold text-[#2B2623] focus:outline-none"
            >
              <option value="latest">최신 방문순</option>
              <option value="rating">별점 높은순</option>
              <option value="visits">재방문 많은순</option>
            </select>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredPlaces.length === 0 ? (
        <div className="paper-card rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-bold text-[#2B2623]">
            조건에 맞는 스탬프가 아직 없어요
          </p>
          <p className="text-xs text-[#78716C]">
            [스탬프 찍기] 탭에서 첫 방문 도장을 찍어보세요!
          </p>
        </div>
      ) : (
        <>
          {/* Section 1: Passport Stamp Grid (6 per page, swipeable) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-extrabold text-[#78716C] tracking-wide">
                스탬프 컬렉션
              </h3>

              <div className="flex items-center gap-1.5">
                {totalPages > 1 && (
                  <button
                    type="button"
                    disabled={pageIndex === 0}
                    onClick={() => goToPage(pageIndex - 1)}
                    className="p-1 rounded-lg bg-white border border-[#E5DDD1] text-[#57504B] disabled:opacity-35"
                    aria-label="이전 페이지"
                  >
                    <ChevronLeft size={13} />
                  </button>
                )}
                <span className="text-xs font-extrabold text-[#7C4A2D] tabular-nums whitespace-nowrap">
                  {pageIndex + 1} / {totalPages} 페이지
                </span>
                {totalPages > 1 && (
                  <button
                    type="button"
                    disabled={pageIndex === totalPages - 1}
                    onClick={() => goToPage(pageIndex + 1)}
                    className="p-1 rounded-lg bg-white border border-[#E5DDD1] text-[#57504B] disabled:opacity-35"
                    aria-label="다음 페이지"
                  >
                    <ChevronRight size={13} />
                  </button>
                )}
              </div>
            </div>

            <div
              className="paper-card rounded-3xl bg-[#FFFDF9] border-[#E5DDD1] overflow-hidden touch-pan-y"
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onTouchCancel={handleTouchEnd}
            >
              <div
                className="flex w-full will-change-transform"
                style={{
                  transform: `translate3d(calc(${-pageIndex * 100}% + ${dragOffsetX}px), 0, 0)`,
                  transition: animateTrack
                    ? 'transform 220ms cubic-bezier(0.25, 0.46, 0.45, 0.94)'
                    : 'none',
                }}
              >
                {pages.map((pagePlaces, pIdx) => (
                  <div key={`stamp-page-${pIdx}`} className="w-full shrink-0 p-4">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 place-items-center">
                      {pagePlaces.map((place) => {
                        const visitCount = place.visits?.length || 0;
                        return (
                          <button
                            key={place.id}
                            type="button"
                            onClick={() => onOpenPlaceDetail(place)}
                            className="relative group flex flex-col items-center p-1.5 rounded-2xl hover:bg-[#FAF8F5] active:scale-95 transition-transform"
                          >
                            {visitCount > 1 && (
                              <span className="absolute top-1 right-1 z-10 px-2 py-0.5 rounded-full bg-[#2B2623] text-white text-[11px] font-extrabold shadow-sm">
                                ×{visitCount}
                              </span>
                            )}
                            <StampSvg place={place} size={132} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-1.5 pb-3.5 pt-1">
                  {pages.map((_, idx) => (
                    <button
                      key={`dot-${idx}`}
                      type="button"
                      onClick={() => goToPage(idx)}
                      aria-label={`${idx + 1}페이지로 이동`}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === pageIndex
                          ? 'w-5 bg-[#7C4A2D]'
                          : 'w-1.5 bg-[#DED6C9]'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Section 2: Current Page Registered Data Status List */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1 gap-2">
              <h3 className="text-xs font-extrabold text-[#78716C] tracking-wide whitespace-nowrap">
                등록 자료 현황
              </h3>
              <span className="text-[11px] font-bold text-[#2B2623] truncate">
                이 페이지 {currentPagePlaces.length}곳 · 전체 {filteredPlaces.length}곳 ({totalVisitsCount}회)
              </span>
            </div>

            <div
              className="overflow-hidden touch-pan-y"
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onTouchCancel={handleTouchEnd}
            >
              <div
                className="flex w-full will-change-transform items-start"
                style={{
                  transform: `translate3d(calc(${-pageIndex * 100}% + ${dragOffsetX}px), 0, 0)`,
                  transition: animateTrack
                    ? 'transform 220ms cubic-bezier(0.25, 0.46, 0.45, 0.94)'
                    : 'none',
                }}
              >
                {pages.map((pagePlaces, pIdx) => (
                  <div key={`list-page-${pIdx}`} className="w-full shrink-0 space-y-2">
                    {pagePlaces.map((place) => {
                      const meta = CATEGORY_META[place.category] || CATEGORY_META['기타'];
                      const latestDate = getLatestVisitDate(place);
                      const latestMemo = getLatestVisitMemo(place);
                      const visitCount = place.visits?.length || 0;

                      return (
                        <button
                          key={place.id}
                          type="button"
                          onClick={() => onOpenPlaceDetail(place)}
                          className="w-full text-left paper-card rounded-2xl p-3.5 space-y-2 active:scale-[0.99] transition-transform"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className="px-2 py-0.5 rounded-md text-[10px] font-extrabold whitespace-nowrap shrink-0"
                                  style={{ backgroundColor: meta.lightBg, color: meta.color }}
                                >
                                  {place.category}
                                </span>
                                <span className="text-sm font-extrabold text-[#2B2623]">
                                  {place.name}
                                </span>
                                <span className="text-[11px] font-semibold text-[#78716C] flex items-center gap-0.5">
                                  <MapPin size={11} />
                                  {place.region1} {place.region2}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {place.rating > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-[#D97706]">
                                  <Star size={12} fill="#F59E0B" />
                                  {place.rating.toFixed(1)}
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded-full bg-[#F3EFE8] text-[11px] font-extrabold text-[#2B2623]">
                                {visitCount}회
                              </span>
                            </div>
                          </div>

                          {latestMemo && (
                            <p className="text-xs text-[#57504B] line-clamp-1">
                              “{latestMemo}”
                            </p>
                          )}

                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <div className="flex items-center gap-1 flex-wrap">
                              {(place.tags || []).slice(0, 3).map((tag) => (
                                <span
                                  key={tag}
                                  className="px-2 py-0.5 rounded-full bg-[#FAF8F5] border border-[#EAE2D6] text-[10px] font-semibold text-[#78716C]"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                            <span className="text-[11px] text-[#78716C] flex items-center gap-1 shrink-0">
                              <Calendar size={11} />
                              {formatDotDate(latestDate)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
