/* ============================================================
 * 零依赖 Markdown 渲染器 + 极简 frontmatter 解析
 * 支持：标题 / 段落 / 粗体 / 斜体 / 行内代码 / 代码块 /
 *       链接 / 图片 / 有序无序列表 / 引用 / 分隔线 / 原始 HTML 块
 * ============================================================ */

/* ---------- 工具 ---------- */

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* ---------- frontmatter ---------- */

/** 解析开头的 YAML 片段（支持 Decap/Sveltia CMS 输出的常见格式） */
export function parseFrontmatter(text) {
  const m = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(\r?\n|$)/.exec(text);
  if (!m) return { data: {}, body: text.replace(/^\uFEFF/, "") };
  const data = parseYamlish(m[1]);
  const body = text.slice(m[0].length).replace(/^\r?\n/, "");
  return { data, body };
}

function unquote(v) {
  v = v.trim();
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    v = v.slice(1, -1);
  }
  return v;
}

function parseYamlish(src) {
  const out = {};
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || /^\s*#/.test(line)) { i++; continue; }
    const km = /^(\s*)([A-Za-z_][\w-]*):(.*)$/.exec(line);
    if (!km) { i++; continue; }
    const key = km[2];
    const rest = km[3].trim();
    i++;

    if (rest === "") {
      // 可能是块级列表或块标量
      if (i < lines.length) {
        const next = lines[i];
        if (/^\s+-\s+/.test(next)) {
          const items = [];
          while (i < lines.length && /^\s+-\s+/.test(lines[i])) {
            items.push(unquote(lines[i].replace(/^\s+-\s+/, "")));
            i++;
          }
          out[key] = items;
          continue;
        }
        if (/^\s+[>|]/.test(next)) {
          const style = next.trim();
          i++;
          const chunk = [];
          while (i < lines.length && /^\s+/.test(lines[i]) && lines[i].trim() !== "") {
            chunk.push(lines[i].trim());
            i++;
          }
          out[key] = style.startsWith("|") ? chunk.join("\n") : chunk.join(" ");
          continue;
        }
      }
      out[key] = "";
      continue;
    }

    if (/^[>|][+-]?$/.test(rest)) {
      // 块标量紧跟键（如 excerpt: >-）
      const style = rest;
      const chunk = [];
      while (i < lines.length && /^\s+/.test(lines[i]) && lines[i].trim() !== "") {
        chunk.push(lines[i].trim());
        i++;
      }
      out[key] = style.startsWith("|") ? chunk.join("\n") : chunk.join(" ");
      continue;
    }

    if (rest.startsWith("[")) {
      // 行内数组 [a, b, "c"]
      const inner = rest.replace(/^\[|\]$/g, "");
      out[key] = inner
        .split(",")
        .map(unquote)
        .filter((x) => x !== "");
      continue;
    }

    if (rest === "true" || rest === "false") {
      out[key] = rest === "true";
      continue;
    }

    out[key] = unquote(rest);
  }
  return out;
}

/* ---------- 行内渲染 ---------- */

function inline(s) {
  let out = "";
  let i = 0;
  const n = s.length;
  while (i < n) {
    const c = s[i];

    // 音频短代码 {{audio: 路径}} / 视频短代码 {{video: 路径}}
    // 用纯文本语法，避免 CMS 编辑器把 HTML 标签转义
    if (c === "{" && s[i + 1] === "{") {
      const m = /^\{\{(audio|video):\s*([^}]+)\}\}/.exec(s.slice(i));
      if (m) {
        const tag = m[1];
        const src = m[2].trim();
        out += `<${tag} controls preload="none" src="${esc(src)}"></${tag}>`;
        i += m[0].length;
        continue;
      }
    }

    // 行内代码 `...`
    if (c === "`") {
      const end = s.indexOf("`", i + 1);
      if (end > i) {
        out += "<code>" + esc(s.slice(i + 1, end)) + "</code>";
        i = end + 1;
        continue;
      }
    }

    // 图片 ![alt](url)
    if (c === "!" && s[i + 1] === "[") {
      const m = /^!\[([^\]]*)\]\(([^)\s]+)\)/.exec(s.slice(i));
      if (m) {
        out += '<img src="' + esc(m[2]) + '" alt="' + esc(m[1]) + '" loading="lazy">';
        i += m[0].length;
        continue;
      }
    }

    // 链接 [text](url)
    if (c === "[") {
      const m = /^\[([^\]]+)\]\(([^)\s]+)\)/.exec(s.slice(i));
      if (m) {
        out += '<a href="' + esc(m[2]) + '">' + inline(m[1]) + "</a>";
        i += m[0].length;
        continue;
      }
    }

    // 自动链接 <https://...>
    if (c === "<" && /^<https?:\/\/[^>\s]+>/.test(s.slice(i))) {
      const end = s.indexOf(">", i);
      const url = s.slice(i + 1, end);
      out += '<a href="' + esc(url) + '">' + esc(url) + "</a>";
      i = end + 1;
      continue;
    }

    // 粗体 **...**
    if (c === "*" && s[i + 1] === "*") {
      const end = s.indexOf("**", i + 2);
      if (end > i) {
        out += "<strong>" + inline(s.slice(i + 2, end)) + "</strong>";
        i = end + 2;
        continue;
      }
    }

    // 斜体 *...*
    if (c === "*") {
      const end = s.indexOf("*", i + 1);
      if (end > i) {
        out += "<em>" + inline(s.slice(i + 1, end)) + "</em>";
        i = end + 1;
        continue;
      }
    }

    out += esc(c);
    i++;
  }
  return out;
}

