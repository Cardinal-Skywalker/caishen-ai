# 财神AI玩偶 - 使用手册

> 财神AI玩偶项目开发、运行、打包参考手册

---

## 目录

1. [项目概述](#1-项目概述)
2. [技术栈](#2-技术栈)
3. [环境准备](#3-环境准备)
4. [开发手册](#4-开发手册)
5. [运行手册](#5-运行手册)
6. [打包手册](#6-打包手册)
7. [常见问题](#7-常见问题)

---

## 1. 项目概述

### 1.1 项目简介
财神AI玩偶是一个基于大语言模型的智能陪伴应用。用户可以选择五路财神之一作为守护神，与之对话互动，获得财富指引、情感陪伴。

### 1.2 核心功能
- **用户系统**：注册、登录、登出、个人信息管理
- **五路财神**：赵公明、比干、关羽、柴荣、王亥
- **对话交互**：基于LLM的智能对话
- **金币系统**：购买物品、送礼、签到获取金币
- **库存系统**：物品购买、送礼、收礼
- **日记系统**：财神自动生成日记
- **管理后台**：提示词管理、用户管理、对话测试

### 1.3 项目结构

```
caigod/
├── src/
│   ├── backend/                # 后端服务
│   │   ├── server.js          # Express入口
│   │   ├── package.json
│   │   ├── .env               # 环境配置
│   │   ├── database/
│   │   │   └── schema.sql     # 数据库结构
│   │   └── routes/            # API路由
│   │       ├── auth.js
│   │       ├── chat.js
│   │       ├── fortune.js
│   │       ├── shop.js
│   │       ├── inventory.js
│   │       ├── admin.js
│   │       └── ...
│   └── frontend/              # 前端应用
│       ├── package.json
│       ├── vite.config.js
│       ├── pages/             # 页面
│       │   ├── index/         # 首页
│       │   ├── login/
│       │   ├── register/
│       │   ├── chat/
│       │   ├── shop/
│       │   ├── inventory/
│       │   ├── admin/
│       │   ├── admin_login/
│       │   └── ...
│       ├── src/
│       │   ├── main.js
│       │   ├── App.vue
│       │   ├── router/
│       │   └── utils/
│       └── dist/              # 打包输出目录
├── docs/                      # 项目文档
│   ├── user-management.md
│   ├── inventory-system.md
│   ├── five-fortunes-system.md
│   ├── admin-account.md
│   └── dev-manual.md          # 本文档
├── task_list.json             # 任务列表
├── package.json               # 根package.json
└── README.md
```

---

## 2. 技术栈

### 2.1 前端
- **Vue 3.4** - 渐进式JavaScript框架
- **Vite 5.2** - 下一代前端构建工具
- **Vue Router 4.3** - 官方路由管理器
- **UnoCSS 0.58** - 即时按需的原子化CSS引擎

### 2.2 后端
- **Node.js 18+** - JavaScript运行时
- **Express 4.18** - Web应用框架
- **MySQL 8.0** - 关系型数据库
- **mysql2 3.6** - Node.js MySQL驱动
- **jsonwebtoken 9.0** - JWT认证
- **bcryptjs 2.4** - 密码加密
- **dotenv 16.3** - 环境变量管理
- **cors 2.8** - 跨域资源共享

### 2.3 开发工具
- **nodemon 3.0** - 自动重启Node应用
- **Git** - 版本控制
- **MySQL Workbench** (推荐) - 数据库管理

---

## 3. 环境准备

### 3.1 安装Node.js

#### Windows
1. 访问 https://nodejs.org/
2. 下载并安装 LTS 版本（推荐18或20）
3. 验证安装：
   ```bash
   node --version
   npm --version
   ```

#### macOS
```bash
brew install node@20
```

#### Linux
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### 3.2 安装MySQL

#### Windows
1. 下载 MySQL Installer: https://dev.mysql.com/downloads/installer/
2. 选择 Developer Default 安装
3. 设置root密码（建议使用简单密码如 `123456`）
4. 验证安装：
   ```bash
   mysql --version
   ```

#### macOS
```bash
brew install mysql
brew services start mysql
```

### 3.3 安装Git
访问 https://git-scm.com/ 下载安装

### 3.4 克隆项目
```bash
git clone <repository-url>
cd caigod
```

---

## 4. 开发手册

### 4.1 数据库初始化

#### 4.1.1 创建数据库
```bash
# 登录MySQL
mysql -u root -p

# 创建数据库
CREATE DATABASE caigod_app CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# 退出
EXIT;
```

#### 4.1.2 初始化表结构
```bash
mysql -u root -p caigod_app < src/backend/database/schema.sql
```

#### 4.1.3 验证数据库
```bash
mysql -u root -p caigod_app -e "SHOW TABLES;"
```

应该看到以下表：
- users
- fortunes
- characters
- messages
- diaries
- interactions
- user_tasks
- shop_items
- inventory
- memories
- diary_comments
- character_drifts
- llm_settings
- admin_settings
- user_inventory
- gift_records
- fortune_types

### 4.2 后端开发

#### 4.2.1 安装依赖
```bash
cd src/backend
npm install
```

#### 4.2.2 配置环境变量
编辑 `src/backend/.env`：
```env
# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=123456
DB_NAME=caigod_app

# Server Configuration
PORT=3000
NODE_ENV=development

# JWT Configuration
JWT_SECRET=caigod_secret_key_2026
JWT_EXPIRE=7d

# Admin Configuration
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123

# Default LLM API Configuration
LLM_PROVIDER=custom
LLM_API_ENDPOINT=https://api.moonshot.cn/v1/chat/completions
LLM_API_KEY=your_api_key
LLM_MODEL=moonshot-v1-8k
LLM_TEMPERATURE=0.7
LLM_MAX_TOKENS=500
```

#### 4.2.3 启动开发服务器
```bash
# 方式1：使用nodemon（推荐，自动重启）
npm run dev

# 方式2：直接启动
npm start
```

成功启动后应看到：
```
Server running on port 3000
Database connected
```

#### 4.2.4 测试API
```bash
# 测试健康检查
curl http://localhost:3000/api/fortune/status

# 测试登录
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"caigod_test","password":"caigod123"}'
```

#### 4.2.5 添加新API
1. 在 `src/backend/routes/` 创建或修改路由文件
2. 在 `src/backend/server.js` 中挂载路由：
   ```javascript
   app.use('/api/your-route', require('./routes/your-route'));
   ```

#### 4.2.6 修改数据库结构
1. 修改 `src/backend/database/schema.sql`
2. 应用更改：
   ```bash
   mysql -u root -p caigod_app < src/backend/database/schema.sql
   ```

### 4.3 前端开发

#### 4.3.1 安装依赖
```bash
cd src/frontend
npm install
```

#### 4.3.2 启动开发服务器
```bash
npm run dev
# 或
npm run dev:h5
```

成功启动后应看到：
```
VITE v5.2.0  ready in 500 ms
➜  Local:   http://localhost:5173/
➜  Network: http://192.168.x.x:5173/
```

#### 4.3.3 创建新页面
1. 在 `src/frontend/pages/` 创建新目录
2. 创建 Vue 组件文件：
   ```vue
   <template>
     <div class="page-container">
       <!-- 页面内容 -->
     </div>
   </template>

   <script setup>
   import { ref } from 'vue'
   // 组件逻辑
   </script>

   <style scoped>
   /* 组件样式 */
   </style>
   ```

3. 在 `src/frontend/src/router/index.js` 添加路由：
   ```javascript
   {
     path: '/your-page',
     name: 'your-page',
     component: () => import('../../pages/your-page/your-page.vue'),
     meta: { requiresAuth: true }
   }
   ```

#### 4.3.4 调试
- 浏览器开发者工具（F12）
- Vue DevTools 扩展
- Vite HMR（热更新）已自动启用

### 4.4 开发流程

#### 4.4.1 创建任务
1. 在 `task_list.json` 中添加新任务
2. 关联依赖、定义接口、验收标准
3. 引用相关开发文档

#### 4.4.2 实施任务
1. 编写代码
2. 本地测试
3. 更新 `task_list.json` 状态为 `completed`
4. Git 提交

#### 4.4.3 测试
1. 使用 Playwright 进行 E2E 测试
2. 手动测试关键功能
3. 验证 API 接口

---

## 5. 运行手册

### 5.1 完整启动流程

#### 5.1.1 启动顺序
1. 启动 MySQL 服务
2. 启动后端服务
3. 启动前端服务

#### 5.1.2 启动 MySQL

Windows:
```bash
# 通过服务管理器启动
net start mysql80

# 或通过MySQL Workbench
```

macOS:
```bash
brew services start mysql
```

Linux:
```bash
sudo systemctl start mysql
```

#### 5.1.3 启动后端
```bash
cd src/backend
npm start
# 或
npm run dev
```

后端服务运行在 http://localhost:3000

#### 5.1.4 启动前端
```bash
cd src/frontend
npm run dev
```

前端应用运行在 http://localhost:5173

### 5.2 访问应用

#### 5.2.1 用户端
- 首页：http://localhost:5173
- 登录：http://localhost:5173/login
- 注册：http://localhost:5173/register
- 聊天：http://localhost:5173/chat
- 商店：http://localhost:5173/shop
- 库存：http://localhost:5173/inventory

#### 5.2.2 管理端
- 管理员登录：http://localhost:5173/admin_login
- 管理后台：http://localhost:5173/admin

**管理员账号**：
- 用户名：`admin`
- 密码：`admin123`

#### 5.2.3 测试账号
- 用户名：`caigod_test`
- 密码：`caigod123`

### 5.3 端口说明

| 服务 | 端口 | 说明 |
|------|------|------|
| MySQL | 3306 | 数据库服务 |
| 后端 API | 3000 | Express 服务器 |
| 前端开发 | 5173 | Vite 开发服务器 |
| 前端备用 | 8888 | 备用端口 |

### 5.4 验证运行

#### 5.4.1 后端健康检查
```bash
curl http://localhost:3000/api/fortune/status
# 期望返回 401（需要认证）
```

#### 5.4.2 前端访问
浏览器打开 http://localhost:5173 应看到登录页面

#### 5.4.3 数据库连接
```bash
mysql -u root -p caigod_app -e "SELECT COUNT(*) FROM users;"
```

---

## 6. 打包手册

### 6.1 前端打包

#### 6.1.1 开发环境打包
```bash
cd src/frontend
npm run build
```

打包输出在 `src/frontend/dist/` 目录。

#### 6.1.2 预览打包结果
```bash
npm run preview
```

#### 6.1.3 打包配置
`vite.config.js` 中的输出配置：
```javascript
export default defineConfig({
  // ...
  build: {
    outDir: 'dist',
    sourcemap: false,
    minify: 'esbuild',
    chunkSizeWarningLimit: 1000
  }
})
```

#### 6.1.4 部署静态文件
将 `dist/` 目录部署到：
- Nginx
- Apache
- CDN
- GitHub Pages

#### 6.1.5 Nginx 配置示例
```nginx
server {
  listen 80;
  server_name your-domain.com;
  root /var/www/caigod/dist;
  index index.html;

  # SPA 路由
  location / {
    try_files $uri $uri/ /index.html;
  }

  # API 代理
  location /api/ {
    proxy_pass http://localhost:3000;
    proxy_set_header Host $host;
  }
}
```

### 6.2 后端打包

#### 6.2.1 直接部署
```bash
# 在服务器上
cd /app
npm install --production
node server.js
```

#### 6.2.2 使用 PM2
```bash
# 安装 PM2
npm install -g pm2

# 启动应用
pm2 start server.js --name caigod-backend

# 查看状态
pm2 status

# 查看日志
pm2 logs caigod-backend

# 设置开机自启
pm2 startup
pm2 save
```

#### 6.2.3 使用 Docker

创建 `Dockerfile`：
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

创建 `docker-compose.yml`：
```yaml
version: '3.8'
services:
  backend:
    build: ./src/backend
    ports:
      - "3000:3000"
    environment:
      - DB_HOST=mysql
      - DB_USER=root
      - DB_PASSWORD=123456
      - DB_NAME=caigod_app
    depends_on:
      - mysql
  mysql:
    image: mysql:8.0
    environment:
      - MYSQL_ROOT_PASSWORD=123456
      - MYSQL_DATABASE=caigod_app
    volumes:
      - mysql_data:/var/lib/mysql
volumes:
  mysql_data:
```

启动：
```bash
docker-compose up -d
```

### 6.3 生产环境检查清单

- [ ] 修改 JWT_SECRET 为强随机字符串
- [ ] 修改管理员密码
- [ ] 配置 HTTPS
- [ ] 配置 CORS 白名单
- [ ] 数据库备份策略
- [ ] 日志收集配置
- [ ] 监控告警配置
- [ ] CDN 加速配置

---

## 7. 常见问题

### 7.1 数据库问题

#### Q: 数据库连接失败
**A**: 检查 `.env` 中的数据库配置：
```bash
# 验证 MySQL 服务是否运行
mysql -u root -p

# 验证配置
mysql -u root -p123456 -e "SHOW DATABASES;"
```

#### Q: 中文乱码
**A**: 确认数据库使用 utf8mb4：
```sql
ALTER DATABASE caigod_app CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 7.2 后端问题

#### Q: 端口被占用
**A**: 修改 `.env` 中的 `PORT` 或关闭占用进程：
```bash
# Windows
netstat -ano | findstr :3000
taskkill /F /PID <pid>

# macOS/Linux
lsof -i :3000
kill -9 <pid>
```

#### Q: npm install 失败
**A**: 清理缓存后重试：
```bash
npm cache clean --force
rm -rf node_modules
npm install
```

### 7.3 前端问题

#### Q: Vite 启动失败
**A**: 检查 Node.js 版本（需要 18+）：
```bash
node --version
```

#### Q: API 请求失败
**A**: 检查 `vite.config.js` 中的代理配置：
```javascript
proxy: {
  '/api': {
    target: 'http://localhost:3000',
    changeOrigin: true
  }
}
```

#### Q: 前端页面空白
**A**: 检查浏览器控制台错误，确认：
1. 后端服务正在运行
2. 数据库已初始化
3. 路由配置正确

### 7.4 功能问题

#### Q: 登录失败
**A**:
1. 确认用户名和密码正确
2. 检查 JWT_SECRET 配置
3. 查看后端日志

#### Q: 签到失败
**A**:
1. 确认 LLM API Key 有效
2. 检查 fortune_types 表是否有数据
3. 查看网络请求响应

#### Q: 对话没有回复
**A**:
1. 确认 LLM API 配置正确
2. 检查 API Key 余额
3. 查看后端日志中的 LLM 错误

### 7.5 部署问题

#### Q: 静态文件404
**A**: 配置 SPA 路由回退：
- Nginx: `try_files $uri $uri/ /index.html;`
- Apache: `mod_rewrite` 配置
- Express: `app.get('*', ...)`

---

## 8. 项目规范

### 8.1 代码规范
- **JavaScript**: ES6+ 语法，2空格缩进
- **Vue**: 组合式 API (Composition API)
- **命名**:
  - 文件名：kebab-case（如 `fortune-select.vue`）
  - 变量名：camelCase
  - 常量：UPPER_SNAKE_CASE
  - 组件名：PascalCase

### 8.2 Git 提交规范
```bash
feat: 新功能
fix: 修复
docs: 文档
style: 格式
refactor: 重构
test: 测试
chore: 构建
```

示例：
```bash
git commit -m "feat: 添加五路财神系统"
git commit -m "fix: 修复登录跳转问题"
```

### 8.3 任务管理
使用 `task_list.json` 跟踪任务：
- `pending`: 待办
- `in_progress`: 进行中
- `completed`: 已完成
- `blocked`: 阻塞

---

## 9. 相关文档

- [用户管理系统](user-management.md)
- [库存系统](inventory-system.md)
- [五路财神系统](five-fortunes-system.md)
- [管理员账号](admin-account.md)

---

## 10. 联系方式

如有问题，请联系项目维护者或在GitHub上提Issue。

---

*文档版本: v1.0*
*更新日期: 2026-06-11*
