import React, { useMemo, useState } from 'react';
import { Award, MapPin, Star, Stamp, Heart } from 'lucide-react';
import { CATEGORIES, CATEGORY_META } from '../utils/placeUtils';

export default function TabStats({ places, onOpenPlaceDetail }) {
  const currentYear = String(new Date().getFullYear());
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [favCategory, setFavCategory] = useState('전체');

  const availableYears = useMemo(() => {
    const yearSet = new Set([currentYear]);
    places.forEach((p) => {
      (p.visits || []).forEach((v) => {
        if (v.date && v.date.length >= 4) {
          yearSet.add(v.date.slice(0, 4));
        }
      });
    });
    return Array.from(yearSet).sort((a, b) => b.localeCompare(a));
  }, [places, currentYear]);

  const stats = useMemo(() => {
    let totalVisits = 0;
    let yearVisits = 0;
    let yearUniquePlaces = 0;
    const catCounts = {};
    CATEGORIES.forEach((c) => (catCounts[c] = 0));

    const region1Counts = {};
    const region2Counts = {};

    places.forEach((p) => {
      const vCount = p.visits?.length || 0;
      totalVisits += vCount;
      catCounts[p.category] = (catCounts[p.category] || 0) + vCount;

      if (p.region1) {
        region1Counts[p.region1] = (region1Counts[p.region1] || 0) + vCount;
      }
      if (p.region1 && p.region2) {
        const key = `${p.region1} ${p.region2}`;
        region2Counts[key] = (region2Counts[key] || 0) + vCount;
      }

      let visitedInSelectedYear = false;
      (p.visits || []).forEach((v) => {
        if (v.date?.startsWith(selectedYear)) {
          yearVisits += 1;
          visitedInSelectedYear = true;
        }
      });
      if (visitedInSelectedYear) {
        yearUniquePlaces += 1;
      }
    });

    const topRegion1 = Object.entries(region1Counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    const topRegion2 = Object.entries(region2Counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    const mostVisitedByCat = {};
    const bestRatedByCat = {};
    CATEGORIES.forEach((cat) => {
      const catPlaces = places.filter((p) => (p.category || '기타') === cat);
      mostVisitedByCat[cat] = catPlaces
        .filter((p) => (p.visits?.length || 0) > 1)
        .sort((a, b) => (b.visits?.length || 0) - (a.visits?.length || 0));
      bestRatedByCat[cat] = catPlaces
        .filter((p) => (p.rating || 0) >= 4.5)
        .sort((a, b) => (b.rating || 0) - (a.rating || 0));
    });

    return {
      uniquePlaces: places.length,
      totalVisits,
      yearVisits,
      yearUniquePlaces,
      catCounts,
      topRegion1,
      topRegion2,
      mostVisitedByCat,
      bestRatedByCat,
    };
  }, [places, selectedYear]);

  const visibleFavCategories = useMemo(() => {
    const targetCats = favCategory === '전체' ? CATEGORIES : [favCategory];
    return targetCats.filter(
      (cat) =>
        (stats.mostVisitedByCat[cat]?.length || 0) > 0 ||
        (stats.bestRatedByCat[cat]?.length || 0) > 0
    );
  }, [favCategory, stats]);

  return (
    <div className="px-4 pt-2 pb-8 space-y-4">
      {/* Total Cumulative Summary Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="paper-card rounded-2xl p-3.5 text-center">
          <p className="text-[11px] font-bold text-[#78716C]">총 누적 스탬프</p>
          <p className="mt-1 text-2xl font-extrabold text-[#7C4A2D] tabular-nums">
            {stats.totalVisits}
            <span className="ml-0.5 text-xs font-bold text-[#78716C]">회</span>
          </p>
          <p className="text-[10px] text-[#78716C]">전체 기간 방문</p>
        </div>

        <div className="paper-card rounded-2xl p-3.5 text-center">
          <p className="text-[11px] font-bold text-[#78716C]">총 다녀온 곳</p>
          <p className="mt-1 text-2xl font-extrabold text-[#2B4C7E] tabular-nums">
            {stats.uniquePlaces}
            <span className="ml-0.5 text-xs font-bold text-[#78716C]">곳</span>
          </p>
          <p className="text-[10px] text-[#78716C]">전체 고유 장소</p>
        </div>
      </div>

      {/* Year-by-Year Query Card */}
      <section className="paper-card rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-[#2B2623]">
            연도별 방문 조회
          </span>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            aria-label="조회할 연도 선택"
            className="bg-[#FAF8F5] border border-[#E5DDD1] rounded-xl px-3 py-1 text-xs font-extrabold text-[#3B5249] focus:outline-none"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}년
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] py-2.5 px-3 flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#78716C]">방문 횟수</span>
            <span className="text-base font-extrabold text-[#3B5249] tabular-nums">
              {stats.yearVisits}회
            </span>
          </div>
          <div className="rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] py-2.5 px-3 flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#78716C]">다녀온 곳</span>
            <span className="text-base font-extrabold text-[#2B4C7E] tabular-nums">
              {stats.yearUniquePlaces}곳
            </span>
          </div>
        </div>
      </section>

      {/* Category Breakdown */}
      <section className="paper-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Stamp size={16} className="text-[#7C4A2D]" />
          <h3 className="text-sm font-extrabold text-[#2B2623]">
            카테고리별 방문 비율
          </h3>
        </div>

        <div className="space-y-2.5">
          {CATEGORIES.map((cat) => {
            const count = stats.catCounts[cat] || 0;
            const pct =
              stats.totalVisits > 0
                ? Math.round((count / stats.totalVisits) * 100)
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
            {stats.topRegion1.length === 0 ? (
              <p className="text-xs text-[#A8A29E]">데이터 없음</p>
            ) : (
              stats.topRegion1.map(([reg, cnt], idx) => (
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
            {stats.topRegion2.length === 0 ? (
              <p className="text-xs text-[#A8A29E]">데이터 없음</p>
            ) : (
              stats.topRegion2.map(([reg, cnt], idx) => (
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

      {/* Family Favorites by Category: Revisit TOP & Best Rated */}
      <section className="paper-card rounded-3xl p-4 space-y-4">
        <div className="flex items-center gap-2">
          <Heart size={16} className="text-[#A63A3A]" />
          <h3 className="text-sm font-extrabold text-[#2B2623]">
            카테고리별 우리 가족 최애 장소
          </h3>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {['전체', ...CATEGORIES].map((cat) => {
            const active = favCategory === cat;
            const meta = CATEGORY_META[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFavCategory(cat)}
                className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 border transition-colors ${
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

        {visibleFavCategories.length === 0 ? (
          <p className="text-xs text-[#78716C] py-2">
            해당 카테고리에 재방문(2회 이상) 또는 별점 4.5+ 장소가 아직 없어요.
          </p>
        ) : (
          <div className="space-y-4">
            {visibleFavCategories.map((cat) => {
              const meta = CATEGORY_META[cat] || CATEGORY_META['기타'];
              const revisitList = stats.mostVisitedByCat[cat] || [];
              const bestList = stats.bestRatedByCat[cat] || [];

              return (
                <div
                  key={`fav-cat-${cat}`}
                  className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-3"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="px-2 py-0.5 rounded-md text-[11px] font-extrabold"
                      style={{ backgroundColor: meta.lightBg, color: meta.color }}
                    >
                      {cat}
                    </span>
                  </div>

                  {/* Revisit TOP in Category */}
                  {revisitList.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-extrabold text-[#78716C] flex items-center gap-1">
                        <Award size={12} className="text-[#7C4A2D]" /> 단골 스팟 (재방문)
                      </p>
                      <div className="space-y-1.5">
                        {revisitList.map((p) => (
                          <button
                            key={`revisit-${p.id}`}
                            type="button"
                            onClick={() => onOpenPlaceDetail(p)}
                            className="w-full text-left px-3 py-2 rounded-xl bg-white border border-[#EAE2D6] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1 flex items-center gap-1.5">
                              <span className="text-xs font-extrabold text-[#2B2623] truncate">
                                {p.name}
                              </span>
                              <span className="text-[11px] text-[#78716C] whitespace-nowrap shrink-0">
                                {p.region1} {p.region2}
                              </span>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-[#2B2623] text-white text-[11px] font-extrabold shrink-0">
                              ×{p.visits.length}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Rating 4.5+ Best in Category */}
                  {bestList.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-extrabold text-[#78716C] flex items-center gap-1">
                        <Star size={12} className="text-[#D97706]" fill="#F59E0B" /> 별점 4.5+ 베스트
                      </p>
                      <div className="space-y-1.5">
                        {bestList.map((p) => (
                          <button
                            key={`best-${p.id}`}
                            type="button"
                            onClick={() => onOpenPlaceDetail(p)}
                            className="w-full text-left px-3 py-2 rounded-xl bg-white border border-[#EAE2D6] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1 flex items-center gap-1.5">
                              <span className="text-xs font-extrabold text-[#2B2623] truncate">
                                {p.name}
                              </span>
                              <span className="text-[11px] text-[#78716C] whitespace-nowrap shrink-0">
                                {p.region1} {p.region2}
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-[#D97706] shrink-0">
                              <Star size={12} fill="#F59E0B" />
                              {p.rating.toFixed(1)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
