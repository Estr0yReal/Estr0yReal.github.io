import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { ELEMENT_NODE, TEXT_NODE, parse } from 'ultrahtml';
import { querySelectorAll } from 'ultrahtml/selector';

type Day = { date: string; level: string; count: number };
type Snapshot = { version: 1; user: string; fetchedAt: string; days: Day[] };

const directory = '.cache/github-contributions';
const file = join(directory, 'calendar.json');
const dayMs = 86_400_000;
const maxAge = 30 * dayMs;

function valid(snapshot: unknown, user: string): snapshot is Snapshot {
  if (!snapshot || typeof snapshot !== 'object') return false;
  const { version, user: owner, fetchedAt, days } = snapshot as Partial<Snapshot>;
  if (version !== 1 || owner !== user || typeof fetchedAt !== 'string' ||
      !Array.isArray(days) || days.length !== 365) return false;

  const fetched = Date.parse(fetchedAt);
  const age = Date.now() - fetched;
  if (!Number.isFinite(fetched) || age < 0 || age > maxAge) return false;

  let previous: number | undefined;
  for (const day of days) {
    if (!day || typeof day.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day.date) ||
        typeof day.level !== 'string' || !/^[0-4]$/.test(day.level) ||
        !Number.isSafeInteger(day.count) || day.count < 0 ||
        (day.count === 0) !== (day.level === '0')) return false;
    const time = Date.parse(day.date);
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== day.date ||
        (previous !== undefined && time !== previous + dayMs)) return false;
    previous = time;
  }
  // GitHub's calendar day can differ from UTC across time zones.
  return previous !== undefined && Math.abs(Math.floor(fetched / dayMs) * dayMs - previous) <= dayMs;
}

async function fetchSnapshot(user: string) {
  const response = await fetch(`https://github.com/users/${encodeURIComponent(user)}/contributions`, {
    headers: { 'Accept-Language': 'en' },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const html = parse(await response.text());
  const labels = new Map<string, string>();
  for (const tip of querySelectorAll(html, 'tool-tip[for]')) {
    if (tip.type === ELEMENT_NODE) {
      const text = tip.children.find(child => child.type === TEXT_NODE);
      if (text) labels.set(tip.attributes.for, text.value.trim());
    }
  }

  const days = querySelectorAll(html, 'td[data-date]').map(cell => {
    if (cell.type !== ELEMENT_NODE) throw new Error('Missing day cell');
    const { id, 'data-date': date, 'data-level': level } = cell.attributes;
    const match = /^(No|[\d,]+) contributions?\b/i.exec(labels.get(id) ?? '');
    if (!match || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[0-4]$/.test(level)) {
      throw new Error('Unrecognized GitHub calendar entry');
    }
    return { date, level, count: match[1] === 'No' ? 0 : Number(match[1].replaceAll(',', '')) };
  });
  const snapshot = { version: 1, user, fetchedAt: new Date().toISOString(),
    days: days.sort((a, b) => a.date.localeCompare(b.date)).slice(-365) };
  if (!valid(snapshot, user)) throw new Error('Invalid or out-of-date GitHub calendar');
  return snapshot;
}

async function save(snapshot: Snapshot) {
  await mkdir(directory, { recursive: true });
  const temporary = join(directory, randomUUID() + '.tmp');
  try {
    await writeFile(temporary, JSON.stringify(snapshot));
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function publicContributions(user: string) {
  try {
    const snapshot = await fetchSnapshot(user);
    try {
      await save(snapshot);
    } catch (error) {
      console.warn('Could not save GitHub contribution cache:', error);
    }
    return { days: snapshot.days, cached: false };
  } catch (error) {
    console.warn('GitHub contribution request failed:', error);
  }

  try {
    const snapshot: unknown = JSON.parse(await readFile(file, 'utf8'));
    if (valid(snapshot, user)) return { days: snapshot.days, cached: true };
  } catch {
    // A missing or unreadable snapshot leaves the calendar unavailable.
  }
  return { days: [], cached: false };
}
