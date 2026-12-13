import React, { useMemo } from 'react';
import { Award, MapPin, Star, Stamp, Heart } from 'lucide-react';
import { CATEGORIES, CATEGORY_META } from '../utils/placeUtils';

export default function TabStats({ places, onOpenPlaceDetail }) {
  const currentYear = String(new Date().getFullYear());

  const stats = useMemo(() => {
    let totalVisits = 0;
    let thisYearVisits = 0;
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

      (p.visits || []).forEach((v) => {
        if (v.date?.startsWith(currentYear)) {
          thisYearVisits += 1;
        }
      });
    });

    const topRegion1 = Object.entries(region1Counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    const topRegion2 = Object.entries(region2Counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    const mostVisited = [...places]
      .filter((p) => (p.visits?.length || 0) > 1)
      .sort((a, b) => (b.visits?.length || 0) - (a.visits?.length || 0))
      .slice(0, 5);

    const bestRated = [...places]
      .filter((p) => (p.rating || 0) >= 4.5)
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 5);

    return {
      uniquePlaces: places.length,
      totalVisits,
      thisYearVisits,
      catCounts,
      topRegion1,
      topRegion2,
      mostVisited,
      bestRated,
    };
  }, [places, currentYear]);

  return (
    <div className="px-4 pt-2 pb-8 space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="paper-card rounded-2xl p-3.5 text-center">
          <p className="text-[11px] font-bold text-[#78716C]">누적 스탬프</p>
          <p className="mt-1 text-2xl font-extrabold text-[#7C4A2D] tabular-nums">
            {stats.totalVisits}
          </p>
          <p className="text-[10px] text-[#78716C]">총 방문</p>
        </div>

        <div className="paper-card rounded-2xl p-3.5 text-center">
          <p className="text-[11px] font-bold text-[#78716C]">다녀온 곳</p>
          <p className="mt-1 text-2xl font-extrabold text-[#2B4C7E] tabular-nums">
            {stats.uniquePlaces}
          </p>
          <p className="text-[10px] text-[#78716C]">고유 장소</p>
        </div>

        <div className="paper-card rounded-2xl p-3.5 text-center">
          <p className="text-[11px] font-bold text-[#78716C]">{currentYear}년</p>
          <p className="mt-1 text-2xl font-extrabold text-[#3B5249] tabular-nums">
            {stats.thisYearVisits}
          </p>
          <p className="text-[10px] text-[#78716C]">올해 방문</p>
        </div>
      </div>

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

      {/* Family Favorites: Revisit TOP & Best Rated */}
      <section className="paper-card rounded-3xl p-4 space-y-4">
        <div className="flex items-center gap-2">
          <Heart size={16} className="text-[#A63A3A]" />
          <h3 className="text-sm font-extrabold text-[#2B2623]">
            우리 가족 최애 장소
          </h3>
        </div>

        {/* Revisit TOP */}
        <div className="space-y-2">
          <p className="text-xs font-extrabold text-[#78716C] flex items-center gap-1">
            <Award size={13} className="text-[#7C4A2D]" /> 또 찾아간 단골 스팟 (재방문 TOP)
          </p>
          {stats.mostVisited.length === 0 ? (
            <p className="text-xs text-[#A8A29E]">재방문한 장소가 아직 없어요.</p>
          ) : (
            <div className="space-y-1.5">
              {stats.mostVisited.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenPlaceDetail(p)}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] flex items-center justify-between"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-[#2B2623]">
                      {p.name}
                    </span>
                    <span className="ml-1.5 text-[11px] text-[#78716C]">
                      {p.region1} {p.region2}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#2B2623] text-white text-[11px] font-extrabold shrink-0">
                    ×{p.visits.length}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Rating 4.5+ Best */}
        <div className="space-y-2 pt-2 border-t border-[#F2ECE3]">
          <p className="text-xs font-extrabold text-[#78716C] flex items-center gap-1">
            <Star size={13} className="text-[#D97706]" fill="#F59E0B" /> 별점 4.5+ 베스트 장소
          </p>
          {stats.bestRated.length === 0 ? (
            <p className="text-xs text-[#A8A29E]">별점 4.5 이상 장소가 아직 없어요.</p>
          ) : (
            <div className="space-y-1.5">
              {stats.bestRated.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenPlaceDetail(p)}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] flex items-center justify-between"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-[#2B2623]">
                      {p.name}
                    </span>
                    <span className="ml-1.5 text-[11px] text-[#78716C]">
                      {p.category} · {p.region1}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-[#D97706] shrink-0">
                    <Star size={12} fill="#F59E0B" />
                    {p.rating.toFixed(1)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
