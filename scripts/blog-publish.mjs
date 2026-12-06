import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { parse } from 'ultrahtml';
import { querySelectorAll } from 'ultrahtml/selector';
import { planImport } from './blog-import.mjs';

const root = process.cwd();
const git = (args, cwd = root) => command('git', args, cwd);
const gh = args => command('gh', args);
function command(name, args, cwd = root, live = false, env = process.env) {
  const result = execFileSync(name, args, {
    cwd, encoding: 'utf8', stdio: live ? 'inherit' : ['ignore', 'pipe', 'pipe'], env,
  });
  return result?.trim();
}

function checkTargets(plan, cwd = root) {
  const files = [plan.dest, ...plan.images.map(image => image.dest)];
  for (const file of files) {
    let dest = cwd;
    for (const part of file.split('/')) {
      dest = path.join(dest, part);
      if (lstatSync(dest, { throwIfNoEntry: false })?.isSymbolicLink()) throw Error(`目标路径包含符号链接：${dest}`);
    }
  }
  // Include staged, unstaged, untracked and ignored collisions, but only at our destinations.
  const dirty = git(['--no-optional-locks', 'status', '--porcelain', '--ignored', '--untracked-files=all', '--', ...files], cwd);
  if (dirty) throw Error('导入目标存在未提交的改动，请先处理：\n' + dirty);
  return files;
}

function verifyPage(tree, plan, url, base) {
  const dist = path.join(tree, 'dist');
  const page = path.join(dist, 'posts', plan.id, 'index.html');
  if (!existsSync(page)) throw Error('构建未生成预期文章页，请检查 slug 和 draft。');
  for (const img of querySelectorAll(parse(readFileSync(page, 'utf8')), 'img[src]')) {
    const src = img.attributes.src;
    if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(src)) continue;
    const pathname = decodeURIComponent(new URL(src, url).pathname);
    if (!pathname.startsWith(base) || !existsSync(path.join(dist, pathname.slice(base.length)))) {
      throw Error(`文章页面引用了未生成的图片：${src}`);
    }
  }
}

function buildCommit(plan, head, repo, files, branch, url, base) {
  const temp = mkdtempSync(path.join(os.tmpdir(), 'blog-publish-'));
  const tree = path.join(temp, 'checkout');
  try {
    git(['worktree', 'add', '--quiet', '--detach', tree, head]);
    // Validate route ownership against the committed tree as well as the user's checkout.
    if (planImport(tree, plan.source).text !== plan.text) throw Error('稿件或目标文章已改变，请重新运行。');
    checkTargets(plan, tree);
    symlinkSync(realpathSync('node_modules'), path.join(tree, 'node_modules'), 'dir');
    const article = path.join(tree, plan.dest);
    mkdirSync(path.dirname(article), { recursive: true });
    writeFileSync(article, plan.text);
    for (const image of plan.images) {
      const dest = path.join(tree, image.dest);
      mkdirSync(path.dirname(dest), { recursive: true });
      copyFileSync(image.source, dest);
    }
    const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', GITHUB_REPOSITORY: repo };
    for (const task of ['check', 'build']) command('npm', ['run', task], tree, true, env);
    verifyPage(tree, plan, url, base);
    git(['add', '--', ...files], tree);
    if (git(['diff', '--cached', '--name-only'], tree)) {
      git(['commit', '-m', 'Publish ' + plan.id, '-m', 'Blog-Publish: ' + plan.sourceKey], tree);
    }
    const commit = git(['rev-parse', 'HEAD'], tree);
    if (git(['branch', '--show-current']) !== branch || git(['rev-parse', 'HEAD']) !== head) throw Error('检查期间分支发生变化，请重新运行。');
    checkTargets(plan);
    if (head !== commit) git(['merge', '--ff-only', commit]);
    return commit;
  } finally {
    if (existsSync(path.join(tree, '.git'))) git(['worktree', 'remove', '--force', tree]);
    rmSync(temp, { recursive: true, force: true });
  }
}

