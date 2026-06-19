#!/usr/bin/env node
const http = require('http');
const mysql = require('mysql2/promise');
require('dotenv').config({path: __dirname + '/.env'});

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
    x.on('error',e=>r({status:0, body:e.message}));
    if (d) x.write(d);
    x.end();
  });
}

(async () => {
  const lr = await req('POST', '/api/auth/login', {username:'demo_vip', password:'caishen888'});
  const token = lr.body.token;

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  const [fidRows] = await conn.execute("SELECT id FROM fortunes WHERE user_id = (SELECT id FROM users WHERE username='demo_vip')");
  const fid = fidRows[0].id;

  // 设置赵公明 stage 1 全部装备
  await conn.execute(
    "UPDATE fortunes SET fortune_code='zhaogongming', evolution_stage=1, equipped_background_id=21, equipped_costume_id=28, equipped_accessory_id=37 WHERE id=?",
    [fid]
  );

  // 验证 DB 状态
  const [dbState] = await conn.execute(
    "SELECT fortune_code, evolution_stage, equipped_background_id, equipped_costume_id, equipped_accessory_id FROM fortunes WHERE id=?",
    [fid]
  );
  console.log('DB state:', JSON.stringify(dbState[0], null, 2));

  // 调 visual API
  const r = await req('GET', '/api/fortune-assets/visual', null, token);
  console.log('\nAPI response:');
  console.log(JSON.stringify(r.body, null, 2).substring(0, 1000));

  // 清理
  await conn.execute("UPDATE fortunes SET equipped_background_id=NULL, equipped_costume_id=NULL, equipped_accessory_id=NULL WHERE id=?", [fid]);
  await conn.end();
})();