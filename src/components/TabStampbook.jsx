import React, { useEffect, useMemo, useState } from 'react';
import { Star, MapPin, Calendar, ListFilter, ChevronDown, ChevronUp } from 'lucide-react';
import StampSvg from './StampSvg';
import {
  CATEGORIES,
  CATEGORY_META,
  formatDotDate,
  getLatestVisitDate,
  getLatestVisitMemo,
  sortPlaces,
} from '../utils/placeUtils';

export default function TabStampbook({ places, onOpenPlaceDetail }) {
  const [catFilter, setCatFilter] = useState('전체');
  const [regionFilter, setRegionFilter] = useState('전체');
  const [sortBy, setSortBy] = useState('latest'); // 'latest' | 'rating' | 'visits'
  const [showAllStamps, setShowAllStamps] = useState(false);
  const [listLimit, setListLimit] = useState(10);

  useEffect(() => {
    setShowAllStamps(false);
    setListLimit(10);
  }, [catFilter, regionFilter, sortBy]);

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

  const totalVisitsCount = useMemo(
    () => filteredPlaces.reduce((sum, p) => sum + (p.visits?.length || 0), 0),
    [filteredPlaces]
  );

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
          {/* Section 1: Stamp Grid (Passport / Notebook) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-extrabold text-[#78716C] tracking-wide">
                스탬프 컬렉션
              </h3>
              <span className="text-xs font-bold text-[#7C4A2D]">
                {filteredPlaces.length}개 장소
              </span>
            </div>

            <div className="paper-card rounded-3xl p-4 bg-[#FFFDF9] border-[#E5DDD1]">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 place-items-center">
                {(showAllStamps ? filteredPlaces : filteredPlaces.slice(0, 9)).map((place) => {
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

              {filteredPlaces.length > 9 && (
                <button
                  type="button"
                  onClick={() => setShowAllStamps((v) => !v)}
                  className="mt-4 w-full py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-xs font-extrabold text-[#7C4A2D] flex items-center justify-center gap-1"
                >
                  {showAllStamps ? (
                    <>
                      접기 <ChevronUp size={15} />
                    </>
                  ) : (
                    <>
                      전체 {filteredPlaces.length}개 스탬프 모두 보기 (+{filteredPlaces.length - 9})
                      <ChevronDown size={15} />
                    </>
                  )}
                </button>
              )}
            </div>
          </section>

          {/* Section 2: Registered Data Status List */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-extrabold text-[#78716C] tracking-wide">
                등록 자료 현황
              </h3>
              <span className="text-xs font-bold text-[#2B2623]">
                검색 결과 총 {filteredPlaces.length}곳 · 누적 {totalVisitsCount}회 방문
              </span>
            </div>

            <div className="space-y-2">
              {filteredPlaces.slice(0, listLimit).map((place) => {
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
                            className="px-2 py-0.5 rounded-md text-[10px] font-extrabold"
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

              {filteredPlaces.length > listLimit && (
                <button
                  type="button"
                  onClick={() => setListLimit((n) => n + 10)}
                  className="w-full py-3 rounded-2xl bg-white border border-[#E5DDD1] text-xs font-extrabold text-[#2B2623] flex items-center justify-center gap-1 active:scale-[0.99]"
                >
                  목록 더보기 (남은 {filteredPlaces.length - listLimit}곳)
                  <ChevronDown size={15} />
                </button>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
