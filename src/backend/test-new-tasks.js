#!/usr/bin/env node
// 清理旧任务 + 测试新任务系统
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

async function main() {
  // 1. 清理 demo_vip 所有任务（让新模板生效）
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME
  });
  await conn.execute(
    "DELETE user_tasks FROM user_tasks INNER JOIN fortunes ON fortunes.id = user_tasks.fortune_id INNER JOIN users ON users.id = fortunes.user_id WHERE users.username = 'demo_vip'"
  );
  console.log('✅ 已清理 demo_vip 旧任务');

  // 2. 登录
  const lr = await req('POST', '/api/auth/login', {username:'demo_vip', password:'caishen888'});
  const token = lr.body.token;

  // 3. 调 dashboard 触发任务创建
  console.log('\n=== 调 dashboard 创建任务 ===');
  const dr = await req('GET', '/api/growth/dashboard', null, token);
  console.log('每日任务数:', dr.body.daily_tasks?.length);
  console.log('每日任务列表:');
  dr.body.daily_tasks?.forEach(t => console.log(`  - ${t.title} (${t.progress}/${t.target}, 奖励=${t.reward})`));
  console.log('每周任务数:', dr.body.weekly_tasks?.length);
  console.log('每周任务列表:');
  dr.body.weekly_tasks?.forEach(t => console.log(`  - ${t.title} (${t.progress}/${t.target}, 奖励=${t.reward})`));

  // 4. 发送 3 条短消息 + 1 条长消息，验证任务进度
  console.log('\n=== 发送 3 短消息 + 1 长消息 ===');
  for (let i = 1; i <= 3; i++) {
    const r = await req('POST', '/api/chat/send', {content: `短消息${i}`}, token);
    console.log(`  短消息${i}: status=${r.status}`);
  }
  const longMsg = '这是一条超过20个字符的深度长消息，用来测试chat_long任务';
  const lr2 = await req('POST', '/api/chat/send', {content: longMsg}, token);
  console.log(`  长消息: status=${lr2.status}`);

  // 5. 查看任务进度
  console.log('\n=== 任务进度更新 ===');
  const dr2 = await req('GET', '/api/growth/dashboard', null, token);
  console.log('每日任务:');
  dr2.body.daily_tasks?.forEach(t => console.log(`  - ${t.title}: ${t.progress}/${t.target} 完成=${t.completed}`));
  console.log('每周任务:');
  dr2.body.weekly_tasks?.forEach(t => console.log(`  - ${t.title}: ${t.progress}/${t.target} 完成=${t.completed}`));

  // 6. 测试喂食任务
  console.log('\n=== 测试喂食任务 ===');
  const fr = await req('POST', '/api/actions/feed', {}, token);
  console.log(`  feed status: ${fr.status}`);
  if (fr.status === 400 && fr.body.cooldown) {
    console.log('  (冷却中，跳过)');
  }

  // 7. 测试签到
  console.log('\n=== 测试签到 ===');
  const cr = await req('POST', '/api/fortune/checkin', {}, token);
  console.log(`  checkin status: ${cr.status}`);

  // 最终查看
  const dr3 = await req('GET', '/api/growth/dashboard', null, token);
  console.log('\n=== 最终任务进度 ===');
  dr3.body.daily_tasks?.forEach(t => console.log(`  ${t.title}: ${t.progress}/${t.target} 完成=${t.completed}`));
  console.log('---');
  dr3.body.weekly_tasks?.forEach(t => console.log(`  ${t.title}: ${t.progress}/${t.target} 完成=${t.completed}`));
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });