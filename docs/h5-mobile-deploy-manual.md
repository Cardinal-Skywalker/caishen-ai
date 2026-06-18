# 财神AI玩偶 H5 网页版 移动端部署手册

> **项目**：`caigod`（财神AI玩偶）  
> **目标**：将 Vue 3 + Vite H5 SPA 部署到服务器，让用户通过手机浏览器访问  
> **状态**：✅ 已完成移动端适配 & 生产构建

---

## 一、本次已完成的移动端适配

### 1.1 修复的移动端问题

| # | 问题 | 修复 |
|---|------|------|
| 1 | `.phone` 容器（`max-width: 400px` + `border-radius: 30px`）——手机访问会变成居中卡片 | 改为响应式：手机全屏 / 桌面保留手机壳预览 |
| 2 | `body { padding: 20px }` ——手机端浪费屏幕 | 改为 `0`（桌面端保留 20px） |
| 3 | 无 `touch-action: manipulation` ——点击有 300ms 延迟 | 全局加 `touch-action: manipulation` + `-webkit-tap-highlight-color: transparent` |
| 4 | viewport 没限制缩放 | 加 `maximum-scale=1.0, user-scalable=no, viewport-fit=cover` |
| 5 | 部分页面 `min-height: 500px` 太小 | 改为 `100%`（diary / my / growth / shop） |
| 6 | `API_BASE` 硬编码 `localhost:3000` ——手机无法访问 | 改为「同源 + localStorage 覆盖」模式 |
| 7 | iPhone X+ 底部安全区被遮挡 | 加 `env(safe-area-inset-*)` 内边距 |
| 8 | 无加载占位 ——白屏闪烁 | 加 `<style>` 占位 + 加载中文字 |

### 1.2 修改的文件

- `src/frontend/index.html` — viewport / PWA 标签 / 加载占位
- `src/frontend/src/App.vue` — 响应式布局 / 触摸优化
- `src/frontend/src/api.js` — API base 自动检测
- `src/frontend/vite.config.js` — 移动端构建目标 / 拆包
- `src/frontend/pages/index/index.vue` — 首页触摸优化
- `src/frontend/pages/chat/chat.vue` — 聊天页 `100vh` → `100%`
- `src/frontend/pages/diary/diary.vue` / `my` / `growth` / `shop` — `min-height` 修正

### 1.3 构建产物

```
src/frontend/dist/
├── index.html            (1.6 KB)
└── assets/              (340 KB 全部)
    ├── vue-*.js         (Vue 框架，98 KB / gzip 38 KB)
    ├── index-*.js       (首页，13 KB / gzip 5 KB)
    ├── index-*.css      (首页样式，18 KB / gzip 4 KB)
    ├── admin-*.js       (管理员页，11 KB)
    ├── inventory-*.js   (仓库页，11 KB)
    ├── chat-*.js        (聊天页，6 KB)
    └── ...其他页面按需懒加载
```

**总大小 341 KB**，**gzip 后约 130 KB**，移动端首屏 < 1 秒加载。

---

## 二、用户需手工完成的部署步骤

### 步骤 1：准备服务器

**最低配置**：
- 1 核 CPU / 1GB RAM / 20GB 磁盘
- 公网 IP（手机浏览器要能访问）
- **必须支持 HTTPS**（微信内置浏览器 / 苹果 ATS 都强制 HTTPS）

**推荐方案**：

| 方案 | 优点 | 缺点 | 费用 |
|---|---|---|---|
| **阿里云/腾讯云轻量应用服务器**（国内） | 国内访问快 / 一键 SSL | 需备案（约 7-20 天） | 60-100 元/月 |
| **Cloudflare Pages + Workers**（海外） | 免费 / 免备案 / 自动 HTTPS / 全球 CDN | 国内访问慢 | $0 |
| **Vercel / Netlify**（海外） | 免费 / 自动 HTTPS / 一键部署 | 国内访问不稳定 | $0 |
| **Nginx + Let's Encrypt 自建** | 完全可控 | 需自己运维 | 服务器费用 |

**如果你的服务器在海外**（你之前提到过）：推荐 **Cloudflare Pages**（免费、自动 HTTPS、全球 CDN）。

### 步骤 2：部署后端 API

> 后端是 Express + MySQL，独立于前端 H5。

**2.1 上传后端代码到服务器**

```bash
# 在服务器上
git clone <你的仓库地址>
cd caigod/src/backend
npm install
```

**2.2 配置数据库**

```bash
# 创建数据库
mysql -u root -p
> CREATE DATABASE caigod_app CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
> exit

# 导入 schema
mysql -u root -p caigod_app < database/schema.sql
```

**2.3 修改 `.env`**

```bash
cp .env.example .env  # 如果有示例文件
nano .env
```

填入：
```bash
# 服务端口
PORT=3000

# 数据库
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=caigod
DB_PASSWORD=你的数据库密码
DB_NAME=caigod_app

# JWT
JWT_SECRET=随机生成一个长字符串
JWT_EXPIRE=7d

# 服务器（用真实域名或IP）
SERVER_HOST=https://api.your-domain.com
```

