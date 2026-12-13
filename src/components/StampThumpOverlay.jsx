import React, { useEffect } from 'react';
import StampSvg from './StampSvg';
import { CATEGORY_META } from '../utils/placeUtils';

export default function StampThumpOverlay({ stampEvent, onDone }) {
  useEffect(() => {
    if (!stampEvent) return;
    const timer = setTimeout(() => {
      onDone();
    }, 1550);
    return () => clearTimeout(timer);
  }, [stampEvent, onDone]);

  if (!stampEvent) return null;

  const { place, visitCount } = stampEvent;
  const meta = CATEGORY_META[place?.category] || CATEGORY_META['기타'];

  return (
    <div
      onClick={onDone}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/35 backdrop-blur-[2px] px-6"
      role="dialog"
      aria-modal="true"
    >
      <div className="animate-micro-shake relative flex flex-col items-center justify-center rounded-3xl bg-[#FAF8F5] border border-[#E5DDD1] px-10 py-9 shadow-2xl">
        {/* Ink ripple ring */}
        <div
          className="animate-ink-ripple pointer-events-none absolute w-44 h-44 rounded-full border-4"
          style={{ borderColor: meta.color }}
        />

        {/* Animated Stamp */}
        <div
          className="animate-stamp-thump relative z-10"
          style={{ '--stamp-rot': `${place?.stampRotation ?? -3}deg` }}
        >
          <StampSvg place={place} size={172} useRotation={false} />
        </div>

        <div className="mt-5 text-center">
          <span
            className="inline-block rounded-full px-3 py-1 text-xs font-bold"
            style={{ backgroundColor: meta.lightBg, color: meta.color }}
          >
            {visitCount > 1 ? `${visitCount}번째 방문 스탬프!` : '첫 방문 스탬프 완료!'}
          </span>
          <p className="mt-2 text-base font-bold text-[#2B2623]">{place?.name}</p>
          <p className="mt-0.5 text-xs text-[#78716C]">터치하면 바로 닫힙니다</p>
        </div>
      </div>
    </div>
  );
}
