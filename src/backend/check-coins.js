#!/usr/bin/env node
// 给 demo_vip 充足金币
const mysql = require('mysql2/promise');
require('dotenv').config({path: __dirname + '/.env'});

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  // 查看当前
  const [rows] = await conn.execute(
    "SELECT u.username, f.coin_balance, f.intimacy_value, f.evolution_stage FROM fortunes f JOIN users u ON u.id = f.user_id WHERE u.username IN ('demo_vip', 'demo_pro', 'demo_new')"
  );
  console.log('当前金币状态:');
  rows.forEach(r => console.log('  ' + r.username + ': 金币=' + r.coin_balance + ' 亲密度=' + r.intimacy_value + ' 形态=' + r.evolution_stage));

  // 给所有 demo 账号充值
  console.log('\n充值金币...');
  await conn.execute(
    "UPDATE fortunes SET coin_balance = 999999 WHERE user_id IN (SELECT id FROM users WHERE username IN ('demo_vip', 'demo_pro', 'demo_new'))"
  );

  // 验证
  const [after] = await conn.execute(
    "SELECT u.username, f.coin_balance FROM fortunes f JOIN users u ON u.id = f.user_id WHERE u.username IN ('demo_vip', 'demo_pro', 'demo_new')"
  );
  console.log('\n充值后:');
  after.forEach(r => console.log('  ' + r.username + ': 金币=' + r.coin_balance));

  await conn.end();
})();