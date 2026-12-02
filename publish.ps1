# ============================================================
# 一键发布脚本：初始化仓库 → 替换占位符 → 推送到 GitHub → 开启 Pages
# 用法：在普通 PowerShell 中运行
#   powershell -ExecutionPolicy Bypass -File publish.ps1 -Username 你的GitHub用户名
# ============================================================
param(
  [string]$Username = "",
  [string]$RepoName = "blog"
)

$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot

Write-Host ""
Write-Host "=== 白屿小站 · 一键发布 ===" -ForegroundColor Cyan

# ---------- 1. GitHub 用户名 ----------
if (-not $Username) {
  $Username = Read-Host "请输入你的 GitHub 用户名"
}
$Username = $Username.Trim().Trim("/")
if (-not $Username) { Write-Host "用户名不能为空" -ForegroundColor Red; exit 1 }
$SiteUrl = "https://$Username.github.io/$RepoName/"

Write-Host "> 目标仓库：$Username/$RepoName" -ForegroundColor Gray
Write-Host "> 博客地址：$SiteUrl" -ForegroundColor Gray
$ok = Read-Host "继续？(y/N)"
if ($ok -notin @("y", "Y", "yes")) { exit 0 }

# ---------- 2. 替换占位符 ----------
Write-Host "`n[1/5] 写入你的仓库信息…" -ForegroundColor Yellow
# 用 .NET 显式按 UTF-8 读写，避免 PowerShell 默认编码把中文写坏
$Utf8 = New-Object System.Text.UTF8Encoding($false)
function Read-Utf8($path) { [System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8) }
function Write-Utf8($path, $content) { [System.IO.File]::WriteAllText($path, $content, $Utf8) }

Write-Utf8 "$Root\admin\config.yml" ((Read-Utf8 "$Root\admin\config.yml") -replace "USERNAME/blog", "$Username/$RepoName" -replace "USERNAME\.github\.io/blog", "$Username.github.io/$RepoName")
Write-Utf8 "$Root\content\site.json" ((Read-Utf8 "$Root\content\site.json") -replace "https://USERNAME\.github\.io/blog/", $SiteUrl)
Write-Utf8 "$Root\robots.txt" ((Read-Utf8 "$Root\robots.txt") -replace "https://USERNAME\.github\.io/blog/", $SiteUrl)

# ---------- 3. Git 初始化 ----------
Write-Host "[2/5] 初始化 Git 仓库…" -ForegroundColor Yellow
if (-not (Test-Path "$Root\.git")) { git init }
git branch -M main
if (-not (git config --get user.name))  { git config user.name $Username }
if (-not (git config --get user.email)) { git config user.email "$Username@users.noreply.github.com" }
git add -A
git commit -m "初始化博客：页面、构建脚本与 CMS 后台" | Out-Null
Write-Host "  已提交 $(git rev-parse --short HEAD)" -ForegroundColor Gray

# ---------- 4. gh CLI ----------
Write-Host "[3/5] 检查 GitHub CLI…" -ForegroundColor Yellow
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
  Write-Host "  未安装 gh。请先运行：" -ForegroundColor Red
  Write-Host "    winget install --id GitHub.cli" -ForegroundColor White
  Write-Host "  然后重新打开终端，再运行一次本脚本。" -ForegroundColor White
  exit 1
}
gh auth status 2>$null
if ($LASTEXITCODE -ne 0) {
  Write-Host "  首次使用需要登录 GitHub（会在浏览器里打开授权页）：" -ForegroundColor Gray
  gh auth login --hostname github.com --git-protocol https --web --scopes repo
}

# ---------- 5. 创建仓库并推送 ----------
Write-Host "[4/5] 创建远程仓库并推送…" -ForegroundColor Yellow
if (git remote get-url origin 2>$null) {
  git push -u origin main
} else {
  gh repo create "$Username/$RepoName" --public --source $Root --remote origin --push
}
if ($LASTEXITCODE -ne 0) { Write-Host "推送失败，请检查上面的错误信息。" -ForegroundColor Red; exit 1 }

# ---------- 6. 开启 Pages ----------
Write-Host "[5/5] 开启 GitHub Pages…" -ForegroundColor Yellow
gh api --method POST "repos/$Username/$RepoName/pages" -f build_type=workflow --silent 2>$null
if ($LASTEXITCODE -ne 0) {
  Write-Host "  自动开启失败，请手动操作：" -ForegroundColor DarkYellow
  Write-Host "  打开 https://github.com/$Username/$RepoName/settings/pages" -ForegroundColor White
  Write-Host "  在 Build and deployment → Source 中选择 GitHub Actions" -ForegroundColor White
} else {
  Write-Host "  Pages 已开启（Source: GitHub Actions）" -ForegroundColor Gray
}

Write-Host ""
Write-Host "=== 完成！ ===" -ForegroundColor Cyan
Write-Host "  博客地址：  $SiteUrl" -ForegroundColor Green
Write-Host "  管理后台：  $SiteUrl`admin/" -ForegroundColor Green
Write-Host ""
Write-Host "  第一次构建大约需要 1-2 分钟，稍后刷新即可看到网站。" -ForegroundColor Gray
Write-Host "  接下来创建访问令牌并用它登录后台（详见 README.md 第 4 步）。" -ForegroundColor Gray
