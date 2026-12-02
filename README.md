# 白屿小站 · 简约个人博客

> 已部署上线：**https://li114-514.github.io/blog/** ｜ 管理后台：**https://li114-514.github.io/blog/admin/**

一个**零依赖、零构建工具链**的极简博客：内容全是 Markdown 文件，浏览器后台编辑发布，GitHub Actions 自动构建，GitHub Pages 托管——全部免费，无服务器、无数据库。

```
┌──────────────┐   保存发布    ┌────────────┐   push   ┌──────────────────┐
│  管理后台     │ ───────────→ │ GitHub 仓库 │ ───────→ │ GitHub Actions    │
│ /admin/      │  (浏览器登录)  │ (Markdown) │          │ node build.mjs    │
└──────────────┘              └────────────┘          └────────┬─────────┘
                                                              ↓
                                           https://用户名.github.io/blog/  ← GitHub Pages
```

- **后台编辑**：Sveltia CMS（Decap CMS 的现代重写版），中文界面，用你的 GitHub 账号/访问令牌登录
- **发布**：文章有「草稿」开关；取消勾选即发布，约 1 分钟后上线
- **构建**：自研零依赖构建脚本，Actions 上不需要 `npm install`，几秒出站
- **产物**：纯静态页面 + RSS + sitemap，快、稳、免费

## 目录结构

```
blog/
├── content/
│   ├── site.json            # 站点名称、简介、网址（也可在后台改）
│   ├── about.md             # 「关于」页
│   └── posts/*.md           # 所有文章（后台新增的文章都在这里）
├── src/                     # 页面模板（一般不用动）
├── lib/md.mjs               # 零依赖 Markdown 渲染器（一般不用动）
├── assets/                  # 样式、脚本、上传的图片
│   └── media/               # 后台传的图都在这里
├── admin/                   # 管理后台（Sveltia CMS + config.yml）
├── .github/workflows/       # 自动部署
├── build.mjs                # 构建脚本：content → _site
├── serve.mjs                # 本地预览服务器（可选）
├── publish.ps1              # 一键发布脚本（可选，推荐）
└── package.json             # 仅提供 build/dev 快捷命令，无任何依赖
```

## 部署（一次性，约 10 分钟）

### 第 1 步：安装 GitHub CLI

打开 PowerShell，执行：

```powershell
winget install --id GitHub.cli
```

装完**关掉再重开** PowerShell 窗口。

### 第 2 步：一键发布

```powershell
cd D:\Download\blog
powershell -ExecutionPolicy Bypass -File publish.ps1 -Username 你的GitHub用户名
```

脚本会：登录 GitHub（浏览器授权）→ 创建公开仓库 `blog` → 推代码 → 开启 Pages。

**手动方式**（不用脚本也行）：

1. 在 github.com 新建一个公开仓库，名字随意（下面以 `blog` 为例）；
2. 把 `admin/config.yml` 里的 `USERNAME/blog` 改成 `你的用户名/blog`；
3. 把 `content/site.json` 里的 `site_url` 改成 `https://你的用户名.github.io/blog/`；
4. 推送代码：

```powershell
cd D:\Download\blog
git init
git add -A
git commit -m "init"
git remote add origin https://github.com/你的用户名/blog.git
git push -u origin main
```

5. 打开 `https://github.com/你的用户名/blog/settings/pages`，在 **Build and deployment → Source** 选 **GitHub Actions**。

### 第 3 步：等第一次构建

推送到 `main` 分支后，打开仓库的 **Actions** 标签页，能看到 `Deploy to GitHub Pages` 在跑，约 1 分钟后变绿。之后访问：

```
https://你的用户名.github.io/blog/
```

### 第 4 步：创建访问令牌（用于登录后台）

1. 打开 github.com → 右上角头像 → **Settings** → 左下角 **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**；
2. 填写：名称随意（如 `blog-cms`），过期时间选长一点；
3. **Repository access** 选 **Only select repositories**，勾选你的 `blog` 仓库；
4. **Permissions** 里找到 **Contents**，设为 **Read and write**；
5. 点最下面的 **Generate token**，**立即复制**（只显示一次）。

### 第 5 步：登录后台

访问 `https://你的用户名.github.io/blog/admin/`：

- 点「使用 GitHub 登录」→「使用访问令牌登录」；
- 粘贴刚才复制的令牌，确认。

令牌只保存在你自己浏览器的本地存储里，不会上传到任何服务器。

## 日常使用

### 写文章

后台首页点「文章」→「新建」，填标题、日期（默认今天）、摘要、标签，写正文，然后：

- **想先存着**：保持「草稿」勾选，点保存；
- **想发布**：取消「草稿」勾选，点保存——大约 1 分钟后文章上线；
- **想撤下**：把文章改回草稿即可。

正文支持 Markdown（标题、列表、引用、代码块、链接、图片），也可以直接写 HTML。

### 传图片

在正文编辑器里点图片按钮上传，图片会存到仓库 `assets/media/` 里自动引用。

### 在文章里嵌入音乐

1. 把音频文件（mp3 / m4a / wav / ogg 均可，**单个文件建议 < 50MB**，GitHub 拒绝 100MB 以上的文件）放进仓库的 `assets/media/` 目录：
   - 后台「媒体」页如果有「上传」按钮可以直接传（大文件建议走 GitHub 网页上传）；
   - 或者打开仓库网页 → `assets` → `media` → **Add file → Upload files** 上传；
2. 在文章正文里写一行短代码（把文件名换成你的，**推荐**，不会被编辑器转义）：

```
{{audio:/assets/media/你的音乐.mp3}}
```

也可以直接写 HTML（如果编辑器把它转义了就用上面的短代码）：

```html
<audio controls preload="none" src="/assets/media/你的音乐.mp3"></audio>
```

保存发布后，文章里就会出现一个播放器，支持播放/暂停/进度拖动。音频文件本身是公开的，草稿里的音乐链接同样可以直接访问。视频同理，用 `{{video:/assets/media/xxx.mp4}}`。

### 改站点信息

后台「站点设置」里改站点名称、简介、网址；「页面」里改「关于」页。

### 本地预览（可选）

需要 Node.js 18+，之后：

```bash
cd D:\Download\blog
npm run dev        # 构建并打开 http://localhost:8080
```

## 常见问题

**Q：github.io 打开慢或打不开？**
GitHub Pages 国内访问偶有波动。可以免费换到 Vercel：注册 vercel.com → Import 这个仓库 → 构建命令填 `node build.mjs`，输出目录填 `_site`，什么都不用改。之后把后台网址换成 Vercel 给你的域名即可（`admin/config.yml` 的 `site_url` 和 `content/site.json` 同步改）。

**Q：换仓库名了怎么办？**
改三处：`admin/config.yml` 的 `repo`、`content/site.json` 的 `site_url`、`robots.txt` 里的 sitemap 地址，然后提交。

**Q：想换台电脑管理博客？**
新电脑打开 `/admin/` 重新登录一次即可，令牌在 GitHub 上随时可以吊销重发。

**Q：文章地址长什么样？**
`/posts/2026-06-10/` 这种日期格式，同一天发多篇会自动加 `-2`、`-3` 后缀。改日期不会改变已有地址（以文件名里的日期为准）。

**Q：想改配色/字体？**
改 `assets/style.css` 顶部的 CSS 变量即可；改完推送到 GitHub 或直接在后台上传覆盖（后台「媒体」也能管理 assets 里的文件，但改样式建议用 git）。

## 安全提示

- 访问令牌 = 仓库的写权限，请勿把令牌发到群里或截图分享；
- 令牌丢了/泄露了：GitHub 上吊销并重新生成一个，后台重新登录即可；
- 仓库务必保持公开（免费 Pages 要求），不要往里放任何隐私内容——博客本来就是给人看的。
