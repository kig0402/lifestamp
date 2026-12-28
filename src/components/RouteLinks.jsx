import React from 'react';

export const WALKLOG_BASE_URL = 'https://kig0402.github.io/walklog/';
export const DRIVELOG_BASE_URL = 'https://kig0402.github.io/drivelog/';

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

// YYYY-MM-DD 형식이면서 실제로 존재하는 날짜인지 확인한다 (예: 2026-02-30 거부)
export function isValidRouteDate(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_KEY_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function buildWalklogDateUrl(dateStr) {
  return `${WALKLOG_BASE_URL}?date=${encodeURIComponent(dateStr)}`;
}

export function buildDrivelogDateUrl(dateStr) {
  return `${DRIVELOG_BASE_URL}?date=${encodeURIComponent(dateStr)}`;
}

// 방문 날짜(YYYY-MM-DD) 기준으로 그날의 산책로그·드라이브로그 기록을 새 창에서 연다.
export default function RouteLinks({ dateStr, className = '' }) {
  if (!isValidRouteDate(dateStr)) return null;

  return (
    <div
      className={`grid grid-cols-2 gap-2 ${className}`}
      data-route-links-date={dateStr}
    >
      <a
        href={buildWalklogDateUrl(dateStr)}
        target="_blank"
        rel="noopener noreferrer"
        className="route-link-btn route-link-btn--walk"
        aria-label={`${dateStr} 그날 산책 보기`}
      >
        <span className="route-link-emoji" aria-hidden="true">
          🚶
        </span>
        <span className="route-link-label">그날 산책 보기</span>
      </a>
      <a
        href={buildDrivelogDateUrl(dateStr)}
        target="_blank"
        rel="noopener noreferrer"
        className="route-link-btn route-link-btn--drive"
        aria-label={`${dateStr} 그날 주행 보기`}
      >
        <span className="route-link-emoji" aria-hidden="true">
          🚗
        </span>
        <span className="route-link-label">그날 주행 보기</span>
      </a>
    </div>
  );
}
