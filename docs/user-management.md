# 财神AI玩偶 - 用户管理系统开发文档

## 1. 功能概述

### 1.1 需求背景
当前小程序使用硬编码的Demo Token，无法进行真正的用户认证和数据隔离。需要实现完整的用户管理系统。

### 1.2 核心功能
- **用户注册**：新用户创建账号
- **用户登录**：老用户登录验证
- **退出登录**：清除登录状态
- **管理员登录**：独立的管理员账号系统
- **会话保持**：Token持久化，自动登录状态维持
- **数据隔离**：每个用户只能访问自己的数据

---

## 2. 现有系统分析

### 2.1 已有实现
- ✅ 数据库 `users` 表已存在（username, password_hash, nickname）
- ✅ 注册 API `/api/auth/register` 已实现
- ✅ 登录 API `/api/auth/login` 已实现
- ✅ Token验证中间件 `authenticate` 已实现
- ⚠️ 前端缺少登录页面和会话管理

### 2.2 缺失功能
- ❌ 退出登录 API
- ❌ 管理员角色字段
- ❌ 前端登录页
- ❌ 会话持久化（localStorage）
- ❌ 自动登录验证
- ❌ 拦截器和路由守卫

---

## 3. 数据库设计

### 3.1 修改 users 表

```sql
ALTER TABLE users
ADD COLUMN role ENUM('user', 'admin') DEFAULT 'user' COMMENT '用户角色(user普通用户/admin管理员)',
ADD COLUMN is_active TINYINT DEFAULT 1 COMMENT '账号是否启用(0禁用/1启用)',
ADD COLUMN last_login_at DATETIME DEFAULT NULL COMMENT '最后登录时间';
```

### 3.2 会话表（可选，用于多设备登录）

```sql
CREATE TABLE IF NOT EXISTS user_sessions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    device_info VARCHAR(255),
    ip_address VARCHAR(45),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

---

## 4. 后端API接口

### 4.1 用户注册
**请求**
```
POST /api/auth/register
Content-Type: application/json

{
  "username": "testuser",
  "password": "password123",
  "nickname": "小明"
}
```

**响应**
```json
{
  "success": true,
  "message": "注册成功",
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "username": "testuser",
    "nickname": "小明"
  }
}
```

**错误响应**
```json
{
  "success": false,
  "error": "USERNAME_EXISTS",
  "message": "用户名已存在"
}
```

### 4.2 用户登录
**请求**
```
POST /api/auth/login
Content-Type: application/json

{
  "username": "testuser",
  "password": "password123"
}
```

**响应**
```json
{
  "success": true,
  "message": "登录成功",
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "username": "testuser",
    "nickname": "小明",
    "role": "user"
  },
  "expiresIn": 604800
}
```

**错误响应**
```json
{
  "success": false,
  "error": "INVALID_CREDENTIALS",
  "message": "用户名或密码错误"
}
```

### 4.3 退出登录
**请求**
```
POST /api/auth/logout
Authorization: Bearer <token>
```

**响应**
```json
{
  "success": true,
  "message": "已退出登录"
}
```

### 4.4 验证登录状态
**请求**
```
GET /api/auth/verify
Authorization: Bearer <token>
```

**响应**
```json
{
  "success": true,
  "user": {
    "id": 1,
    "username": "testuser",
    "nickname": "小明",
    "role": "user"
  },
  "expiresAt": "2024-01-15T00:00:00Z"
}
```

**错误响应**
```json
{
  "success": false,
  "error": "INVALID_TOKEN",
  "message": "登录已过期，请重新登录"
}
```

### 4.5 修改密码
**请求**
```
PUT /api/auth/password
Authorization: Bearer <token>
Content-Type: application/json

{
  "oldPassword": "oldpassword123",
  "newPassword": "newpassword123"
}
```

**响应**
```json
{
  "success": true,
  "message": "密码修改成功"
}
```

### 4.6 管理员登录
**请求**
```
POST /api/admin/login
Content-Type: application/json

{
  "username": "admin",
  "password": "admin123"
}
```

**响应**
```json
{
  "success": true,
  "message": "管理员登录成功",
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "username": "admin",
    "role": "admin"
  }
}
```

---

## 5. 前端页面设计

### 5.1 登录页（login.vue）

#### 页面结构
```
┌─────────────────────────────────┐
│                                 │
│         财神AI玩偶              │
│           🧧                    │
│                                 │
│    ┌─────────────────────┐     │
│    │ 用户名输入框         │     │
│    └─────────────────────┘     │
│    ┌─────────────────────┐     │
│    │ 密码输入框           │     │
│    └─────────────────────┘     │
│                                 │
│    ┌─────────────────────┐     │
│    │      登录            │     │
│    └─────────────────────┘     │
│                                 │
│      注册新账号                │
│                                 │
└─────────────────────────────────┘
```

#### 功能
1. 用户名/密码输入
2. 登录按钮
3. 注册入口链接
4. 错误提示

### 5.2 注册页（register.vue）

#### 页面结构
```
┌─────────────────────────────────┐
│  ← 注册                        │
│                                 │
│    ┌─────────────────────┐     │
│    │ 选择用户名          │     │
│    └─────────────────────┘     │
│    ┌─────────────────────┐     │
│    │ 输入密码            │     │
│    └─────────────────────┘     │
│    ┌─────────────────────┐     │
│    │ 确认密码            │     │
│    └─────────────────────┘     │
│    ┌─────────────────────┐     │
│    │ 昵称（可选）        │     │
│    └─────────────────────┘     │
│                                 │
│    ┌─────────────────────┐     │
│    │      注册          │     │
│    └─────────────────────┘     │
│                                 │
└─────────────────────────────────┘
```

#### 校验规则
- 用户名：4-20位字母数字下划线
- 密码：6-20位
- 两次密码一致
- 用户名不能重复

### 5.3 主程序入口（App.vue）

#### 启动流程
```
应用启动
    ↓
