import React from 'react';
import { Star } from 'lucide-react';

export default function StarRating({ value = 0, onChange, readonly = false, size = 36 }) {
  const numVal = Number(value) || 0;

  const handleStarClick = (starIndex, isLeftHalf) => {
    if (readonly || !onChange) return;
    const next = isLeftHalf ? starIndex - 0.5 : starIndex;
    onChange(next === numVal ? 0 : next);
  };

  return (
    <div className={`inline-flex items-center ${readonly ? 'gap-1' : 'gap-2'}`}>
      {[1, 2, 3, 4, 5].map((starIndex) => {
        const full = numVal >= starIndex;
        const half = !full && numVal >= starIndex - 0.5;

        return (
          <div
            key={starIndex}
            className={`relative inline-flex items-center justify-center ${
              readonly ? '' : 'cursor-pointer active:scale-90 transition-transform'
            }`}
            style={{ width: size, height: size }}
          >
            {/* Empty star */}
            <Star
              size={size}
              className="text-[#DED6C9]"
              fill="#F3EFE8"
              strokeWidth={1.8}
            />

            {/* Filled or Half star */}
            {(full || half) && (
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: full ? '100%' : '50%' }}
              >
                <Star
                  size={size}
                  className="text-[#D97706]"
                  fill="#F59E0B"
                  strokeWidth={1.8}
                />
              </div>
            )}

            {/* Touch targets for 0.5 increments */}
            {!readonly && (
              <>
                <button
                  type="button"
                  aria-label={`${starIndex - 0.5}점`}
                  onClick={() => handleStarClick(starIndex, true)}
                  className="absolute inset-y-0 left-0 w-1/2 z-10"
                />
                <button
                  type="button"
                  aria-label={`${starIndex}점`}
                  onClick={() => handleStarClick(starIndex, false)}
                  className="absolute inset-y-0 right-0 w-1/2 z-10"
                />
              </>
            )}
          </div>
        );
      })}
      <span className="ml-1.5 text-sm font-bold text-[#78716C] tabular-nums">
        {numVal > 0 ? numVal.toFixed(1) : '미입력'}
      </span>
    </div>
  );
}
