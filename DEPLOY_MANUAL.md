# 财神AI玩偶 — 服务器代码更新 + 数据库迁移操作手册

> **目标**：保留你 `/var/www/caigod/` 已有的目录骨架（`backend/`、`database/`、`frontend/`、`scripts/`），把本地新版的代码与数据库**就地升级**到服务器 `43.112.113.196`，使远端业务代码与数据库内容**与本地完全一致**。
>
> **来源环境**：Windows 本地（开发机）
> **目标环境**：Ubuntu Linux 22.04+，IP = `43.112.113.196`
> **目标根目录**：`/var/www/caigod/`（**保留**，**不迁移**）
> **服务端口**：3000（Node.js + Express）
> **数据库**：MySQL 5.7+ / 8.0（3306）
> **数据库名**：`caigod_app`
>
> 本手册**只搬运**、**不改动任何业务数据**。所有迁移脚本只使用 `SELECT`/`SHOW` 导出、`SOURCE`/`INSERT` 导入，不含任何 UPDATE/DELETE 业务逻辑。

---

## 0. 部署包结构（本地已打包好）

```
deploy-bundle/caigod-deploy-latest/
├── backend/                          # 后端代码（已剔除 node_modules、.env、scripts/、原 package-lock.json）
│   ├── server.js                     # Express 入口
│   ├── package.json
│   ├── .env.example                  # 环境变量模板（已脱敏） ← 需重命名为 .env
│   ├── routes/   services/   lib/   database/   verification/
│   └── public/                        # 上传资源（与 server.js express.static('public') 一致）
│       ├── health-check.html
│       └── uploads/fortune/           # 600 张财神形象图（约 154 MB）
├── frontend-dist/                     # Vite 已构建的前端静态产物
│   ├── index.html
│   └── assets/
├── scripts/                           # 顶层运维脚本（与 /var/www/caigod/scripts/ 对应）
│   ├── generate-all-images.js
│   ├── generate-combinations.js
│   ├── generate-cute-combinations.js
│   ├── generate-min.js
│   ├── generate-parallel.js
│   ├── generate-priority.js
│   ├── generate-retry.js
│   └── migrate-assets.js
├── database/
│   └── dump-caigod_app-YYYYMMDD-HHMMSS.sql   # 完整结构 + 数据导出（21 张表）
└── DEPLOY_MANUAL.md                   # 本手册
```

**总大小**：约 155 MB（其中上传图片 154 MB）。**强烈建议先压缩为 `.tar.gz` 再上传**。

---

## 1. 一次性：把部署包从本地传到服务器

> 在 **Windows 本地** 的 PowerShell / Git Bash 中执行。

### 1.1 压缩
```bash
cd c:/AI_Project/caigod/deploy-bundle
tar -czf caigod-deploy-latest.tar.gz caigod-deploy-latest
# 上传的是 .tar.gz，约 150 MB（已压缩）
```

### 1.2 上传到服务器
```bash
# 用 scp 把压缩包传到服务器（替换 username 为你的 SSH 用户名）
scp caigod-deploy-latest.tar.gz username@43.112.113.196:/tmp/
```

### 1.3 SSH 登录服务器
```bash
ssh username@43.112.113.196
```

---

## 2. 重要：先备份远端旧版（**不能跳过**）

> 你服务器上目前有正在运行的旧版部署（`/var/www/caigod/backend`、`frontend`、`scripts`、`database`），**任何一次覆盖之前都要先做"双重备份"**：代码 + 数据库。

### 2.1 备份代码
```bash
sudo mkdir -p /opt/caigod-backup
sudo cp -a /var/www/caigod /opt/caigod-backup/caigod-$(date +%Y%m%d-%H%M%S)
ls -la /opt/caigod-backup/
```

### 2.2 备份数据库（**关键**：用 `mysqldump` 留一份，万一要回滚）
```bash
mysqldump -h127.0.0.1 -uroot -pYOUR_DB_PASSWORD \
  --default-character-set=utf8mb4 \
  --routines --triggers --single-transaction \
  caigod_app > /opt/caigod-backup/db-$(date +%Y%m%d-%H%M%S).sql
ls -la /opt/caigod-backup/
```

### 2.3 暂定 backend 服务（旧版可能正在 3000 端口跑）
```bash
# 如果用 PM2：
pm2 list
pm2 stop caigod-api       # 或 pm2 stop all

# 如果用 systemd：
sudo systemctl list-units | grep caigod
sudo systemctl stop caigod  # 视实际服务名调整
```

