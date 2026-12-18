# 客户询价系统

当前生产架构：

- 前端：Vue 3 + Vite + Vue Router + Axios，部署在 Cloudflare Pages：`https://inquiry-sys.pages.dev`
- 后端：Cloudflare Workers，部署地址：`https://inquiry-api.543633378.workers.dev`
- 数据库：Cloudflare D1（SQLite），数据库名 `inquiry-db`
- 缓存：Cloudflare KV，命名空间 `CACHE`
- 文件存储：D1 分块存储，单块 1MB，不使用 R2
- 旧版 Express + PostgreSQL + Redis 保留在 `apps/api`，仅用于回滚参考，不属于当前主运行链路

---

## 1. 当前目录结构

```text
inquiry-system/
├── apps/
│   ├── web/                       # 当前前端（Vue 3 + Vite）
│   │   ├── functions/
│   │   │   ├── index.js           # 根路径重定向到 ?v=5，绕过微信分享缓存
│   │   │   └── api/
│   │   │       └── [[path]].js    # Pages Function：/api/* 代理到 Workers
│   │   ├── public/
│   │   │   ├── _routes.json       # Pages Functions 路由配置，必须包含 version: 1
│   │   │   ├── _redirects         # SPA 路由回退，确保 /files/:id 可直接打开
│   │   │   ├── _headers           # 首页禁用 CDN 缓存
│   │   │   ├── manifest.json      # PWA/添加到主屏幕配置
│   │   │   ├── favicon.ico / favicon-16x16.png / favicon-32x32.png
│   │   │   ├── apple-touch-icon.png
│   │   │   ├── icon-*.png / icon-maskable-*.png
│   │   │   ├── share-cover.jpg    # 当前微信/Twitter 分享封面
│   │   │   ├── og-cover.jpg
│   │   │   ├── og-cover-v2.jpg
│   │   │   └── og-cover-v3.jpg
│   │   ├── src/
│   │   │   ├── api/request.js     # API base 为空字符串，统一走 /api
│   │   │   ├── views/
│   │   │   │   ├── Guide.vue         # 引导首页
│   │   │   │   ├── IntentForm.vue    # CNC 加工意向表
│   │   │   │   ├── Home.vue          # 上传文件页
│   │   │   │   ├── FileDetail.vue
│   │   │   │   └── Settings.vue
│   │   │   ├── router/
│   │   │   ├── utils/
│   │   │   └── assets/
│   │   ├── index.html             # OG / Twitter / itemprop 分享标签
│   │   └── vite.config.js         # 本地 /api 代理到 127.0.0.1:8787
│   ├── api-workers/               # 当前后端（Cloudflare Workers）
│   │   ├── migrations/
│   │   │   ├── 0001_init.sql
│   │   │   ├── 0002_file_chunks.sql
│   │   │   ├── 0003_file_retention.sql
│   │   │   └── 0004_file_intents.sql
│   │   ├── src/
│   │   │   ├── worker.js
│   │   │   ├── http.js            # CORS / JSON / binary 响应封装
│   │   │   ├── db.js
│   │   │   ├── cache.js
│   │   │   ├── spreadsheet.js
│   │   │   └── routes/
│   │   │       ├── inquiries.js
│   │   │       └── files.js
│   │   ├── package.json
│   │   └── wrangler.toml          # D1/KV 绑定与资源 ID
│   └── api/                       # 旧版 Express 后端，仅回滚参考
└── README.md
```

根目录没有 `package.json`，不要在仓库根目录执行 `npm install`。

---

## 2. 关键需求与实现决策

### 2.1 前端 API 地址

前端统一使用同域相对路径 `/api`。

`apps/web/src/api/request.js` 中：

```js
export const API_BASE = ''
```

所有接口通过：

```js
apiUrl('/files/...')
```

生成：

```text
/api/files/...
```

原因：

