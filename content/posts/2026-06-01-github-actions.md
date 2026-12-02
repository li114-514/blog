---
title: 用 GitHub Actions 自动发布博客
date: 2026-06-01
tags:
  - 教程
  - 折腾
draft: false
excerpt: 推送即上线：一条 workflow 把 Markdown 变成静态网页。
---

这个博客本身就是一个演示：内容全部是 Markdown 文件，推送到 GitHub 之后，一个 Actions workflow 会把它们构建成静态网页并发布到 GitHub Pages，全程不需要本地装任何东西。

## 流程大概是这样的

1. 在 `/admin/` 后台写文章，点「保存」；
2. Sveltia CMS 把 Markdown 提交到仓库；
3. GitHub Actions 检测到推送，运行 `node build.mjs`；
4. 生成的 `_site/` 被部署到 GitHub Pages；
5. 一分钟后，刷新首页就能看到新文章。

## 零依赖的构建

构建脚本刻意没有用任何 npm 包：Markdown 渲染和 frontmatter 解析都是自己写的（见仓库里的 `lib/md.mjs`）。好处是 Actions 里不需要 `npm install`，构建几秒钟就完成，也不怕依赖链出问题。

代价是渲染器只支持常用语法——但对写博客来说，足够了。不支持的语法还有兜底：**正文里可以直接写 HTML**，会原样输出。

## 草稿与发布

后台每篇文章都有一个「草稿」开关：

- 草稿开启：只存在于仓库里，不出现在任何页面和 RSS 中；
- 草稿关闭：正常发布。

想撤下文章？把它改回草稿，保存即可。
