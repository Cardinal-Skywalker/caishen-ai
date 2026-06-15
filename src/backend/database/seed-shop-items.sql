-- ============================================================================
-- 商店道具扩展 - 财神形象道具 (background / costume)
-- ============================================================================
-- 该文件用于向 shop_items 中插入更多背景和服装道具
-- 每个道具都带有 evolution_required_stage 标记，需要相应进化阶段才能装备

-- ----------------------------
-- 背景道具 (background)
-- ----------------------------
INSERT INTO shop_items (name, description, category, price, effect_mood, effect_energy, is_inventoriable, giftable, icon_url, evolution_required_stage) VALUES
('紫禁金殿', '金碧辉煌的紫禁城宫殿背景', 'background', 800, 0, 0, 0, 0, '🏯', 1),
('蓬莱仙岛', '云雾缭绕的仙山背景', 'background', 600, 0, 0, 0, 0, '⛩️', 1),
('财神庙', '传统财神庙建筑背景', 'background', 500, 0, 0, 0, 0, '🏛️', 1),
('天宫', '仙气飘渺的天宫背景', 'background', 1200, 0, 0, 0, 0, '☁️', 2),
('水晶宫殿', '晶莹剔透的水晶宫殿', 'background', 1500, 0, 0, 0, 0, '💎', 3),
('九重天阙', '天界最高处的神殿', 'background', 3000, 0, 0, 0, 0, '✨', 4),
('混沌金殿', '天地初开时的金色圣殿', 'background', 5000, 0, 0, 0, 0, '🌟', 5);

-- ----------------------------
-- 服装道具 (costume) - 衣服只能选 1 件
-- ----------------------------
INSERT INTO shop_items (name, description, category, price, effect_mood, effect_energy, is_inventoriable, giftable, icon_url, evolution_required_stage) VALUES
('黄金官服', '赵公明同款金色官服', 'costume', 500, 0, 0, 1, 1, '👘', 1),
('儒雅长袍', '比干同款儒雅长袍', 'costume', 500, 0, 0, 1, 1, '🥋', 1),
('武圣战袍', '关羽同款战袍配青龙铠甲', 'costume', 500, 0, 0, 1, 1, '⚔️', 1),
('帝王龙袍', '柴荣同款帝王龙袍', 'costume', 800, 0, 0, 1, 1, '👑', 1),
('商祖锦袍', '王亥同款商旅锦袍', 'costume', 800, 0, 0, 1, 1, '🧥', 1),
('凤羽霓裳', '凤凰羽毛编织的华丽霓裳', 'costume', 1500, 0, 0, 1, 1, '🦚', 2),
('天将战甲', '天将穿戴的神圣战甲', 'costume', 2000, 0, 0, 1, 1, '🛡️', 3),
('紫金圣袍', '紫金交织的圣人法袍', 'costume', 3000, 0, 0, 1, 1, '🪔', 4),
('混沌道袍', '天地未分时便存在的法衣', 'costume', 5000, 0, 0, 1, 1, '🌌', 5);

-- ----------------------------
-- 武器 / 配饰 (accessory) - 可与服装组合
-- ----------------------------
INSERT INTO shop_items (name, description, category, price, effect_mood, effect_energy, is_inventoriable, giftable, icon_url, evolution_required_stage) VALUES
('金鞭', '赵公明同款驱邪金鞭', 'accessory', 300, 0, 0, 1, 1, '🪄', 1),
('玉如意', '比干同款贤者玉如意', 'accessory', 300, 0, 0, 1, 1, '🏮', 1),
('青龙偃月刀', '关羽同款传奇兵器', 'accessory', 500, 0, 0, 1, 1, '⚔️', 1),
('玉玺', '柴荣同款帝王玉玺', 'accessory', 500, 0, 0, 1, 1, '🔱', 1),
('青铜算盘', '王亥同款商祖算盘', 'accessory', 300, 0, 0, 1, 1, '🧮', 1),
('聚宝盆', '聚财纳福的宝盆', 'accessory', 800, 0, 0, 1, 1, '🏺', 2),
('金葫芦', '仙家法宝金葫芦', 'accessory', 1200, 0, 0, 1, 1, '🪔', 3),
('天帝剑', '天界至宝神剑', 'accessory', 2500, 0, 0, 1, 1, '🗡️', 4),
('混沌珠', '天地初开时的神珠', 'accessory', 4000, 0, 0, 1, 1, '🔮', 5);

-- ============================================================================
-- 注意：上述道具的图片（background_image_url / preview_image_url）需要通过
-- 管理员后台调用 minimax 图像生成 API 来生成：
--   POST /api/fortune-assets/generate-background  body: { theme, item_id }
--   POST /api/fortune-assets/generate-costume     body: { style, item_id }
--
-- 背景主题与商城道具对应关系：
--   紫禁金殿  -> 'palace'
--   蓬莱仙岛  -> 'mountain'
--   财神庙    -> 'cave'
--   天宫      -> 'palace'
--   水晶宫殿  -> 'cave'
--   九重天阙  -> 'palace'
--   混沌金殿  -> 'mountain'
--
-- 服装风格与商城道具对应关系：
--   黄金官服  -> 'dragon_robe'
--   儒雅长袍  -> 'scholar_robe'
--   武圣战袍  -> 'jade_armor'
--   帝王龙袍  -> 'dragon_robe'
--   商祖锦袍  -> 'merchant_robe'
--   凤羽霓裳  -> 'phoenix_robe'
--   天将战甲  -> 'jade_armor'
--   紫金圣袍  -> 'celestial_robe'
--   混沌道袍  -> 'celestial_robe'
-- ============================================================================