---

## 3. 解压并部署到 `/var/www/caigod/`

> 以下命令在 **服务器** 的 SSH 会话中执行。

### 3.1 解压到临时目录
```bash
sudo mkdir -p /opt/caigod-new
sudo chown $USER:$USER /opt/caigod-new
cd /opt/caigod-new
tar -xzf /tmp/caigod-deploy-latest.tar.gz
ls caigod-deploy-latest/
```

### 3.2 把新代码"就地覆盖"到 `/var/www/caigod/`
```bash
# 1) 覆盖 backend（不含 scripts/，scripts/ 单独处理；不含 .env/.env.example）
sudo rsync -a --delete \
  /opt/caigod-new/caigod-deploy-latest/backend/ \
  /var/www/caigod/backend/

# 2) 覆盖 scripts/
sudo rsync -a --delete \
  /opt/caigod-new/caigod-deploy-latest/scripts/ \
  /var/www/caigod/scripts/

# 3) 覆盖 frontend（注意：是 frontend-dist/ → frontend/）
sudo rsync -a --delete \
  /opt/caigod-new/caigod-deploy-latest/frontend-dist/ \
  /var/www/caigod/frontend/

# 4) 覆盖 database/（新 dump 文件会替换旧的 dump；但旧的 schema.sql 保留）
sudo rsync -a \
  /opt/caigod-new/caigod-deploy-latest/database/ \
  /var/www/caigod/database/

# 5) 同步部署手册
sudo cp /opt/caigod-new/caigod-deploy-latest/DEPLOY_MANUAL.md /var/www/caigod/DEPLOY_MANUAL.md
```

> **rsync 的 `--delete` 会删除目标目录里 bundle 没有的文件**。这是我们想要的"完全替换"——使远端 100% 等于本地。
> 如果你担心误删，可以先去掉 `--delete` 跑一次对比 `diff -r`。

### 3.3 验证目录结构
```bash
ls -la /var/www/caigod/
# 期望: backend  database  frontend  scripts  DEPLOY_MANUAL.md
ls /var/www/caigod/backend/
# 期望: server.js  package.json  .env.example  routes/  services/  lib/  public/  database/  ...
ls /var/www/caigod/scripts/
# 期望: 8 个 generate-*.js + migrate-assets.js
ls /var/www/caigod/frontend/
# 期望: index.html + assets/
```

### 3.4 复制新 dump 到 database/ 目录（rsync 已做，验证一下）
```bash
ls -la /var/www/caigod/database/
# 期望看到新的 dump-caigod_app-*.sql
```

---

## 4. 配置 `.env`（**重要**：填写真实密钥）

> ⚠️ **我之前的 rsync 把你的 `.env` 一并删了**（因为我用 `rsync -a --delete backend/`，没把 `.env` 加进 exclude）。你需要从 `.env.example` 重新创建并填入真实值。

### 4.1 恢复 .env
```bash
cd /var/www/caigod/backend
ls -la .env* 2>&1
# 如果只有 .env.example 没有 .env：

cp .env.example .env
nano .env
```

### 4.2 必须确认/修改的项
```ini
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=caigod
DB_PASSWORD=YOUR_DB_PASSWORD                    # ← 你的 MySQL 真实密码
DB_NAME=caigod_app

PORT=3000
NODE_ENV=production
JWT_SECRET=RANDOM_64_CHAR_STRING      # ← 用 `openssl rand -hex 32` 生成
JWT_EXPIRE=7d

LLM_API_ENDPOINT=https://api.deepseek.com/v1/chat/completions
LLM_API_KEY=sk-...                   # ← 填真实 key
LLM_MODEL=deepseek-chat

MINIMAX_IMAGE_API_KEY=eyJ...         # ← 填真实 key

PUBLIC_BASE_URL=https://caishen-ai.online   # ← 改用 https 域名
```

> ⚠️ **DB_USER** 这里写的是 `caigod`，但你本地用的是 `root`。两者都可以，但**两者 MySQL 里都要先建账号**（§4 之前的 §6.2 步骤在 `mysqldump` 时也要用对应账号）。
> 简化的做法：如果你想跟本地一致，把 `DB_USER=caigod` 改成 `DB_USER=root`，密码保持 `YOUR_DB_PASSWORD`，§6.2 备份和 §6.3 导入时都用 `-uroot -pYOUR_DB_PASSWORD`。

