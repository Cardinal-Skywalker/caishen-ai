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
    "SELECT fortune_code, stage, asset_type, image_url FROM fortune_assets WHERE asset_type LIKE 'bg\\_%\\_cos%\\_acc%' OR asset_type LIKE 'bg%\\_cos%' ORDER BY fortune_code, stage"
  );
  console.log('组合图数据库记录:');
  rows.forEach(r => console.log('  ' + r.fortune_code + ' s' + r.stage, r.asset_type, '->', r.image_url.split('/').pop()));
  await conn.end();
})();