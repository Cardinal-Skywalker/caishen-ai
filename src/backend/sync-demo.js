#!/usr/bin/env node
// 同步 demo_vip 的亲密度与形态一致
const mysql = require('mysql2/promise');
require('dotenv').config({path: __dirname + '/.env'});

// 形态阈值（与前端一致）
const STAGE_THRESHOLDS = [0, 100, 300, 600, 1000, 1500, 2200, 3000];
const STAGE_NAMES = ['初现', '小成', '大成', '圆满', '极道', '化神', '飞升', '大道'];

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  // demo_vip: stage=3 大成 → intimacy 应在 300-599
  await conn.execute(
    "UPDATE fortunes SET intimacy_value = 350, relationship_level = 3 WHERE user_id = (SELECT id FROM users WHERE username = 'demo_vip')"
  );

  // demo_pro: stage=1 初现 → intimacy 100 (示意初阶用户开始有互动)
  await conn.execute(
    "UPDATE fortunes SET intimacy_value = 50, relationship_level = 1 WHERE user_id = (SELECT id FROM users WHERE username = 'demo_pro')"
  );

  // demo_new: stage=1 初现 → intimacy 30
  await conn.execute(
    "UPDATE fortunes SET intimacy_value = 30, relationship_level = 1 WHERE user_id = (SELECT id FROM users WHERE username = 'demo_new')"
  );

  // 验证
  const [rows] = await conn.execute(
    "SELECT u.username, f.intimacy_value, f.relationship_level, f.evolution_stage FROM fortunes f JOIN users u ON u.id = f.user_id WHERE u.username IN ('demo_vip', 'demo_pro', 'demo_new')"
  );
  console.log('同步后状态:');
  rows.forEach(r => {
    const expectedStage = r.evolution_stage;
    const expectedMin = STAGE_THRESHOLDS[expectedStage - 1] || 0;
    const expectedMax = STAGE_THRESHOLDS[expectedStage] - 1 || 999;
    const status = (r.intimacy_value >= expectedMin && r.intimacy_value <= expectedMax) ? '✓' : '✗';
    console.log(`  ${status} ${r.username}: 亲密度=${r.intimacy_value} 等级=${r.relationship_level} 形态=${r.evolution_stage} (期望 ${expectedMin}-${expectedMax})`);
  });

  await conn.end();
})();