- 本地开发由 Vite 代理到 `http://localhost:8787`
- 生产环境由 Pages Function 代理到 Workers
- 避免前端写死 `workers.dev` 域名，减少跨域与缓存问题

不要再把 `workers.dev` 写回 `apps/web/src`。需要检查时使用：

```bash
git -C d:/AAA/inquiry-system grep -n "workers.dev" -- apps/web/src
```

PowerShell 环境可能没有系统 `grep`，优先使用 `git grep`。

### 2.2 Pages Function 代理

文件：

```text
apps/web/functions/api/[[path]].js
```

行为：

- 生产环境：`https://inquiry-sys.pages.dev/api/*` → `https://inquiry-api.543633378.workers.dev/api/*`
- 本地 `wrangler pages dev`：`http://127.0.0.1:5174/api/*` → `http://127.0.0.1:8787/api/*`

本地判断逻辑依赖 hostname 为 `localhost` 或 `127.0.0.1`。

`apps/web/functions/index.js` 负责裸域名分享缓存绕过：

- 生产环境访问 `/`（没有 `?v=` 参数）时，302 跳转到 `/?v=5`
- 带 `?v=` 参数时直接返回静态页面
- 本地 `wrangler pages dev` 不跳转，避免影响本地调试

`apps/web/public/_routes.json` 必须是：

```json
{
  "version": 1,
  "include": ["/", "/api/*"],
  "exclude": []
}
```

注意：早期部署曾因缺少 `version: 1` 失败，Wrangler 会报 `Invalid _routes.json file found`。不要删除该字段。

### 2.3 CORS

Workers 已允许跨域，关键文件：

```text
apps/api-workers/src/http.js
```

响应头：

```text
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS
Access-Control-Allow-Headers: Content-Type
Access-Control-Max-Age: 86400
```

`OPTIONS` 预检返回 `204`。

### 2.4 文件存储

上传文件保存在 D1 的 `file_chunks` 表中：

- 单块 1MB
- D1 单行上限约 2MB，不能直接把大文件 BLOB 写入一行
- 单文件最大 20MB
- 不使用 R2；当前 Cloudflare 账号未启用 R2
- 读取 BLOB 时 D1 可能返回数字数组，必须转换回 `Uint8Array`
- 元数据表为 `uploaded_files`，分块表为 `file_chunks`

不要重新引入 R2 绑定。

### 2.5 OG 与微信分享

`apps/web/index.html` 已包含：

- `og:title`
- `og:description`
- `og:image`
- `og:image:secure_url`
- `og:type`
- `og:url`
- `og:site_name`
- `twitter:*`
- `itemprop:*`

当前分享封面：

```text
https://inquiry-sys.pages.dev/share-cover.jpg
```

尺寸为 512×512，`og:image:width`、`og:image:height` 已同步。

同时提供 PWA/主屏幕图标：

```text
/manifest.json
/favicon.ico
/favicon-16x16.png
/favicon-32x32.png
/apple-touch-icon.png
/icon-192.png
/icon-512.png
/icon-maskable-192.png
/icon-maskable-512.png
```

微信按 URL 缓存链接卡片，清理微信 App 缓存不能清除微信服务器侧的抓取缓存。

当前自动处理方案：

- 生产环境访问裸域名 `https://inquiry-sys.pages.dev/` 时，`functions/index.js` 会 302 跳转到 `https://inquiry-sys.pages.dev/?v=5`
- `og:url` 已改为 `https://inquiry-sys.pages.dev/?v=5`
- 分享封面使用 `share-cover.jpg`
- `public/_headers` 让首页不缓存 CDN 内容

如果仍显示纯文字：

1. 重新发送 `https://inquiry-sys.pages.dev/?v=5`，不要复制旧的聊天记录
2. 删除旧链接消息后重新发送
3. 若需要再次升级，把 `SHARE_VERSION` 改成 `6`，同时把 `og:url` 改成 `?v=6`，并生成新的 `share-cover-v2.jpg`，重新部署

