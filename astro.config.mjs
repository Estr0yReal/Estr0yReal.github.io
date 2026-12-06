import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

// Actions supplies the actual owner/repo, including when the site is forked.
const repository = process.env.GITHUB_REPOSITORY ?? 'Estr0yReal/Estr0yReal.github.io';
const [owner, name] = repository.split('/');
const host = owner.toLowerCase() + '.github.io';
const base = name.toLowerCase() === host ? '/' : '/' + name;

export default defineConfig({
  site: 'https://' + host,
  base,
  output: 'static',
  build: { inlineStylesheets: 'always' },
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  integrations: [sitemap()],
  markdown: {
    syntaxHighlight: false,
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex],
    }),
  },
});
