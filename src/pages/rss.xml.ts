import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { publishedPosts, postLink } from '../lib/posts';
import { link } from '../lib/paths';
import { site } from '../site';

export async function GET(context: APIContext) {
  return rss({
    title: site.name,
    description: site.description,
    site: new URL(link(), context.site),
    stylesheet: link('rss.xsl'),
    customData: '<language>zh-CN</language>',
    items: (await publishedPosts()).map(({ id, data }) => ({
      title: data.title,
      description: data.description,
      pubDate: data.pubDate,
      categories: data.tags,
      link: new URL(postLink(id), context.site).href,
    })),
  });
}
