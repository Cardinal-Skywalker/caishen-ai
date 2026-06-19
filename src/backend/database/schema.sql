-- 财神AI玩偶数据库 Schema
-- Version: 1.0

USE caigod_app;

-- ----------------------------
-- 1. 用户表
-- ----------------------------
CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    nickname VARCHAR(50),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 2. 财神实体表 (fortunes)
-- ----------------------------
CREATE TABLE IF NOT EXISTS fortunes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    fortune_name VARCHAR(50) DEFAULT 'Zhao Gongming',
    fortune_title VARCHAR(50) DEFAULT 'Zheng Caishen',
    mood_value INT DEFAULT 60,
    energy_value INT DEFAULT 100,
    intimacy_value INT DEFAULT 0,
    coin_balance INT DEFAULT 200,
    relationship_level INT DEFAULT 1,
    is_online TINYINT DEFAULT 0,
    online_device_id VARCHAR(100),
    last_interaction_at DATETIME,
    last_checkin_at DATETIME DEFAULT NULL COMMENT '最后签到时间',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 3. 性格表 (characters)
-- ----------------------------
CREATE TABLE IF NOT EXISTS characters (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fortune_id INT NOT NULL,
    seriousness DECIMAL(3,1) DEFAULT 80.0,
    affinity DECIMAL(3,1) DEFAULT 20.0,
    fortune_rating DECIMAL(3,1) DEFAULT 50.0,
    catchphrase VARCHAR(100),
    last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fortune_id) REFERENCES fortunes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 4. 消息表 (messages)
-- ----------------------------
CREATE TABLE IF NOT EXISTS messages (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fortune_id INT NOT NULL,
    sender_type ENUM('user', 'fortune', 'system') NOT NULL,
    content TEXT NOT NULL,
    message_type ENUM('text', 'voice', 'image', 'system') DEFAULT 'text',
    is_read TINYINT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fortune_id) REFERENCES fortunes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 5. 日记表 (diaries)
-- ----------------------------
CREATE TABLE IF NOT EXISTS diaries (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fortune_id INT NOT NULL,
    title VARCHAR(100) NOT NULL,
    content TEXT NOT NULL,
    diary_type ENUM('daily', 'travel', 'interaction', 'milestone', 'mood', 'special') DEFAULT 'daily',
    image_urls JSON,
    is_read TINYINT DEFAULT 0,
    like_count INT DEFAULT 0,
    comment_count INT DEFAULT 0,
    is_collected TINYINT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fortune_id) REFERENCES fortunes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 6. 互动记录表 (interactions)
-- ----------------------------
CREATE TABLE IF NOT EXISTS interactions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fortune_id INT NOT NULL,
    interaction_type VARCHAR(50) NOT NULL,
    mood_change INT DEFAULT 0,
    energy_change INT DEFAULT 0,
    intimacy_change INT DEFAULT 0,
    coin_change INT DEFAULT 0,
    details JSON,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fortune_id) REFERENCES fortunes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 7. 任务表 (user_tasks)
-- ----------------------------
CREATE TABLE IF NOT EXISTS user_tasks (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fortune_id INT NOT NULL,
    task_type ENUM('daily', 'weekly', 'achievement', 'random') NOT NULL,
    title VARCHAR(100) NOT NULL,
    description TEXT,
    reward_coins INT DEFAULT 0,
    progress_current INT DEFAULT 0,
    progress_target INT DEFAULT 1,
    is_completed TINYINT DEFAULT 0,
    expires_at DATETIME,
    completed_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fortune_id) REFERENCES fortunes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 8. 商店物品表 (shop_items)
-- ----------------------------
CREATE TABLE IF NOT EXISTS shop_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    category ENUM('food', 'item', 'costume', 'background', 'fortune', 'accessory') NOT NULL,
    price INT DEFAULT 0,
    effect_mood INT DEFAULT 0,
    effect_energy INT DEFAULT 0,
    is_limited TINYINT DEFAULT 0,
    inventory_count INT DEFAULT -1,
    icon_url VARCHAR(255),
    is_inventoriable TINYINT DEFAULT 1,
    giftable TINYINT DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 9. 用户背包表 (inventory)
