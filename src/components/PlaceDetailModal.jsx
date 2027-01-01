import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  ExternalLink,
  Trash2,
  Plus,
  MapPin,
  Check,
  Calendar,
  Pencil,
} from 'lucide-react';
import StampSvg from './StampSvg';
import StarRating from './StarRating';
import RouteLinks, { isValidRouteDate } from './RouteLinks';
import {
  CATEGORIES,
  CATEGORY_META,
  PRESET_TAGS,
  createVisitId,
  formatKoreanDate,
  parseRegion,
  todayISO,
} from '../utils/placeUtils';

export default function PlaceDetailModal({
  place,
  availableTags = PRESET_TAGS,
  onRegisterTag,
  onClose,
  onUpdatePlace,
  onDeletePlace,
}) {
  const [category, setCategory] = useState('기타');
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState([]);
  const [customTag, setCustomTag] = useState('');
  const [visits, setVisits] = useState([]);
  const [newVisitDate, setNewVisitDate] = useState(todayISO());
  const [newVisitMemo, setNewVisitMemo] = useState('');
  const [editingVisitId, setEditingVisitId] = useState(null);
  const [editingVisitDate, setEditingVisitDate] = useState('');
  const [editingVisitMemo, setEditingVisitMemo] = useState('');
  const [confirmDeleteVisitId, setConfirmDeleteVisitId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingPlaceInfo, setEditingPlaceInfo] = useState(false);
  const [editName, setEditName] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [routeLinkDate, setRouteLinkDate] = useState('');

  useEffect(() => {
    if (!place) return;
    setCategory(place.category || '기타');
    setRating(place.rating || 0);
    setTags(Array.isArray(place.tags) ? place.tags : []);
    const sortedVisits = [...(place.visits || [])].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    setVisits(sortedVisits);
    setRouteLinkDate(sortedVisits[0]?.date || '');
    setNewVisitDate(todayISO());
    setNewVisitMemo('');
    setEditingVisitId(null);
    setConfirmDeleteVisitId(null);
    setConfirmDelete(false);
    setEditingPlaceInfo(false);
    setEditName(place.name || '');
    setEditAddress(place.address || '');
  }, [place]);

  const sheetRef = useRef(null);
  const bodyRef = useRef(null);
  const backdropRef = useRef(null);
  const dragRef = useRef(null);
  const dismissingRef = useRef(false);
  const closeTimerRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // 아래로 쓸어내려 닫기 (pull-to-dismiss)
  // Android WebView는 pointer 이벤트만으로는 스크롤에 가로채이므로
  // touchstart / touchmove({ passive: false }) / touchend / touchcancel 기반으로 처리한다.
  useEffect(() => {
    const sheet = sheetRef.current;
    const body = bodyRef.current;
    const backdrop = backdropRef.current;
    if (!place || !sheet || !body) return undefined;

    dismissingRef.current = false;
    dragRef.current = null;

    const applyDrag = (dy, sheetH) => {
      sheet.style.transform = `translate3d(0, ${dy}px, 0)`;
      if (backdrop) {
        const h = sheetH || sheet.offsetHeight || 1;
        const ratio = Math.min(1, dy / (h * 0.55));
        backdrop.style.opacity = String(Math.max(0, 1 - ratio * 0.9));
      }
    };

    const onTouchStart = (e) => {
      if (dismissingRef.current || e.touches.length !== 1) return;
      const target = e.target instanceof Element ? e.target : null;
      if (!target || !sheet.contains(target)) return;
      const inHeader = Boolean(target.closest('[data-sheet-drag="always"]'));
      let mode = null;
      if (inHeader) mode = 'header';
      else if (body.contains(target)) mode = 'body';
      if (!mode) return;
      const t = e.touches[0];
      const now = performance.now();
      dragRef.current = {
        id: t.identifier,
        startX: t.clientX,
        startY: t.clientY,
        mode,
        active: false,
        aborted: false,
        dy: 0,
        sheetH: 0,
        lastY: t.clientY,
        lastT: now,
        samples: [{ y: t.clientY, t: now }],
      };
    };

    const onTouchMove = (e) => {
      const d = dragRef.current;
      if (!d || d.aborted) return;
      if (e.touches.length > 1) {
        d.aborted = true;
        return;
      }
      let touch = null;
      for (let i = 0; i < e.touches.length; i += 1) {
        if (e.touches[i].identifier === d.id) {
          touch = e.touches[i];
          break;
        }
      }
      if (!touch) touch = e.touches[0];
      if (!touch) return;

      const dyRaw = touch.clientY - d.startY;
      const dxRaw = touch.clientX - d.startX;

      if (!d.active) {
        // 손가락 미세 떨림은 터치 클릭으로 통과시킨다
        if (Math.abs(dyRaw) < 5 && Math.abs(dxRaw) < 5) return;
        // 아래 방향이면서 세로 우세(|dy| > |dx| * 1.15)일 때만 시트를 끈다
        if (dyRaw <= 0 || Math.abs(dyRaw) <= Math.abs(dxRaw) * 1.15) {
          d.aborted = true;
          return;
        }
        // 본문은 최상단(scrollTop <= 0)일 때만 끌어내린다. 스크롤 중이면 내부 스크롤에 맡긴다
        if (d.mode === 'body' && body.scrollTop > 0) {
          d.aborted = true;
          return;
        }
        d.active = true;
        d.sheetH = sheet.offsetHeight || window.innerHeight || 600;
        sheet.style.transition = 'none';
        if (backdrop) backdrop.style.transition = 'none';
      }

      if (e.cancelable) e.preventDefault();

      const now = performance.now();
      d.lastY = touch.clientY;
      d.lastT = now;
      d.dy = Math.max(0, dyRaw);
      d.samples.push({ y: touch.clientY, t: now });
      while (d.samples.length > 1 && now - d.samples[0].t > 120) {
        d.samples.shift();
      }
      applyDrag(d.dy, d.sheetH);
    };

    const releaseVelocity = (d, now) => {
      if (now - d.lastT > 100) return 0;
      const first = d.samples[0];
      const dt = d.lastT - first.t;
      if (dt <= 0) return 0;
      return (d.lastY - first.y) / dt;
    };

    const finishDrag = (e, cancelled) => {
      const d = dragRef.current;
      if (!d) return;
      if (e && e.changedTouches && e.changedTouches.length) {
        let ours = false;
        for (let i = 0; i < e.changedTouches.length; i += 1) {
          if (e.changedTouches[i].identifier === d.id) {
            ours = true;
            break;
          }
        }
        if (!ours) return;
      }
      dragRef.current = null;
      if (!d.active) return;

      const now = performance.now();
      const vy = cancelled ? 0 : releaseVelocity(d, now);
      const h = d.sheetH || sheet.offsetHeight || window.innerHeight || 600;
      const threshold = Math.min(90, h * 0.2);
      const shouldDismiss = !cancelled && (d.dy >= threshold || vy >= 0.45);

      if (shouldDismiss) {
        dismissingRef.current = true;
        const outY = Math.max(h + 32, d.dy + 80);
        let closed = false;
        let onEnd = null;
        const closeNow = () => {
          if (closed) return;
          closed = true;
          if (onEnd) sheet.removeEventListener('transitionend', onEnd);
          if (closeTimerRef.current) {
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
          }
          const cb = onCloseRef.current;
          if (cb) cb();
        };
        onEnd = (ev) => {
          if (ev.target !== sheet || ev.propertyName !== 'transform') return;
          closeNow();
        };
        sheet.style.transition = 'transform 240ms cubic-bezier(0.32, 0, 0.67, 0)';
        sheet.style.transform = `translate3d(0, ${outY}px, 0)`;
        if (backdrop) {
          backdrop.style.transition = 'opacity 220ms ease-out';
          backdrop.style.opacity = '0';
        }
        sheet.addEventListener('transitionend', onEnd);
        closeTimerRef.current = setTimeout(closeNow, 300);
      } else {
        // 임계 미만이면 스프링처럼 제자리로 복귀
        sheet.style.transition = 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)';
        sheet.style.transform = 'translate3d(0, 0, 0)';
        if (backdrop) {
          backdrop.style.transition = 'opacity 320ms cubic-bezier(0.22, 1, 0.36, 1)';
          backdrop.style.opacity = '1';
        }
      }
    };

    const onTouchEnd = (e) => finishDrag(e, false);
    const onTouchCancel = (e) => finishDrag(e, true);

    sheet.addEventListener('touchstart', onTouchStart, { passive: true });
    sheet.addEventListener('touchmove', onTouchMove, { passive: false });
    sheet.addEventListener('touchend', onTouchEnd, { passive: true });
    sheet.addEventListener('touchcancel', onTouchCancel, { passive: true });

    return () => {
      sheet.removeEventListener('touchstart', onTouchStart);
      sheet.removeEventListener('touchmove', onTouchMove);
      sheet.removeEventListener('touchend', onTouchEnd);
      sheet.removeEventListener('touchcancel', onTouchCancel);
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      dragRef.current = null;
      dismissingRef.current = false;
    };
  }, [place?.id]);

  if (!place) return null;

  const meta = CATEGORY_META[category] || CATEGORY_META['기타'];

  // 방문 날짜(YYYY-MM-DD) 기준 딥링크: 기본은 최근 방문일, 다른 방문 날짜도 고를 수 있다
  const visitDateOptions = Array.from(
    new Set(visits.map((v) => v.date).filter((d) => isValidRouteDate(d)))
  ).sort((a, b) => b.localeCompare(a));
  const activeRouteDate = visitDateOptions.includes(routeLinkDate)
    ? routeLinkDate
    : visitDateOptions[0] || '';

  const persistUpdate = (patch) => {
    onUpdatePlace({
      ...place,
      category,
      rating,
      tags,
      visits,
      ...patch,
    });
  };

  const handleCategoryChange = (nextCat) => {
    setCategory(nextCat);
    persistUpdate({ category: nextCat });
  };

  const handleRatingChange = (nextRating) => {
    setRating(nextRating);
    persistUpdate({ rating: nextRating });
  };

  const toggleTag = (tag) => {
    const next = tags.includes(tag)
      ? tags.filter((t) => t !== tag)
      : [...tags, tag];
    setTags(next);
    persistUpdate({ tags: next });
  };

  const handleAddCustomTag = () => {
    const clean = customTag.trim().replace(/^#/, '');
    if (!clean) return;
    if (!tags.includes(clean)) {
      const next = [...tags, clean];
      setTags(next);
      persistUpdate({ tags: next });
    }
    if (onRegisterTag) {
      onRegisterTag(clean);
    }
    setCustomTag('');
  };

  const handleAddVisit = (e) => {
    e.preventDefault();
    if (!newVisitDate) return;
    const nextVisits = [
      {
        id: createVisitId(),
        date: newVisitDate,
        memo: newVisitMemo.trim(),
      },
      ...visits,
    ].sort((a, b) => b.date.localeCompare(a.date));
    setVisits(nextVisits);
    setNewVisitMemo('');
    persistUpdate({ visits: nextVisits });
  };

  const handleDeleteVisit = (visitId) => {
    const nextVisits = visits.filter((v) => v.id !== visitId);
    setVisits(nextVisits);
    persistUpdate({ visits: nextVisits });
  };

  const saveVisitEdit = (visitId) => {
    const nextVisits = visits
      .map((v) =>
        v.id === visitId
          ? {
              ...v,
              date: editingVisitDate || v.date,
              memo: editingVisitMemo.trim(),
            }
          : v
      )
      .sort((a, b) => b.date.localeCompare(a.date));
    setVisits(nextVisits);
    setEditingVisitId(null);
    persistUpdate({ visits: nextVisits });
  };

  const handleSavePlaceInfo = (e) => {
    e.preventDefault();
    const cleanName = editName.trim();
    if (!cleanName) return;
    const cleanAddress = editAddress.trim();
    const { region1, region2 } = parseRegion(cleanAddress);
    setEditingPlaceInfo(false);
    persistUpdate({
      name: cleanName,
      address: cleanAddress,
      region1,
      region2,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        ref={backdropRef}
        data-testid="place-detail-backdrop"
        aria-hidden="true"
        className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
      />
      <div
        ref={sheetRef}
        data-testid="place-detail-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`${place.name} 스탬프 상세`}
        className="relative w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FAF8F5] border border-[#E5DDD1] shadow-2xl max-h-[92vh] flex flex-col overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Bottom-sheet drag handle (항상 아래로 끌어 닫기 가능) */}
        <div
          data-sheet-drag="always"
          data-testid="place-detail-handle"
          className="touch-none shrink-0 flex justify-center pt-2.5 pb-1.5"
        >
          <div className="w-10 h-1.5 rounded-full bg-[#D6CEC2]" />
        </div>

        {/* Top bar (항상 아래로 끌어 닫기 가능, 내부 버튼 터치는 그대로 통과) */}
        <div
          data-sheet-drag="always"
          data-testid="place-detail-header"
          className="touch-none shrink-0 flex items-center justify-between px-5 py-3 bg-[#FAF8F5]/95 backdrop-blur border-b border-[#EAE2D6]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-bold shrink-0"
              style={{ backgroundColor: meta.lightBg, color: meta.color }}
            >
              {category}
            </span>
            <h3 className="text-base font-extrabold text-[#2B2623] truncate">
              {place.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-[#EFE9E0] text-[#57504B]"
            aria-label="닫기"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable body: scrollTop <= 0일 때만 아래로 끌어 닫기 */}
        <div
          ref={bodyRef}
          data-testid="place-detail-body"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
        >
          <div className="p-5 space-y-5">
          {/* Stamp & Address Card */}
          <div className="paper-card rounded-2xl p-4 flex items-center gap-3.5">
            <div className="shrink-0">
              <StampSvg
                place={{ ...place, category, visits }}
                size={96}
              />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              {editingPlaceInfo ? (
                <form onSubmit={handleSavePlaceInfo} className="space-y-2">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="상호명"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF8F5] border border-[#7C4A2D] text-xs font-bold"
                    required
                  />
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    placeholder="주소 (예: 울산 남구 무거동)"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF8F5] border border-[#E5DDD1] text-xs"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPlaceInfo(false);
                        setEditName(place.name || '');
                        setEditAddress(place.address || '');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#EFE9E0] text-[11px] font-bold text-[#57504B]"
                    >
                      취소
                    </button>
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-lg bg-[#3B5249] text-white text-[11px] font-bold"
                    >
                      저장
                    </button>
                  </div>
                </form>
              ) : (
                <div>
                  <div className="flex items-start justify-between gap-1.5 min-w-0">
                    <p
                      className="text-base font-extrabold text-[#2B2623] leading-snug min-w-0 flex-1 break-words"
                      style={{ overflowWrap: 'anywhere' }}
                    >
                      {place.name}
                    </p>
                    <button
                      type="button"
                      onClick={() => setEditingPlaceInfo(true)}
                      className="p-1.5 rounded-lg bg-[#FAF8F5] border border-[#E5DDD1] text-[#57504B] shrink-0"
                      aria-label="상호명 및 주소 수정"
                      title="상호명 · 주소 수정"
                    >
                      <Pencil size={13} />
                    </button>
                  </div>
                  <p
                    className="mt-1 text-xs text-[#78716C] flex items-start gap-1 min-w-0 break-words"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    <MapPin size={13} className="shrink-0 mt-0.5" />
                    <span className="min-w-0 flex-1">{place.address || '주소 미입력'}</span>
                  </p>
                </div>
              )}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-[#F3EFE8] text-[#57504B]">
                  총 {visits.length}회 방문
                </span>
                {place.placeUrl && (
                  <a
                    href={place.placeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FEE500] text-[#191919] text-xs font-extrabold shadow-sm active:scale-95 whitespace-nowrap"
                  >
                    카카오맵에서 보기
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* 그날의 산책 · 주행 기록 (방문 날짜 기준 딥링크) */}
          {activeRouteDate && (
            <div className="paper-card rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-[#2B2623] flex items-center gap-1.5 min-w-0">
                  <span aria-hidden="true">🗓️</span>
                  <span className="truncate">그날의 산책 · 주행</span>
                </h4>
                <span className="text-[11px] font-bold text-[#78716C] tabular-nums px-2 py-1 rounded-lg bg-[#F3EFE8] shrink-0">
                  {activeRouteDate}
                </span>
              </div>
              {visitDateOptions.length > 1 && (
                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="방문 날짜 선택"
                >
                  {visitDateOptions.map((dateOpt) => {
                    const active = dateOpt === activeRouteDate;
                    return (
                      <button
                        key={dateOpt}
                        type="button"
                        onClick={() => setRouteLinkDate(dateOpt)}
                        aria-pressed={active}
                        className={`min-h-[36px] px-2.5 rounded-xl text-[11px] font-extrabold tabular-nums border ${
                          active
                            ? 'bg-[#7C4A2D] text-white border-[#7C4A2D]'
                            : 'bg-[#FAF8F5] text-[#57504B] border-[#E5DDD1]'
                        }`}
                      >
                        {dateOpt}
                      </button>
                    );
                  })}
                </div>
              )}
              <RouteLinks dateStr={activeRouteDate} />
              <p className="text-[11px] text-[#78716C] leading-relaxed">
                방문한 날의 산책로그와 드라이브로그 기록을 새 창에서 엽니다.
              </p>
            </div>
          )}

          {/* Category Edit */}
          <div>
            <label className="block text-xs font-bold text-[#78716C] mb-1.5">
              카테고리 변경
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                const cMeta = CATEGORY_META[cat];
                const handleSavePlaceInfo = (e) => {
    e.preventDefault();
    const cleanName = editName.trim();
    if (!cleanName) return;
    const cleanAddress = editAddress.trim();
    const { region1, region2 } = parseRegion(cleanAddress);
    setEditingPlaceInfo(false);
    persistUpdate({
      name: cleanName,
      address: cleanAddress,
      region1,
      region2,
    });
  };

  return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategoryChange(cat)}
                    className={`py-2 rounded-xl text-xs font-bold border ${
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

          {/* Rating & Tags */}
          <div className="paper-card rounded-2xl p-4 space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#78716C] mb-2">
                우리 가족 별점
              </label>
              <StarRating value={rating} onChange={handleRatingChange} size={38} />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#78716C] mb-2">
                태그
              </label>
              <div className="flex flex-wrap gap-1.5">
                {availableTags.map((tag) => {
                  const active = tags.includes(tag);
                  const handleSavePlaceInfo = (e) => {
    e.preventDefault();
    const cleanName = editName.trim();
    if (!cleanName) return;
    const cleanAddress = editAddress.trim();
    const { region1, region2 } = parseRegion(cleanAddress);
    setEditingPlaceInfo(false);
    persistUpdate({
      name: cleanName,
      address: cleanAddress,
      region1,
      region2,
    });
  };

  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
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
                      className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#7C4A2D] text-white border border-[#7C4A2D]"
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
                  placeholder="태그 추가..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5DDD1] text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddCustomTag}
                  className="px-3 py-2 rounded-xl bg-[#EFE9E0] text-xs font-bold whitespace-nowrap shrink-0"
                >
                  추가
                </button>
              </div>
            </div>
          </div>

          {/* Visit History */}
          <div className="paper-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-[#2B2623]">
                방문 이력 ({visits.length}회)
              </h4>
            </div>

            {/* Quick Add Visit */}
            <form onSubmit={handleAddVisit} className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-2">
              <div className="flex gap-2">
                <div className="relative flex-1 min-w-0">
                  <Calendar
                    size={14}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#78716C] pointer-events-none"
                  />
                  <input
                    type="date"
                    value={newVisitDate}
                    onChange={(e) => setNewVisitDate(e.target.value)}
                    className="w-full pl-8 pr-2 py-2 rounded-lg bg-white border border-[#E5DDD1] text-xs font-semibold"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-[#2B2623] text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus size={14} /> 방문 추가
                </button>
              </div>
              <input
                type="text"
                value={newVisitMemo}
                onChange={(e) => setNewVisitMemo(e.target.value)}
                placeholder="새 방문 메모 (선택)"
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#E5DDD1] text-xs"
              />
            </form>

            {/* Visit Items */}
            <div className="space-y-2">
              {visits.map((v, idx) => (
                <div
                  key={v.id}
                  className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#2B2623] min-w-0 truncate">
                      {visits.length - idx}회차 · {formatKoreanDate(v.date)}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {editingVisitId === v.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditingVisitId(null)}
                            className="p-1.5 rounded-lg bg-[#EFE9E0] text-[#57504B] shrink-0"
                            aria-label="수정 취소"
                          >
                            <X size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => saveVisitEdit(v.id)}
                            className="p-1.5 rounded-lg bg-[#3B5249] text-white shrink-0"
                            aria-label="방문 이력 저장"
                          >
                            <Check size={13} />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVisitId(v.id);
                            setEditingVisitDate(v.date || todayISO());
                            setEditingVisitMemo(v.memo || '');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#E5DDD1] text-[11px] font-semibold text-[#57504B] whitespace-nowrap shrink-0"
                        >
                          수정
                        </button>
                      )}
                      {visits.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`${formatKoreanDate(v.date)} 방문 기록을 삭제하시겠습니까?`)) {
                              handleDeleteVisit(v.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-[#A63A3A] hover:bg-[#F8E8E8]"
                          aria-label="방문 기록 삭제"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  {editingVisitId === v.id ? (
                    <div className="mt-2 space-y-2">
                      <input
                        type="date"
                        value={editingVisitDate}
                        onChange={(e) => setEditingVisitDate(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#7C4A2D] text-xs font-semibold"
                      />
                      <textarea
                        rows={2}
                        value={editingVisitMemo}
                        onChange={(e) => setEditingVisitMemo(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#7C4A2D] text-xs"
                        placeholder="방문 메모를 입력하세요"
                      />
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-[#57504B] leading-relaxed">
                      {v.memo ? v.memo : <span className="text-[#A8A29E]">메모 없음</span>}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Delete Place */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    `"${place.name}" 장소 스탬프와 모든 방문 이력(${visits.length}회)을 삭제하시겠습니까?`
                  )
                ) {
                  onDeletePlace(place.id);
                }
              }}
              className="w-full py-3 rounded-xl border border-[#E4BFBF] text-[#A63A3A] text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Trash2 size={14} />이 장소 스탬프 삭제하기
            </button>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
