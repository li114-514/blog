/* 零依赖本地预览服务器：node serve.mjs → http://localhost:8080 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join, normalize, extname } from "node:path";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "_site");
const PORT = Number(process.env.PORT) || 8080;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2"
};

createServer(async (req, res) => {
  try {
    let pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (pathname === "/") pathname = "/index.html";
    let file = normalize(join(ROOT, pathname));
    if (!file.startsWith(ROOT)) throw new Error("invalid path");
    if (!extname(file)) file = join(file, "index.html");

    let data;
    try {
      data = await readFile(file);
    } catch (e) {
      data = await readFile(join(ROOT, "404.html"));
      res.writeHead(404, { "Content-Type": TYPES[".html"] });
      return res.end(data);
    }

    res.writeHead(200, {
      "Content-Type": TYPES[extname(file)] || "application/octet-stream",
      "Cache-Control": "no-cache"
    });
    res.end(data);
  } catch (e) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Server error: " + e.message);
  }
}).listen(PORT, () => {
  console.log("本地预览：http://localhost:" + PORT);
  console.log("（先运行 node build.mjs 生成 _site，或直接运行 npm run dev）");
});
