#!/usr/bin/env node
const mysql = require('mysql2/promise');
require('dotenv').config({path: __dirname + '/.env'});

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  // 直接查询 DB 模拟 visual 端点的查询逻辑
  const fortuneCode = 'zhaogongming';
  const stage = 1;
  const candidates = [
    'bg_palace_cos_dragon_robe_acc_golden_whip',
    'bg_palace_cos_dragon_robe',
    'bg_palace_acc_golden_whip',
    'cos_dragon_robe_acc_golden_whip',
    'bg_palace',
    'cos_dragon_robe',
    'acc_golden_whip',
    'character'
  ];

  console.log(`Testing combinations for ${fortuneCode} stage ${stage}:\n`);
  for (const at of candidates) {
    const [rows] = await conn.execute(
      'SELECT image_url FROM fortune_assets WHERE fortune_code=? AND stage=? AND asset_type=?',
      [fortuneCode, stage, at]
    );
    console.log(`  ${at}: ${rows.length > 0 ? '✓ ' + rows[0].image_url.split('/').pop() : '✗ not found'}`);
  }

  await conn.end();
})();