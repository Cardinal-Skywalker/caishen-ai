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
    "SELECT id, name, category, price FROM shop_items WHERE category='background' ORDER BY id"
  );
  console.log('所有背景 (background):');
  rows.forEach(r => console.log(`  id=${r.id} ${r.name} 价格=${r.price}`));
  console.log();
  const [costumes] = await conn.execute(
    "SELECT id, name FROM shop_items WHERE category='costume' ORDER BY id"
  );
  console.log('所有服装 (costume):');
  costumes.forEach(r => console.log(`  id=${r.id} ${r.name}`));
  console.log();
  const [accs] = await conn.execute(
    "SELECT id, name FROM shop_items WHERE category='accessory' ORDER BY id"
  );
  console.log('所有配饰 (accessory):');
  accs.forEach(r => console.log(`  id=${r.id} ${r.name}`));
  await conn.end();
})();