不要再依赖清理微信 App 缓存来刷新服务器侧抓取结果。

---

## 3. 全新克隆仓库后的本地运行

### 3.1 环境要求

已验证环境：

```text
Node.js v26.14.0
npm 11.21.3
```

建议 Node.js 20+。

只需要 Node/npm 和 Wrangler，不需要本地 PostgreSQL、Redis 或 Docker。

### 3.2 安装依赖

```bash
cd d:/AAA/inquiry-system/apps/api-workers
npm install

cd d:/AAA/inquiry-system/apps/web
npm install
```

### 3.3 初始化本地 D1

```bash
cd d:/AAA/inquiry-system/apps/api-workers
npm run db:migrate:local
```

该命令执行：

```bash
wrangler d1 migrations apply inquiry-db --local
```

会创建：

```text
uploaded_files
file_chunks
file_intents
d1_migrations
```

### 3.4 启动 Workers 后端

终端一：

```bash
cd d:/AAA/inquiry-system/apps/api-workers
npm run dev
```

默认监听：

```text
http://127.0.0.1:8787
```

验证：

```bash
curl http://127.0.0.1:8787/api/health
```

预期：

```json
{"status":"ok","time":"..."}
```

### 3.5 启动前端

终端二：

```bash
cd d:/AAA/inquiry-system/apps/web
npm run dev
```

访问：

```text
http://localhost:5173
```

前端 `/api` 会通过 `vite.config.js` 代理到 `http://localhost:8787`。

验证：

```bash
curl http://127.0.0.1:5173/api/health
```

如需本地预览生产构建：

```bash
cd d:/AAA/inquiry-system/apps/web
npm run build
npm run preview
```

访问：

```text
http://localhost:4173
```

`vite.config.js` 同时为 `server` 和 `preview` 配置了 `/api` 代理，两者都指向 `http://localhost:8787`。

### 3.6 可选：本地模拟 Pages Functions

前提：Workers 后端已在 8787 运行。

```bash
cd d:/AAA/inquiry-system/apps/web
npm run build
wrangler pages dev dist --port 5174
```

验证：

```bash
curl http://127.0.0.1:5174/api/health
```

`wrangler pages dev` 可能提示未设置 `compatibility_date`，使用默认日期，不影响本地运行。

### 3.7 旧版 Express 后端

`apps/api` 是旧版回滚代码，需要 PostgreSQL + Redis，不是当前默认运行方式。

如需运行：

```bash
cd apps/api
npm install
npx prisma migrate dev
npm run dev
```

并自行配置 `apps/api/.env` 中的数据库连接和 Redis 地址。

---

## 4. Cloudflare 部署操作

### 4.1 登录

```bash
npx wrangler login
```

### 4.2 资源

当前资源已创建并写入 `apps/api-workers/wrangler.toml`：

```text
D1 database: inquiry-db
D1 database_id: d689e865-4689-4204-aef4-be027f3dd081
KV namespace binding: CACHE
KV namespace id: d9a5dc32c7dd4edcab41b15249f3aa2f
```

如果换新账号，需要重新创建：

```bash
cd d:/AAA/inquiry-system/apps/api-workers

npx wrangler d1 create inquiry-db
npx wrangler kv namespace create CACHE
```

把命令输出的 ID 回填到 `wrangler.toml`。

不要创建 R2 bucket。

### 4.3 数据库迁移

本地：

```bash
npm run db:migrate:local
```

远程生产：

```bash
npm run db:migrate:remote
```

### 4.4 部署 Workers

```bash
cd d:/AAA/inquiry-system/apps/api-workers
npm run deploy
```

验证：

```bash
curl https://inquiry-api.543633378.workers.dev/api/health
```

### 4.5 部署 Pages

Pages 项目名：

```text
inquiry-sys
```

生产域名：

```text
https://inquiry-sys.pages.dev
```