-- ----------------------------
CREATE TABLE IF NOT EXISTS inventory (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fortune_id INT NOT NULL,
    item_id INT NOT NULL,
    quantity INT DEFAULT 1,
    acquired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fortune_id) REFERENCES fortunes(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES shop_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 10. 记忆表 (memories)
-- ----------------------------
CREATE TABLE IF NOT EXISTS memories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fortune_id INT NOT NULL,
    memory_type ENUM('conversation', 'milestone', 'preference', 'face', 'voice') NOT NULL,
    title VARCHAR(100),
    content TEXT,
    entity_data JSON,
    is_recalled TINYINT DEFAULT 0,
    recalled_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fortune_id) REFERENCES fortunes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 11. 评论表 (diary_comments)
-- ----------------------------
CREATE TABLE IF NOT EXISTS diary_comments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    diary_id INT NOT NULL,
    user_id INT NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (diary_id) REFERENCES diaries(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 12. 性格 Drift 记录表 (character_drifts)
-- ----------------------------
CREATE TABLE IF NOT EXISTS character_drifts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fortune_id INT NOT NULL,
    drift_type VARCHAR(50) NOT NULL,
    seriousness_change DECIMAL(4,2) DEFAULT 0.00,
    affinity_change DECIMAL(4,2) DEFAULT 0.00,
    fortune_rating_change DECIMAL(4,2) DEFAULT 0.00,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fortune_id) REFERENCES fortunes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 13. Form Evolution 列 (添加到fortunes表)
-- ----------------------------
ALTER TABLE fortunes ADD COLUMN tasks_completed INT DEFAULT 0 AFTER relationship_level;
ALTER TABLE fortunes ADD COLUMN form_config JSON AFTER tasks_completed;

-- ----------------------------
-- 14. LLM API 设置表 (llm_settings)
-- ----------------------------
CREATE TABLE IF NOT EXISTS llm_settings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    provider ENUM('openai', 'anthropic', 'custom') DEFAULT 'custom',
    api_endpoint VARCHAR(255),
    api_key VARCHAR(255),
    model VARCHAR(100),
    temperature DECIMAL(2,1) DEFAULT 0.7,
    max_tokens INT DEFAULT 500,
    is_active TINYINT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 创建索引
-- ----------------------------
CREATE INDEX idx_llm_settings_user ON llm_settings(user_id);
CREATE INDEX idx_fortunes_user ON fortunes(user_id);
CREATE INDEX idx_messages_fortune ON messages(fortune_id);
CREATE INDEX idx_messages_created ON messages(created_at);
CREATE INDEX idx_diaries_fortune ON diaries(fortune_id);
CREATE INDEX idx_diaries_type ON diaries(diary_type);
CREATE INDEX idx_interactions_fortune ON interactions(fortune_id);
CREATE INDEX idx_user_tasks_fortune ON user_tasks(fortune_id);
CREATE INDEX idx_user_tasks_type ON user_tasks(task_type);
CREATE INDEX idx_memories_fortune ON memories(fortune_id);
CREATE INDEX idx_characters_fortune ON characters(fortune_id);
CREATE INDEX idx_character_drifts_fortune ON character_drifts(fortune_id);
CREATE INDEX idx_character_drifts_created ON character_drifts(created_at);

-- ----------------------------
-- 插入初始商店数据 (带中文名和图标)
-- 先清空旧数据再插入
DELETE FROM shop_items;
-- ----------------------------
INSERT INTO shop_items (name, description, category, price, effect_mood, effect_energy, is_inventoriable, giftable, icon_url) VALUES
('仙桃', '基础供奉，略增加心情', 'food', 10, 5, 0, 1, 1, '🍑'),
('精致点心', '美味茶点，心情大增', 'food', 30, 15, 0, 1, 1, '🍪'),
('蟠桃', '仙品蟠桃，大幅增加心情', 'food', 80, 30, 0, 1, 1, '🍮'),
('金丹', '增加福运的仙丹', 'item', 100, 30, 0, 1, 1, '💊'),
('聚宝盆', '聚集财富的宝盆', 'item', 200, 50, 0, 1, 1, '🏺'),
('金元宝', '闪耀的金元宝', 'costume', 200, 0, 0, 1, 1, '💰'),
('玉如意', '珍贵玉如意', 'costume', 500, 0, 0, 1, 1, '🏮'),
('招财进宝', '高端装饰', 'costume', 1000, 0, 0, 1, 1, '🎊'),
('天宫背景', '天宫场景', 'background', 500, 0, 0, 0, 0, '🏛️'),
('龙宫背景', '东海龙宫场景', 'background', 800, 0, 0, 0, 0, '🐉');

-- ----------------------------
-- 15. ALTER shop_items - add inventory/gift columns
-- ----------------------------
ALTER TABLE shop_items
ADD COLUMN is_inventoriable TINYINT DEFAULT 1 COMMENT '是否可入库(0否/1是)',
ADD COLUMN giftable TINYINT DEFAULT 1 COMMENT '是否可以送礼(0否/1是)',
ADD COLUMN gift_message VARCHAR(100) DEFAULT NULL COMMENT '送礼时的默认祝福语';

-- ----------------------------
-- 16. User Inventory Table (user_inventory)
-- ----------------------------
CREATE TABLE IF NOT EXISTS user_inventory (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    item_id INT NOT NULL,
    quantity INT DEFAULT 0,
    total_received INT DEFAULT 0,
    total_sent INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_item (user_id, item_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES shop_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 17. Gift Records Table (gift_records)
-- ----------------------------
CREATE TABLE IF NOT EXISTS gift_records (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    fortune_id INT NOT NULL,
    item_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    message VARCHAR(200) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (fortune_id) REFERENCES fortunes(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES shop_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- Create indexes for new tables
-- ----------------------------
CREATE INDEX idx_user_inventory_user ON user_inventory(user_id);
CREATE INDEX idx_user_inventory_item ON user_inventory(item_id);
CREATE INDEX idx_gift_records_user ON gift_records(user_id);
CREATE INDEX idx_gift_records_fortune ON gift_records(fortune_id);
CREATE INDEX idx_gift_records_created ON gift_records(created_at);

-- ----------------------------
-- 18. ALTER users - add role fields
-- ----------------------------
ALTER TABLE users
ADD COLUMN role ENUM('user', 'admin') DEFAULT 'user' COMMENT '用户角色(user普通用户/admin管理员)',
ADD COLUMN is_active TINYINT DEFAULT 1 COMMENT '账号是否启用(0禁用/1启用)',
ADD COLUMN last_login_at DATETIME DEFAULT NULL COMMENT '最后登录时间';

-- ----------------------------
-- 19. Fortune Types Table (fortune_types)
-- ----------------------------
CREATE TABLE IF NOT EXISTS fortune_types (
    id INT PRIMARY KEY AUTO_INCREMENT,
    code VARCHAR(50) NOT NULL UNIQUE COMMENT '财神代码',
    name VARCHAR(50) NOT NULL COMMENT '财神名称',
    title VARCHAR(50) NOT NULL COMMENT '财神称号',
    description TEXT COMMENT '财神描述',
    avatar_emoji VARCHAR(10) DEFAULT '🧧' COMMENT '头像Emoji',
    prompt_template TEXT COMMENT 'AI提示词模板',
    personality JSON COMMENT '性格特征JSON',
    catchphrase VARCHAR(100) DEFAULT NULL COMMENT '口头禅',
    is_active TINYINT DEFAULT 1 COMMENT '是否启用(0禁用/1启用)',
    sort_order INT DEFAULT 0 COMMENT '排序',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Insert initial 5 fortune types
INSERT INTO fortune_types (code, name, title, description, avatar_emoji, catchphrase, sort_order) VALUES
('zhaogongming', '赵公明', '正财神', '传说中最重要的财神，负责统领天下财源', '🧧', '金银财宝滚滚来', 1),
('bigan', '比干', '文财神', '比干为商朝忠臣，被挖心后无心无偏，象征公平交易', '👴', '公平交易，童叟无欺', 2),
('guanyu', '关羽', '武财神', '以义气著称，被商家供奉为武财神', '⚔️', '义薄云天，财运亨通', 3),
('chairong', '柴荣', '柴王爷', '五代后周皇帝，被民间奉为财神', '👑', '国泰民安，财源广进', 4),
('wanghai', '王亥', '商祖', '商朝先祖，华夏商业始祖', '📈', '买卖公平，和气生财', 5);

-- ----------------------------
-- 20. ALTER fortunes - add fortune_type_id column
-- ----------------------------
ALTER TABLE fortunes ADD COLUMN fortune_type_id INT DEFAULT 1 COMMENT '财神类型ID';
ALTER TABLE fortunes ADD COLUMN fortune_code VARCHAR(50) DEFAULT 'zhaogongming' COMMENT '财神代码';

-- Add foreign key
ALTER TABLE fortunes ADD FOREIGN KEY (fortune_type_id) REFERENCES fortune_types(id);

-- Update existing fortunes to have fortune_type_id = 1 (Zhao Gongming)
UPDATE fortunes SET fortune_type_id = 1, fortune_code = 'zhaogongming' WHERE fortune_type_id IS NULL;

-- ----------------------------
-- 21. ALTER fortunes - add image/evolution/equipment columns
-- ----------------------------
ALTER TABLE fortunes
ADD COLUMN evolution_stage INT DEFAULT 1 COMMENT '当前进化阶段(1-5)',
ADD COLUMN intimacy_threshold INT DEFAULT 0 COMMENT '当前阶段的亲密度阈值',
ADD COLUMN equipped_background_id INT DEFAULT NULL COMMENT '装备的背景物品ID',
ADD COLUMN equipped_costume_id INT DEFAULT NULL COMMENT '装备的服装物品ID',
ADD COLUMN equipped_accessory_id INT DEFAULT NULL COMMENT '装备的配饰/武器物品ID',
ADD COLUMN last_evolved_at DATETIME DEFAULT NULL COMMENT '上次进化时间';

-- ----------------------------
-- 22. fortune_assets Table - 财神形象资源表
-- 资产类型说明：
--   character              - 财神基础图（含默认背景）
--   bg_<bgCode>            - 财神 + 背景 (无装扮)
--   costume_<costumeCode>  - 财神 + 服装 (默认背景)
--   acc_<accCode>          - 财神 + 配饰 (默认背景)
--   bg_<bgCode>_costume_<c>- 财神 + 背景 + 服装
--   bg_<bgCode>_acc_<a>    - 财神 + 背景 + 配饰
--   bg_<bgCode>_cos_<c>_acc_<a> - 财神 + 背景 + 服装 + 配饰 (完整组合)
--   实际查询时优先选择最匹配的资产类型
-- ----------------------------
CREATE TABLE IF NOT EXISTS fortune_assets (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fortune_code VARCHAR(50) NOT NULL COMMENT '财神代码',
    stage INT NOT NULL COMMENT '进化阶段(1-5)',
    asset_type VARCHAR(100) NOT NULL COMMENT '资源类型(见说明)',
    image_url TEXT DEFAULT NULL COMMENT '图片URL',
    prompt_text TEXT COMMENT '生成该图所用的prompt',
    is_default TINYINT DEFAULT 0 COMMENT '是否默认图(0否/1是)',
    generated_at DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '生成时间',
    UNIQUE KEY uk_fortune_stage_type (fortune_code, stage, asset_type),
    FOREIGN KEY (fortune_code) REFERENCES fortune_types(code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 23. fortune_evolution_history Table - 进化历史表
-- ----------------------------
CREATE TABLE IF NOT EXISTS fortune_evolution_history (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fortune_id INT NOT NULL,
    from_stage INT NOT NULL COMMENT '原阶段',
    to_stage INT NOT NULL COMMENT '新阶段',
    intimacy_at_evolution INT DEFAULT 0 COMMENT '进化时的亲密度',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fortune_id) REFERENCES fortunes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------
-- 24. shop_items - extend to support background images
-- ----------------------------
ALTER TABLE shop_items
ADD COLUMN background_image_url TEXT DEFAULT NULL COMMENT '背景图片URL(仅background类型使用)',
ADD COLUMN preview_image_url TEXT DEFAULT NULL COMMENT '预览图(服装/背景)',
ADD COLUMN evolution_required_stage INT DEFAULT 0 COMMENT '该道具需要的最低进化阶段(0无要求)';

-- ----------------------------
-- Create indexes for new tables
-- ----------------------------
CREATE INDEX idx_fortune_assets_code ON fortune_assets(fortune_code);
CREATE INDEX idx_fortune_assets_stage ON fortune_assets(stage);
CREATE INDEX idx_fortune_assets_type ON fortune_assets(asset_type);
CREATE INDEX idx_evolution_history_fortune ON fortune_evolution_history(fortune_id);

-- ----------------------------
-- Create indexes for fortune_types
-- ----------------------------
CREATE INDEX idx_fortune_types_code ON fortune_types(code);
CREATE INDEX idx_fortune_types_active ON fortune_types(is_active);
CREATE INDEX idx_fortune_types_sort ON fortune_types(sort_order);