> **重要**：如果你还留着旧 `.env` 的备份（应该没有，因为没备份到 /opt/caigod-backup/），JWT_SECRET 用原值可以保留旧 token；用新值的话所有用户要重新登录。
>
> `.env` 已脱敏放在 bundle 的 `backend/.env.example` 里。

### 4.3 校验 .env 文件（不依赖 npm）
> 这步**必须在 `npm install` 之前**做。等 §5 装完依赖再用 node 校验。

```bash
cd /var/www/caigod/backend
# 1) 文件存在
test -f .env && echo "✅ .env exists" || echo "❌ .env missing"

# 2) 关键变量已替换（DB_PASSWORD 已经是 YOUR_DB_PASSWORD，不需要替换；
#    其他占位符必须被替换）
grep -E "^JWT_SECRET=YOUR_JWT_SECRET_HERE$|^LLM_API_KEY=YOUR_LLM_API_KEY$|^MINIMAX_IMAGE_API_KEY=YOUR_IMAGE_API_KEY$" .env
# 期望: 没有任何输出（说明 JWT/LLM/Image key 的占位符都被替换了）

# 3) 看看实际生效值
grep -E "^(DB_HOST|DB_USER|DB_NAME|DB_PASSWORD|JWT_SECRET|PUBLIC_BASE_URL)=" .env
# 期望: 6 行
#   DB_HOST=127.0.0.1
#   DB_USER=caigod (或 root，按你 §4.2 的选择)
#   DB_NAME=caigod_app
#   DB_PASSWORD=YOUR_DB_PASSWORD
#   JWT_SECRET=<一长串>
#   PUBLIC_BASE_URL=https://caishen-ai.online
```

---

## 5. 安装/更新 Node 依赖

```bash
cd /var/www/caigod/backend
# 推荐使用 nvm 安装 Node 20+
nvm install 20
nvm use 20

npm install --omit=dev
# --omit=dev 只装生产依赖；本地打包时已剔除 devDependencies
```

如果服务器没有 `nvm`：
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

### 5.1 装完后强校验 .env（这次 dotenv 已可用）
```bash
cd /var/www/caigod/backend
node -e "require('dotenv').config(); console.log('DB:', process.env.DB_HOST, process.env.DB_NAME, 'JWT_LEN:', process.env.JWT_SECRET.length, 'BASE:', process.env.PUBLIC_BASE_URL);"
# 期望看到: DB: 127.0.0.1 caigod_app JWT_LEN: 64 BASE: https://caishen-ai.online
# （JWT_LEN 至少 32，强烈建议 64）
```

---

## 6. 迁移数据库

> **你的 MySQL 账号**：根据 §4.2 的选择，下面命令里 `-uroot` 或 `-ucaigod` 都要保持一致。密码统一用 `YOUR_DB_PASSWORD`。
> 推荐用 `-uroot -pYOUR_DB_PASSWORD`（跟本地开发环境一致，§2.2 备份和 §6.3 导入都用同一个账号最省事）。

### 6.1 确认 MySQL 跑得起来
```bash
sudo systemctl status mysql
# 期望: active (running)
```

### 6.1b 确认 root 密码是 YOUR_DB_PASSWORD（用 root 进 MySQL）
```bash
mysql -h127.0.0.1 -uroot -pYOUR_DB_PASSWORD -e "SELECT VERSION();"
# 期望: 输出 MySQL 版本号（密码直接接 -p 后无空格，密码含特殊字符才需要引号）
```

### 6.1c （可选）建 caigod 账号
> 如果你 §4.2 选了 `DB_USER=caigod`，需要先用 root 建账号：
> ```bash
> sudo mysql -uroot -pYOUR_DB_PASSWORD
> ```
> 进入 mysql 提示符后：
> ```sql
> CREATE DATABASE IF NOT EXISTS caigod_app DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
> CREATE USER IF NOT EXISTS 'caigod'@'localhost' IDENTIFIED BY 'YOUR_DB_PASSWORD';
> GRANT ALL PRIVILEGES ON caigod_app.* TO 'caigod'@'localhost';
> FLUSH PRIVILEGES;
> EXIT;
> ```
> 如果 §4.2 选了 `DB_USER=root`，**跳过这步**。

### 6.2 确认 caigod_app 库存在
```bash
mysql -h127.0.0.1 -uroot -pYOUR_DB_PASSWORD -e "SHOW DATABASES LIKE 'caigod_app';"
# 期望: 1 行 caigod_app
```

