#!/usr/bin/env node
// 验证任务进度更新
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

  console.log('=== 发送 6 条聊天消息 ===\n');
  for (let i = 1; i <= 6; i++) {
    const br = await req('POST', '/api/chat/send', {content: `测试消息 ${i}`}, token);
    console.log(`消息 ${i}: status=${br.status}`);
    if (br.body.growth) {
      console.log(`  coins_gained: ${br.body.growth.coins_gained}`);
      console.log(`  intimacy_gained: ${br.body.growth.intimacy_gained}`);
    }
  }

  // 查看任务进度
  console.log('\n=== 当前任务进度 ===');
  const dr = await req('GET', '/api/growth/dashboard', null, token);
  console.log('每日任务:');
  dr.body.daily_tasks.forEach(t => console.log(`  ${t.title}: ${t.progress}/${t.target} 完成=${t.completed}`));
  console.log('每周任务:');
  dr.body.weekly_tasks.forEach(t => console.log(`  ${t.title}: ${t.progress}/${t.target} 完成=${t.completed}`));
})();