项目已连接 GitHub 仓库 `main` 分支，推送后会自动构建。

手动部署：

```bash
cd d:/AAA/inquiry-system/apps/web
npm run build
wrangler pages deploy dist --project-name inquiry-sys
```

验证：

```bash
curl https://inquiry-sys.pages.dev/api/health
curl https://inquiry-sys.pages.dev/share-cover.jpg
curl https://inquiry-sys.pages.dev/manifest.json
```

---

## 5. GitHub 操作与已知问题

### 5.1 当前仓库信息

```bash
git -C d:/AAA/inquiry-system remote -v
```

当前 remote：

```text
origin https://gh-proxy.com/https://github.com/fionagithub/inquiry-system.git
```

本地提交身份已设置：

```bash
git config --local user.name
git config --local user.email
```

应输出：

```text
fionagithub
543633378@qq.com
```

提交身份只影响 commit author，不影响登录认证。

### 5.2 HTTPS 推送不能用账号密码

GitHub 已禁止使用账号密码进行 Git HTTPS 操作。账号密码只用于网页登录，不能用于 `git push`。

必须使用以下之一：

1. Git Credential Manager 中保存的 PAT
2. Personal Access Token（PAT）
3. SSH Key

当前机器没有配置 SSH Key。

### 5.3 正常推送

```bash
git -C d:/AAA/inquiry-system status -sb
git -C d:/AAA/inquiry-system push origin main
```

如果使用了旧缓存凭据并出现 `403 Permission denied`，强制打开 Git 登录窗口：

```bash
$env:GCM_INTERACTIVE='always'
git -C d:/AAA/inquiry-system -c credential.interactive=always push origin main
```

窗口中输入：

```text
username: fionagithub
password: <GitHub PAT>
```

PAT 权限要求：

- Classic token：勾选 `repo`
- Fine-grained token：选择仓库 `fionagithub/inquiry-system`，`Contents` 设置为 `Read and write`

不要把 PAT 写入仓库、README、remote URL 或聊天记录。

### 5.4 一次性 PAT 推送（不建议长期使用）

```bash
git -C d:/AAA/inquiry-system push "https://fionagithub:<PAT>@gh-proxy.com/https://github.com/fionagithub/inquiry-system.git" main:main
```

注意：

- `<PAT>` 不是账号密码
- 这种方式不会修改 `origin` 配置
- 命令可能进入 shell 历史，建议优先使用 Git Credential Manager

### 5.5 验证是否真的推送成功

```bash
git -C d:/AAA/inquiry-system status -sb
git -C d:/AAA/inquiry-system log --oneline --decorate -3
git -C d:/AAA/inquiry-system ls-remote origin refs/heads/main
```

成功状态应类似：

```text
## main...origin/main
```

并且本地 `HEAD` 与 `origin/main` 指向同一个提交。

### 5.6 已发生过的 Git 错误

| 现象 | 原因 | 正确处理 |
|---|---|---|
| 本地 ahead 1，但 GitHub 看不到 `apps/api-workers` | 已 commit，但没有 push | 执行 `git push origin main` |
| `Password authentication is not supported` | 用 GitHub 账号密码推送 HTTPS | 改用 PAT 或 SSH |
| `403 Permission denied` | PAT 没有 `repo`/`Contents: write` 权限，或凭据缓存错误 | 重新生成正确权限 PAT，强制交互登录 |
| `db` 分支包含大量 `.wrangler` sqlite/bundle 文件 | 误把本地缓存加入提交 | 不要推送 `db` 分支；保持 `.wrangler/` 在 `.gitignore` 中 |
| `grep` 命令不存在 | PowerShell 没有 GNU grep | 用 `git grep` 或 `Select-String` |

---

## 6. 已解决的技术问题清单

这些问题在本次改造中出现过，避免二次踩坑：

| 问题 | 原因 | 解决 |
|---|---|---|
| `/api/health` 返回 HTML | Pages 没有 `/api` 路由 | 新增 `functions/api/[[path]].js` |
| Pages Function 本地访问 workers.dev 超时 | 本地模拟仍请求生产域名 | 本地 hostname 为 localhost/127.0.0.1 时改用 8787 |
| Worker 编译报 `CORS_HEADERS` 未导出 | `http.js` 中常量未 export | 导出 `CORS_HEADERS` |
| `xlsx` 构建警告 default undefined | 错误使用 default import | 使用 `import * as XLSX from 'xlsx'` |
| 创建询价返回 `null` | 用了错误字段 `last_insert_rowid` | D1 正确字段是 `last_row_id` |
| D1 BLOB 读取类型不对 | D1 读取 BLOB 可能返回数字数组 | 用 `Uint8Array.from()` 转换 |
| R2 无法启用 | 当前 Cloudflare 账号未开通 R2 | 文件改存 D1 分块 |
| `_routes.json` 部署报错 | 早期格式缺少 `version: 1` 或没有包含新路由 | 保留 `"version": 1`，include 包含 `/` 和 `/api/*` |
| 微信清缓存后仍显示纯文字 | 微信服务器按 URL 缓存，App 清缓存无效 | 裸域名 302 到 `?v=5`，并使用 `share-cover.jpg` |
| CDN 仍返回旧 HTML/旧图片 | CDN 缓存 | 首页 `_headers` 禁用缓存，图片/分享 URL 用版本号 |
| Wrangler `deployment list` 偶发 fetch failed | Cloudflare API 网络波动 | 用 `curl` 验证线上地址，不直接判定部署失败 |

---

## 7. 接口说明

健康检查：

```text
GET /api/health
```

询价：

```text
POST /api/inquiries
GET  /api/inquiries
PATCH /api/inquiries/:id/quote
```

文件：

```text
POST   /api/files/upload
POST   /api/files/create-excel
GET    /api/files
GET    /api/files/:id
PUT    /api/files/:id
PATCH  /api/files/:id
GET    /api/files/:id/download
GET    /api/files/:id/raw
GET    /api/files/:id/export
GET    /api/files/:id/intent
PUT    /api/files/:id/intent
DELETE /api/files/:id
```

上传字段名为 `file`，单文件最大 20MB。Excel/CSV 会解析首个工作表并保存到 `columns` / `rows`。
`POST /api/files/create-excel` 请求体 `{ "name": "表格名" }` 创建一个带空白工作表的 Excel 文件并返回详情，前端据此进入文件详情页。
上传时可附带可选字段 `intent`（意向表 JSON 字符串），会与文件一起写入 D1。
`PATCH /api/files/:id` 请求体 `{ "name": "新文件名" }` 用于重命名文件，不会删除关联意向。

### 7.1 文件显示期与数据保留

- 系统设置中以月为单位配置文件列表显示时长，默认 `3个月`，可选 `3个月 / 6个月 / 1年 / 2年`（内部按 90/180/365/730 天计算）
- 文件超过显示时长后，列表不再显示；文件详情直链在数据库清理前仍可访问
- 到期前 `1个月` 每次打开上传页时 Toast 提醒“是否重新设置文件到期时间”，并提供「重新设置」按钮直达系统设置
- 系统设置中可切换“到期前每次访问都提醒”：
  - 开启：每次访问都提醒
  - 关闭：同一天只提醒一次
- D1 数据库在文件创建 `1 年` 后删除 `uploaded_files` 记录和对应 `file_chunks` 分块，`file_intents` 意向数据保留
- 清理逻辑位于 `apps/api-workers/src/cleanup.js`
  - Workers 定时任务每天 `03:00 UTC`（北京时间 11:00）执行一次
  - `GET /api/files` 也会触发一次惰性清理，保证本地/无 cron 环境也能过期删除
- 保留天数由 `FILE_RETENTION_DAYS` 配置，默认 `365`

