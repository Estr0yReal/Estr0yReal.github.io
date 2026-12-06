import { isoDate } from './posts';

/** `full` → 2026-10-24, `short` → 10-24 (dates are stored as UTC midnight). */
export function formatDate(date: Date, style: 'full' | 'short' = 'full') {
  const iso = isoDate(date);
  return style === 'short' ? iso.slice(5) : iso;
}

/** Rough reading time: ~400 CJK characters or ~200 Latin words per minute. */
export function readingMinutes(body = '') {
  const text = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ');
  const cjk = text.match(/[\u3400-\u9fff\uf900-\ufaff]/g)?.length ?? 0;
  const words = text.replace(/[\u3400-\u9fff\uf900-\ufaff]/g, ' ').match(/[A-Za-z0-9]+/g)?.length ?? 0;
  return Math.max(1, Math.round(cjk / 400 + words / 200));
}