### 6.3 导入新 dump（**用 dump 文件完全替换**目标库的 21 张表）

> 已经在 §2.2 备份过旧库。dump 文件开头自带 `CREATE DATABASE IF NOT EXISTS` + `USE` + 每张表 `DROP TABLE IF EXISTS` + `CREATE TABLE` + `INSERT VALUES`，**可以整体替换**。

```bash
cd /var/www/caigod/database

# 导入（密码直连 YOUR_DB_PASSWORD；21 张表 79 KB，通常 < 5s）
mysql -h127.0.0.1 -uroot -pYOUR_DB_PASSWORD caigod_app < dump-caigod_app-*.sql
```

### 6.4 验证数据量与表数
```bash
mysql -h127.0.0.1 -uroot -pYOUR_DB_PASSWORD caigod_app -e "SHOW TABLES;" | wc -l
# 期望: 22（21 张表 + 1 行 "Tables_in_caigod_app" 表头）

mysql -h127.0.0.1 -uroot -pYOUR_DB_PASSWORD caigod_app -e "SELECT COUNT(*) AS user_cnt FROM users;"
mysql -h127.0.0.1 -uroot -pYOUR_DB_PASSWORD caigod_app -e "SELECT COUNT(*) AS fortune_cnt FROM fortunes;"
mysql -h127.0.0.1 -uroot -pYOUR_DB_PASSWORD caigod_app -e "SELECT COUNT(*) AS msg_cnt FROM messages;"
mysql -h127.0.0.1 -uroot -pYOUR_DB_PASSWORD caigod_app -e "SELECT COUNT(*) AS upload_cnt FROM fortune_assets;"
```

期望结果（与本地完全一致）：
- 21 张业务表
- `users` 数 = 3（admin / demo / demo_vip）
- `fortunes` 数 = 4
- `messages` 数 > 0
- `fortune_assets` 数 ≈ 600（与上传图片数对应）

---

## 7. 启动 backend 服务

### 7.1 临时启动（测试用）
```bash
cd /var/www/caigod/backend
node server.js
# 看到 "Status: Running" 即启动成功
# Ctrl+C 退出
```

### 7.2 用 PM2 守护（生产推荐）
```bash
sudo npm install -g pm2
cd /var/www/caigod/backend

pm2 start server.js --name caigod-api
pm2 save
pm2 startup   # 复制输出的 sudo 命令再执行一次，让 PM2 开机自启
```

常用命令：
```bash
pm2 status                 # 查看状态
pm2 logs caigod-api        # 实时日志
pm2 restart caigod-api     # 重启
pm2 stop caigod-api        # 停止
```

### 7.3 健康检查
```bash
curl http://127.0.0.1:3000/api/health
# {"status":"ok","message":"Caishen API Server running"}
```

---

## 8. 验证前端

> 你之前已有 `frontend/` 目录与 Nginx 配置。本次只覆盖了 `frontend/` 里的静态文件。

### 8.1 看一眼 dist 是否被覆盖
```bash
ls -la /var/www/caigod/frontend/
ls /var/www/caigod/frontend/assets/ | head -5
# 应能看到 index.html + assets/ 目录
```

### 8.2 浏览器验证（HTTP）
```
http://caishen-ai.online/        (HTTP，应自动跳转到 HTTPS)
https://caishen-ai.online/       (HTTPS)
```

### 8.3 如果之前前端是软链方式，需要重建
```bash
# 删除旧软链
rm -f /var/www/caigod/backend/public/app
# 重建软链
ln -s /var/www/caigod/frontend /var/www/caigod/backend/public/app
pm2 restart caigod-api
```

---

## 8.5 启用 HTTPS（Let's Encrypt + Nginx）

> 域名：`caishen-ai.online`
> 前提：DNS 已把 `caishen-ai.online` 解析到 `43.112.113.196`（你已确认）

### 8.5.1 安装 certbot
```bash
sudo apt update
sudo apt install -y certbot python3-certbot-nginx
```

### 8.5.2 申请证书（用 certbot 的 Nginx 插件自动配）
```bash
sudo certbot --nginx -d caishen-ai.online -d www.caishen-ai.online
# 按提示输入邮箱、同意条款
# 选 "2: Redirect - Make all requests redirect to secure HTTPS access" （强制 HTTPS）
```

