#!/usr/bin/env node
/**
 * 通过设置用户装备触发 visual API 的 lazy generation
 * 生成缺失的组合图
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
  console.log('=== Lazy generation trigger ===\n');

  // Login
  const lr = await req('POST', '/api/auth/login', { username: 'demo_vip', password: 'caishen888' });
  if (lr.status !== 200) { console.log('Login failed'); process.exit(1); }
  const token = lr.body.token;
  console.log('Logged in as demo_vip\n');

  // Get fortune_id
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    database: process.env.DB_NAME || 'caigod_app'
  });

  const [frows] = await conn.execute(
    "SELECT id FROM fortunes WHERE user_id=(SELECT id FROM users WHERE username='demo_vip')"
  );
  const fid = frows[0].id;
  console.log('Fortune id:', fid, '\n');

  // 测试组合 - 使用真实的装备 id 但确保组合不存在于 DB
  // 触发 lazy generation 的条件：所有候选都查不到
  const combos = [
    // 用一些不存在于 fortune_assets 的组合 (例如：赵公明 + bg_cave 通常不存在)
    { stage: 1, bg: 23, label: '赵公明 s1 bg_cave (可能触发 lazy gen)' },
    // 用不在 ITEM_MAP 里的 ID 强制触发
    { stage: 1, bg: 999, label: '赵公明 s1 bg_id=999 (无效 id → fallback)' },
    // 测试 code 本身不在 fortune_assets (但 stage1 character 总有 → fallback)
    // 最可靠触发：让所有候选都没有
    { stage: 99, label: '赵公明 stage=99 (无效 stage → 所有候选失败 → lazy gen)' }
  ];

  for (const c of combos) {
    // 设置装备
    await conn.execute(
      "UPDATE fortunes SET evolution_stage=?, equipped_background_id=?, equipped_costume_id=?, equipped_accessory_id=? WHERE id=?",
      [c.stage, c.bg || null, c.cos || null, c.acc || null, fid]
    );

    process.stdout.write(`${c.label}... `);
    const start = Date.now();
    const r = await req('GET', '/api/fortune-assets/visual', null, token);
    const dur = ((Date.now() - start) / 1000).toFixed(1);
    const v = r.body.visual || {};
    const imgName = v.character_image ? (v.character_image.startsWith('data:') ? 'SVG_FALLBACK' : v.character_image.split('/').pop().substring(0, 50)) : 'NONE';
    console.log(`[${r.status} ${dur}s] ${v.character_asset_type || 'none'} → ${imgName}`);
  }

  // 清理：恢复默认
  await conn.execute(
    "UPDATE fortunes SET equipped_background_id=NULL, equipped_costume_id=NULL, equipped_accessory_id=NULL WHERE id=?",
    [fid]
  );

  // 统计数据库中已有的组合
  console.log('\n=== 数据库统计 ===');
  const [stats] = await conn.execute(
    "SELECT asset_type, COUNT(*) as c FROM fortune_assets GROUP BY asset_type ORDER BY c DESC LIMIT 20"
  );
  stats.forEach(r => console.log(`  ${r.asset_type.padEnd(50, ' ')} ${r.c} 条`));

  await conn.end();
  console.log('\n=== Done ===');
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });