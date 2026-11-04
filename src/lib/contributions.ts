import { ELEMENT_NODE, TEXT_NODE, parse } from 'ultrahtml';
import { querySelectorAll } from 'ultrahtml/selector';

export async function publicContributions(user: string) {
  try {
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
    if (days.length < 365) throw new Error('Incomplete GitHub calendar');
    return days.sort((a, b) => a.date.localeCompare(b.date)).slice(-365);
  } catch (error) {
    console.warn('GitHub contribution calendar unavailable:', error);
    return [];
  }
}
