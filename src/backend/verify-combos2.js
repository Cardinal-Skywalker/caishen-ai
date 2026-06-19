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

  // 用真实的 shop_items ID（已修复的 mapping）
  const tests = [
    { fc: 'zhaogongming', st: 1, bg: 9, cos: 21, acc: 27, label: '赵公明 s1 天宫+帝王龙袍+金鞭' },
    { fc: 'bigan', st: 1, bg: 11, cos: 18, acc: 30, label: '比干 s1 紫禁金殿+黄金官服+玉玺' },
    { fc: 'guanyu', st: 3, bg: 13, cos: 20, acc: 29, label: '关羽 s3 财神庙+武圣战袍+青龙偃月刀' },
    { fc: 'chairong', st: 5, bg: 17, cos: 25, acc: 33, label: '柴荣 s5 混沌金殿+紫金圣袍+金葫芦' },
    { fc: 'wanghai', st: 1, bg: 10, cos: 22, acc: 31, label: '王亥 s1 龙宫+商祖锦袍+青铜算盘' },
    { fc: 'zhaogongming', st: 3, bg: 14, cos: 23, acc: 28, label: '赵公明 s3 天宫+凤羽霓裳+玉如意' }
  ];

  for (const t of tests) {
    await conn.execute(
      "UPDATE fortunes SET fortune_code=?, evolution_stage=?, equipped_background_id=?, equipped_costume_id=?, equipped_accessory_id=? WHERE id=?",
      [t.fc, t.st, t.bg, t.cos, t.acc, fid]
    );

    const r = await req('GET', '/api/fortune-assets/visual', null, token);
    const v = r.body.visual || {};
    const eq = v.equipped_background?.name + ' / ' + v.equipped_costume?.name + ' / ' + v.equipped_accessory?.name;
    const imgName = v.character_image ? (v.character_image.startsWith('data:') ? 'SVG' : v.character_image.split('/').pop().substring(0, 60)) : 'NONE';
    console.log(t.label);
    console.log('  equipped:', eq);
    console.log('  asset_type:', v.character_asset_type || 'none');
    console.log('  image:', imgName);
  }

  await conn.execute('UPDATE fortunes SET equipped_background_id=NULL, equipped_costume_id=NULL, equipped_accessory_id=NULL WHERE id=?', [fid]);
  await conn.end();
})();