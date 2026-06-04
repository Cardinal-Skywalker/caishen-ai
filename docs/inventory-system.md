# 财神AI玩偶 - 库存系统开发文档

## 1. 功能概述

### 1.1 需求背景
当用户在首页点击「更多」→「送礼」时，需要跳转到一个库存页面，显示用户当前拥有的物品（道具）。用户可以从库存中选择物品进行送礼。

### 1.2 核心功能
- **库存展示**：显示用户拥有的所有物品及数量
- **送礼功能**：从库存中选择物品送给财神
- **数量管理**：购买增加库存数量，送礼减少库存数量
- **实时同步**：前后端数据保持同步

---

## 2. 数据库设计

### 2.1 新增表：user_inventory（用户库存）

```sql
CREATE TABLE user_inventory (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  item_id INT NOT NULL COMMENT '关联shop_items表',
  quantity INT DEFAULT 0 COMMENT '当前数量',
  total_received INT DEFAULT 0 COMMENT '累计获得数量',
  total_sent INT DEFAULT 0 COMMENT '累计赠送数量',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_item (user_id, item_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (item_id) REFERENCES shop_items(id) ON DELETE CASCADE
);
```

### 2.2 修改表：shop_items（商店物品表）

添加物品类型字段，用于区分可库存的物品：

```sql
ALTER TABLE shop_items
ADD COLUMN is_inventoriable TINYINT DEFAULT 1 COMMENT '是否可入库(0否/1是)',
ADD COLUMN giftable TINYINT DEFAULT 1 COMMENT '是否可以送礼(0否/1是)',
ADD COLUMN gift_message VARCHAR(100) DEFAULT NULL COMMENT '送礼时的祝福语';
```

### 2.3 赠送记录表：gift_records（新增）

```sql
CREATE TABLE gift_records (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  fortune_id INT NOT NULL COMMENT '财神ID',
  item_id INT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  message VARCHAR(200) DEFAULT NULL COMMENT '附带的留言',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (fortune_id) REFERENCES fortunes(id) ON DELETE CASCADE,
  FOREIGN KEY (item_id) REFERENCES shop_items(id) ON DELETE CASCADE
);
```

---

## 3. 后端API接口

### 3.1 获取用户库存列表

**请求**
```
GET /api/inventory
Authorization: Bearer <token>
```

**响应**
```json
{
  "success": true,
  "inventory": [
    {
      "itemId": 1,
      "itemName": "仙桃",
      "itemImage": "🍑",
      "quantity": 5,
      "totalReceived": 10,
      "totalSent": 5,
      "isGiftable": true
    },
    {
      "itemId": 2,
      "itemName": "金丹",
      "itemImage": "💊",
      "quantity": 3,
      "totalReceived": 5,
      "totalSent": 2,
      "isGiftable": true
    }
  ]
}
```

### 3.2 获取单件物品详情

**请求**
```
GET /api/inventory/:itemId
Authorization: Bearer <token>
```

**响应**
```json
{
  "success": true,
  "item": {
    "itemId": 1,
    "itemName": "仙桃",
    "itemImage": "🍑",
    "quantity": 5,
    "giftMessage": "祝您福气冲天！",
    "isGiftable": true
  }
}
```

### 3.3 送礼接口

**请求**
```
POST /api/inventory/gift
Authorization: Bearer <token>
Content-Type: application/json

{
  "itemId": 1,
  "quantity": 1,
  "message": "祝您财源广进！"
}
```

**响应**
```json
{
  "success": true,
  "remainingQuantity": 4,
  "giftRecord": {
    "id": 100,
    "itemName": "仙桃",
    "quantity": 1,
    "sentAt": "2024-01-15T10:30:00Z"
  },
  "reward": {
    "intimacyBonus": 10,
    "moodBonus": 15
  }
}
```

**错误响应**
```json
{
  "success": false,
  "error": "INSUFFICIENT_INVENTORY",
  "message": "物品数量不足"
}
```

### 3.4 购买物品（更新现有shop接口）

在现有购买接口上增加库存逻辑：

**请求**
```
POST /api/shop/buy
Authorization: Bearer <token>
Content-Type: application/json

{
  "itemId": 1,
  "quantity": 1
}
```

**响应**
```json
{
  "success": true,
  "coinBalance": 530,
  "inventory": {
    "itemId": 1,
    "quantity": 6,
    "totalReceived": 11
  }
}
```

### 3.5 批量获取可用送礼物品

**请求**
```
GET /api/inventory/giftable
Authorization: Bearer <token>
```

**响应**
```json
{
  "success": true,
  "items": [
    {
      "itemId": 1,
      "itemName": "仙桃",
      "itemImage": "🍑",
      "quantity": 5,
      "canSend": true
    },
    {
      "itemId": 2,
      "itemName": "金丹",
      "itemImage": "💊",
      "quantity": 0,
      "canSend": false
    }
  ]
}
```

### 3.6 获取送礼记录

**请求**
```
GET /api/inventory/gift-history?limit=20&offset=0
Authorization: Bearer <token>
```