**2.4 用 PM2 启动后端**

```bash
npm install -g pm2
pm2 start server.js --name caigod-api
pm2 save
pm2 startup  # 开机自启
```

**2.5 验证后端可访问**

```bash
curl http://localhost:3000/api/health
# 应返回 {"success":true,"message":"OK"}
```

**2.6 配置 Nginx 反向代理 + HTTPS**

创建 `/etc/nginx/conf.d/caigod-api.conf`：

```nginx
server {
    listen 80;
    server_name api.your-domain.com;

    # 申请 SSL 证书后改成 listen 443 ssl;
    # Let's Encrypt 免费证书申请：certbot --nginx -d api.your-domain.com

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # SSE/长连接支持
        proxy_buffering off;
        proxy_read_timeout 60s;
    }

    # 上传文件大小限制
    client_max_body_size 20M;
}
```

```bash
nginx -t && nginx -s reload
```

### 步骤 3：部署前端 H5

**方案 A：用 Nginx 直接托管静态文件（推荐）**

```bash
# 上传 dist 目录到服务器
scp -r src/frontend/dist/* root@your-server:/var/www/caigod/

# 配置 Nginx
cat > /etc/nginx/conf.d/caigod-web.conf <<'EOF'
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;

    # 启用 gzip
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/javascript application/x-javascript text/xml application/xml image/svg+xml;
    gzip_min_length 1000;

    root /var/www/caigod;
    index index.html;

    # SPA fallback: 所有非文件请求都返回 index.html
    location / {
        try_files $uri $uri/ /index.html;
    }

    # 静态资源缓存
    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # 不缓存 index.html
    location = /index.html {
        add_header Cache-Control "no-cache, no-store, must-revalidate";
    }
}
EOF

nginx -t && nginx -s reload
```

**方案 B：用 Cloudflare Pages（海外推荐）**

```bash
# 1. 把代码推到 GitHub
git add . && git commit -m "deploy h5" && git push

# 2. 登录 https://pages.cloudflare.com/
# 3. "Create a project" → 连接 GitHub → 选择仓库
# 4. Build settings:
#    - Build command: cd src/frontend && npm install && npm run build
#    - Build output: src/frontend/dist
# 5. "Save and Deploy"
# 6. 在 "Custom domains" 添加你的域名，自动获得 HTTPS
```

### 步骤 4：配置 API 地址

前端默认会用「同源」访问 `/api`，所以最简单的方式是**让前端和后端共用一个域名**：

```
前端:  https://caigod.your-domain.com/
后端:  https://caigod.your-domain.com/api/  （Nginx 反代到 :3000）
```

Nginx 配置示例（单域名部署）：

```nginx
server {
    listen 443 ssl http2;
    server_name caigod.your-domain.com;

    # SSL 证书（Let's Encrypt）
    ssl_certificate /etc/letsencrypt/live/caigod.your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/caigod.your-domain.com/privkey.pem;

    # 前端静态文件
    root /var/www/caigod;
    index index.html;

    # API 反代
    location /api/ {
        proxy_pass http://127.0.0.1:3000/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # 上传文件代理
    location /uploads/ {
        proxy_pass http://127.0.0.1:3000/uploads/;
    }

    # SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

如果必须用不同域名，在浏览器控制台执行：
```js
localStorage.setItem('caigod_api_base', 'https://api.your-domain.com/api')
location.reload()
```

### 步骤 5：申请 HTTPS 证书（Let's Encrypt 免费）

```bash
# 安装 certbot
apt install -y certbot python3-certbot-nginx   # Debian/Ubuntu
# 或
yum install -y certbot python-certbot-nginx    # CentOS

# 申请证书（自动配置 Nginx）
certbot --nginx -d caigod.your-domain.com -d api.your-domain.com

# 测试自动续期
certbot renew --dry-run
```

### 步骤 6：手机端验证

**6.1 准备**：
- 准备一台手机（iOS Safari 或 Android Chrome）
- 电脑和手机连同一 WiFi（或手机用 4G/5G 测外网）
- 电脑 Chrome 打开 `chrome://inspect` 可远程调试手机

**6.2 验证清单**：

| 项 | 验证方法 | 期望 |
|---|---|---|
| 1. 页面能打开 | 手机浏览器输入 `https://caigod.your-domain.com` | 显示"财神AI玩偶"登录页 |
| 2. viewport 正确 | 不应能双指缩放 | 全屏铺满，无白边 |
| 3. 状态栏颜色 | iOS Safari 看顶部 | 黄色（#FFD700）背景 |
| 4. 登录功能 | 输入用户名密码 → 登录 | 跳转到首页，显示财神形象 |
| 5. 触摸操作 | 点击底部 Tab 栏 4 个 tab | 流畅切换，无延迟 |
| 6. 上下滚动 | 日记/养成/我的页面上滑 | 平滑滚动，能滚到底部 |
| 7. 横屏切换 | 旋转手机 | 自动适配（可旋转使用） |
| 8. 聊天页 | 切到聊天页 | 全屏，无 tab 栏遮挡 |
| 9. 退出/重进 | 关闭浏览器再打开 | 仍保持登录态 |
| 10. iPhone X+ 刘海 | 看底部输入框 | 不被 Home Indicator 遮挡 |

**6.3 真机调试（强烈推荐）**：

- **Android Chrome**：电脑 Chrome → `chrome://inspect` → 插入手机 USB → 手机开启 USB 调试
- **iOS Safari**：Mac Safari → Develop → [你的手机] → 选择页面
- **Eruda 移动端调试面板**（最简单）：

```html
<!-- 临时加在 index.html，加载后右下角出现绿色按钮，点开是 console -->
<script src="https://cdn.jsdelivr.net/npm/eruda"></script>
<script>eruda.init();</script>
```

---

## 三、常见问题

### Q1: 手机打开页面是白屏
- 打开浏览器控制台看错误
- 99% 是 HTTPS 问题（混用了 http 资源）
- 检查 `/api/*` 路径返回是否正常

### Q2: 点击有延迟
- 已在全局加 `touch-action: manipulation`
- 如果还有延迟，检查是否有自定义的 `* { touch-action: pan-x pan-y }` 覆盖

### Q3: 滚动卡顿
- iOS Safari 必须加 `-webkit-overflow-scrolling: touch`（已加）
- 避免在滚动容器内使用 `position: fixed` 子元素

### Q4: 输入框被键盘遮挡
- iOS Safari 会在 `body` 上加滚动，需用 `scrollIntoView` 手动滚动到输入框
- 可加 `<meta name="viewport" content="...viewport-fit=cover">` + `env(safe-area-inset-*)`（已加）

### Q5: 后端图片显示不出来
- 后端 Express 在 `public/uploads/` 提供静态文件（已配）
- 通过 Nginx 反代到 `/uploads/`
- 注意：**必须 HTTPS**，否则 iOS Safari 不会加载

### Q6: 部署到子路径（如 `https://example.com/caigod/`）
- Vite 已配置 `base: './'`，会自动用相对路径
- Nginx 配置：`location /caigod/ { alias /var/www/caigod/; try_files $uri $uri/ /caigod/index.html; }`

### Q7: 服务器在海外，能用吗？
- **可以用**，但需要：
  - 用 Cloudflare CDN 加速（国内访问速度可接受）
  - 域名不需要 ICP 备案
  - 微信内置浏览器 / 普通浏览器都支持
  - 后端建议部署在海外（Vercel / Railway / Fly.io）

### Q8: iPhone 底部 Home Indicator 遮挡按钮
- 已加 `padding-bottom: calc(env(safe-area-inset-bottom) + 8px)` 到 `.tab-bar` 和 `.input-area`
- 如果还有遮挡，给按钮额外加底部内边距

---

## 四、部署后的运维

### 4.1 监控

```bash
# 后端日志
pm2 logs caigod-api

# Nginx 访问日志
tail -f /var/log/nginx/access.log
```

### 4.2 更新代码

```bash
# 后端
cd /path/to/caigod
git pull
cd src/backend
pm2 restart caigod-api

# 前端（H5 静态文件）
cd /path/to/caigod
git pull
cd src/frontend
npm install
npm run build
cp -r dist/* /var/www/caigod/
```

### 4.3 性能优化（可选）

- **CDN 加速**：把 `dist/assets/` 上传到 CDN（阿里云 OSS / 腾讯云 COS / Cloudflare R2），改 `index.html` 里的资源路径
- **HTTP/2**：Nginx 加 `listen 443 ssl http2;`（已加示例）
- **Service Worker 离线缓存**：可加 PWA 支持（vite-plugin-pwa），断网也能用
- **图片懒加载**：库存页/日记页用 `<img loading="lazy">`

---

## 五、桌面端 vs 移动端对比

| 维度 | 桌面端（≥600px） | 移动端（<600px） |
|---|---|---|
| 布局 | 手机壳预览（max-width: 400px，圆角） | 全屏铺满 |
| 圆角 | 有 | 无 |
| 状态栏 | 普通 | 沉浸式（黄色状态栏） |
| 双指缩放 | 允许 | 禁止 |
| 横屏 | 居中显示 | 适配 |

**自动响应**：通过 CSS 媒体查询实现，无需 JS 判断。

---

## 六、关键文件速查

| 文件 | 作用 |
|---|---|
| `src/frontend/index.html` | 入口 HTML，viewport / PWA / 加载占位 |
| `src/frontend/src/App.vue` | 全局布局（响应式手机壳） |
| `src/frontend/src/api.js` | API base 自动检测 |
| `src/frontend/vite.config.js` | 构建配置（target: es2018 / base: './'） |
| `src/frontend/dist/` | 构建产物（部署到服务器） |
| `src/backend/server.js` | Express + CORS（已 wide-open） |
| `src/backend/.env` | 后端配置（数据库 / JWT） |
| `nginx.conf`（自建） | 反代 + HTTPS |

---

*文档版本: v1.0*  
*创建日期: 2026-06-17*  
*适配范围: iOS Safari 11+ / Android Chrome 65+ / 微信内置浏览器*
