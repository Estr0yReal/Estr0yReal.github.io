import { createHash } from 'node:crypto';
import type { CollectionEntry } from 'astro:content';
import { link } from './paths';

export function normalizeTags(tags: (string | null)[] | null | undefined) {
  return [...new Set((tags ?? []).map(tag => (tag ?? '').trim().normalize('NFC')).filter(Boolean))];
}

// A fixed-length URL segment avoids reserved characters, slug collisions and path-length limits.
export const tagId = (tag: string) => createHash('sha256').update(tag).digest('hex');
export const tagLink = (tag: string) => link('tags/' + tagId(tag) + '/');

export function groupPostsByTag(posts: CollectionEntry<'posts'>[]) {
  const groups = new Map<string, CollectionEntry<'posts'>[]>();
  for (const post of posts) {
    for (const tag of post.data.tags) {
      const entries = groups.get(tag) ?? [];
      entries.push(post);
      groups.set(tag, entries);
    }
  }
  return new Map([...groups].sort(([a], [b]) => a.localeCompare(b, 'zh-CN')));
}
