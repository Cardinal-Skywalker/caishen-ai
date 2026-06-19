#!/usr/bin/env node
/**
 * Import existing combo images from public/uploads/fortune into DB
 * (only those with combo_ prefix)
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const UPLOADS_DIR = path.join(__dirname, 'public', 'uploads', 'fortune');

function parseComboFile(name) {
  const m = name.match(/^(combo|cute|min|par|retry)_([a-z]+)_s(\d+)_(.+)_[a-z0-9]+\.jpg$/);
  if (!m) return null;
  // Only combo (combination) asset_types have underscores in middle
  return { fortuneCode: m[2], stage: parseInt(m[3]), assetType: m[4] };
}

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    database: process.env.DB_NAME || 'caigod_app'
  });

  const files = fs.readdirSync(UPLOADS_DIR).filter(f => f.startsWith('combo_') && f.endsWith('.jpg'));
  console.log(`找到 ${files.length} 个 combo_ 文件\n`);

  let count = 0;
  for (const filename of files) {
    const info = parseComboFile(filename);
    if (!info) continue;

    const { fortuneCode, stage, assetType } = info;
    const imageUrl = `/uploads/fortune/${filename}`;

    // Only insert if asset_type has multiple parts (combo, not single)
    if (!assetType.includes('_') || ['character','bg_mountain','bg_palace','bg_cave','cos_dragon_robe','cos_imperial_robe','cos_jade_armor','acc_abacus','acc_golden_whip','acc_jade_seal'].includes(assetType)) continue;

    await conn.execute(
      `INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, is_default, generated_at)
       VALUES (?, ?, ?, ?, 0, NOW())
       ON DUPLICATE KEY UPDATE image_url = VALUES(image_url), generated_at = NOW()`,
      [fortuneCode, stage, assetType, imageUrl]
    );
    console.log(`  ✓ ${filename.substring(0, 80)} -> ${assetType}`);
    count++;
  }

  console.log(`\n插入 ${count} 条\n`);

  // 验证组合 asset_type
  const [stats] = await conn.execute(
    `SELECT asset_type, COUNT(*) as c FROM fortune_assets
     WHERE asset_type LIKE 'bg\\_%\\_cos%' OR asset_type LIKE 'cos%\\_acc%' OR asset_type LIKE 'bg%\\_cos%\\_acc%'
     GROUP BY asset_type ORDER BY c DESC`
  );
  console.log('真实组合 asset_type:');
  stats.forEach(r => console.log(`  ${r.asset_type.padEnd(60, ' ')} ${r.c} 条`));

  await conn.end();
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });