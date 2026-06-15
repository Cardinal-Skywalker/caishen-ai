/**
 * Database migration script
 * Adds new tables and columns for the fortune image/evolution/equipment system.
 * Safe to run multiple times (uses IF NOT EXISTS / conditional ALTER).
 */
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const MIGRATIONS = [
  // 1. Add columns to fortunes (guard against re-runs)
  {
    name: 'fortunes.evolution_stage',
    sql: `ALTER TABLE fortunes ADD COLUMN evolution_stage INT DEFAULT 1 COMMENT '当前进化阶段(1-5)'`
  },
  {
    name: 'fortunes.intimacy_threshold',
    sql: `ALTER TABLE fortunes ADD COLUMN intimacy_threshold INT DEFAULT 0 COMMENT '当前阶段的亲密度阈值'`
  },
  {
    name: 'fortunes.equipped_background_id',
    sql: `ALTER TABLE fortunes ADD COLUMN equipped_background_id INT DEFAULT NULL COMMENT '装备的背景物品ID'`
  },
  {
    name: 'fortunes.equipped_costume_id',
    sql: `ALTER TABLE fortunes ADD COLUMN equipped_costume_id INT DEFAULT NULL COMMENT '装备的服装物品ID'`
  },
  {
    name: 'fortunes.last_evolved_at',
    sql: `ALTER TABLE fortunes ADD COLUMN last_evolved_at DATETIME DEFAULT NULL COMMENT '上次进化时间'`
  },
  // 2. Create fortune_assets table
  {
    name: 'fortune_assets table',
    sql: `CREATE TABLE IF NOT EXISTS fortune_assets (
      id INT PRIMARY KEY AUTO_INCREMENT,
      fortune_code VARCHAR(50) NOT NULL,
      stage INT NOT NULL,
      asset_type ENUM('character', 'background', 'costume', 'icon') NOT NULL,
      image_url TEXT DEFAULT NULL,
      prompt_text TEXT,
      is_default TINYINT DEFAULT 0,
      generated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uk_fortune_stage_type (fortune_code, stage, asset_type, is_default)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
  },
  // 3. Create fortune_evolution_history table
  {
    name: 'fortune_evolution_history table',
    sql: `CREATE TABLE IF NOT EXISTS fortune_evolution_history (
      id INT PRIMARY KEY AUTO_INCREMENT,
      fortune_id INT NOT NULL,
      from_stage INT NOT NULL,
      to_stage INT NOT NULL,
      intimacy_at_evolution INT DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (fortune_id) REFERENCES fortunes(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
  },
  // 4. shop_items new columns
  {
    name: 'shop_items.background_image_url',
    sql: `ALTER TABLE shop_items ADD COLUMN background_image_url VARCHAR(500) DEFAULT NULL`
  },
  {
    name: 'shop_items.preview_image_url',
    sql: `ALTER TABLE shop_items ADD COLUMN preview_image_url VARCHAR(500) DEFAULT NULL`
  },
  {
    name: 'shop_items.evolution_required_stage',
    sql: `ALTER TABLE shop_items ADD COLUMN evolution_required_stage INT DEFAULT 0`
  },
  // 5. Indexes
  {
    name: 'index fortune_assets',
    sql: `CREATE INDEX idx_fortune_assets_code ON fortune_assets(fortune_code)`
  },
  {
    name: 'index evolution_history',
    sql: `CREATE INDEX idx_evolution_history_fortune ON fortune_evolution_history(fortune_id)`
  }
];

const SEED_ITEMS = [
  // Background items
  ['紫禁金殿', '金碧辉煌的紫禁城宫殿背景', 'background', 800, 0, 0, 0, 0, '🏯', 1],
  ['蓬莱仙岛', '云雾缭绕的仙山背景', 'background', 600, 0, 0, 0, 0, '⛩️', 1],
  ['财神庙', '传统财神庙建筑背景', 'background', 500, 0, 0, 0, 0, '🏛️', 1],
  ['天宫', '仙气飘渺的天宫背景', 'background', 1200, 0, 0, 0, 0, '☁️', 2],
  ['水晶宫殿', '晶莹剔透的水晶宫殿', 'background', 1500, 0, 0, 0, 0, '💎', 3],
  ['九重天阙', '天界最高处的神殿', 'background', 3000, 0, 0, 0, 0, '✨', 4],
  ['混沌金殿', '天地初开时的金色圣殿', 'background', 5000, 0, 0, 0, 0, '🌟', 5],
  // Costume items
  ['黄金官服', '赵公明同款金色官服', 'costume', 500, 0, 0, 1, 1, '👘', 1],
  ['儒雅长袍', '比干同款儒雅长袍', 'costume', 500, 0, 0, 1, 1, '🥋', 1],
  ['武圣战袍', '关羽同款战袍配青龙铠甲', 'costume', 500, 0, 0, 1, 1, '⚔️', 1],
  ['帝王龙袍', '柴荣同款帝王龙袍', 'costume', 800, 0, 0, 1, 1, '👑', 1],
  ['商祖锦袍', '王亥同款商旅锦袍', 'costume', 800, 0, 0, 1, 1, '🧥', 1],
  ['凤羽霓裳', '凤凰羽毛编织的华丽霓裳', 'costume', 1500, 0, 0, 1, 1, '🦚', 2],
  ['天将战甲', '天将穿戴的神圣战甲', 'costume', 2000, 0, 0, 1, 1, '🛡️', 3],
  ['紫金圣袍', '紫金交织的圣人法袍', 'costume', 3000, 0, 0, 1, 1, '🪔', 4],
  ['混沌道袍', '天地未分时便存在的法衣', 'costume', 5000, 0, 0, 1, 1, '🌌', 5]
];

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    charset: 'utf8mb4_unicode_ci'
  });

  console.log('[migrate] Connected to', process.env.DB_NAME);

  let ok = 0, skip = 0, fail = 0;
  for (const m of MIGRATIONS) {
    try {
      await conn.query(m.sql);
      console.log('  ✓', m.name);
      ok++;
    } catch (err) {
      if (err.code === 'ER_DUP_FIELDNAME' || err.code === 'ER_DUP_KEY' || err.code === 'ER_TABLE_EXISTS_ERROR') {
        console.log('  ↷', m.name, '(already exists)');
        skip++;
      } else {
        console.log('  ✗', m.name, ':', err.message);
        fail++;
      }
    }
  }

  // Seed shop items (only insert missing ones by name)
  console.log('\n[migrate] Seeding shop items...');
  for (const item of SEED_ITEMS) {
    const [name] = item;
    try {
      const [existing] = await conn.query(
        'SELECT id FROM shop_items WHERE name = ? LIMIT 1',
        [name]
      );
      if (existing.length > 0) {
        console.log('  ↷', name, '(already exists)');
        continue;
      }
      await conn.query(
        `INSERT INTO shop_items (name, description, category, price, effect_mood, effect_energy, is_inventoriable, giftable, icon_url, evolution_required_stage)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        item
      );
      console.log('  ✓', name);
    } catch (err) {
      console.log('  ✗', name, ':', err.message);
    }
  }

  console.log(`\n[migrate] Done. ok=${ok}, skip=${skip}, fail=${fail}`);
  await conn.end();
}

main().catch(err => {
  console.error('[migrate] FATAL:', err);
  process.exit(1);
});
