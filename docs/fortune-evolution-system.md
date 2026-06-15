# 财神形象系统 - 开发文档

> 五路财神形象 + 进化路径 + 装扮/背景系统
>
> 本文档说明从数据库到前端的完整实现方案

---

## 目录

1. [系统概述](#1-系统概述)
2. [数据库设计](#2-数据库设计)
3. [财神初始状态与进化路径](#3-财神初始状态与进化路径)
4. [MiniMax 文生图集成](#4-minimax-文生图集成)
5. [后端 API](#5-后端-api)
6. [前端页面](#6-前端页面)
7. [配置与部署](#7-配置与部署)
8. [运维与故障排查](#8-运维与故障排查)

---

## 1. 系统概述

### 1.1 核心能力

1. **五路财神独特形象**：每位财神在 5 个进化阶段都有独立 AI 生成的形象图
2. **形象可进化**：通过亲密度提升，从「初现 → 小成 → 大成 → 圆满 → 极道」
3. **可购买背景/服装**：商店提供多种背景/服装道具
4. **装备即时生效**：用户装备的背景/服装立即显示在首页财神周围
5. **AI 文生图**：通过 MiniMax `image-01` 模型批量生成中国神话风格形象

### 1.2 模块结构

```
src/
├── backend/
│   ├── services/
│   │   └── imageService.js          # 文生图服务
│   ├── routes/
│   │   ├── fortune_assets.js         # 形象/装备/进化API
│   │   └── fortune.js                # 选择财神时设置初始 mood/energy
│   ├── database/
│   │   ├── schema.sql                # 数据库表结构
│   │   └── seed-shop-items.sql       # 商店背景/服装道具种子
│   └── .env                          # 包含 MINIMAX_IMAGE_API_KEY
└── frontend/
    ├── pages/
    │   ├── index/index.vue           # 首页 - 展示形象+背景
    │   ├── shop/shop.vue             # 商店 - 装备按钮
    │   ├── fortune-evolution/        # 进化页 - 5阶段进度
    │   └── admin/admin.vue           # 管理员 - 批量生图
    └── src/router/index.js           # 路由配置
```

---

## 2. 数据库设计

### 2.1 新增/修改表

#### `fortunes` 表（修改）
```sql
ALTER TABLE fortunes
ADD COLUMN evolution_stage INT DEFAULT 1 COMMENT '当前进化阶段(1-5)',
ADD COLUMN intimacy_threshold INT DEFAULT 0 COMMENT '当前阶段的亲密度阈值',
ADD COLUMN equipped_background_id INT DEFAULT NULL COMMENT '装备的背景物品ID',
ADD COLUMN equipped_costume_id INT DEFAULT NULL COMMENT '装备的服装物品ID',
ADD COLUMN last_evolved_at DATETIME DEFAULT NULL COMMENT '上次进化时间';
```

#### `fortune_assets` 表（新建）
存储 AI 生成的财神形象图。
```sql
CREATE TABLE fortune_assets (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fortune_code VARCHAR(50) NOT NULL,
    stage INT NOT NULL COMMENT '进化阶段(1-5)',
    asset_type ENUM('character', 'background', 'costume', 'icon') NOT NULL,
    image_url VARCHAR(500),
    prompt_text TEXT COMMENT '生成该图所用的prompt',
    is_default TINYINT DEFAULT 0,
    generated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_fortune_stage_type (fortune_code, stage, asset_type, is_default)
);
```

#### `fortune_evolution_history` 表（新建）
记录每次进化事件。
```sql
CREATE TABLE fortune_evolution_history (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fortune_id INT NOT NULL,
    from_stage INT NOT NULL,
    to_stage INT NOT NULL,
    intimacy_at_evolution INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

#### `shop_items` 表（扩展）
为 background/costume 类道具增加图片字段。
```sql
ALTER TABLE shop_items
ADD COLUMN background_image_url VARCHAR(500) DEFAULT NULL COMMENT '背景图片URL(仅background类型)',
ADD COLUMN preview_image_url VARCHAR(500) DEFAULT NULL COMMENT '预览图(服装/背景)',
ADD COLUMN evolution_required_stage INT DEFAULT 0 COMMENT '该道具需要的最低进化阶段(0无要求)';
```

### 2.2 初始化 SQL

参考 `src/backend/database/seed-shop-items.sql`，包含 7 个背景和 9 个服装道具。

### 2.3 应用数据库迁移

```bash
mysql -u root -p caigod_app < src/backend/database/schema.sql
mysql -u root -p caigod_app < src/backend/database/seed-shop-items.sql
```

---

## 3. 财神初始状态与进化路径

### 3.1 初始 mood/energy 设计

每位财神根据其性格设定不同的初始心情和精力值：

| 财神代码 | 财神名 | 称号 | 初始 mood | 初始 energy | 性格特征 |
|---|---|---|---|---|---|
| `zhaogongming` | 赵公明 | 正财神 | 80 | 100 | 威严尊贵，掌控天下财源 |
| `bigan` | 比干 | 文财神 | 60 | 70 | 沉稳内敛，公平公正 |
| `guanyu` | 关羽 | 武财神 | 50 | 90 | 严肃刚毅，义薄云天 |
| `chairong` | 柴荣 | 柴王爷 | 70 | 85 | 帝王稳重，国泰民安 |
| `wanghai` | 王亥 | 商祖 | 75 | 95 | 精明活力，和气生财 |

实现见 [src/backend/routes/fortune.js](../src/backend/routes/fortune.js) `POST /api/fortune/select`。

### 3.2 进化路径（5 阶段）

| 阶段 | 名称 | 亲密度阈值 | 形象升级 |
|---|---|---|---|
| 1 | 初现 | 0 | 入门学徒形象 |
| 2 | 小成 | 100 | 基础法相 |
| 3 | 大成 | 300 | 完整神祇形象（默认） |
| 4 | 圆满 | 600 | 威严强化，金光护体 |
| 5 | 极道 | 1000 | 究极神相，多重光环 |

亲密度提升途径：对话、喂食、摸头/摸脸、送礼、完成日常任务。

### 3.3 五路财神独特进化路径

每位财神在每个阶段都有独特形象（通过不同 prompt 区分）：

**赵公明**：金元宝 + 金鞭 → 骑黑虎 + 铁鞭 → 帝王黄袍 + 金麒麟
**比干**：竹简 → 绿色官袍 + 如意 → 翠绿礼袍 + 公正金秤
**关羽**：短枪 → 绿战袍 + 偃月刀 → 红脸长髯 + 青龙偃月刀
**柴荣**：小印玺 → 黄色龙袍 → 帝王衮服 + 九龙
**王亥**：小算盘 → 旅行商袍 → 锦缎商衣 + 神牛

详见 [src/backend/services/imageService.js](../src/backend/services/imageService.js) 中的 `FORTUNE_CHARACTER_PROMPTS`。

---

## 4. MiniMax 文生图集成

### 4.1 API 详情

| 项目 | 值 |
|---|---|
| Endpoint | `https://api.minimaxi.com/v1/image_generation` |
| 模型 | `image-01` |
| 鉴权 | `Authorization: Bearer <MINIMAX_IMAGE_API_KEY>` |
| 请求体 | `{ model, prompt, aspect_ratio, response_format }` |
| 响应 | `{ data: { image_urls: ["https://..."] } }` |
| 比例 | 支持 `1:1`, `16:9`, `9:16`, `4:3`, `3:4`, `2:3`, `3:2`, `21:9` |

### 4.2 配置 `.env`

```bash
MINIMAX_API_ENDPOINT=https://api.minimaxi.com/v1/image_generation
MINIMAX_IMAGE_MODEL=image-01
MINIMAX_IMAGE_API_KEY=<你的API_KEY>
MINIMAX_IMAGE_ASPECT_RATIO=1:1
```

> **未配置 API Key 时**：系统自动使用本地生成的 SVG 占位图（金色渐变 + emoji），保证功能可用。

### 4.3 Prompt 设计要点

每个 prompt 包含以下要素：
- **角色描述**：明确是哪位财神
- **外观细节**：服饰、配饰、武器
- **风格控制**：中国传统神话风格 / 卡通 / 写实
- **背景**：白色背景（用于装备时叠加）
- **姿势**：full body（用于完整显示）

参考示例：
```
The great warrior god of wealth Guan Yu, mighty figure with iconic long flowing red beard,
wearing full green and gold armor with red cape, wielding the legendary Green Dragon Crescent Blade,
golden red aura, traditional Chinese mythology, full body, white background
```

### 4.4 服务实现

[src/backend/services/imageService.js](../src/backend/services/imageService.js) 提供三个方法：
- `generateCharacterImage(fortuneCode, stage, options)` - 生成财神形象
- `generateBackgroundImage(theme, options)` - 生成背景
- `generateCostumeImage(style, options)` - 生成服装

所有方法都包含：
1. prompt 模板查找
2. 调用 MiniMax API
3. 错误降级（placeholder）

---

## 5. 后端 API

所有端点都在 [src/backend/routes/fortune_assets.js](../src/backend/routes/fortune_assets.js) 中。

### 5.1 用户端（需要 token）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/fortune-assets/visual` | 获取当前用户的视觉配置（形象+背景+服装+状态） |
| GET | `/api/fortune-assets/evolution-info` | 获取进化进度和阈值 |
| POST | `/api/fortune-assets/evolve` | 尝试进化（亲密度达到下阶段阈值时） |
| POST | `/api/fortune-assets/equip` | 装备背景/服装（需要拥有道具） |
| POST | `/api/fortune-assets/unequip` | 卸下装备 |
| GET | `/api/fortune-assets/stage/:stage` | 获取某阶段所有财神的形象 |

### 5.2 管理员端（需要 admin token）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/fortune-assets/generate-character` | 为 (fortune_code, stage) 生成形象图 |
| POST | `/api/fortune-assets/generate-background` | 生成背景图（按 theme 关键字） |
| POST | `/api/fortune-assets/generate-costume` | 生成服装图（按 style 关键字） |

### 5.3 请求/响应示例

#### GET /api/fortune-assets/visual

响应：
```json
{
  "success": true,
  "visual": {
    "fortune_id": 1,
    "fortune_code": "zhaogongming",
    "fortune_name": "赵公明",
    "fortune_title": "正财神",
    "evolution_stage": 2,
    "stage_name": "小成",
    "character_image": "https://...",
    "character_prompt": "...",
    "background_image": "https://...",
    "costume_image": null,
    "equipped_background_id": 11,
    "equipped_costume_id": null,
    "mood": 75,
    "energy": 95,
    "intimacy": 120,
    "coins": 250,
    "next_stage_threshold": 300,
    "current_threshold": 100,
    "can_evolve": false
  }
}
```

#### POST /api/fortune-assets/equip

请求：
```json
{ "item_id": 11, "slot": "background" }
```

响应（成功）：
```json
{
  "success": true,
  "message": "已装备 紫禁金殿",
  "slot": "background",
  "item_id": 11,
  "image_url": "https://..."
}
```

错误：
- `NOT_OWNED` - 尚未拥有
- `CATEGORY_MISMATCH` - 道具类别不匹配
- `STAGE_TOO_LOW` - 进化阶段不够（需要 `evolution_required_stage` 字段）

#### POST /api/fortune-assets/evolve

响应（成功）：
```json
{
  "success": true,
  "message": "恭喜进化为 大成！",
  "from_stage": 2,
  "to_stage": 3,
  "stage_name": "大成",
  "character_image": "https://..."
}
```

错误：
- `ALREADY_MAX` - 已达最高阶段
- `INSUFFICIENT_INTIMACY` - 亲密度不足

---

## 6. 前端页面

### 6.1 首页 [src/frontend/pages/index/index.vue](src/frontend/pages/index/index.vue)

新增功能：
- 调用 `/api/fortune-assets/visual` 获取视觉配置
- 用 `<img>` 替代 emoji 显示财神形象（图片加载失败时降级为 emoji）
- 背景层叠加在财神周围（圆形裁剪）
- 服装层以 `mix-blend-mode: multiply` 叠加
- 形态等级徽章可点击 → 跳转进化页
- 进化可用时显示「可进化!」闪烁徽章

### 6.2 商店 [src/frontend/pages/shop/shop.vue](src/frontend/pages/shop/shop.vue)

- 背景/服装类已拥有的道具显示「使用」按钮
- 点击使用 → 调用 `/api/fortune-assets/equip`
- 已装备的道具显示「✨ 装备中」徽章 + 金色边框

### 6.3 进化页 [src/frontend/pages/fortune-evolution/fortune-evolution.vue](src/frontend/pages/fortune-evolution/fortune-evolution.vue)

- 5 个阶段卡片
- 已达成：金色边框 + ✓ 已达成 标签
- 下一阶：虚线橙色边框 + 下一阶 标签
- 未来阶段：灰色 + 🔒 未解锁
- 亲密度进度条（百分比）
- 满足条件时显示「进化到 XXX!」按钮
- 进化成功后弹窗展示新形象

### 6.4 管理后台 [src/frontend/pages/admin/admin.vue](src/frontend/pages/admin/admin.vue)

新增「财神形象生成」区域：
- **批量生成 5 财神 × 5 阶段** - 一键生成 25 张形象图
- **生成所有背景** - 批量生成 7 个背景主题
- **生成所有服装** - 批量生成 9 个服装风格
- 实时进度提示

### 6.5 路由配置

[src/frontend/src/router/index.js](src/frontend/src/router/index.js) 中添加：
```js
{
  path: '/fortune-evolution',
  name: 'fortune-evolution',
  component: () => import('../../pages/fortune-evolution/fortune-evolution.vue'),
  meta: { requiresAuth: true }
}
```

---

## 7. 配置与部署

### 7.1 环境变量

`.env` 文件新增：

```bash
# MiniMax Image Generation
MINIMAX_API_ENDPOINT=https://api.minimaxi.com/v1/image_generation
MINIMAX_IMAGE_MODEL=image-01
MINIMAX_IMAGE_API_KEY=<your-key>
MINIMAX_IMAGE_ASPECT_RATIO=1:1
```

### 7.2 数据库初始化

```bash
mysql -u root -p caigod_app < src/backend/database/schema.sql
mysql -u root -p caigod_app < src/backend/database/seed-shop-items.sql
```

### 7.3 启动后端

```bash
cd src/backend
npm install   # 已安装则跳过
npm start     # 或 npm run dev
```

### 7.4 启动前端

```bash
cd src/frontend
npm run dev
```

### 7.5 生成形象

1. 登录管理员后台 `/admin_login`（admin / admin123）
2. 在「对话测试」区域填写 MiniMax API Key（也可放在 `.env`）
3. 滚动到「财神形象生成」区域
4. 点击「批量生成 5 财神 × 5 阶段」

> **注意**：批量生成会调用 25 次 MiniMax API，预计 2-5 分钟完成。

---

## 8. 运维与故障排查

### 8.1 首页不显示形象图

**原因 1**：未生成财神形象
- **解决**：管理员后台运行「批量生成 5 财神 × 5 阶段」

**原因 2**：API Key 未配置或失效
- **解决**：检查 `.env` 中 `MINIMAX_IMAGE_API_KEY`
- 降级方案：未配置时会自动显示占位图（金色渐变 SVG）

**原因 3**：数据库 `fortune_assets` 表为空
- **解决**：执行 schema.sql 后再生成

### 8.2 装备背景/服装无反应

**可能错误**：
- `NOT_OWNED`：未在商店购买该道具
- `STAGE_TOO_LOW`：当前进化阶段不够（查看道具的 `evolution_required_stage`）
- `CATEGORY_MISMATCH`：商品类别错误

### 8.3 进化按钮不可用

检查条件：
- 亲密度是否达到下阶段阈值（100/300/600/1000）
- 已是最高阶段则无进化按钮

提升亲密度方法：对话（+5/次）、送礼（+15/件）、完成日常任务

### 8.4 进化后的形象仍是旧图

- 进化时新阶段如果没有 `fortune_assets` 记录会使用占位图
- 解决：管理员后台单独为新阶段生成形象

### 8.5 API 调用频率限制

MiniMax 免费版有 QPS 限制，批量生成时已内置 500ms 间隔。
如需调整，修改 [admin.vue](src/frontend/pages/admin/admin.vue) 中的 `setTimeout` 延迟。

### 8.6 形象图占位但不消失

- 检查 API 响应格式是否匹配（`data.image_urls[0]` 或 `image_url` 字段）
- 后端日志会显示实际返回内容

---

## 9. 扩展方向

### 9.1 短期
- [ ] 背景图实际与商店道具关联（按 `item_id` 绑定）
- [ ] 服装图同上
- [ ] 形象图风格统一化（多张候选图供用户选择）
- [ ] 进化动画（morph 效果）

### 9.2 中期
- [ ] 用户上传自定义形象
- [ ] 形象分享功能
- [ ] 多形象同屏互动（财神 + 宠物）
- [ ] 财神语音（TTS）

### 9.3 长期
- [ ] 3D 财神模型
- [ ] AR 投影形象
- [ ] 跨用户形象互动（财神之间交流）

---

## 10. 验收清单

- [x] 数据库表 `fortune_assets`, `fortune_evolution_history` 已建
- [x] `fortunes` 表已加 `evolution_stage`, `equipped_*` 字段
- [x] `shop_items` 表已加 `background_image_url`, `preview_image_url`, `evolution_required_stage`
- [x] 后端 `imageService.js` 实现 MiniMax API 调用 + 降级
- [x] 后端 `fortune_assets.js` 实现所有端点
- [x] 选择财神时根据 code 设置不同 mood/energy
- [x] 首页用 `<img>` 展示形象，背景/服装叠加
- [x] 商店「使用」按钮 + 装备状态显示
- [x] 进化页 5 阶段卡片 + 进度条 + 进化按钮
- [x] 管理后台批量生成按钮
- [x] 路由配置 `fortune-evolution`
- [x] 文档完整

---

*文档版本: v1.0*
*更新日期: 2026-06-12*