/* ---------- 块级渲染 ---------- */

const isListLine = (l) => /^(\s*)([-*+]|\d+[.)])\s+/.test(l);

function renderBlocks(blocks) {
  const html = [];
  for (const block of blocks) {
    const first = block.lines[0];

    // 代码块
    if (/^```|^~~~/.test(first)) {
      const fence = first[0];
      const lang = first.slice(first.indexOf(fence) + 1).trim();
      const inner = block.lines
        .slice(1, block.lines.length - (block.lines[block.lines.length - 1].trim() === fence.repeat(3) || /^```|^~~~/.test(block.lines[block.lines.length - 1]) ? 1 : 0))
        .join("\n");
      html.push(
        '<pre><code class="language-' + esc(lang || "text") + '">' +
          esc(inner).replace(/\n$/, "") + "</code></pre>"
      );
      continue;
    }

    // 标题
    let hm = /^(#{1,6})\s+(.*)$/.exec(first);
    if (hm && block.lines.length === 1) {
      const level = hm[1].length;
      const text = hm[2].replace(/\s+#+\s*$/, "");
      html.push("<h" + level + ">" + inline(text) + "</h" + level + ">");
      continue;
    }

    // 分隔线
    if (block.lines.length === 1 && /^\s*([-*_])\s*\1\s*\1\s*$/.test(first)) {
      html.push("<hr>");
      continue;
    }

    // 引用
    if (block.lines.every((l) => /^\s*>\s?/.test(l))) {
      const inner = block.lines.map((l) => l.replace(/^\s*>\s?/, "")).join("\n");
      html.push("<blockquote>" + renderBlocks(splitBlocks(inner)) + "</blockquote>");
      continue;
    }

    // 列表
    if (block.lines.every(isListLine)) {
      const ordered = /^\s*\d+[.)]\s+/.test(first);
      const items = [];
      let cur = null;
      for (const line of block.lines) {
        const m = /^\s*([-*+]|\d+[.)])\s+(.*)$/.exec(line);
        const isItem = !!m;
        if (isItem) {
          const kind = /^[-*+]$/.test(m[1]) ? "ul" : "ol";
          if (cur && cur.kind !== kind) { items.push(cur); cur = null; }
          if (!cur) cur = { kind, items: [] };
          cur.items.push(inline(m[2]));
        } else {
          // 列表项续行
          if (cur) {
            cur.items[cur.items.length - 1] += "<br>" + inline(line.trim());
          }
        }
      }
      if (cur) items.push(cur);
      let out = "";
      for (const group of items) {
        out += "<" + group.kind + ">" + group.items.map((t) => "<li>" + t + "</li>").join("") + "</" + group.kind + ">";
      }
      html.push(out);
      continue;
    }

    // 原始 HTML 块（单行标签 / 成对标签 / 注释）
    {
      const lastLine = block.lines[block.lines.length - 1];
      const singleLineTag =
        block.lines.length === 1 && /^<[a-zA-Z!/][\s\S]*>\s*$/.test(first.trim());
      const isOpen =
        /^<[a-zA-Z][^>]*>\s*$/.test(first.trim()) && !/\/>\s*$/.test(first.trim());
      const isClose = /^<\/[a-zA-Z][^>]*>\s*$/.test(lastLine.trim());
      if (singleLineTag || (isOpen && isClose)) {
        html.push(block.lines.join("\n"));
        continue;
      }
    }

    // 段落（支持两个空格强制换行）
    const text = block.lines.join("\n").replace(/  \n/g, "<br>\n").replace(/\n/g, " ");
    html.push("<p>" + inline(text) + "</p>");
  }
  return html.join("\n");
}

/** 把 Markdown 文本切成「块」（每个块是一组连续行） */
export function splitBlocks(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let cur = [];
  let inFence = null;

  const flush = () => {
    if (cur.length) blocks.push({ lines: cur });
    cur = [];
  };

  for (const line of lines) {
    const fenceOpen = /^```|^~~~/.exec(line);
    if (fenceOpen) {
      if (!inFence) {
        flush();
        inFence = line[0];
        cur = [line];
        continue;
      } else if (inFence === line[0]) {
        cur.push(line);
        flush();
        inFence = null;
        continue;
      }
    }
    if (inFence) {
      cur.push(line);
      continue;
    }
    if (line.trim() === "") {
      flush();
      continue;
    }
    // 列表项之间不空行也保持连续；换类型或遇到新块头时切开
    if (cur.length) {
      const last = cur[cur.length - 1];
      const lastList = isListLine(last) && /^(\s*)([-*+]|\d+[.)])\s+/.test(last);
      const thisList = isListLine(line) && /^(\s*)([-*+]|\d+[.)])\s+/.test(line);
      const lastKind = lastList ? (/^(\s*)\d/.test(last) ? "ol" : "ul") : null;
      const thisKind = thisList ? (/^(\s*)\d/.test(line) ? "ol" : "ul") : null;
      const isQuote = /^\s*>\s?/.test(line);
      const lastQuote = /^\s*>\s?/.test(last);
      const isHeading = /^#{1,6}\s+/.test(line);
      if (
        (thisList && (!lastList || lastKind !== thisKind)) ||
        (isQuote && !lastQuote) ||
        isHeading
      ) {
        flush();
      }
    }
    cur.push(line);
  }
  flush();
  return blocks;
}

/** 渲染完整 Markdown 为 HTML */
export function renderMarkdown(md) {
  return renderBlocks(splitBlocks(md));
}
