import React, { useEffect, useState } from 'react';
import { X, MapPin, Calendar, ChevronDown, ChevronUp, Plus, Stamp } from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_META,
  PRESET_TAGS,
  mapKakaoCategory,
  parseRegion,
  todayISO,
} from '../utils/placeUtils';
import StarRating from './StarRating';

export default function StampBottomSheet({
  isOpen,
  kakaoPlace,
  existingPlace,
  fixedDate,
  availableTags = PRESET_TAGS,
  onRegisterTag,
  onClose,
  onConfirm,
}) {
  const [category, setCategory] = useState('카페');
  const [visitDate, setVisitDate] = useState(todayISO());
  const [showOptional, setShowOptional] = useState(false);
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState([]);
  const [customTag, setCustomTag] = useState('');
  const [memo, setMemo] = useState('');
  const [customName, setCustomName] = useState('');
  const [customAddress, setCustomAddress] = useState('');

  useEffect(() => {
    if (!isOpen || !kakaoPlace) return;

    setCustomName(kakaoPlace.place_name || kakaoPlace.name || '');
    setCustomAddress(
      kakaoPlace.road_address_name ||
        kakaoPlace.address_name ||
        kakaoPlace.address ||
        ''
    );

    if (existingPlace) {
      setCategory(existingPlace.category || '기타');
      setRating(existingPlace.rating || 0);
      setTags(Array.isArray(existingPlace.tags) ? existingPlace.tags : []);
    } else {
      const mapped = mapKakaoCategory(
        kakaoPlace.category_group_code,
        kakaoPlace.category_name
      );
      setCategory(mapped);
      setRating(0);
      setTags([]);
    }

    setVisitDate(fixedDate || todayISO());
    setMemo('');
    setCustomTag('');
    setShowOptional(false);
  }, [isOpen, kakaoPlace, existingPlace, fixedDate]);

  if (!isOpen || !kakaoPlace) return null;

  const isCustomPlace = Boolean(kakaoPlace._isCustom);
  const address = isCustomPlace
    ? customAddress
    : kakaoPlace.road_address_name || kakaoPlace.address_name || kakaoPlace.address || '';
  const { region1, region2 } = parseRegion(
    isCustomPlace ? customAddress : kakaoPlace.address_name || address
  );
  const nextVisitNumber = (existingPlace?.visits?.length || 0) + 1;
  const meta = CATEGORY_META[category] || CATEGORY_META['기타'];

  const toggleTag = (tag) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomTag = () => {
    const clean = customTag.trim().replace(/^#/, '');
    if (!clean) return;
    if (!tags.includes(clean)) {
      setTags((prev) => [...prev, clean]);
    }
    if (onRegisterTag) {
      onRegisterTag(clean);
    }
    setCustomTag('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const finalPlace = isCustomPlace
      ? {
          ...kakaoPlace,
          place_name: customName.trim() || kakaoPlace.place_name,
          address_name: customAddress.trim() || '직접 입력',
          road_address_name: customAddress.trim(),
        }
      : kakaoPlace;
    onConfirm({
      kakaoPlace: finalPlace,
      category,
      visitDate,
      rating,
      tags,
      memo: memo.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 backdrop-blur-[1px]">
      <div
        className="w-full max-w-lg rounded-t-3xl bg-[#FAF8F5] border-t border-[#E5DDD1] shadow-2xl max-h-[90vh] overflow-y-auto pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1.5 rounded-full bg-[#D6CEC2]" />
        </div>

        <form onSubmit={handleSubmit} className="px-5 pb-6 pt-2 space-y-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {existingPlace && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold mb-1.5"
                  style={{ backgroundColor: meta.lightBg, color: meta.color }}
                >
                  <Stamp size={12} />
                  {nextVisitNumber}번째 방문 스탬프 찍기
                </span>
              )}
              <h3 className="text-xl font-extrabold text-[#2B2623] truncate">
                {isCustomPlace
                  ? customName || '새 장소 직접 등록'
                  : kakaoPlace.place_name || kakaoPlace.name}
              </h3>
              <div className="mt-1 flex items-center gap-1.5 flex-wrap text-xs text-[#78716C]">
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#57504B]">
                  <MapPin size={13} />
                  {region1} {region2}
                </span>
                <span>·</span>
                <span className="truncate">{address || '주소 입력 가능'}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-[#EFE9E0] text-[#57504B] active:scale-95"
              aria-label="닫기"
            >
              <X size={20} />
            </button>
          </div>

          {isCustomPlace && (
            <div className="space-y-2 p-3 rounded-2xl bg-white border border-[#EAE2D6]">
              <div>
                <label className="block text-[11px] font-bold text-[#78716C] mb-1">
                  상호명
                </label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="예: 샤브온당 울산대점"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-xs font-bold"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#78716C] mb-1">
                  지역/주소 (예: 울산 남구 무거동)
                </label>
                <input
                  type="text"
                  value={customAddress}
                  onChange={(e) => setCustomAddress(e.target.value)}
                  placeholder="시/도 시/군/구 순으로 입력하면 지역이 자동 분류됩니다"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-xs"
                />
              </div>
            </div>
          )}

          {/* Category Selector */}
          <div>
            <label className="block text-xs font-bold text-[#78716C] mb-2">
              카테고리
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                const cMeta = CATEGORY_META[cat];
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition-all active:scale-95 ${
                      active ? 'shadow-sm' : 'bg-white border-[#E8E0D5] text-[#78716C]'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: cMeta.lightBg,
                            borderColor: cMeta.color,
                            color: cMeta.color,
                          }
                        : undefined
                    }
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visit Date */}
          <div>
            <label className="block text-xs font-bold text-[#78716C] mb-1.5">
              방문 날짜 {fixedDate ? '(선택한 날짜로 고정됨)' : ''}
            </label>
            <div className="relative flex items-center">
              <Calendar
                size={18}
                className="absolute left-3.5 text-[#78716C] pointer-events-none"
              />
              <input
                type="date"
                value={visitDate}
                max="2099-12-31"
                onChange={(e) => setVisitDate(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-[#E5DDD1] text-sm font-semibold text-[#2B2623] focus:outline-none focus:border-[#7C4A2D]"
                required
              />
            </div>
          </div>

          {/* 2nd Step: Optional Details */}
          <div className="rounded-2xl bg-white border border-[#EAE2D6] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowOptional((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3.5 text-left active:bg-[#FAF8F5]"
            >
              <div>
                <span className="text-sm font-bold text-[#2B2623]">
                  별점 · 태그 · 한 줄 메모
                </span>
                <span className="ml-2 text-xs font-medium text-[#78716C]">
                  (선택 입력 · 나중에 수정 가능)
                </span>
              </div>
              {showOptional ? (
                <ChevronUp size={18} className="text-[#78716C]" />
              ) : (
                <ChevronDown size={18} className="text-[#78716C]" />
              )}
            </button>

            {showOptional && (
              <div className="px-4 pb-4 pt-1 space-y-4 border-t border-[#F2ECE3]">
                {/* Rating */}
                <div>
                  <label className="block text-xs font-bold text-[#78716C] mb-2">
                    별점 (0.5 단위)
                  </label>
                  <StarRating value={rating} onChange={setRating} size={28} />
                </div>

                {/* Tags */}
                <div>
                  <label className="block text-xs font-bold text-[#78716C] mb-2">
                    실용 태그
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {availableTags.map((tag) => {
                      const active = tags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                            active
                              ? 'bg-[#7C4A2D] text-white border-[#7C4A2D]'
                              : 'bg-[#FAF8F5] text-[#57504B] border-[#E5DDD1]'
                          }`}
                        >
                          #{tag}
                        </button>
                      );
                    })}
                    {tags
                      .filter((t) => !availableTags.includes(t))
                      .map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#7C4A2D] text-white border border-[#7C4A2D]"
                        >
                          #{tag} ×
                        </button>
                      ))}
                  </div>
                  <div className="mt-2 flex gap-1.5">
                    <input
                      type="text"
                      value={customTag}
                      onChange={(e) => setCustomTag(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomTag();
                        }
                      }}
                      placeholder="태그 직접 입력 (예: 애견동반)"
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-xs focus:outline-none focus:border-[#7C4A2D]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTag}
                      className="px-3 py-2 rounded-xl bg-[#EFE9E0] text-[#2B2623] text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Plus size={14} /> 추가
                    </button>
                  </div>
                </div>

                {/* Memo */}
                <div>
                  <label className="block text-xs font-bold text-[#78716C] mb-1.5">
                    한 줄 메모
                  </label>
                  <textarea
                    rows={2}
                    value={memo}
                    onChange={(e) => setMemo(e.target.value)}
                    placeholder="가족과 함께한 소감이나 기억해둘 점을 가볍게 적어보세요"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-sm focus:outline-none focus:border-[#7C4A2D] resize-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Primary CTA */}
          <button
            type="submit"
            className="w-full min-h-[54px] rounded-2xl text-white font-extrabold text-base shadow-lg active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
            style={{ backgroundColor: meta.color }}
          >
            <Stamp size={20} />
            {existingPlace ? `${nextVisitNumber}번째 방문 스탬프 찍기` : '스탬프 찍기'}
          </button>
        </form>
      </div>
    </div>
  );
}
