# 客户询价系统

前端 Vue 3 + Vue Router + Axios，后端 Cloudflare Workers，数据库 Cloudflare D1（SQLite），缓存 Cloudflare KV，上传文件以分块形式保存在 D1。原 Express + PostgreSQL + Redis 版本保留在 `apps/api`，用于本地或回滚。

## 技术栈

- 前端：Vue 3 + Vite + Vue Router 4 + Axios，纯 JavaScript
- 后端：Cloudflare Workers，纯 JavaScript（ESM）
- 数据库：Cloudflare D1（SQLite）
- 缓存：Cloudflare KV（列表缓存，TTL 最少 60 秒）
- 文件存储：D1 分块（单块 1MB，规避 D1 单行 2MB 限制）
- 部署：Wrangler

## 目录结构

```
inquiry-system/
├── docker-compose.yml
├── apps/
│   ├── web/          # Vue 3 前端
│   │   ├── src/
│   │   │   ├── views/Home.vue          # 首页：上传文件/图片 + 上传记录表格
│   │   │   ├── views/FileDetail.vue    # 文件详情：表格视图/卡片视图 + 导出 Excel
│   │   │   ├── router/index.js
│   │   │   ├── api/request.js
│   │   │   ├── utils/file.js
│   │   │   └── assets/main.css
│   │   ├── nginx/default.conf
│   │   └── Dockerfile
│   ├── api/          # 旧版 Express 后端（保留用于本地/回滚）
│   │   ├── src/
│   │   ├── prisma/
│   │   └── Dockerfile
│   └── api-workers/  # 当前 Workers 后端
│       ├── src/
│       │   ├── worker.js
│       │   ├── routes/
│       │   ├── cache.js
│       │   └── db.js
│       ├── migrations/0001_init.sql
│       └── wrangler.toml
```

## 一键启动（推荐）

前置：已安装 Docker Desktop 并启动。

```bash
cd inquiry-system
docker compose up -d --build
```

启动后访问：

- 前端页面：http://localhost:8080
- 后端健康检查：http://localhost:3000/api/health

停止：

```bash
docker compose down
```

停止并删除数据卷（清空数据库）：

```bash
docker compose down -v
```

## 本地开发模式（热更新）

只把数据库和缓存跑在容器里，前后端在本机用 Node 跑。

1. 启动中间件（db 与 redis 已映射到本机 127.0.0.1）：

```bash
docker compose up -d db redis
docker compose ps          # 等 db 显示 healthy 再继续
```

2. 后端（终端一）：

```bash
cd apps/api
npm install
npx prisma migrate dev --name init
npm run dev
```

`apps/api/.env` 已指向 localhost，`npm run dev` 会自动读取，无需再传环境变量。

3. 前端（终端二）：

```bash
cd apps/web
npm install
npm run dev
```

访问 http://localhost:5173 。前端统一使用同域相对路径 `/api`：本地开发时由 `vite.config.js` 代理到 8787，生产环境由 Pages Function 代理到 Workers 后端。

Pages 部署同时包含 `functions/api/[[path]].js`，会把 `https://inquiry-sys.pages.dev/api/*` 代理到 Workers 后端，便于用同域 `/api/health` 做健康检查。使用 `wrangler pages dev` 本地模拟时，该代理会自动指向 `http://127.0.0.1:8787`。

## Workers 后端本地开发（当前版本）

```bash
cd apps/api-workers
npm install
npm run db:migrate:local
npm run dev
```

Workers 默认监听 8787。浏览器访问 http://localhost:5173 即可联调 Workers + D1 + KV。

## 部署到 Cloudflare

前置：`npx wrangler login` 完成登录。

```bash
cd apps/api-workers

# 首次部署前创建资源，并把输出中的 ID 回填到 wrangler.toml
npx wrangler d1 create inquiry-db
npx wrangler kv namespace create CACHE

npm run db:migrate:remote
npm run deploy
```

D1 初始化为空表，旧 PostgreSQL 数据需单独导出导入；上传文件按 1MB 分块存入 D1。KV 缓存 TTL 最少 60 秒。

## 接口说明

- `GET  /api/health` 健康检查
- `POST /api/inquiries` 客户提交询价，body：`{ productName, spec?, quantity?, contact?, remark? }`
- `GET  /api/inquiries` 查询询价列表（带 KV 缓存，TTL 最少 60 秒）
- `PATCH /api/inquiries/:id/quote` 后台报价，body：`{ price, quoteNote? }`

### 文件上传与详情

- `POST   /api/files/upload` 上传文件或图片（multipart/form-data，字段名 `file`，单文件 ≤ 20MB）
  - 上传 Excel / CSV 会自动解析首个工作表（首行为表头），保存为 `columns` / `rows`
- `GET    /api/files` 上传记录列表（带 KV 缓存，TTL 最少 60 秒）
- `GET    /api/files/:id` 文件详情（含解析出的 `columns`、`rows`，用于表格/卡片视图）
- `PUT    /api/files/:id` 保存更新表格数据，body：`{ columns, rows }`，同时重新生成 D1 中的 Excel 文件
- `GET    /api/files/:id/download` 下载原文件（累计下载次数）
- `GET    /api/files/:id/raw` 在线预览原文件（图片 / PDF）
- `GET    /api/files/:id/export` 将解析出的表格数据导出为 Excel
- `DELETE /api/files/:id` 删除上传记录及 D1 中的文件分块

### 前端页面

- `/`：上传文件/图片、上传记录表格，点击文件名或「详情」通过路由进入详情页
- `/files/:id`：文件详情页
  - 表格视图：在线 Excel 风格网格（列标 A/B/C、行号、公式栏、区域选中高亮、选中区域计数/求和/平均值状态栏），支持：
    - 单元格编辑、方向键/Tab/Enter/Home/End/PageUp/PageDown 导航、Shift+点击或拖拽选择区域
    - 复制/剪切/粘贴（含 TSV 多单元格、可自动扩展行列）、清除内容、撤销/重做（最多 100 步）
    - 自动求和、向下/向右填充、按当前列升序/降序排序、Ctrl+F 搜索、Ctrl+S 保存
    - 新增/删除行、新增/删除列，单击表头字段名即可重命名（重命名时自动迁移整列数据）
  - 卡片视图：每条记录以卡片展示，全部字段值和字段名（含主字段名）均可编辑，也可新增字段
  - 编辑完成后点击「保存更新文件」更新数据库并重新生成保存的 Excel 文件
  - 自动本地缓存：默认每 2 分钟自动将当前文件数据缓存到浏览器 localStorage，页面意外关闭后可恢复草稿
  - 支持关键字搜索、导出 Excel、下载原文件，图片/PDF 支持在线预览
- `/settings`：系统设置页，可配置自动本地缓存间隔（分钟，默认 2 分钟）以及清空本地缓存草稿

## 说明

- 容器内数据库连接地址用服务名 `db`，本机开发用 `localhost`。
- 生产环境请修改数据库密码，并通过环境变量注入，不要把真实密码提交到仓库。
- 数据通过命名卷 pg_data、redis_data 持久化，容器重建不丢数据。
- 上传的原始文件保存在 `uploads` 目录（容器内为 `/app/uploads`，由命名卷 `uploads_data` 持久化）。
