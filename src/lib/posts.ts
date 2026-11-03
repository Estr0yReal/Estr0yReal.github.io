import { getCollection } from 'astro:content';
import { link } from './paths';

export async function publishedPosts() {
  const posts = await getCollection('posts', post => !post.data.draft);
  return posts.sort((a,b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf() || a.id.localeCompare(b.id));
}
export const postLink = (id: string) => link('posts/' + id + '/');
export const isoDate = (date: Date) => date.toISOString().slice(0,10);
