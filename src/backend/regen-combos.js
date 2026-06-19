#!/usr/bin/env node
/**
 * 用正确的 shop_items ID 重新生成组合图
 */
const path = require('path');
const mysql = require('mysql2/promise');
const imageService = require('./services/imageService');
require('dotenv').config({path: __dirname + '/.env'});

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  // 用真实的 shop_items ID 和正确的 mapping
  // bg=9→palace, bg=10→mountain, bg=13→cave
  // cos=21→imperial_robe, cos=20→jade_armor, cos=22→dragon_robe
  // acc=27→golden_whip, acc=30→jade_seal, acc=29→guandao
  const combos = [
    { fc: 'zhaogongming', st: 1, bg: 9, cos: 21, acc: 27, label: '赵公明 s1 palace+imperial_robe+golden_whip' },
    { fc: 'bigan', st: 1, bg: 11, cos: 18, acc: 30, label: '比干 s1 palace+imperial_robe+jade_seal' },
    { fc: 'guanyu', st: 3, bg: 13, cos: 20, acc: 29, label: '关羽 s3 cave+jade_armor+guandao' },
    { fc: 'chairong', st: 5, bg: 17, cos: 25, acc: 33, label: '柴荣 s5 palace+dragon_robe+golden_gourd' },
    { fc: 'wanghai', st: 1, bg: 10, cos: 22, acc: 31, label: '王亥 s1 mountain+dragon_robe+abacus' },
    { fc: 'zhaogongming', st: 3, bg: 14, cos: 23, acc: 28, label: '赵公明 s3 palace+phoenix_robe+jade_ruyi' }
  ];

  let success = 0, fail = 0;
  for (const c of combos) {
    process.stdout.write(c.label + '... ');
    const start = Date.now();
    try {
      const result = await imageService.generateCombinedImage(
        c.fc, c.st, {
          bgCode: c.bg,
          costumeCode: c.cos,
          accCode: c.acc,
          apiKey: process.env.MINIMAX_IMAGE_API_KEY,
          apiEndpoint: process.env.MINIMAX_API_ENDPOINT,
          model: process.env.MINIMAX_IMAGE_MODEL
        }
      );
      const dur = ((Date.now() - start) / 1000).toFixed(1);
      if (result.success && result.localPath) {
        // 插入 DB
        await conn.execute(
          `INSERT INTO fortune_assets (fortune_code, stage, asset_type, image_url, is_default, generated_at)
           VALUES (?, ?, ?, ?, 0, NOW())
           ON DUPLICATE KEY UPDATE image_url = VALUES(image_url), generated_at = NOW()`,
          [c.fc, c.st, result.assetType, result.localPath]
        );
        console.log('✓ ' + dur + 's [' + result.assetType + ']');
        success++;
      } else {
        console.log('✗ ' + (result.error || 'unknown'));
        fail++;
      }
    } catch (e) {
      console.log('✗ ' + e.message.substring(0, 60));
      fail++;
    }
  }

  await conn.end();
  console.log('\n完成: 成功 ' + success + ', 失败 ' + fail);
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });