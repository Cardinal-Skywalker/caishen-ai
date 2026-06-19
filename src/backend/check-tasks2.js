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
  const [rows] = await conn.execute(
    "SELECT t.id, t.task_type, t.title, t.progress_current, t.progress_target, t.is_completed, t.expires_at, t.created_at FROM user_tasks t JOIN fortunes f ON f.id = t.fortune_id JOIN users u ON u.id = f.user_id WHERE u.username = 'demo_vip' ORDER BY t.task_type, t.id"
  );
  console.log('demo_vip 所有任务:');
  rows.forEach(r => console.log(`  [${r.task_type}] id=${r.id} ${r.title}: ${r.progress_current}/${r.progress_target} 完成=${r.is_completed} updated=${r.updated_at}`));
  await conn.end();
})();