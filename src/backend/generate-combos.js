#!/usr/bin/env node
/**
 * 直接调用 imageService.generateCombinedImage 生成缺失的组合图
 */
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const imageService = require('./services/imageService');

async function main() {
  console.log('=== 直接生成组合图 ===\n');

  if (!process.env.MINIMAX_IMAGE_API_KEY) {
    console.log('❌ MINIMAX_IMAGE_API_KEY 未设置');
    process.exit(1);
  }
  console.log('✓ API key 已配置\n');

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    database: process.env.DB_NAME || 'caigod_app'
  });

  // 各种组合
  const combos = [
    // 5 财神 × 3 主要 combo 类型 × 5 阶段 = 75 张
    { fortuneCode: 'zhaogongming', stage: 1, bgCode: 21, costumeCode: 28, accCode: 37, label: '赵公明 s1 bg+cos+acc' },
    { fortuneCode: 'zhaogongming', stage: 3, bgCode: 22, costumeCode: 28, label: '赵公明 s3 bg+cos' },
    { fortuneCode: 'bigan',        stage: 1, bgCode: 21, costumeCode: 30, accCode: 39, label: '比干 s1 bg+cos+acc' },
    { fortuneCode: 'guanyu',       stage: 3, bgCode: 23, costumeCode: 30, accCode: 37, label: '关羽 s3 bg+cos+acc' },
    { fortuneCode: 'chairong',     stage: 5, bgCode: 21, costumeCode: 31, accCode: 37, label: '柴荣 s5 bg+cos+acc' },
    { fortuneCode: 'wanghai',      stage: 1, bgCode: 22, costumeCode: 30, label: '王亥 s1 bg+cos' }
  ];

  let success = 0, fail = 0;
  for (const c of combos) {
    process.stdout.write(`${c.label}... `);
    const start = Date.now();
    try {
      const result = await imageService.generateCombinedImage(
        c.fortuneCode, c.stage, {
          bgCode: c.bgCode || null,
          costumeCode: c.costumeCode || null,
          accCode: c.accCode || null,
          apiKey: process.env.MINIMAX_IMAGE_API_KEY,
          apiEndpoint: process.env.MINIMAX_API_ENDPOINT,
          model: process.env.MINIMAX_IMAGE_MODEL
        }
      );
      const dur = ((Date.now() - start) / 1000).toFixed(1);
      if (result.success) {
        const localPath = result.localPath || result.url;
        console.log(`✓ ${dur}s [${result.assetType}] ${localPath ? localPath.split('/').pop() : 'SVG'}`);
        if (localPath) {
          await conn.execute(
            `INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, is_default, generated_at)
             VALUES (?, ?, ?, ?, 0, NOW())
             ON DUPLICATE KEY UPDATE image_url = VALUES(image_url), generated_at = NOW()`,
            [c.fortuneCode, c.stage, result.assetType, localPath]
          );
          console.log(`   → DB updated asset_type='${result.assetType}'`);
        }
        success++;
      } else {
        console.log(`✗ ${dur}s ${result.error || 'unknown'}`);
        fail++;
      }
    } catch (e) {
      console.log(`✗ ${e.message.substring(0, 80)}`);
      fail++;
    }
  }

  // 验证数据库
  console.log('\n=== 验证数据库 ===');
  const [stats] = await conn.execute(
    `SELECT asset_type, COUNT(*) as c FROM fortune_assets
     WHERE asset_type LIKE '%\\_%' OR asset_type LIKE '%\\_%'
     GROUP BY asset_type ORDER BY c DESC`
  );
  console.log('组合 asset_type 统计:');
  stats.forEach(r => console.log(`  ${r.asset_type.padEnd(50, ' ')} ${r.c} 条`));

  await conn.end();
  console.log(`\n=== 完成: 成功 ${success}, 失败 ${fail} ===`);
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });