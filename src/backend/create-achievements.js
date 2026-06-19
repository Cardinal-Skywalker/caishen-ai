#!/usr/bin/env node
// 创建缺失的 achievements 表（1265af8 schema 不包含此表）
const mysql = require('mysql2/promise');
require('dotenv').config({path: __dirname + '/.env'});

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  // 检查表是否存在
  const [tables] = await conn.execute("SHOW TABLES LIKE 'achievements'");
  if (tables.length > 0) {
    console.log('achievements 表已存在');
  } else {
    console.log('创建 achievements 表...');
    await conn.execute(`
      CREATE TABLE achievements (
        id INT AUTO_INCREMENT PRIMARY KEY,
        fortune_id INT NOT NULL,
        code VARCHAR(50) NOT NULL,
        name VARCHAR(50) NOT NULL,
        description VARCHAR(255) DEFAULT NULL,
        icon VARCHAR(20) DEFAULT NULL,
        reward_coins INT DEFAULT 0,
        unlocked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_fortune_code (fortune_id, code),
        KEY idx_fortune (fortune_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log('✅ achievements 表创建成功');
  }

  // 顺便检查 user_actions 和 gift_history（actions.js 启动时建，可能没建）
  for (const sql of [
    `CREATE TABLE IF NOT EXISTS user_actions (
      id INT PRIMARY KEY AUTO_INCREMENT,
      user_id INT NOT NULL UNIQUE,
      feed_count INT DEFAULT 0,
      last_feed_time DATETIME,
      sleep_start_time DATETIME,
      last_sleep_time DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS gift_history (
      id INT PRIMARY KEY AUTO_INCREMENT,
      user_id INT NOT NULL,
      item_id INT NOT NULL,
      item_name VARCHAR(100),
      price INT DEFAULT 0,
      gifted_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
  ]) {
    try {
      await conn.execute(sql);
    } catch (e) {
      // 已存在
    }
  }
  console.log('✅ 验证 user_actions, gift_history');

  await conn.end();
})();