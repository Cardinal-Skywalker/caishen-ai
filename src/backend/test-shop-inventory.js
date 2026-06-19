#!/usr/bin/env node
// 完整测试：购买 → 仓库
const http = require('http');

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
  console.log('=== 1. 登录 demo_vip ===');
  const lr = await req('POST', '/api/auth/login', {username:'demo_vip', password:'caishen888'});
  if (lr.status !== 200) { console.log('Login failed:', lr); process.exit(1); }
  const token = lr.body.token;
  console.log('OK\n');

  console.log('=== 2. 查看当前仓库 ===');
  const ir0 = await req('GET', '/api/inventory', null, token);
  console.log('Status:', ir0.status);
  console.log('Body:', JSON.stringify(ir0.body).substring(0, 500));
  console.log();

  console.log('=== 3. 购买一个新品 (ID=2 精致点心，价格30) ===');
  const br = await req('POST', '/api/shop/buy', {item_id: 2, quantity: 2}, token);
  console.log('Status:', br.status);
  console.log('Body:', JSON.stringify(br.body).substring(0, 500));
  console.log();

  console.log('=== 4. 再次查看仓库 ===');
  const ir1 = await req('GET', '/api/inventory', null, token);
  console.log('Status:', ir1.status);
  console.log('Body:', JSON.stringify(ir1.body).substring(0, 800));
  console.log();

  console.log('=== 5. 购买新品 (ID=1 仙桃，price=10) ===');
  const br2 = await req('POST', '/api/shop/buy', {item_id: 1, quantity: 3}, token);
  console.log('Status:', br2.status);
  console.log('Body:', JSON.stringify(br2.body).substring(0, 500));
  console.log();

  console.log('=== 6. 最终仓库 ===');
  const ir2 = await req('GET', '/api/inventory', null, token);
  console.log('Status:', ir2.status);
  console.log('Body:', JSON.stringify(ir2.body).substring(0, 1000));
})();