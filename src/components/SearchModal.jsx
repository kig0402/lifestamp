import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Search, MapPin, Star, Calendar, CheckCircle2 } from 'lucide-react';
import {
  CATEGORY_META,
  formatDotDate,
  getLatestVisitDate,
  getLatestVisitMemo,
  sortPlaces,
} from '../utils/placeUtils';

export default function SearchModal({
  isOpen,
  onClose,
  places,
  onSelectPlace,
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  const matchedPlaces = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = sortPlaces(places, 'latest');
    if (!q) return sorted;

    return sorted.filter((p) => {
      const inName = (p.name || '').toLowerCase().includes(q);
      const inAddr = (p.address || '').toLowerCase().includes(q);
      const inCat = (p.category || '').toLowerCase().includes(q);
      const inTags = (p.tags || []).some((t) => t.toLowerCase().includes(q));
      const inMemos = (p.visits || []).some((v) =>
        (v.memo || '').toLowerCase().includes(q)
      );
      return inName || inAddr || inCat || inTags || inMemos;
    });
  }, [places, query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FAF8F5] border border-[#E5DDD1] shadow-2xl h-[85vh] flex flex-col pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Search Bar */}
        <div className="p-4 border-b border-[#EAE2D6] flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#78716C]"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="다녀온 상호명, 지역, 태그, 메모 검색..."
              className="w-full pl-10 pr-8 py-2.5 rounded-xl bg-white border border-[#E5DDD1] text-sm focus:outline-none focus:border-[#7C4A2D]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#A8A29E]"
                aria-label="검색어 지우기"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2.5 rounded-xl bg-[#EFE9E0] text-[#57504B] shrink-0"
            aria-label="닫기"
          >
            <X size={18} />
          </button>
        </div>

        {/* Summary */}
        <div className="px-4 py-2 bg-[#F3EFE8]/70 border-b border-[#EAE2D6] flex items-center justify-between text-xs">
          <span className="font-bold text-[#78716C]">
            {query.trim() ? `"${query.trim()}" 검색 결과` : '내가 다녀온 전체 장소'}
          </span>
          <span className="font-extrabold text-[#7C4A2D]">
            총 {matchedPlaces.length}곳
          </span>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {matchedPlaces.length === 0 ? (
            <div className="paper-card rounded-2xl p-8 text-center space-y-1.5">
              <p className="text-sm font-bold text-[#2B2623]">
                다녀온 기록 중 일치하는 곳이 없어요
              </p>
              <p className="text-xs text-[#78716C]">
                새 장소를 등록하려면 하단 [스탬프 찍기] 탭에서 검색해 보세요.
              </p>
            </div>
          ) : (
            matchedPlaces.map((place) => {
              const meta = CATEGORY_META[place.category] || CATEGORY_META['기타'];
              const visitCount = place.visits?.length || 0;
              const latestDate = getLatestVisitDate(place);
              const latestMemo = getLatestVisitMemo(place);

              return (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => onSelectPlace(place)}
                  className="w-full text-left paper-card rounded-2xl p-3.5 space-y-1.5 active:scale-[0.99] transition-transform"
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
                      </div>
                      <p className="mt-1 text-[11px] text-[#78716C] flex items-center gap-1">
                        <MapPin size={11} className="shrink-0" />
                        {place.region1} {place.region2} · {place.address}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E7EFEA] text-[#3B5249] text-[10px] font-extrabold">
                        <CheckCircle2 size={11} />
                        다녀온 곳 · {visitCount}회
                      </span>
                      <div className="flex items-center gap-2 text-[11px]">
                        {place.rating > 0 && (
                          <span className="inline-flex items-center gap-0.5 font-extrabold text-[#D97706]">
                            <Star size={11} fill="#F59E0B" />
                            {place.rating.toFixed(1)}
                          </span>
                        )}
                        <span className="text-[#78716C] flex items-center gap-0.5">
                          <Calendar size={10} />
                          {formatDotDate(latestDate)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {latestMemo && (
                    <p className="text-xs text-[#57504B] line-clamp-1">
                      “{latestMemo}”
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
