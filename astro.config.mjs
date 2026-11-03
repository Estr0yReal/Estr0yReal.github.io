import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Actions supplies the actual owner/repo, including when the site is forked.
const repository = process.env.GITHUB_REPOSITORY ?? 'Estr0yReal/Estr0yReal.github.io';
const [owner, name] = repository.split('/');
const host = owner.toLowerCase() + '.github.io';
const base = name.toLowerCase() === host ? '/' : '/' + name;

export default defineConfig({
  site: 'https://' + host,
  base,
  output: 'static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  integrations: [sitemap()],
  markdown: { shikiConfig: { theme: 'github-light' } },
});