async function watchDeployment(repo, branch, sha) {
  const flags = ['--repo', repo];
  let run;
  for (let i = 0; i < 24; i++) {
    const runs = JSON.parse(gh(['run', 'list', ...flags, '--workflow', 'deploy.yml', '--branch', branch,
      '--commit', sha, '--limit', '5', '--json', 'headSha,databaseId,url']));
    run = runs.find(item => item.headSha === sha);
    if (run) break;
    if (i === 0) console.log('等待 GitHub Actions 创建部署任务…');
    await wait(5000);
  }
  if (!run) throw Error('未找到此提交的工作流。请检查 Actions 是否启用，或在默认分支手动运行 deploy.yml 后重试。');
  const id = String(run.databaseId);
  console.log('部署进度：' + run.url);
  try {
    command('gh', ['run', 'watch', id, ...flags, '--interval', '8', '--exit-status'], root, true);
    const status = JSON.parse(gh(['run', 'view', id, ...flags, '--json', 'headSha,conclusion,jobs']));
    if (status.headSha !== sha || status.conclusion !== 'success' ||
        !status.jobs.some(job => job.name === 'deploy' && job.conclusion === 'success')) {
      throw Error('未确认此提交的 deploy 任务成功。');
    }
  } catch (error) {
    throw Error(`${error.message}\n查看原因：gh run view ${id} --repo ${repo} --log-failed\n若任务失败：gh run rerun ${id} --repo ${repo} --failed，然后重新运行发布命令。`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const [input, ...extra] = args.filter(arg => arg !== '--dry-run');
  if (!input || extra.length || input.startsWith('--')) throw Error('用法：npm run blog:publish -- [--dry-run] "/完整路径/文章.md"');
  if (realpathSync(git(['rev-parse', '--show-toplevel'])) !== realpathSync(root)) throw Error('请在博客项目根目录运行。');
  const plan = planImport(root, input);
  console.log(`文章：${plan.source} → ${plan.dest}`);
  for (const image of plan.images) console.log(`图片：${image.source} → ${image.dest}`);
  console.log('文章路径：/posts/' + plan.id + '/');
  const files = checkTargets(plan);
  if (args.includes('--dry-run')) return console.log('试运行结束，未写入文件或推送。');

  const origin = git(['remote', 'get-url', 'origin']);
  const githubRepo = /^(?:git@github\.com:|(?:https|ssh):\/\/(?:git@)?github\.com\/)([^/]+\/[^/]+?)\/?$/i.exec(origin)?.[1].replace(/\.git$/, '');
  const repoArgs = githubRepo ? [githubRepo] : [];
  const { nameWithOwner: repo, defaultBranchRef } = JSON.parse(gh(['repo', 'view', ...repoArgs, '--json', 'nameWithOwner,defaultBranchRef']));
  const branch = defaultBranchRef.name;
  if (git(['branch', '--show-current']) !== branch) throw Error('请在默认分支 ' + branch + ' 上发布。');
  const [owner, name] = repo.split('/');
  const host = owner.toLowerCase() + '.github.io';
  const base = name.toLowerCase() === host ? '/' : '/' + name + '/';
  const url = `https://${host}${base}posts/${encodeURIComponent(plan.id)}/`;
  const head = git(['rev-parse', 'HEAD']);
  const ref = 'refs/heads/' + branch;
  const remote = git(['ls-remote', '--exit-code', 'origin', ref]).split(/\s+/)[0];
  if (remote !== head) {
    // Only retry this source's own pending commits; never push unrelated local history.
    const marker = 'Blog-Publish: ' + plan.sourceKey;
    const ancestor = git(['rev-list', '--first-parent', head]).split('\n').includes(remote);
    const pending = ancestor ? git(['log', '--format=%P%n%B%x00', remote + '..' + head]).split('\0').filter(s => s.trim()) : [];
    if (!pending.length || !pending.every(message => {
      const [parents, ...lines] = message.trim().split('\n');
      return !parents.includes(' ') && lines.includes(marker);
    })) {
      throw Error('本地和远端不同步。请先处理未推送提交或拉取远端更新，再重新发布。');
    }
  }
  const sha = buildCommit(plan, head, repo, files, branch, url, base);
  if (sha !== remote) {
    try { command('git', ['push', 'origin', sha + ':' + ref], root, true); }
    catch (error) { throw Error(`${error.message}\n推送失败，本地导入提交已保留。检查网络、分支和仓库写权限后重新运行相同命令。`); }
  }
  console.log(`已推送：${sha}；待确认文章地址：${url}`);
  try { await watchDeployment(repo, branch, sha); }
  catch (error) { throw Error(error.message + '\n提交已在远端。恢复连接或处理工作流错误后，重新运行相同命令可继续确认部署。'); }
  console.log('已上线：' + url);
}

main().catch(error => {
  console.error('发布未完成：' + error.message);
  process.exitCode = 1;
});
