#!/usr/bin/env node
/**
 * 测试 fortune_assets 各种组合的显示
 * 1. 5种财神 × 5个阶段 = 25种基础图
 * 2. 装备组合（背景/服装/配饰单独+组合）
 */
const http = require('http');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: __dirname + '/.env' });

function req(m, p, b, t) {
  return new Promise(r => {
    const d = b ? JSON.stringify(b) : null;
    const h = {'Content-Type':'application/json'};
    if (d) h['Content-Length'] = Buffer.byteLength(d);
    if (t) h['Authorization'] = 'Bearer ' + t;
    const x = http.request({hostname:'127.0.0.1',port:3000,path:p,method:m,headers:h}, res => {
      let s='';
      res.on('data', c=>s+=c);
      res.on('end', () => { try { r({status:res.statusCode, body:JSON.parse(s)}); } catch (e) { r({status:res.statusCode, body:s}); } });
    });
    x.on('error', e => r({status:0, body:e.message}));
    if (d) x.write(d);
    x.end();
  });
}

async function main() {
  // Login as demo_vip
  const r = await req('POST', '/api/auth/login', { username: 'demo_vip', password: 'caishen888' });
  if (r.status !== 200) { console.log('Login failed:', r); process.exit(1); }
  const token = r.body.token;
  console.log('Logged in\n');

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    database: process.env.DB_NAME || 'caigod_app'
  });

  // Test 1: 5 财神 × 5 阶段
  console.log('=== Test 1: 5 财神 × 5 阶段 (基础图) ===');
  const fortunes = ['zhaogongming', 'bigan', 'guanyu', 'chairong', 'wanghai'];
  for (const fc of fortunes) {
    for (let stage = 1; stage <= 5; stage++) {
      const [rows] = await conn.execute(
        "SELECT image_url FROM fortune_assets WHERE fortune_code=? AND stage=? AND asset_type='character' LIMIT 1",
        [fc, stage]
      );
      if (rows.length > 0) {
        console.log(`  ✓ ${fc} stage${stage}: ${rows[0].image_url.split('/').pop().substring(0, 60)}`);
      } else {
        console.log(`  ✗ ${fc} stage${stage}: NO IMAGE`);
      }
    }
  }

  // Test 2: 单独装备
  console.log('\n=== Test 2: 单独装备 ===');
  const singleTypes = ['bg_mountain', 'bg_palace', 'bg_cave', 'cos_dragon_robe', 'cos_imperial_robe', 'cos_jade_armor', 'acc_abacus', 'acc_golden_whip', 'acc_jade_seal'];
  for (const at of singleTypes) {
    const [rows] = await conn.execute(
      "SELECT fortune_code, COUNT(*) as c FROM fortune_assets WHERE asset_type=? GROUP BY fortune_code",
      [at]
    );
    const total = rows.reduce((s, r) => s + r.c, 0);
    console.log(`  ${at}: ${total} 条 (${rows.length} 种财神)`);
  }

  // Test 3: 组合
  console.log('\n=== Test 3: 组合 (bg + cos + acc) ===');
  const comboTypes = [
    'bg_mountain_cos_dragon_robe',
    'bg_mountain_cos_imperial_robe',
    'bg_palace_cos_dragon_robe',
    'bg_cave_cos_jade_armor',
    'bg_palace_acc_golden_whip',
    'cos_dragon_robe_acc_abacus'
  ];
  for (const ct of comboTypes) {
    const [rows] = await conn.execute(
      "SELECT fortune_code, COUNT(*) as c FROM fortune_assets WHERE asset_type=? GROUP BY fortune_code",
      [ct]
    );
    const total = rows.reduce((s, r) => s + r.c, 0);
    console.log(`  ${ct}: ${total} 条`);
  }

  // Test 4: 模拟带装备的请求（更新 fortunes 表的 equipped 字段）
  console.log('\n=== Test 4: 模拟带装备的 visual 请求 ===');
  // 找出 demo_vip 的 fortune_id
  const [fortuneRows] = await conn.execute(
    "SELECT id FROM fortunes WHERE user_id = (SELECT id FROM users WHERE username=?)",
    ['demo_vip']
  );
  const fortuneId = fortuneRows[0].id;

  // 测试不同的装备组合
  const tests = [
    { bg: null, cos: null, acc: null, label: '无装备 (基础)' },
    { bg: 21, cos: null, acc: null, label: '背景: palace' },
    { bg: null, cos: 28, acc: null, label: '服装: dragon_robe' },
    { bg: null, cos: null, acc: 37, label: '配饰: golden_whip' },
    { bg: 21, cos: 28, acc: null, label: 'bg_palace + dragon_robe' },
    { bg: 21, cos: 28, acc: 37, label: '全部装备' }
  ];

  for (const test of tests) {
    await conn.execute(
      "UPDATE fortunes SET equipped_background_id=?, equipped_costume_id=?, equipped_accessory_id=? WHERE id=?",
      [test.bg, test.cos, test.acc, fortuneId]
    );
    const vr = await req('GET', '/api/fortune-assets/visual', null, token);
    const v = vr.body.visual || {};
    console.log(`  ${test.label}: ${v.character_asset_type || 'none'} → ${v.character_image ? v.character_image.split('/').pop().substring(0, 50) : 'SVG'}`);
  }

  // 清理：恢复无装备
  await conn.execute(
    "UPDATE fortunes SET equipped_background_id=NULL, equipped_costume_id=NULL, equipped_accessory_id=NULL WHERE id=?",
    [fortuneId]
  );

  await conn.end();
  console.log('\n=== All tests done ===');
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });