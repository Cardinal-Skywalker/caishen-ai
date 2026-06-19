#!/usr/bin/env node
/**
 * 导入本地财神图片到 fortune_assets 表
 * 用法: cd src/backend && node ../../scripts/import-fortune-assets.js
 *
 * 文件名格式:
 *   char_<code>_stage<N>_<hash>.jpg   → asset_type='character'
 *   combo_<code>_s<N>_<asset_type>_<hash>.jpg  → asset_type from filename
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

// 直接读 backend 的 .env
require('dotenv').config({ path: path.join(__dirname, '..', 'src', 'backend', '.env') });

const UPLOADS_DIR = path.join(__dirname, 'public', 'uploads', 'fortune');

// 基础图: char_<code>_stage<N>_<hash>.jpg
function parseCharFile(name) {
  const m = name.match(/^char_([a-z]+)_stage(\d+)_[a-z0-9]+\.jpg$/);
  if (!m) return null;
  return { fortuneCode: m[1], stage: parseInt(m[2]), assetType: 'character' };
}

// 组合图: combo/cute/min/par/retry_<code>_s<N>_<assetType>_<hash>.jpg
function parseComboFile(name) {
  const m = name.match(/^(combo|cute|min|par|retry)_([a-z]+)_s(\d+)_(.+)_[a-z0-9]+\.jpg$/);
  if (!m) return null;
  return { fortuneCode: m[2], stage: parseInt(m[3]), assetType: m[4] };
}

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    database: process.env.DB_NAME || 'caigod_app',
    charset: 'utf8mb4'
  });

  console.log('========================================');
  console.log('  财神图片批量导入 (1265af8 schema)');
  console.log('========================================\n');

  if (!fs.existsSync(UPLOADS_DIR)) {
    console.log(`❌ 目录不存在: ${UPLOADS_DIR}`);
    process.exit(1);
  }

  const files = fs.readdirSync(UPLOADS_DIR).filter(f => f.endsWith('.jpg'));
  console.log(`找到 ${files.length} 张图片\n`);

  // 清空旧记录（可选，避免重复）
  console.log('清空旧的 fortune_assets 记录...');
  await conn.execute('DELETE FROM fortune_assets');

  let charCount = 0, comboCount = 0, skipped = 0;

  for (const filename of files) {
    const imageUrl = `/uploads/fortune/${filename}`;

    // 优先匹配基础图
    let info = parseCharFile(filename);
    if (info) {
      const { fortuneCode, stage, assetType } = info;
      await conn.execute(
        `INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, is_default, generated_at)
         VALUES (?, ?, ?, ?, 1, NOW())
         ON DUPLICATE KEY UPDATE image_url = VALUES(image_url), generated_at = NOW()`,
        [fortuneCode, stage, assetType, imageUrl]
      );
      charCount++;
      continue;
    }

    // 尝试组合图
    info = parseComboFile(filename);
    if (info) {
      const { fortuneCode, stage, assetType } = info;
      // asset_type 长度限制
      if (assetType.length > 50) {
        console.log(`  ⚠ 跳过 ${filename}: asset_type 太长 (${assetType.length} > 50)`);
        skipped++;
        continue;
      }
      await conn.execute(
        `INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, is_default, generated_at)
         VALUES (?, ?, ?, ?, 0, NOW())
         ON DUPLICATE KEY UPDATE image_url = VALUES(image_url), generated_at = NOW()`,
        [fortuneCode, stage, assetType, imageUrl]
      );
      comboCount++;
      continue;
    }

    skipped++;
    if (skipped <= 5) console.log(`  ⚠ 未匹配: ${filename}`);
  }

  console.log(`\n========================================`);
  console.log(`  完成！`);
  console.log(`  基础图(character): ${charCount}`);
  console.log(`  组合图(其他): ${comboCount}`);
  console.log(`  跳过: ${skipped}`);
  console.log(`========================================`);

  // 验证
  const [rows] = await conn.execute(
    'SELECT asset_type, COUNT(*) as c FROM fortune_assets GROUP BY asset_type ORDER BY c DESC LIMIT 20'
  );
  console.log('\n按类型统计 (top 20):');
  rows.forEach(r => console.log(`  ${r.asset_type.padEnd(50, ' ')} ${r.c} 条`));

  // 按 fortune 统计
  const [rows2] = await conn.execute(
    'SELECT fortune_code, COUNT(*) as c FROM fortune_assets GROUP BY fortune_code ORDER BY fortune_code'
  );
  console.log('\n按财神统计:');
  rows2.forEach(r => console.log(`  ${r.fortune_code.padEnd(20, ' ')} ${r.c} 条`));

  await conn.end();
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });