---
title: 音乐嵌入示例（草稿）
date: 2026-12-03
excerpt: 演示如何在文章里嵌入音乐。
tags:
  - 示例
draft: true
---

这是一篇演示如何在文章里嵌入音乐的**草稿**，不会出现在网站上。想看到效果，可以在后台把它改成「发布」，或者自己新建一篇文章照下面的方式写。

## 用法

把音频文件放进 `assets/media/` 目录，然后在正文里写一行 HTML：

```html
<audio controls preload="none" src="/assets/media/demo.wav"></audio>
```

效果如下（这是自动生成的一段测试旋律）：

<audio controls preload="none" src="/assets/media/demo.wav"></audio>

## 说明

- 支持 mp3 / m4a / wav / ogg 等浏览器能播放的格式；
- 单个文件建议控制在 20MB 以内（GitHub 拒绝超过 100MB 的文件）；
- 上传方式见 README 的「在文章里嵌入音乐」一节；
- 换文件：把 `src` 换成你上传后的文件路径即可。