**响应**
```json
{
  "success": true,
  "records": [
    {
      "id": 100,
      "itemName": "仙桃",
      "itemImage": "🍑",
      "quantity": 1,
      "message": "祝您财源广进！",
      "sentAt": "2024-01-15T10:30:00Z"
    }
  ]
}
```

---

## 4. 前端页面设计

### 4.1 库存页面（inventory.vue）

#### 入口
- 首页 → 更多 → 送礼 → 库存页面

#### 页面结构
```
┌─────────────────────────────────┐
│  ← 返回         我的仓库           │
├─────────────────────────────────┤
│  ┌─────┐  ┌─────┐  ┌─────┐    │
│  │ 🍑 │  │ 💊 │  │ 🏺 │    │
│  │仙桃 │  │金丹 │  │聚宝盆│    │
│  │ ×5  │  │ ×3  │  │ ×1  │    │
│  └─────┘  └─────┘  └─────┘    │
│                                 │
│  我拥有的物品（共 X 件）         │
└─────────────────────────────────┘
```

#### 功能交互
1. **物品卡片布局**：2列网格展示
2. **数量显示**：每个卡片右上角显示数量徽章
3. **数量为0**：灰色显示，不可点击送礼
4. **长按物品**：弹出快捷菜单（送礼/查看详情）
5. **点击物品**：进入送礼确认弹窗

### 4.2 送礼确认弹窗

```
┌─────────────────────────────────┐
│           送礼确认              │
│                                 │
│            🍑                  │
│          仙桃 × 1              │
│                                 │
│  ┌─────────────────────────┐    │
│  │ 写一句祝福语（可选）    │    │
│  └─────────────────────────┘    │
│                                 │
│  ┌───────���───┐ ┌───────────┐   │
│  │   取消    │ │  确认送礼  │   │
│  └───────────┘ └───────────┘   │
└─────────────────────────────────┘
```

### 4.3 送礼成功动画

```
┌─────────────────────────────────┐
│                                 │
│           🎉 送礼成功！ 🎉      │
│                                 │
│       仙桃 × 1 已送达！         │
│                                 │
│    👍 亲密度 +10              │
│    😊 心情值 +15               │
│                                 │
│         ┌──────────┐          │
│         │ 确定     │          │
│         └──────────┘          │
└─────────────────────────────────┘
```

---

## 5. 业务逻辑流程

### 5.1 购买物品流程
```
用户点击购买
    ↓
检查金币余额
    ↓ [余额不足]
提示"金币不足"
    ↓ [余额充足]
扣除金币
    ↓
向 shop_items 表添加购买记录
    ↓
更新 user_inventory 表（quantity + 1）
    ↓
返回新的库存数量和金币余额
    ↓
前端显示购买成功动画
```

### 5.2 送礼流程
```
用户在库存页点击物品
    ↓
弹出送礼确认弹窗
    ↓
用户输入祝福语并点击确认
    ↓
验证库存数量（quantity >= 1）
    ↓ [数量不足]
提示"物品数量不足"
    ↓ [数量足够]
更新 user_inventory 表（quantity - 1）
    ↓
插入 gift_records 表记录
    ↓
更新财神的心情值和亲密度
    ↓
返回送礼结果和奖励
    ↓
前端显示送礼成功动画
```

---

## 6. 路由配置

### 6.1 前端路由
```javascript
// src/frontend/router/index.js
{
  path: '/inventory',
  name: 'Inventory',
  component: () => import('../pages/inventory/inventory.vue')
}
```

### 6.2 后端路由
```javascript
// src/backend/routes/inventory.js
router.use('/inventory', inventoryRouter);
```

---

## 7. 文件变更清单

### 7.1 新增文件
| 文件路径 | 说明 |
|---------|------|
| src/frontend/pages/inventory/inventory.vue | 库存页面组件 |
| src/backend/routes/inventory.js | 库存API路由 |
| src/backend/db/inventory.js | 库存数据库操作 |

### 7.2 修改文件
| 文件路径 | 修改内容 |
|---------|---------|
| src/backend/app.js | 添加inventory路由挂载 |
| src/backend/db/init.sql | 新增表结构 |

---

## 8. 待确定事项

1. **初始物品**：用户注册时是否给予初始物品？（如：仙桃 × 3）
2. **送礼冷却**：是否有送礼冷却时间限制？
3. **每日上限**：每日送礼次数/数量是否有限制？
4. **特殊物品**：某些物品是否有特殊的送礼效果？

---

## 9. 测试用例

### 9.1 功能测试
- [ ] 用户可以看到自己的库存列表
- [ ] 购买物品后库存数量增加
- [ ] 送礼后库存数量减少
- [ ] 金币余额正确扣除
- [ ] 送礼记录正确保存

### 9.2 边界测试
- [ ] 库存为0时无法送礼
- [ ] 金币不足时无法购买
- [ ] 多次送礼库存正确递减
- [ ] 并发送礼不会超发

---

*文档版本: v1.0*
*创建日期: 2024-01-15*