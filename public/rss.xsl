<?xml version="1.0" encoding="utf-8"?>
<xsl:stylesheet version="3.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/">
    <html lang="zh-CN">
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width,initial-scale=1"/>
        <title><xsl:value-of select="/rss/channel/title"/> · RSS 订阅</title>
        <style>
          :root {
            --bg: #ffffff;
            --surface: #fafafa;
            --surface-2: #f4f4f5;
            --border: rgb(24 24 27 / .09);
            --border-strong: rgb(24 24 27 / .18);
            --text: #18181b;
            --text-2: #52525b;
            --text-3: #71717a;
            --accent: #3b5bdb;
            --accent-soft: rgb(59 91 219 / .08);
            --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;
            --mono: ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace;
          }
          @media (prefers-color-scheme: dark) {
            :root {
              --bg: #0f0f11;
              --surface: #161619;
              --surface-2: #1f1f24;
              --border: rgb(255 255 255 / .09);
              --border-strong: rgb(255 255 255 / .18);
              --text: #ededf0;
              --text-2: #a1a1aa;
              --text-3: #7c7c85;
              --accent: #6b8afd;
              --accent-soft: rgb(107 138 253 / .14);
            }
          }
          *, *::before, *::after { box-sizing: border-box; }
          body {
            margin: 0;
            background: var(--bg);
            color: var(--text);
            font: 400 16px/1.7 var(--sans);
            -webkit-font-smoothing: antialiased;
          }
          .wrap {
            width: min(44rem, 100% - 2.5rem);
            margin: 0 auto;
            padding: 3.5rem 0 5rem;
          }
          .banner {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 1rem;
            padding: 1rem 1.25rem;
            margin-bottom: 2.5rem;
            border: 1px solid var(--border);
            border-radius: 12px;
            background: var(--surface);
            font-size: .875rem;
            color: var(--text-2);
          }
          .banner strong { color: var(--text); font-weight: 600; }
          .back {
            color: var(--accent);
            text-decoration: none;
            font-size: .875rem;
            white-space: nowrap;
          }
          .back:hover { text-decoration: underline; }
          header {
            padding-bottom: 1.75rem;
            margin-bottom: 1.75rem;
            border-bottom: 1px solid var(--border);
          }
          .eyebrow {
            display: inline-block;
            padding: 2px 8px;
            margin-bottom: .75rem;
            border-radius: 4px;
            background: var(--accent-soft);
            color: var(--accent);
            font: 500 .75rem/1.4 var(--mono);
            letter-spacing: .04em;
          }
          h1 {
            margin: 0;
            font-size: 1.875rem;
            font-weight: 600;
            letter-spacing: -.02em;
            line-height: 1.3;
          }
          .desc {
            margin: .5rem 0 0;
            color: var(--text-2);
          }
          .items {
            display: grid;
            gap: .25rem;
            margin: 0;
            padding: 0;
            list-style: none;
          }
          .item {
            padding: 1.125rem .75rem;
            margin-inline: -.75rem;
            border-radius: 10px;
            border-bottom: 1px solid var(--border);
            transition: background-color 150ms ease;
          }
          .item:last-child { border-bottom: 0; }
          .item:hover { background: var(--surface); }
          .item-top {
            display: flex;
            align-items: baseline;
            justify-content: space-between;
            gap: 1rem;
          }
          .item-title {
            color: var(--text);
            font-size: 1.0625rem;
            font-weight: 600;
            text-decoration: none;
          }
          .item-title:hover { color: var(--accent); }
          .item-date {
            flex: none;
            color: var(--text-3);
            font: 400 .75rem/1.4 var(--mono);
            font-variant-numeric: tabular-nums;
          }
          .item-desc {
            margin: .4rem 0 0;
            color: var(--text-2);
            font-size: .875rem;
          }
          .tags {
            display: flex;
            flex-wrap: wrap;
            gap: .5rem;
            margin-top: .625rem;
          }
          .tag {
            padding: 1px .6rem;
            border: 1px solid var(--border);
            border-radius: 999px;
            background: var(--surface-2);
            color: var(--text-2);
            font-size: .75rem;
          }
          @media (max-width: 600px) {
            .item-top { flex-direction: column; gap: .25rem; }
          }
        </style>
      </head>
      <body>
        <div class="wrap">
          <div class="banner">
            <span>这是一个 <strong>RSS 2.0 订阅源</strong>。复制浏览器地址栏链接并添加到你的 RSS 阅读器即可订阅。</span>
            <a class="back" href="{/rss/channel/link}">← 返回博客首页</a>
          </div>
          <header>
            <span class="eyebrow">RSS FEED</span>
            <h1><xsl:value-of select="/rss/channel/title"/></h1>
            <p class="desc"><xsl:value-of select="/rss/channel/description"/></p>
          </header>
          <ul class="items">
            <xsl:for-each select="/rss/channel/item">
              <li class="item">
                <div class="item-top">
                  <a class="item-title" href="{link}">
                    <xsl:value-of select="title"/>
                  </a>
                  <span class="item-date">
                    <xsl:value-of select="substring(pubDate, 1, 16)"/>
                  </span>
                </div>
                <p class="item-desc">
                  <xsl:value-of select="description"/>
                </p>
                <xsl:if test="category">
                  <div class="tags">
                    <xsl:for-each select="category">
                      <span class="tag">#<xsl:value-of select="."/></span>
                    </xsl:for-each>
                  </div>
                </xsl:if>
              </li>
            </xsl:for-each>
          </ul>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
