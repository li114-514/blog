/* ============================================================
 * 零依赖构建脚本：content/**​ → _site
 * 用法：node build.mjs
 * ============================================================ */

import {
  readFileSync, writeFileSync, readdirSync, existsSync,
  mkdirSync, rmSync, cpSync, statSync
} from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseFrontmatter, renderMarkdown, splitBlocks } from "./lib/md.mjs";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const SRC = join(ROOT, "src");
const CONTENT = join(ROOT, "content");
const OUT = join(ROOT, "_site");

/* ---------- 工具 ---------- */

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const xmlEsc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const write = (rel, content) => {
  const file = join(OUT, rel);
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, content, "utf8");
};

const apply = (tpl, map) => {
  let out = tpl;
  for (const [k, v] of Object.entries(map)) out = out.split("{{" + k + "}}").join(v);
  return out;
};

const pad = (n) => String(n).padStart(2, "0");

/* 把内容里的根相对资源路径补上站点前缀（/assets/... → /blog/assets/...），
   已带前缀的（如 /blog/assets/...）不受影响，保证幂等 */
const fixPaths = (html) =>
  PREFIX ? html.replace(/(src|href)="\/(assets|media)\//g, `$1="${PREFIX}/$2/`) : html;

/* ---------- 读取内容 ---------- */

const siteFile = join(CONTENT, "site.json");
const site = existsSync(siteFile)
  ? JSON.parse(readFileSync(siteFile, "utf8").replace(/^\uFEFF/, ""))
  : {};
site.site_name = site.site_name || "我的博客";
site.site_url = site.site_url || "https://example.com/";
if (!/\/$/.test(site.site_url)) site.site_url += "/";

/* 站点子路径前缀（如 /blog），用于修正内容里的根相对资源路径 */
const PREFIX = new URL(site.site_url).pathname.replace(/\/+$/, "");

const postDir = join(CONTENT, "posts");
const postFiles = existsSync(postDir) ? readdirSync(postDir) : [];
const posts = postFiles
  .filter((f) => /\.md$/i.test(f) && !f.startsWith("_"))
  .map((f) => {
    const raw = readFileSync(join(postDir, f), "utf8");
    const { data, body } = parseFrontmatter(raw);
    let date = String(data.date || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const mtime = statSync(join(postDir, f)).mtime;
      date = `${mtime.getFullYear()}-${pad(mtime.getMonth() + 1)}-${pad(mtime.getDate())}`;
    }
    const tags = Array.isArray(data.tags)
      ? data.tags.map(String).filter(Boolean)
      : (String(data.tags || "").split(",").map((t) => t.trim()).filter(Boolean));
    let excerpt = String(data.excerpt || "").trim();
    if (!excerpt) {
      const firstPara = splitBlocks(body).find((b) => b.lines.length && !/^(#|<|```)/.test(b.lines[0]));
      if (firstPara) {
        excerpt = firstPara.lines.join(" ").replace(/[*_`>#\]]/g, "").slice(0, 110) + "…";
      }
    }
    return {
      file: f,
      title: String(data.title || f.replace(/\.md$/i, "")).trim(),
      date,
      tags,
      excerpt,
      draft: data.draft === true || String(data.draft).toLowerCase() === "true",
      html: fixPaths(renderMarkdown(body))
    };
  })
  .sort((a, b) => (a.date < b.date ? 1 : (a.date > b.date ? -1 : a.title.localeCompare(b.title, "zh"))));

const published = posts.filter((p) => !p.draft);
const year = new Date().getFullYear();

/* ---------- 分配 URL（按日期，冲突追加 -2、-3…） ---------- */

const used = new Map();
for (const p of published) {
  const base = p.date;
  const n = (used.get(base) || 0) + 1;
  used.set(base, n);
  p.slug = n === 1 ? base : `${base}-${n}`;
  p.url = `posts/${p.slug}/`;       // 站点内相对 URL
  p.absUrl = site.site_url + p.url; // 绝对 URL
}

/* ---------- 模板 ---------- */

const tplIndex = readFileSync(join(SRC, "index.tpl.html"), "utf8");
const tplPost = readFileSync(join(SRC, "post.tpl.html"), "utf8");
const tplPage = readFileSync(join(SRC, "page.tpl.html"), "utf8");

const common = {
  REL: "",
  SITE_NAME: esc(site.site_name),
  TAGLINE: esc(site.tagline),
  PAGE_DESC: esc(site.description || site.tagline),
  AUTHOR_SUFFIX: site.author ? " · " + esc(site.author) : "",
  YEAR: year
};

/* ---------- 构建 ---------- */

rmSync(OUT, { recursive: true, force: true });

/* 首页 */
{
  const groups = new Map();
  for (const p of published) {
    const y = p.date.slice(0, 4);
    if (!groups.has(y)) groups.set(y, []);
    groups.get(y).push(p);
  }
  let html = "";
  if (published.length === 0) {
    html = `
      <section class="year-group">
        <p class="empty">还没有文章。<a href="admin/" style="color:var(--accent);border-bottom:1px solid currentColor">登录后台</a>，写下第一篇吧。</p>
      </section>`;
  }
  for (const [y, list] of [...groups.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1))) {
    const items = list
      .map(
        (p) => `
        <li class="post-item" data-search="${esc((p.title + " " + p.excerpt + " " + p.tags.join(" ")).toLowerCase())}">
          <a class="post-link" href="${p.url}">
            <span class="date">${p.date.slice(5, 7)}.${p.date.slice(8, 10)}</span>
            <span class="title">${esc(p.title)}</span>
          </a>
          <p class="excerpt">${esc(p.excerpt)}</p>
        </li>`
      )
      .join("");
    html += `
      <section class="year-group">
        <h2 class="year">${y}</h2>
        <ul class="posts">${items}
        </ul>
      </section>`;
  }
  write("index.html", apply(tplIndex, { ...common, POSTS_HTML: html }));
}

/* 文章页 */
{
  const baseRel = "../../";
  for (let i = 0; i < published.length; i++) {
    const p = published[i];
    const older = published[i + 1];
    const newer = published[i - 1];
    const prevHtml = older
      ? `<a class="prev" href="../${older.slug}/"><span class="label">← 上一篇</span><span class="t">${esc(older.title)}</span></a>`
      : `<span class="void"></span>`;
    const nextHtml = newer
      ? `<a class="next" href="../${newer.slug}/"><span class="label">下一篇 →</span><span class="t">${esc(newer.title)}</span></a>`
      : `<span class="void"></span>`;
    const tagsHtml = p.tags.length
      ? `<p class="post-tags">${p.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</p>`
      : "";
    const [y, m, d] = p.date.split("-");
    write(
      p.url + "index.html",
      apply(tplPost, {
        ...common,
        REL: baseRel,
        TITLE: esc(p.title),
        DATE_FULL: `${y} 年 ${Number(m)} 月 ${Number(d)} 日`,
        TAGS_HTML: tagsHtml,
        PAGE_DESC: esc(p.excerpt),
        CONTENT: p.html,
        PREV_HTML: prevHtml,
        NEXT_HTML: nextHtml
      })
    );
  }
}

/* 关于页 */
{
  const aboutFile = join(CONTENT, "about.md");
  let title = "关于";
  let body = "";
  if (existsSync(aboutFile)) {
    const raw = readFileSync(aboutFile, "utf8");
    const parsed = parseFrontmatter(raw);
    title = parsed.data.title || title;
    body = parsed.body;
  }
  write(
    "about.html",
    apply(tplPage, {
      ...common,
      NAV: "active",
      TITLE: esc(title),
      CONTENT: body ? fixPaths(renderMarkdown(body)) : "<p>这里还什么都没有。</p>"
    })
  );
}

/* 404 页 */
{
  const content = `<p>页面不存在，可能已经被移动或删除。</p><p><a href="index.html">← 回到首页</a></p>`;
  write(
    "404.html",
    apply(tplPage, {
      ...common,
      NAV: "",
      TITLE: "页面不存在",
      PAGE_DESC: "页面不存在",
      CONTENT: content
    })
  );
}

/* 静态资源与后台 */
cpSync(join(ROOT, "assets"), join(OUT, "assets"), { recursive: true });
cpSync(join(ROOT, "admin"), join(OUT, "admin"), { recursive: true });
copyFileIfExists("robots.txt");

/* 根目录的站点验证文件（如搜索引擎站长验证的 *.txt） */
readdirSync(ROOT)
  .filter((f) => /\.txt$/i.test(f) && f.toLowerCase() !== "robots.txt")
  .forEach((f) => copyFileIfExists(f));

/* 前端数据（供搜索等使用） */
write(
  "assets/posts-data.js",
  "window.POSTS = " +
    JSON.stringify(
      published.map((p) => ({
        title: p.title,
        url: p.url,
        date: p.date,
        tags: p.tags,
        excerpt: p.excerpt
      }))
    ) +
    ";\n"
);

/* RSS */
{
  const items = published
    .map((p) => {
      const pub = new Date(p.date + "T12:00:00Z").toUTCString();
      return `    <item>
      <title>${xmlEsc(p.title)}</title>
      <link>${xmlEsc(p.absUrl)}</link>
      <guid>${xmlEsc(p.absUrl)}</guid>
      <pubDate>${pub}</pubDate>
      <description>${xmlEsc(p.excerpt)}</description>
    </item>`;
    })
    .join("\n");
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${xmlEsc(site.site_name)}</title>
    <link>${xmlEsc(site.site_url)}</link>
    <description>${xmlEsc(site.description || site.tagline)}</description>
    <language>zh-cn</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>
`;
  write("feed.xml", feed);
}

/* sitemap */
{
  const urls = ["", "about.html", ...published.map((p) => p.url)]
    .map(
      (u) =>
        `  <url><loc>${xmlEsc(site.site_url + u)}</loc></url>`
    )
    .join("\n");
  write(
    "sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  );
}

function copyFileIfExists(rel) {
  const from = join(ROOT, rel);
  if (existsSync(from)) cpSync(from, join(OUT, rel));
}

/* ---------- 汇总 ---------- */

console.log("构建完成 →", relative(ROOT, OUT));
console.log(`  文章 ${published.length} 篇（草稿 ${posts.length - published.length} 篇未发布）`);
console.log(`  首页 index.html · 关于 about.html · 404 页`);
console.log(`  RSS feed.xml · sitemap.xml · 后台 admin/`);