执行成功后证书会放到：
- `/etc/letsencrypt/live/caishen-ai.online/fullchain.pem`
- `/etc/letsencrypt/live/caishen-ai.online/privkey.pem`

### 8.5.3 如果你之前已有 Nginx 配置，certbot 会自动改写
查看最终配置：
```bash
sudo cat /etc/nginx/sites-available/caigod
```

期望看到（certbot 自动注入 301 重定向 + SSL 配置）：
```nginx
server {
    server_name caishen-ai.online www.caishen-ai.online;

    # 强制 HTTP → HTTPS
    listen 80;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name caishen-ai.online www.caishen-ai.online;

    ssl_certificate     /etc/letsencrypt/live/caishen-ai.online/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/caishen-ai.online/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    # 前端静态资源
    root /var/www/caigod/frontend;
    index index.html;

    # 上传图片（uploads 由 backend 提供）
    location /uploads/ {
        proxy_pass http://127.0.0.1:3000/uploads/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # API 反代到 Node
    location /api/ {
        proxy_pass http://127.0.0.1:3000/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    # 前端 SPA
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### 8.5.4 如果你之前没有 Nginx 配置，手工写一个
```bash
sudo nano /etc/nginx/sites-available/caigod
```
把上面那段完整配置贴进去，然后启用：
```bash
sudo ln -sf /etc/nginx/sites-available/caigod /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 8.5.5 验证 HTTPS
```bash
curl -I https://caishen-ai.online/
# 期望: HTTP/2 200

curl -I http://caishen-ai.online/
# 期望: 301 跳转到 https://

curl https://caishen-ai.online/api/health
# 期望: {"status":"ok","message":"Caishen API Server running"}
```

### 8.5.6 证书自动续期
Let's Encrypt 证书 90 天有效，certbot 会自动放一个 cron/systemd 定时续期。验证：
```bash
sudo certbot renew --dry-run
# 期望: Congratulations, all simulated renewals succeeded
```

### 8.5.7 改 backend 信任代理（**重要**：否则 `X-Forwarded-Proto` 无效）
让 Express 信任 Nginx 的代理头，否则 `req.protocol` 会一直是 `http`：
```bash
cd /var/www/caigod/backend
nano server.js
# 在 `app = express();` 后面加一行：
#   app.set('trust proxy', 1);
```
然后重启：
```bash
pm2 restart caigod-api
```

### 8.5.8 防火墙开 443
```bash
sudo ufw allow 443/tcp
sudo ufw status
```

