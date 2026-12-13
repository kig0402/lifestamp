import React, { useId } from 'react';
import { CATEGORY_META, formatDotDate, getLatestVisitDate } from '../utils/placeUtils';
import { getThemeById } from '../utils/themes';

function CategoryGlyph({ category, color }) {
  if (category === '카페') {
    return (
      <g stroke={color} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M52 38h20v11a9 9 0 0 1-9 9h-2a9 9 0 0 1-9-9V38Z" />
        <path d="M72 41h4a4 4 0 0 1 0 8h-4" />
        <path d="M57 30c0 2.5 2 3 2 5M63 29c0 2.5 2 3 2 5M69 30c0 2.5 2 3 2 5" />
      </g>
    );
  }
  if (category === '사찰') {
    return (
      <g stroke={color} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M46 44c6-2 11-6 18-11 7 5 12 9 18 11" />
        <path d="M50 44h28M53 44v11M64 44v11M75 44v11M49 55h30" />
        <circle cx="64" cy="30" r="2.2" fill={color} />
      </g>
    );
  }
  if (category === '음식점') {
    return (
      <g stroke={color} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="56" cy="37" rx="4.5" ry="6.5" />
        <path d="M56 43.5V56" />
        <path d="M68 31v25M73 31v25" />
      </g>
    );
  }
  if (category === '관광지') {
    return (
      <g stroke={color} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M47 54l11-16 7 10 5-6 11 12H47Z" />
        <circle cx="72" cy="34" r="3.5" />
      </g>
    );
  }
  if (category === '문화') {
    return (
      <g stroke={color} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M47 35h34v6a3 3 0 0 0 0 6v6H47v-6a3 3 0 0 0 0-6v-6Z" />
        <line x1="57" y1="35" x2="57" y2="53" strokeDasharray="2.5 2.5" />
        <circle cx="69" cy="44" r="3.2" />
      </g>
    );
  }
  // 기타
  return (
    <g stroke={color} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M64 31l3.6 7.3 8 1.2-5.8 5.6 1.4 8-7.2-3.8-7.2 3.8 1.4-8-5.8-5.6 8-1.2L64 31Z" />
    </g>
  );
}

export default function StampSvg({
  place,
  size = 140,
  className = '',
  useRotation = true,
  themeId,
}) {
  const uid = useId().replace(/:/g, '');
  const filterId = `ink-rough-${uid}`;
  const category = place?.category || '기타';
  const activeThemeId =
    themeId ||
    (typeof document !== 'undefined'
      ? document.documentElement.getAttribute('data-theme')
      : 'paper') ||
    'paper';
  const theme = getThemeById(activeThemeId);
  const themeCat = theme.stampPalette[category] || theme.stampPalette['기타'];
  const fallbackMeta = CATEGORY_META[category] || CATEGORY_META['기타'];
  const meta = {
    color: themeCat?.color || fallbackMeta.color,
    lightBg: themeCat?.bg || fallbackMeta.lightBg,
  };
  const color = meta.color;
  const rotation = useRotation ? (place?.stampRotation ?? 0) : 0;

  const name = place?.name || '장소명';
  const shortName = name.length > 9 ? `${name.slice(0, 8)}…` : name;
  const regionLabel = [place?.region1, place?.region2].filter(Boolean).join(' · ') || '대한민국';
  const latestDate = formatDotDate(getLatestVisitDate(place)) || '2026.12.13';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      className={`select-none overflow-visible ${className}`}
      style={{ transform: `rotate(${rotation}deg)` }}
      aria-label={`${name} 스탬프`}
    >
      <defs>
        <filter id={filterId} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.06"
            numOctaves="2"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="1.4"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>

      <g filter={`url(#${filterId})`} opacity={theme.stampStrokeOpacity || 0.92}>
        {/* Background tint */}
        {category === '카페' && (
          <>
            <circle cx="64" cy="64" r="56" fill={meta.lightBg} fillOpacity="0.45" stroke={color} strokeWidth="3.2" />
            <circle cx="64" cy="64" r="49" fill="none" stroke={color} strokeWidth="1.4" strokeDasharray="4 2.5" />
          </>
        )}

        {category === '사찰' && (
          <>
            <polygon
              points="40,10 88,10 118,40 118,88 88,118 40,118 10,88 10,40"
              fill={meta.lightBg}
              fillOpacity="0.45"
              stroke={color}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <polygon
              points="43,17 85,17 111,43 111,85 85,111 43,111 17,85 17,43"
              fill="none"
              stroke={color}
              strokeWidth="1.3"
            />
          </>
        )}

        {category === '음식점' && (
          <>
            <rect
              x="10"
              y="18"
              width="108"
              height="92"
              rx="14"
              fill={meta.lightBg}
              fillOpacity="0.45"
              stroke={color}
              strokeWidth="3.2"
            />
            <rect
              x="16"
              y="24"
              width="96"
              height="80"
              rx="10"
              fill="none"
              stroke={color}
              strokeWidth="1.3"
              strokeDasharray="5 3"
            />
          </>
        )}

        {category === '관광지' && (
          <>
            <rect
              x="8"
              y="22"
              width="112"
              height="84"
              rx="40"
              fill={meta.lightBg}
              fillOpacity="0.45"
              stroke={color}
              strokeWidth="3.2"
            />
            <rect
              x="15"
              y="28"
              width="98"
              height="72"
              rx="34"
              fill="none"
              stroke={color}
              strokeWidth="1.4"
            />
          </>
        )}

        {category === '문화' && (
          <>
            <path
              d="M22,14 H106 L116,24 V104 L106,114 H22 L12,104 V24 Z"
              fill={meta.lightBg}
              fillOpacity="0.45"
              stroke={color}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path
              d="M26,20 H102 L110,28 V100 L102,108 H26 L18,100 V28 Z"
              fill="none"
              stroke={color}
              strokeWidth="1.3"
              strokeDasharray="4 2.5"
            />
          </>
        )}

        {category === '기타' && (
          <>
            <rect
              x="14"
              y="14"
              width="100"
              height="100"
              rx="24"
              fill={meta.lightBg}
              fillOpacity="0.45"
              stroke={color}
              strokeWidth="3"
            />
            <rect
              x="20"
              y="20"
              width="88"
              height="88"
              rx="19"
              fill="none"
              stroke={color}
              strokeWidth="1.3"
              strokeDasharray="3 3"
            />
          </>
        )}

        {/* Top Category Pill */}
        <text
          x="64"
          y="25"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="800"
          letterSpacing="1.4"
          fill={color}
        >
          {category}
        </text>

        {/* Category Icon */}
        <CategoryGlyph category={category} color={color} />

        {/* Place Name */}
        <text
          x="64"
          y="74"
          textAnchor="middle"
          fontSize={shortName.length > 6 ? '11.5' : '13'}
          fontWeight="800"
          fill={color}
        >
          {shortName}
        </text>

        {/* Region */}
        <text
          x="64"
          y="89"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="600"
          fill={color}
          opacity="0.88"
        >
          {regionLabel}
        </text>

        {/* Divider line */}
        <line x1="34" y1="95" x2="94" y2="95" stroke={color} strokeWidth="0.9" opacity="0.45" />

        {/* Date */}
        <text
          x="64"
          y="106"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="700"
          letterSpacing="0.6"
          fill={color}
        >
          {latestDate}
        </text>
      </g>
    </svg>
  );
}
