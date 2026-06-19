#!/usr/bin/env node
// 直接调用 recordEvent，查看返回的 progressedTasks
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
  const lr = await req('POST', '/api/auth/login', {username:'demo_vip', password:'caishen888'});
  const token = lr.body.token;

  // 重置任务
  const mysql = require('mysql2/promise');
  require('dotenv').config({path: __dirname + '/.env'});
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME
  });
  console.log('重置 demo_vip 所有任务进度为 0...');
  await conn.execute(
    "UPDATE user_tasks t JOIN fortunes f ON f.id = t.fortune_id JOIN users u ON u.id = f.user_id SET t.progress_current = 0, t.is_completed = 0 WHERE u.username = 'demo_vip'"
  );
  await conn.end();

  console.log('\n=== 发送 1 条消息 ===');
  const br = await req('POST', '/api/chat/send', {content: '测试任务进度'}, token);
  console.log('Response status:', br.status);
  console.log('Growth:', JSON.stringify(br.body.growth, null, 2));

  // 查看任务进度
  console.log('\n=== 当前任务进度 ===');
  const dr = await req('GET', '/api/growth/dashboard', null, token);
  dr.body.daily_tasks.forEach(t => console.log(`  [daily] ${t.title}: ${t.progress}/${t.target} 完成=${t.completed}`));
  dr.body.weekly_tasks.forEach(t => console.log(`  [weekly] ${t.title}: ${t.progress}/${t.target} 完成=${t.completed}`));
})();