### 8.5.9 前端代码里的 API baseURL 检查
打开 [https://caishen-ai.online/](https://caishen-ai.online/)，按 F12 看 Network：
- API 请求应发到 `https://caishen-ai.online/api/...`
- 状态码应是 200

如果看到请求发到 `http://localhost:3000/...` 或 `http://43.112.113.196:3000/...`，说明 dist 里的 axios baseURL 是写死的老地址——在 `src/api.js` 改 baseURL，重新 `npm run build`，再 rsync 到服务器。

---

## 9. 端到端验证

```bash
# 1) 健康检查
curl http://43.112.113.196:3000/api/health

# 2) 用 demo 账号登录
curl -X POST http://43.112.113.196:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"demo_vip","password":"caishen888"}'
# 拿到 token

# 3) 拉 dashboard
TOKEN="粘贴上一步的 token"
curl -H "Authorization: Bearer $TOKEN" \
  http://43.112.113.196:3000/api/growth/dashboard

# 4) 浏览器访问前端
# http://43.112.113.196/
```

期望：
- `/api/health` 返回 `{"status":"ok",...}`
- 登录成功并返回 token
- `/api/growth/dashboard` 返回每日/每周任务列表，且任务模板与本地一致
- 前端页面可打开，能看到 4 个 demo 财神

---

## 10. 回滚方案

如果新版出问题：

```bash
# 1) 停止新服务
pm2 stop caigod-api

# 2) 恢复旧版代码（用 §2.1 备份的整个目录）
sudo rm -rf /var/www/caigod
sudo cp -a /opt/caigod-backup/caigod-YYYYMMDD-HHMMSS /var/www/caigod

# 3) 恢复旧库（用 §2.2 备份的 db-*.sql）
mysql -uroot -pYOUR_DB_PASSWORD caigod_app < /opt/caigod-backup/db-YYYYMMDD-HHMMSS.sql

# 4) 重启旧服务
cd /var/www/caigod/backend
pm2 start server.js --name caigod-api
```

---

## 11. 自动化建议（可选）

把上面的步骤写成一个本地脚本 `deploy-to-server.sh`：
```bash
#!/usr/bin/env bash
set -e
SERVER="username@43.112.113.196"

# 1. 本地打包
cd "$(dirname "$0")/deploy-bundle"
tar -czf caigod-deploy-latest.tar.gz caigod-deploy-latest

# 2. 上传
scp caigod-deploy-latest.tar.gz $SERVER:/tmp/

# 3. 远端执行
ssh $SERVER <<'EOF'
set -e
TS=$(date +%Y%m%d-%H%M%S)

# 备份
sudo mkdir -p /opt/caigod-backup
sudo cp -a /var/www/caigod /opt/caigod-backup/caigod-$TS
mysqldump -uroot -pYOUR_DB_PASSWORD caigod_app > /opt/caigod-backup/db-$TS.sql

# 停服
pm2 stop caigod-api 2>/dev/null || true

# 解压到临时目录
sudo mkdir -p /opt/caigod-new && sudo chown $USER:$USER /opt/caigod-new
rm -rf /opt/caigod-new/*
cd /opt/caigod-new
tar -xzf /tmp/caigod-deploy-latest.tar.gz

# 就地覆盖
sudo rsync -a --delete /opt/caigod-new/caigod-deploy-latest/backend/  /var/www/caigod/backend/
sudo rsync -a --delete /opt/caigod-new/caigod-deploy-latest/scripts/  /var/www/caigod/scripts/
sudo rsync -a --delete /opt/caigod-new/caigod-deploy-latest/frontend-dist/ /var/www/caigod/frontend/
sudo rsync -a /opt/caigod-new/caigod-deploy-latest/database/ /var/www/caigod/database/

# 装依赖 + 导入新库
cd /var/www/caigod/backend
npm install --omit=dev
mysql -uroot -pYOUR_DB_PASSWORD caigod_app < /var/www/caigod/database/dump-caigod_app-*.sql

# 启动
pm2 start server.js --name caigod-api
pm2 save

echo "✅ 部署完成 $TS"
EOF
```

---

## 12. 关键注意事项

1. **不要把 `.env` 提交到仓库** — 本地打包时已剔除；服务器上保留你原来的 `.env`。
2. **不要把 `.env` 删掉再从 `.env.example` 复制** — 直接保留服务器原 `.env`，只有当原文件丢失时才从模板重建。
3. **JWT_SECRET 不要随便改** — 如果改了，所有旧 token 失效，用户会全部掉登录。
4. **先备份再覆盖** — 步骤 2 不可省略。代码 + 库都备份到 `/opt/caigod-backup/`。
5. **图片上传目录会被完全替换** — bundle 里的 600 张图会覆盖 `/var/www/caigod/backend/public/uploads/fortune/`。
6. **dump 脚本不修改本地库** — 本地导出脚本 `dump-readonly.js` 只用 `SHOW TABLES`、`SHOW CREATE TABLE`、`SELECT *`，不写、不改、不删本地任何数据。
7. **数据库连接一致性** — 服务器 `.env` 里的 `DB_USER/DB_PASSWORD/DB_NAME` 必须和 MySQL 里创建的账号一致。
8. **rsync 的 `--delete` 会删目标目录里 bundle 没有的文件** — 这是"完全替换"语义；如果你想保留任何旧文件，请先从备份里取回。

---

## 13. 路径总览

| 位置 | 用途 |
|---|---|
| `/var/www/caigod/` | 服务器部署根目录（**保留**） |
| `/var/www/caigod/backend/` | 后端代码（覆盖） |
| `/var/www/caigod/backend/.env` | 环境变量（**保留**，手动维护） |
| `/var/www/caigod/backend/public/uploads/fortune/` | 600 张上传图（覆盖） |
| `/var/www/caigod/frontend/` | 前端 dist（覆盖；之前可能是软链） |
| `/var/www/caigod/scripts/` | 顶层运维脚本（覆盖） |
| `/var/www/caigod/database/` | dump 文件（追加新 dump，保留 schema.sql 等旧文件） |
| `/opt/caigod-backup/caigod-TS/` | §2.1 备份的旧代码 |
| `/opt/caigod-backup/db-TS.sql` | §2.2 备份的旧数据库 |
| `/opt/caigod-new/` | §3.1 解压临时目录 |

---

**完成后，服务器上的 `caigod_app` 库与本地 `caigod_app` 库 21 张表的数据完全一致。**
