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
    "SELECT id, name, category, price, evolution_required_stage FROM shop_items WHERE id IN (21, 22, 23, 28, 30, 31, 37, 39, 40) ORDER BY id"
  );
  rows.forEach(r => console.log(`  id=${r.id} ${r.name} (${r.category}) 价格=${r.price}`));
  await conn.end();
})();