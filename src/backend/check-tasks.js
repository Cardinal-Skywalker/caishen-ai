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

  console.log('=== demo_vip 当前任务 ===');
  const [rows] = await conn.execute(
    "SELECT t.task_type, t.title, t.progress_current, t.progress_target, t.is_completed, t.reward_coins FROM user_tasks t JOIN fortunes f ON f.id = t.fortune_id JOIN users u ON u.id = f.user_id WHERE u.username = 'demo_vip' ORDER BY t.task_type, t.id"
  );
  if (rows.length === 0) {
    console.log('  ❌ 没有任何任务（需要 ensureDailyTasks/ensureWeeklyTasks）');
  } else {
    rows.forEach(r => console.log(`  [${r.task_type}] ${r.title}: ${r.progress_current}/${r.progress_target} (完成=${r.is_completed}, 奖励=${r.reward_coins})`));
  }

  await conn.end();
})();