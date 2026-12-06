# 页边

使用 Astro、TypeScript 和原生 CSS 的静态中文博客。站点名称和作者资料都可替换。

## 本地使用

安装 Node.js 22.22 或更新的 22.x 版本，在仓库根目录运行：

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。发布前运行 `npm run check` 和 `npm run build`，再用 `npm run preview` 查看 `dist/` 中的静态站点。

## 从外部 Markdown 一键发布

在博客项目根目录执行命令。首次使用时，安装项目指定的 Node.js、Git 和 GitHub CLI（`gh`），运行 `npm ci`，并用 `gh auth login` 登录有权读取本仓库 Actions 的账号。Git 需要配置提交者姓名和邮箱，并能向 `origin` 推送。本项目使用 SSH 时，要先配置好 GitHub SSH 密钥。

用 `git remote -v` 确认 `origin` 指向 `Estr0yReal/Estr0yReal.github.io`。切到默认分支 `main`，首次发布前运行 `git pull --ff-only`。Pages 发布源应为 **GitHub Actions**。

### 示例：旅行日记和海边照片

假设你在仓库之外保存了下面两个文件：

```text
/Users/me/写作/
├── 旅行日记.md
└── 照片/
    └── 海边.jpg
```

在 `旅行日记.md` 中写下：

```markdown
# 傍晚的海边

潮水退去后，沙滩上留下了一道弯弯的水线。

![退潮时的海边](./照片/海边.jpg)
```

**试运行。** 将下面的绝对路径替换为自己的稿件路径。试运行只读取文件，列出文章及每张本地配图的来源、导入位置和文章路径，不写入文件，也不连接远端。

```sh
npm run blog:publish -- --dry-run "/Users/me/写作/旅行日记.md"
```

**正式发布。** 去掉 `--dry-run`：

```sh
npm run blog:publish -- "/Users/me/写作/旅行日记.md"
```

这篇稿件会导入为 `src/content/posts/旅行日记.md`，页面地址为 <https://estr0yreal.github.io/posts/旅行日记/>（示例路径）。标题取自「傍晚的海边」，日期默认取首次导入当天。原稿的 YAML frontmatter 可指定 `title`、`description`、`pubDate`、`tags`，也支持 Hexo 的 `date`。没有一级标题时使用文件名，未填写摘要时使用首段文字。草稿请先在原稿中改为 `draft: false`。

命令根据**原稿所在目录**解析图片。Markdown 配图复制到该文章单独的图片目录，由 Astro 生成线上资源。支持行内图片和引用式图片，含空格的图片路径推荐写成 `![海边](<./我的照片/海 边.jpg>)`。原生 HTML 的 `<img src="…">` 本地图片放在 `public/post-images/` 下；网络图片保留原 URL。

**后续更新。** 在原位置编辑同一份 Markdown，或用新照片替换原照片，重新执行同一条正式发布命令。修改正文标题不会改变网址。默认网址取自文件名，也可在**首次发布前**设置单段 `slug`。导入副本只记录原稿路径的指纹；请保持原稿路径与 slug 稳定。同名但来自其他路径的稿件会报告冲突，可为新稿指定独立的 slug。

### 检查、重试与上线确认

- 命令在独立的临时 Git 工作树里执行 `npm run check`、`npm run build` 并核对生成页的本地图片。缺图、元数据错误或构建失败时，修正原稿后重试即可。检查针对将要推送的内容，仓库里其他未提交的修改不参与构建。
- 检查通过后只提交本次文章和引用的图片。其他文件的暂存状态会保留；如果导入目标本身已有手动修改，命令会停止。若本地有其他未推送的提交，请先单独处理，再运行发布命令。
- 出现「已推送」后，可打开终端打印的 Actions 链接查看进度。只有与提交 SHA 对应的工作流和 `deploy` 任务都成功，命令才显示「已上线」。
- 推送失败时，本地导入提交会保留。修复网络或权限后重新执行相同命令即可。等待中断也可以重新执行，内容相同时不会重复提交。部署失败时按终端给出的 `gh run view` 查看原因；若为临时故障，用 `gh run rerun` 重试，再执行发布命令确认结果。

