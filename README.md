# 🧧 财神AI玩偶 / Caishen AI Doll

> 一个会撒娇、会吐槽、会给你算命的中国风 AI 财神玩偶，搭载 LLM 对话 + 形象进化 + 礼物养成 + 多用户多端同步。
> 同时本仓库包含一个 **[自主开发 Agent 框架](#-自主开发-agent-框架-autonomous-agent)**，用于让 Claude Code 自动迭代开发微信小程序项目。

[![Vue 3](https://img.shields.io/badge/Vue-3.4-42b883?logo=vue.js)](https://vuejs.org/)
[![Node](https://img.shields.io/badge/Node-20-339933?logo=node.js)](https://nodejs.org/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql)](https://www.mysql.com/)
[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?logo=python)](https://python.org/)
[![License](https://img.shields.io/badge/license-MIT-blue)](#许可证)

---

## 📖 项目简介

**财神AI玩偶**是一款融合中国传统文化与现代 LLM 的虚拟陪伴应用：

- 🪙 **五路财神体系**：赵公明（正财神）、比干（文财神）、关羽（武财神）、柴荣、王亥，每位都有独立人设与提示词
- 🧠 **LLM 真对话**：支持自定义 API（默认 DeepSeek），记住你、回应你、偶尔吐槽你
- 🎴 **形象进化**：随亲密度提升 5 个阶段，可换背景 / 服装 / 配饰
- 🎁 **礼物养成**：向财神赠送道具（仙桃、蟠桃、金丹、聚宝盆…）增加亲密度
- 📔 **财神日记**：财神会主动写日记，记录与你的互动点滴
- 🏆 **任务系统**：每日 / 每周 / 成就三类任务
- 👨‍👩‍👧 **多用户**：每个用户独立财神、独立数据

后端采用 **Express + MySQL** 提供完整 REST API；前端采用 **Vue 3 + Vite** 单页应用，**部署为 H5 移动端网页**；另外还包含 **微信小程序版**与**H5 归档版**。

---

## 🏗️ 仓库结构

```
caigod/
├── src/                        # 财神AI玩偶 - 主项目
│   ├── backend/                #   Node.js + Express 后端
│   │   ├── server.js           #     入口
│   │   ├── routes/             #     18 个 API 路由（auth, chat, diary, shop, growth, ...）
│   │   ├── services/           #     业务服务（growthService, imageService, ...）
│   │   ├── lib/                #     工具库（llm-helper）
│   │   ├── database/           #     schema.sql + 初始数据
│   │   ├── scripts/            #     图片生成与迁移脚本
│   │   ├── public/             #     health-check.html + 财神图（uploads/）
│   │   ├── init-db.js          #     数据库初始化
│   │   ├── .env.example        #     环境变量模板（脱敏）
│   │   ├── dump-readonly.js    #     只读数据库导出（部署用）
│   │   └── assemble-bundle.js  #     部署包组装脚本
│   ├── frontend/               #   Vue 3 + Vite H5 前端（当前活跃）
│   │   ├── pages/              #     14 个页面
│   │   ├── src/                #     api.js, router, utils, App
│   │   ├── App.vue, index.html, pages.json, vite.config.js
│   │   └── package.json
│   ├── miniprogram/            #   微信小程序版本
│   └── h5-archive/             #   早期 H5 版本归档
│
├── autonomous-agent/           # 自主开发 Agent 框架（Python）
│   ├── autonomous_agent/       #   7 个核心模块
│   │   ├── orchestrator.py     #     主编排器（任务循环）
│   │   ├── executor.py         #     Claude Code CLI 执行器
│   │   ├── task_manager.py     #     任务持久化与状态管理
│   │   ├── session_manager.py  #     会话管理
│   │   ├── progress_tracker.py #     进度追踪
│   │   └── exceptions.py       #     异常类型
│   ├── prompts/                #   6 个 Prompt 模板
│   │   ├── init.md             #     项目初始化
│   │   ├── task.md             #     任务分配
│   │   ├── fixer.md            #     修复模式
│   │   ├── verification.md     #     验证模式
│   │   ├── initializer.md      #     初始化器
│   │   └── CLAUDE.md           #     Agent 行为规约
│   ├── scripts/run.py          #   CLI 入口
│   ├── run_windows.py          #   Windows 启动器（修 PATH）
│   └── pyproject.toml
│
├── docs/                       # 设计文档
│   ├── admin-account.md
│   ├── dev-manual.md
│   ├── five-fortunes-system.md
│   ├── fortune-evolution-system.md
│   ├── h5-mobile-deploy-manual.md
│   ├── inventory-system.md
│   ├── user-management.md
│   └── promo-videos/
│
├── scripts/                    # 工具脚本
├── DEPLOY_MANUAL.md            # 生产环境部署手册
├── package.json                # Playwright（仅用于测试）
└── .gitignore                  # 完善的忽略规则
```

---

## 🧰 技术栈

| 层 | 技术 |
|---|---|
| 前端 | Vue 3.4, Vue Router 4, Vite 5, uni-app（小程序）, UnoCSS |
| 后端 | Node.js 20, Express, mysql2, JWT, dotenv |
| 数据库 | MySQL 8.0 (utf8mb4) — 21 张表 |
| LLM | DeepSeek（默认）/ OpenAI / Anthropic — 任意兼容 OpenAI 协议的端点 |
| 文生图 | MiniMax image-01（用于生成 5 财神 × 5 阶段形象） |
| Agent | Python 3.10+, Claude Code CLI（被驱动） |
| 部署 | PM2, Nginx, Let's Encrypt, Ubuntu 22.04+ |
| 测试 | Playwright（root 依赖，仅本地开发用） |

---

## 🚀 快速开始（财神AI玩偶）

### 环境要求

- Node.js 20+
- MySQL 8.0+
- Python 3.10+（仅使用 agent 框架时需要）

### 1. 克隆 & 装依赖

```bash
git clone https://github.com/YOUR_USER/caigod.git
cd caigod

# 后端
cd src/backend
cp .env.example .env       # 然后填写真实值（DB 密码 / JWT / LLM key / Image key）
npm install --omit=dev

# 前端
cd ../frontend
npm install
```

### 2. 初始化数据库

```bash
cd src/backend
node init-db.js
# 按 schema.sql 创建 21 张表 + 初始数据（5 财神类型、10 商店物品等）
```

### 3. 启动开发服务器

```bash
# 后端（默认 3000 端口）
cd src/backend
node server.js

# 前端（默认 5173 端口，自动代理 /api 到 3000）
cd src/frontend
npm run dev
```

访问 `http://localhost:5173` 即可看到登录页。注册一个账号 → 选个财神 → 开启你的 AI 玩偶之旅。

### 4. 默认测试账号

| 用户名 | 密码 | 角色 |
|---|---|---|
| `admin` | `admin123` | 管理员（可访问 `/admin_login`） |
| `demo` | `caishen888` | 普通用户（1 个赵公明） |
| `demo_vip` | `caishen888` | VIP 用户（4 个财神） |

> ⚠️ **生产环境务必修改默认密码**！

---

## 🛠️ 生产环境部署

详见 [DEPLOY_MANUAL.md](./DEPLOY_MANUAL.md) — 涵盖：

- 数据库导入（先备份，再灌 dump）
- 环境变量配置（DB / JWT / LLM / Image）
- PM2 守护 + Nginx 反代
- **Let's Encrypt 免费 HTTPS** 证书签发与自动续期
- 与现有博客等 web 应用**共用服务器的端口分配方案**
- 完整回滚流程

快速一览：

```bash
# 1) 上传部署包
scp caigod-deploy-latest.tar.gz user@server:/tmp/

# 2) 服务器上解压 + rsync 就地升级
ssh user@server
sudo mkdir -p /opt/caigod-new && cd /opt/caigod-new
tar -xzf /tmp/caigod-deploy-latest.tar.gz
sudo rsync -a --delete caigod-deploy-latest/backend/  /var/www/caigod/backend/
sudo rsync -a --delete caigod-deploy-latest/scripts/  /var/www/caigod/scripts/
sudo rsync -a --delete caigod-deploy-latest/frontend-dist/ /var/www/caigod/frontend/
sudo rsync -a caigod-deploy-latest/database/ /var/www/caigod/database/

# 3) 装依赖 + 导入库
cd /var/www/caigod/backend
npm install --omit=dev
mysql -h127.0.0.1 -uroot -pYOUR_DB_PASSWORD caigod_app < /var/www/caigod/database/dump-caigod_app-*.sql

# 4) 启动
pm2 start server.js --name caigod-api
pm2 save
```

---

## 🤖 自主开发 Agent 框架（autonomous-agent）

> 这是一个让 **Claude Code CLI 自动迭代开发微信小程序**的 Python 框架，可以无人值守完成多步骤任务。

### 工作流

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│  task.md    │ ──▶ │ Orchestrator │ ──▶ │ Executor    │
│  (任务清单) │     │ (任务循环)   │     │ (Claude CLI)│
└─────────────┘     └──────────────┘     └─────────────┘
                            │                    │
                            ▼                    ▼
                    ┌──────────────┐     ┌─────────────┐
                    │ Task Manager │     │ Session Mgr │
                    │ (状态持久化) │     │ (会话管理)  │
                    └──────────────┘     └─────────────┘
```

### 核心模块

| 模块 | 职责 |
|---|---|
| `orchestrator.py` | 主循环：依次执行 init → task → fix → verify |
| `executor.py` | 调用 `claude` CLI，支持 Windows `.cmd` 解析、API 过载自动重试 |
| `task_manager.py` | 任务持久化（JSON 格式），状态机 pending → in_progress → completed/blocked |
| `session_manager.py` | Claude Code 会话管理 |
| `progress_tracker.py` | 实时进度上报 |
| `exceptions.py` | 异常类型：`BlockedTaskError`、`AgentError`、`ClaudeCodeError` |

### 6 个 Prompt 模板

| 文件 | 用途 |
|---|---|
| `prompts/init.md` | 项目初始化（创建目录结构、技术栈说明） |
| `prompts/task.md` | 单个任务分配（analyze → code → test） |
| `prompts/fixer.md` | 失败任务的修复模式 |
| `prompts/verification.md` | 任务验证模式 |
| `prompts/initializer.md` | 全局初始化器 |
| `prompts/CLAUDE.md` | Agent 行为规约（不可变） |

### 安装与运行

```bash
cd autonomous-agent
pip install -e .            # 安装为可执行命令

# CLI 入口
autonomous-agent --project-dir /path/to/project
# 或
python scripts/run.py --project-dir /path/to/project

# Windows 用户（自动修复 PATH 解析 claude.cmd）
python run_windows.py --project-dir /path/to/project
```

> 框架**只驱动 Claude Code CLI**，本身不调用 LLM。所有"思考"由 Claude Code 完成，框架负责任务循环、状态持久化、错误恢复。

---

## 🗃️ 数据库

21 张表，涵盖完整业务：

| 模块 | 表 |
|---|---|
| 用户与财神 | `users`, `fortunes`, `fortune_types`, `characters`, `character_drifts` |
| 互动 | `messages`, `diaries`, `diary_comments`, `interactions`, `user_actions`, `memories` |
| 经济与物品 | `shop_items`, `inventory`, `user_inventory`, `gift_records`, `gift_history` |
| 任务与成就 | `user_tasks`, `achievements` |
| 形象 | `fortune_assets`, `fortune_evolution_history` |
| 系统 | `llm_settings` |

完整 schema：[src/backend/database/schema.sql](./src/backend/database/schema.sql)

---

## 📚 文档

- [DEPLOY_MANUAL.md](./DEPLOY_MANUAL.md) — 生产环境部署（最详尽）
- [docs/dev-manual.md](./docs/dev-manual.md) — 开发手册
- [docs/admin-account.md](./docs/admin-account.md) — 管理员账号与权限
- [docs/five-fortunes-system.md](./docs/five-fortunes-system.md) — 五路财神系统设计
- [docs/fortune-evolution-system.md](./docs/fortune-evolution-system.md) — 形象进化系统设计
- [docs/inventory-system.md](./docs/inventory-system.md) — 背包 / 礼物系统
- [docs/user-management.md](./docs/user-management.md) — 用户管理
- [docs/h5-mobile-deploy-manual.md](./docs/h5-mobile-deploy-manual.md) — H5 移动端部署

---

## 🔒 安全

- **真实 `.env` 永不提交** — 仓库只含 `.env.example` 模板
- **数据库 dump / 上传图片 / 私钥 / node_modules 全部 `.gitignore` 屏蔽**
- **JWT_SECRET** 生产环境务必用 `openssl rand -hex 32` 重新生成
- **API key 定期轮换**（DeepSeek / MiniMax）
- 提交前可运行：
  ```bash
  grep -rE "DB_PASSWORD=[^Y]|JWT_SECRET=[^Y]|API_KEY=sk-|sk-cp-" . --include="*.md" --include="*.js" --include="*.json" --include="*.py"
  ```
  无输出即为干净

---

## 🧪 开发约定

- 后端修改后跑：`node src/backend/dump-readonly.js` 重新生成 dump
- 前端修改后跑：`cd src/frontend && npm run build` 重新构建
- 部署包组装：`cd src/backend && node assemble-bundle.js`
- 数据库导出（**只读**！）：`cd src/backend && node dump-readonly.js`

---

## 🤝 贡献

欢迎 PR！但请注意：

1. **不要**在 PR 中提交真实 `.env` / API key / 数据库 dump
2. 提交前确认 `git status` 干净
3. 建议在 PR 描述中附上截图 / 录屏
4. 涉及数据库 schema 变更请同时更新 `src/backend/database/schema.sql`

---

## 📄 许可证

本仓库采用 **MIT 许可证** — 详见 [LICENSE](./LICENSE)（如未提供，请在使用前联系作者）。

---

## 🙏 致谢

- LLM API：[DeepSeek](https://www.deepseek.com/) / 任意 OpenAI 协议端点
- 文生图：[MiniMax image-01](https://www.minimaxi.com/)
- 前端框架：[Vue 3](https://vuejs.org/) / [Vite](https://vitejs.dev/)
- Agent Runtime：[Claude Code](https://claude.com/claude-code)

---

> ⭐ 如果这个项目对你有帮助，欢迎点 Star！