### 7.2 加工意向与文件关联

- 意向数据存储在 D1 表 `file_intents`，通过 `file_id` 与上传文件一一关联。
- 在意向表单填写后跳到上传页，上传文件时会把意向 JSON 一起提交并入库；也可通过 `PUT /api/files/:id/intent` 后续补充或修改。
- `GET /api/files/:id` 会在 `intent` 字段返回已关联的意向数据，文件详情页据此展示「CNC 加工意向」面板。
- `file_intents` 没有指向 `uploaded_files` 的外键级联删除；文件被删除或到期清理后，意向数据仍保留在数据库中。
- 迁移文件：`0004_file_intents.sql`。

---

## 8. 前端页面

- `/`：引导首页，背景色 `#154973`；仅保留“录入加工意向”入口；右上角“跳过”可直接进入上传文件页面；中间展示五轴加工动态 SVG（`public/five-axis-milling.svg`）
- 全局页面背景为 `#154973`；需要返回的页面（文件详情、加工意向、系统设置）统一在顶栏「客户询价系统」左侧显示返回图标按钮，页面内不再单独放置返回按钮
- `/intent`：CNC 加工意向表，全部字段选填，采用文件详情页风格的卡片布局；支持微信/手机定位（定位坐标经免费无密钥的 BigDataCloud 逆地理编码显示中文地址文字，打开地图时 WGS-84 转 GCJ-02）、手动保存、自动本地保存、跳过上传；不依赖任何商业地图 Key；手机端超出屏幕的卡片默认折叠，向下滚动进入视口时自动展开
- `/upload`：上传文件/图片，也可点击「创建Excel」输入文件名后进入详情页录入内容；按系统设置显示未到期文件记录；如果已填写意向，会显示摘要和编辑入口
- `/files/:id`：文件详情；文件名可直接编辑并用「保存」提交；Excel 文件内嵌 `x-data-spreadsheet` 在线编辑器（工具栏/公式栏/多工作表/公式/插入行列），修改后点「保存」写回后端；支持导出 Excel、下载、图片/PDF 预览
- `/settings`：自动本地缓存间隔、文件列表显示时长（3个月/6个月/1年/2年）、到期 Toast 开关和草稿清理

意向数据会暂存到浏览器 `localStorage` 的 `cnc-intent-form` 中；上传文件时一并提交到后端并关联到该文件，上传成功后本地缓存会被清除。文件详情页可查看已关联的意向内容。

---

## 9. 提交信息规范

提交信息应让后来者能看出“为什么改”，而不是只写“update”。

推荐格式：

```text
type: 简短说明

- 关键需求/问题
- 采取的方案
- 影响范围
```

示例：

```bash
git commit -m "fix: use local API origin in Pages dev" -m "Pages Function previously always proxied to workers.dev, which timed out locally. Use 127.0.0.1:8787 when hostname is localhost/127.0.0.1; production remains unchanged."
```

本轮关键提交：

```text
b6cfb36 fix: use local API origin in Pages dev
39a0b89 fix: strengthen share metadata for WeChat
e81619b fix: version og:image url
8cb6004 feat: add Open Graph metadata and cover image
a81d428 feat: use relative /api base in web client
2ccf68f feat: proxy Pages /api routes to Workers
8410925 chore: remove temporary Cloudflare subdomain file
e38b1d4 Cloudflare 当前可用的部署方案（Pages、Workers、Containers、D1/Hyperdrive 的最新状态）
```

---

## 10. 数据说明

- 旧 PostgreSQL 数据没有自动迁移到 D1
- 当前 D1 是生产数据库
- 本地 D1 状态位于 `apps/api-workers/.wrangler/`，已加入 `.gitignore`
- 上传文件二进制保存在 `file_chunks`，不要提交 `.wrangler` 下的 sqlite 文件
- 生产环境请妥善保管 Cloudflare API Token、GitHub PAT，不要提交到仓库