## 直接在仓库中写文章

在 `src/content/posts/` 新建文件，例如 `morning-walk.md`：

```markdown
---
title: 清晨散步
description: 记下一次散步途中看见的细节。
pubDate: 2026-11-03
tags: [日常]
draft: false
---

从这里开始写正文。
```

文件路径决定固定链接，例如 `/posts/morning-walk/`。推荐小写英文和短横线，发布后保持文件名与所在目录不变。修改标题不会改变链接。日期使用 YYYY-MM-DD，同日文章按文件标识排序。

`tags: []` 表示无标签。`draft: true` 会让文章从列表、详情路由、RSS 和站点地图中隐藏。本地预览草稿时可暂时改为 false，再在提交前恢复。公开仓库中的 Markdown 源文件对访客可见。

## 插入图片

将图片放在文章旁的 `images/` 子目录，使用相对路径，如 `![窗边的一摞书](./images/books.jpg)`。本地图片交给 Astro 处理，能生成带尺寸的图片并适配项目仓库的基础路径。请填写能描述内容的替代文字。外部图片可用 HTML 指定真实的 width 与 height，以便预留空间。

## 修改资料

在 `src/site.ts` 修改站名、作者、首页标题、简介和关于页介绍。在 `social` 数组中加入形如 `{ label: 'GitHub', url: 'https://github.com/你的用户名' }` 的条目。样式入口为 `src/styles/global.css`：设计规范（颜色、字号、间距、圆角、动效）集中在 `src/styles/tokens.css`，长文排版在 `src/styles/prose.css`，组件样式写在各组件自己的 `<style>` 中。页面在 `src/pages/`。

## GitHub Pages 部署

本仓库发布到 <https://estr0yreal.github.io/>。部署工作流将站点生成在 `dist/`，只上传静态文件。应用无需数据库、令牌或服务器。

1. 将项目和 `package-lock.json`、`.github/workflows/deploy.yml` 一起提交到 GitHub 仓库的默认分支。
2. 在仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**，并确保仓库允许 Actions 运行。
3. 首次发布时推送一个提交，或在 **Actions → Deploy blog to GitHub Pages → Run workflow** 选择默认分支运行。工作流会依次安装锁定的依赖、检查类型、构建和部署。可在 deploy 任务查看发布地址。
4. 后续新增或修改文章后提交并推送到默认分支即可。若检查失败，可在工作流日志中查看具体文件并修正。

构建时读取 Actions 自动提供的 `GITHUB_REPOSITORY`。若仓库名等于 `<用户名>.github.io`，部署到根路径；普通仓库部署到 `/<仓库名>/`。本地未指定变量时采用本仓库的正式地址。复制到其他仓库时可修改 `astro.config.mjs` 的本地默认值，或这样模拟项目路径：

```sh
GITHUB_REPOSITORY=octocat/notes npm run build
GITHUB_REPOSITORY=octocat/notes npm run preview
```

打开预览地址下的 `/notes/`。站内页面使用统一的基础路径，Markdown 配图使用相对路径。发布后的订阅位于站点根目录下的 `rss.xml`，站点地图入口为 `sitemap-index.xml`。

首页的「GitHub 贡献」在构建时读取 `src/site.ts` 中 `githubUser` 的公开 GitHub 日历，生成最近 365 天的静态方格。除推送外，发布工作流每天北京时间 08:23 定时触发更新。成功读取并验证连续 365 天的数据后，构建会更新本地缓存 `.cache/github-contributions/calendar.json`。Pages 工作流会恢复最近的快照，并在数据更新后保存。请求失败时，只使用同一账号在 30 天内成功获取且校验通过的快照，标注「缓存数据」和最后一个贡献日。无有效缓存时显示暂不可用，始终保留 GitHub 主页链接。
