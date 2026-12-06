import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { slug as githubSlug } from 'github-slugger';
import { parse as parseHtml } from 'ultrahtml';
import { querySelectorAll } from 'ultrahtml/selector';
import { markdownToMdast } from 'satteri';
import { parse, stringify } from 'yaml';

const posts = 'src/content/posts';
const hash = value => createHash('sha256').update(value).digest('hex');

function readPost(file) {
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replaceAll('\r\n', '\n');
  if (!/^---[ \t]*\n/.test(text)) return { meta: {}, body: text };
  const header = /^---[ \t]*\n([\s\S]*?)^---[ \t]*(?:\n|$)/m.exec(text);
  if (!header) throw Error(`frontmatter 缺少结束标记：${file}`);
  const meta = parse(header[1]) ?? {};
  if (typeof meta !== 'object' || Array.isArray(meta)) throw Error(`frontmatter 应为键值映射：${file}`);
  return { meta, body: text.slice(header[0].length) };
}

function* descendants(node) {
  yield node;
  for (const child of node.children ?? []) yield* descendants(child);
}

function textOf(node) {
  return [...descendants(node)].map(child => child.value ?? child.alt ?? '').join('').trim();
}

// CommonMark requires <...> around a destination containing literal spaces.
// Accept the common unquoted local-file spelling only where the parser saw plain text.
function normalizeImageSpaces(body, tree) {
  const pattern = /(?<!\\)!\[([^\]\n]*)\]\(([^()<>\n]*?[ \t]+[^()<>\n]*?\.(?:png|jpe?g|svg|gif|webp|avif|bmp|tiff?))([ \t]+(?:"[^"\n]*"|'[^'\n]*'))?\)/gi;
  const texts = [...descendants(tree)].filter(node => node.type === 'text');
  for (const node of texts.reverse()) {
    const { start, end } = node.position;
    const raw = body.slice(start.offset, end.offset);
    const fixed = raw.replace(pattern, (match, alt, url, hint = '') =>
      /^(?:[a-z][\w+.-]*:|\/\/)/i.test(url) ? match : `![${alt}](<${url}>${hint})`);
    if (fixed !== raw) body = body.slice(0, start.offset) + fixed + body.slice(end.offset);
  }
  return body;
}

// Rewrite only parsed image nodes. Code examples and remote links retain their source text.
function importImages(body, nodes, source, id) {
  const definitions = new Map();
  for (const node of nodes) {
    if (node.type === 'definition' && !definitions.has(node.identifier)) definitions.set(node.identifier, node);
  }
  const images = new Map();
  const edits = [];
  function importImage(url, html = false) {
    if (/^(?:[a-z][\w+.-]*:|\/\/|#)/i.test(url)) return null;
    const sourcePath = path.resolve(path.dirname(source), decodeURIComponent(url));
    if (!existsSync(sourcePath) || !statSync(sourcePath).isFile()) {
      throw Error(`${source} 缺图：${url}\n查找位置：${sourcePath}`);
    }
    const ext = path.extname(sourcePath).toLowerCase();
    if (!['.png', '.jpg', '.jpeg', '.svg', '.gif', '.webp', '.avif', '.bmp', '.tif', '.tiff'].includes(ext)) {
      throw Error(`不支持的图片文件：${url}`);
    }
    const name = hash(path.relative(path.dirname(source), sourcePath)).slice(0, 20) + ext;
    const relative = html ? `post-images/${id}/${name}` : `images/${id}/${name}`;
    const dest = html ? 'public/' + relative : posts + '/' + relative;
    images.set(dest, { source: sourcePath, dest });
    // Raw HTML bypasses Astro's image pipeline; its URL is relative to /posts/<id>/.
    return (html ? '../../' : './') + relative;
  }

  for (const node of nodes) {
    if (node.type === 'html') {
      for (const image of querySelectorAll(parseHtml(node.value), 'img')) {
        const { start, end } = image.loc[0];
        const tag = node.value.slice(start, end);
        // Tokenize attributes so src-like text inside alt or title is never changed.
        const updated = tag.replace(/([^\s/<>=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g,
          (original, attr, dq, sq, bare) => {
            if (attr.toLowerCase() !== 'src') return original;
            const url = importImage(dq ?? sq ?? bare, true);
            return url ? `src="${url}"` : original;
          });
        if (updated !== tag) edits.push({ start: node.position.start.offset + start, end: node.position.start.offset + end, text: updated });
      }
      continue;
    }
    if (!['image', 'imageReference'].includes(node.type)) continue;
    const origin = node.type === 'image' ? node : definitions.get(node.identifier);
    if (!origin) throw Error(`图片引用没有定义：${node.identifier}`);
    const relative = importImage(origin.url);
    if (!relative) continue;
    const { title } = origin;
    const alt = (node.alt ?? '').replace(/[\\[\]]/g, '\\$&');
    const hint = title ? ' "' + title.replace(/[\\"]/g, '\\$&') + '"' : '';
    edits.push({ start: node.position.start.offset, end: node.position.end.offset, text: `![${alt}](${relative}${hint})` });
  }
  for (const edit of edits.reverse()) body = body.slice(0, edit.start) + edit.text + body.slice(edit.end);
  return { body, images: [...images.values()] };
}

export function planImport(root, input) {
  const source = realpathSync(input);
  if (!/\.md$/i.test(source)) throw Error('请指定一个 .md 文件。');
  const { meta, body } = readPost(source);
  const baseName = path.basename(source, path.extname(source));
  const sourceKey = hash(source.normalize('NFC'));
  const filenameId = githubSlug(baseName.normalize('NFC')) || 'post-' + hash(baseName).slice(0, 12);
  const id = meta.slug ?? filenameId;
  if (typeof id !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{M}\p{N}_-]*$/u.test(id)) {
    throw Error('请在源文件 frontmatter 中指定仅含文字、数字、短横线或下划线的单段 slug。');
  }
  const dest = `${posts}/${id}.md`;
  let previous;
  for (const file of globSync('**/*.md', { cwd: path.join(root, posts) })) {
    const existing = readPost(path.join(root, posts, file)).meta;
    const route = existing.slug ?? file.slice(0, -3).split('/').map(part => githubSlug(part)).join('/').replace(/\/index$/, '');
    if (existing.publishSource === sourceKey && (route !== id || file !== id + '.md')) {
      throw Error(`此源文件已发布到 /posts/${route}/，请保持原 slug：${route}`);
    }
    if (route.normalize('NFC').toLowerCase() !== id.normalize('NFC').toLowerCase() && file !== id + '.md') continue;
    if (existing.publishSource !== sourceKey || file !== id + '.md') {
      throw Error(`目标路径与已有文章冲突：${file}。请为新文章指定其他 slug，或使用原作者稿件路径更新。`);
    }
    previous = existing;
  }
  if (meta.draft === true) throw Error('文章仍为草稿，请将 draft 改为 false 后发布。');
  const tree = markdownToMdast(body);
  const normalized = normalizeImageSpaces(body, tree);
  const nodes = [...descendants(normalized === body ? tree : markdownToMdast(normalized))];
  const heading = nodes.find(n => n.type === 'heading' && n.depth === 1);
  const paragraph = nodes.find(n => n.type === 'paragraph' && textOf(n));
  const title = meta.title ?? ((heading && textOf(heading)) || baseName);
  const frontmatter = {
    ...meta, title,
    description: meta.description ?? (paragraph && Array.from(textOf(paragraph)).slice(0, 120).join('')) ?? title,
    pubDate: meta.pubDate ?? meta.date ?? previous?.pubDate ?? new Date().toLocaleDateString('sv-SE'),
    tags: typeof meta.tags === 'string' ? [meta.tags] : (meta.tags ?? []),
    draft: meta.draft ?? false, slug: id, publishSource: sourceKey,
  };
  const imported = importImages(normalized, nodes, source, id);
  return {
    source, dest, id, sourceKey, images: imported.images,
    text: '---\n' + stringify(frontmatter) + '---\n' + imported.body,
  };
}
