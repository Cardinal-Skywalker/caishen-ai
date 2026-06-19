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
    host: process.env.DB_HOST||'localhost',
    user: process.env.DB_USER||'root',
    password: process.env.DB_PASSWORD||'123456',
    database: process.env.DB_NAME||'caigod_app'
  });

  const tests = [
    { fc: 'zhaogongming', st: 1, bg: 21, cos: 28, acc: 37, label: '赵公明 s1 全部装备' },
    { fc: 'bigan', st: 1, bg: 21, cos: 30, acc: 39, label: '比干 s1 全部装备' },
    { fc: 'guanyu', st: 3, bg: 23, cos: 30, acc: 37, label: '关羽 s3 全部装备' },
    { fc: 'chairong', st: 5, bg: 21, cos: 31, acc: 37, label: '柴荣 s5 全部装备' },
    { fc: 'wanghai', st: 1, bg: 22, cos: 30, label: '王亥 s1 bg+cos' },
    { fc: 'zhaogongming', st: 3, bg: 22, cos: 28, label: '赵公明 s3 bg+cos' }
  ];

  const [fidRows] = await conn.execute("SELECT id FROM fortunes WHERE user_id = (SELECT id FROM users WHERE username='demo_vip')");
  const fid = fidRows[0].id;

  for (const t of tests) {
    await conn.execute(
      'UPDATE fortunes SET fortune_code=?, evolution_stage=?, equipped_background_id=?, equipped_costume_id=?, equipped_accessory_id=? WHERE id=?',
      [t.fc, t.st, t.bg||null, t.cos||null, t.acc||null, fid]
    );

    const r = await req('GET', '/api/fortune-assets/visual', null, token);
    const v = r.body.visual || {};
    const imgName = v.character_image ? (v.character_image.startsWith('data:') ? 'SVG_FALLBACK' : v.character_image.split('/').pop().substring(0, 60)) : 'NONE';
    console.log(t.label + ':');
    console.log('  asset_type:', v.character_asset_type || 'none');
    console.log('  image:', imgName);
  }

  await conn.execute('UPDATE fortunes SET equipped_background_id=NULL, equipped_costume_id=NULL, equipped_accessory_id=NULL WHERE id=?', [fid]);
  await conn.end();
})();