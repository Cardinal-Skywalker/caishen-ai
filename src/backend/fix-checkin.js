#!/usr/bin/env node
// 添加缺失的 last_checkin_at 列
const mysql = require('mysql2/promise');
require('dotenv').config({path: __dirname + '/.env'});
(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME
  });
  try {
    await conn.execute('ALTER TABLE fortunes ADD COLUMN last_checkin_at DATETIME DEFAULT NULL');
    console.log('✅ 添加 last_checkin_at 列');
  } catch (e) {
    console.log('列已存在或错误:', e.message);
  }
  await conn.end();
})();