检查 localStorage 中的 token
    ↓
有 token → 调用 /api/auth/verify 验证
    ↓           ↓
验证成功      验证失败/无token
    ↓           ↓
进入首页     跳转登录页
```

#### 会话管理
```javascript
// 保存 token
localStorage.setItem('caigod_token', token)

// 获取 token
const token = localStorage.getItem('caigod_token')

// 退出登录
localStorage.removeItem('caigod_token')
```

---

## 6. 开发流程

### 6.1 后端开发顺序

| 步骤 | 任务 | 文件 |
|------|------|------|
| 1 | 修改 users 表，添加 role 字段 | schema.sql |
| 2 | 实现退出登录 API | routes/auth.js |
| 3 | 实现密码修改 API | routes/auth.js |
| 4 | 实现管理员登录 API | routes/auth.js |
| 5 | 添加 Token 验证后更新 last_login_at | routes/auth.js |
| 6 | 添加账户禁用检查 | middleware/authenticate.js |
| 7 | 添加管理员权限中间件 | middleware/admin.js |

### 6.2 前端开发顺序

| 步骤 | 任务 | 文件 |
|------|------|------|
| 1 | 创建登录页面 | pages/login/login.vue |
| 2 | 创建注册页面 | pages/register/register.vue |
| 3 | 添加路由配置 | router/index.js |
| 4 | 创建认证工具 | utils/auth.js |
| 5 | 修改 App.vue 启动流程 | App.vue |
| 6 | 添加路由守卫 | router/index.js |
| 7 | 修改其他页面移除硬编码 token | *.vue |

### 6.3 关键文件清单

#### 后端新增/修改
| 文件 | 操作 |
|------|------|
| src/backend/database/schema.sql | 修改 |
| src/backend/routes/auth.js | 修改 |
| src/backend/middleware/authenticate.js | 新增 |
| src/backend/middleware/admin.js | 新增 |

#### 前端新增/修改
| 文件 | 操作 |
|------|------|
| src/frontend/pages/login/login.vue | 新增 |
| src/frontend/pages/register/register.vue | 新增 |
| src/frontend/utils/auth.js | 新增 |
| src/frontend/router/index.js | 修改 |
| src/frontend/App.vue | 修改 |

---

## 7. 会话保持方案

### 7.1 Token 存储
- 存储位置：`localStorage`
- 存储键名：`caigod_token`
- 额外信息：`caigod_user`（用户信息，可选）

### 7.2 自动登录
```javascript
// App.vue onMounted
async function checkLoginStatus() {
  const token = localStorage.getItem('caigod_token')
  if (!token) {
    router.push('/login')
    return
  }
  
  try {
    const res = await fetch('/api/auth/verify', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
    const data = await res.json()
    
    if (data.success) {
      // token 有效，进入首页
      router.push('/')
    } else {
      // token 无效，跳转登录
      localStorage.removeItem('caigod_token')
      router.push('/login')
    }
  } catch (err) {
    router.push('/login')
  }
}
```

### 7.3 路由守卫
```javascript
// router/index.js
router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('caigod_token')
  
  if (to.meta.requiresAuth && !token) {
    next('/login')
  } else {
    next()
  }
})
```

---

## 8. 数据隔离验证

### 8.1 当前用户数据
| 数据类型 | 隔离方式 |
|----------|----------|
| Inventory | user_inventory.user_id |
| Messages | fortune.user_id |
| Diaries | fortune.user_id |
| Interactions | fortune.user_id |
| LLMSettings | llm_settings.user_id |
| Memories | memory.user_id |

### 8.2 隔离验证示例
```javascript
// 确保所有查询都带上 userId 过滤
const [rows] = await db.execute(
  'SELECT * FROM user_inventory WHERE user_id = ?',
  [req.userId]
);
```

---

## 9. 测试用例

### 9.1 功能测试
- [ ] 用户可以注册新账号
- [ ] 用户名重复无法注册
- [ ] 用户可以登录
- [ ] 密码错误无法登录
- [ ] 登录后 token 保存在 localStorage
- [ ] 刷新页面保持登录状态
- [ ] 点击退出登录清除 token
- [ ] 再次访问跳转登录页

### 9.2 数据隔离测试
- [ ] 用户A购买物品，用户B看不到
- [ ] 用户A的聊天记录，用户B看不到
- [ ] 用户A的日记，用户B看不到

### 9.3 管理员测试
- [ ] 管理员可以登录管理后台
- [ ] 普通用户无法访问管理后台

---

## 10. 待确定事项

1. **初始管理员账号**：是否需要在初始化时创建管理员账号？
2. **Token 有效期**：默认7天是否合适？
3. **多设备登录**：是否支持多设备同时在线？
4. **强制下线**：是否需要管理员强制踢出用户？

---

*文档版本: v1.0*
*创建日期: 2026-06-04*