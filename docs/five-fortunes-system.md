# 五路财神系统开发文档

## 1. 功能概述

### 1.1 需求背景
当前系统只支持单一财神（赵公明），需要扩展为五路财神系统，让用户注册后可以选择一个财神作为自己的守护神。五个财神各有独特的性格和背景故事，管理员可以为每个财神分别设置不同的AI提示词。

### 1.2 核心功能
- **财神选择**：用户注册后选择财神
- **多财神支持**：五个不同性格的财神
- **独立提示词**：管理员可为每个财神设置专属AI提示词
- **独立测试**：管理员可分别测试五个财神的对话效果

---

## 2. 五路财神设定

### 2.1 财神列表

| 路线 | 名称 | 称号 | 性格特点 | 象征意义 |
|------|------|------|----------|----------|
| 中路 | 赵公明 | 正财神 | 威严、财富掌控者 | 诚信 |
| 东路 | 比干 | 文财神 | 公正无私、直言进谏 | 忠诚 |
| 西路 | 关羽 | 武财神 | 忠义、勇猛 | 忠义 |
| 南路 | 柴荣 | 柴王爷 | 慈悲为怀、勤劳致富 | 舍德 |
| 北路 | 王亥 | 商祖 | 商业鼻祖、智慧经商 | 创业 |

### 2.2 财神详细设定

#### 中路财神 - 赵公明
- **称号**：金龙如意正一龙虎玄坛真君
- **形象**：头戴铁冠，手持钢鞭，黑面浓须，骑黑虎
- **性格**：威严庄重，掌控财富，统领其他四路财神
- **口头禅**：主人，金光闪闪，财神来了

#### 东路财神 - 比干
- **称号**：文财神、东华帝君
- **形象**：手持如意，身着红袍，文官形象
- **性格**：公正无私，忠诚正直，心被挖空所以公平
- **口头禅**：主人，无心方能公正

#### 西路财神 - 关羽
- **称号**：武财神、关圣帝君
- **形象**：手持青龙偃月刀，骑赤兔马，武将形象
- **性格**：忠义千秋，诚信为本，勇猛正直
- **口头禅**：主人，义薄云天

#### 南路财神 - 柴荣
- **称号**：天财星君、柴王爷
- **形象**：皇帝形象，手持玉如意
- **性格**：慈悲为怀，爱民如子，勤劳致富
- **口头禅**：主人，慈悲为怀

#### 北路财神 - 王亥
- **称号**：华商始祖、中路财神
- **形象**：商人形象，手持算盘
- **性格**：商业鼻祖，智慧经商，善于理财
- **口头禅**：主人，生财有道

---

## 3. 数据库设计

### 3.1 新增表：fortune_types（财神类型表）

```sql
CREATE TABLE IF NOT EXISTS fortune_types (
    id INT PRIMARY KEY AUTO_INCREMENT,
    code VARCHAR(20) NOT NULL UNIQUE COMMENT '财神代码: zhaogongming, bigan, guanyu,chairong, wanghai',
    name VARCHAR(50) NOT NULL COMMENT '财神名称',
    title VARCHAR(50) COMMENT '称号',
    description TEXT COMMENT '财神描述',
    avatar_emoji VARCHAR(10) DEFAULT '🧧' COMMENT '头像emoji',
    prompt_template TEXT COMMENT 'AI提示词模板',
    personality TEXT COMMENT '性格特点',
    catchphrase VARCHAR(100) DEFAULT '善哉善哉' COMMENT '口头禅',
    is_active TINYINT DEFAULT 1 COMMENT '是否启用',
    sort_order INT DEFAULT 0 COMMENT '排序',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 3.2 修改表：fortunes（财神实体表）

```sql
ALTER TABLE fortunes
ADD COLUMN fortune_type_id INT DEFAULT 1 COMMENT '关联fortune_types表',
ADD COLUMN fortune_code VARCHAR(20) DEFAULT 'zhaogongming' COMMENT '财神代码';
```

### 3.3 初始化数据

```sql
-- 插入五路财神数据
INSERT INTO fortune_types (code, name, title, avatar_emoji, sort_order) VALUES
('zhaogongming', '赵公明', '正财神', '🧧', 1),
('bigan', '比干', '文财神', '👴', 2),
('guanyu', '关羽', '武财神', '⚔️', 3),
('chairong', '柴荣', '柴王爷', '👑', 4),
('wanghai', '王亥', '商祖', '📈', 5);
```

---

## 4. 后端API接口

### 4.1 获取财神列表

**请求**
```
GET /api/fortune-types
```

**响应**
```json
{
  "success": true,
  "fortuneTypes": [
    {
      "id": 1,
      "code": "zhaogongming",
      "name": "赵公明",
      "title": "正财神",
      "avatarEmoji": "🧧",
      "description": "..."
    }
  ]
}
```

### 4.2 获取单个财神详情

**请求**
```
GET /api/fortune-types/:code
```

**响应**
```json
{
  "success": true,
  "fortuneType": {
    "id": 1,
    "code": "zhaogongming",
    "name": "赵公明",
    "title": "正财神",
    "avatarEmoji": "🧧",
    "description": "...",
    "personality": "威严庄重，掌控财富",
    "catchphrase": "金光闪闪，财神来了"
  }
}
```

### 4.3 管理员-获取所有财神提示词

**请求**
```
GET /api/admin/fortune-types
Authorization: Bearer <admin_token>
```

**响应**
```json
{
  "success": true,
  "fortuneTypes": [
    {
      "id": 1,
      "code": "zhaogongming",
      "name": "赵公明",
      "promptTemplate": "你是财神赵公明...",
      "isActive": true
    }
  ]
}
```

### 4.4 管理员-设置单个财神提示词

**请求**
```
PUT /api/admin/fortune-types/:code/prompt
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "promptTemplate": "你是财神赵公明，掌管财富..."
}
```

**响应**
```json
{
  "success": true,
  "message": "提示词已更新"
}
```

### 4.5 管理员-测试单个财神对话

**请求**
```
POST /api/admin/fortune-types/:code/chat
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "message": "你好",
  "apiKey": "sk-xxx",  // 可选
  "apiEndpoint": "https://...",  // 可选
  "model": "moonshot-v1-8k"  // 可选
}
```

**响应**
```json
{
  "success": true,
  "reply": "主人，金光闪闪，财神来了！"
}
```

### 4.6 用户-选择财神

**请求**
```
POST /api/fortune/select
Authorization: Bearer <token>
Content-Type: application/json

{
  "fortuneTypeId": 1
}
```

**响应**
```json
{
  "success": true,
  "message": "财神选择成功",
  "fortune": {
    "id": 1,
    "fortuneName": "赵公明",
    "fortuneCode": "zhaogongming"
  }
}
```

---

## 5. 前端页面设计

### 5.1 财神选择页面（fortune-select.vue）

#### 入口
- 用户注册成功后自动跳转
- 或从"我的"页面进入重新选择

#### 页面结构
```
┌─────────────────────────────────┐
│  ← 返回         选择你的财神         │
├─────────────────────────────────┤
│  请选择一位财神作为你的守护神         │
│                                 │
│  ┌─────┐  ┌─────┐  ┌─────┐    │
│  │  🧧  │  │  👴  │  │  ⚔️  │    │
│  │赵公明 │  │ 比干  │  │ 关羽  │    │
│  │ 正财神│  │ 文财神│  │ 武财神│    │
│  └─────┘  └─────┘  └─────┘    │
│                                 │
│  ┌─────┐  ┌─────┐              │
│  │  👑  │  │  📈  │              │
│  │ 柴荣  │  │ 王亥  │              │
│  │ 柴王爷 │  │  商祖 │              │
│  └─────┘  └─────┘              │
│                                 │
│  财神将陪伴你的财富之旅             │
└─────────────────────────────────┘
```

#### 交互逻辑
1. 点击财神卡片，显示详情弹窗
2. 确认选择后调用 `/api/fortune/select`
3. 成功后跳转首页

### 5.2 财神详情弹窗
```
┌─────────────────────────────────┐
│            财神介绍              │
│                                 │
│              🧧                 │
│           赵公明                 │
│         正财神 · 中路           │
│                                 │
│  性格：威严庄重，掌控财富        │
│  象征：诚信                   │
│                                 │
│  ┌─────────────────────────┐    │
│  │     选择这位财神         │    │
│  └─────────────────────────┘    │
└─────────────────────────────────┘
```

### 5.3 管理员-财神提示词管理页面

#### 页面结构
```
┌─────────────────────────────────┐
│  管理后台          退出          │
├─────────────────────────────────┤
│  用户数 | 财神数 | 消息数 | 日记数 │
├─────────────────────────────────┤
│  提示词模板                         │
│  ┌─────────────────────────┐     │
│  │ [保存修改]                    │
│  └─────────────────────────┘     │
├─────────────────────────────────┤
│  五路财神管理                      │
│  ┌─────────────────────────┐     │
│  │ 🧧 赵公明  [编辑] [测试]    │     │
│  │ 👴 比干    [编辑] [测试]    │     │
│  │ ⚔️ 关羽   [编辑] [测试]    │     │
│  │ 👑 柴荣   [编辑] [测试]    │     │
│  │ 📈 王亥   [编辑] [测试]    │     │
│  └─────────────────────────┘     │
├─────────────────────────────────┤
│  对话测试                          │
│  ┌─────────────────────────┐     │
│  │ 财神: [下拉选择]            │     │
│  │ 消息: [输入框]              │     │
│  │ [发送]                       │     │
│  └─────────────────────────┘     │
└─────────────────────────────────┘
```

### 5.4 财神编辑弹窗
```
┌─────────────────────────────────┐
│        编辑财神提示词              │
│                                 │
│  财神: 赵公明 (正财神)         │
│                                 │
│  提示词模板:                     │
│  ┌─────────────────────────┐    │
│  │ 你是财神赵公明...         │    │
│  │                         │    │
│  └─────────────────────────┘    │
│                                 │
│  ┌───────────┐ ┌───────────┐    │
│  │   取消   │ │   保存   │    │
│  └───────────┘ └───────────┘    │
└─────────────────────────────────┘
```

---

## 6. 业务逻辑流程

### 6.1 用户注册流程（修改）
```
用户注册成功
    ↓
跳转财神选择页面
    ↓
用户选择财神
    ↓
调用 /api/fortune/select
    ↓
创建财神实体（关联fortune_type_id）
    ↓
跳转首页
```

### 6.2 对话流程（修改）
```
用户发送消息
    ↓
获取用户的 fortune_code
    ↓
根据 fortune_code 获取对应的提示词模板
    ↓
调用 LLM API（使用对应财神的提示词）
    ↓
返回回复
```

### 6.3 管理员设置提示词流程
```
管理员选择财神
    ↓
编辑提示词
    ↓
保存到 fortune_types 表
    ↓
提示词即时生效
```

---

## 7. 文件变更清单

### 7.1 新增文件
| 文件路径 | 说明 |
|---------|------|
| src/frontend/pages/fortune-select/fortune-select.vue | 财神选择页面 |

### 7.2 修改文件
| 文件路径 | 修改内容 |
|---------|---------|
| src/backend/database/schema.sql | 新增fortune_types表，修改fortunes表 |
| src/backend/routes/fortune.js | 新增财神类型相关API |
| src/backend/routes/admin.js | 新增管理员财神管理API |
| src/backend/routes/chat.js | 修改为根据fortune_code获取提示词 |
| src/frontend/pages/admin/admin.vue | 增加五路财神管理界面 |
| src/frontend/router/index.js | 添加财神选择路由 |

### 7.3 新增后端路由
- `GET /api/fortune-types` - 获取财神列表
- `GET /api/fortune-types/:code` - 获取单个财神详情
- `PUT /api/admin/fortune-types/:code/prompt` - 设置提示词
- `POST /api/admin/fortune-types/:code/chat` - 测试对话
- `POST /api/fortune/select` - 用户选择财神

---

## 8. 测试用例

### 8.1 功能测试
- [ ] 用户可以看到五个财神选项
- [ ] 用户可以选择财神并保存
- [ ] 用户首页显示选择的财神
- [ ] 对话使用对应财神的提示词
- [ ] 管理员可以编辑每个财神的提示词
- [ ] 管理员可以分别测试五个财神的对话

### 8.2 边界测试
- [ ] 未选择财神的用户提示选择
- [ ] 管理员设置提示词后即时生效
- [ ] API Key为空时使用用户配置

---

## 9. 待确定事项

1. **财神初始属性**：每个财神是否需要不同的初始心情/精力值？
2. **财神升级**：不同财神是否有不同的进化路径？
3. **专属道具**：每个财神是否有专属的礼物或道具？

---

*文档版本: v1.0*
*创建日期: 2026-06-10*
