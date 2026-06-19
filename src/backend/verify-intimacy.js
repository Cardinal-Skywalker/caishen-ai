#!/usr/bin/env node
// 验证 visual API 返回值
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
  const r = await req('GET', '/api/fortune-assets/visual', null, token);
  const v = r.body.visual;
  console.log('demo_vip 状态:');
  console.log('  evolution_stage:', v.evolution_stage);
  console.log('  stage_name:', v.stage_name);
  console.log('  intimacy:', v.intimacy);
  console.log('  current_threshold:', v.current_threshold);
  console.log('  next_stage_threshold:', v.next_stage_threshold);
  console.log('  can_evolve:', v.can_evolve);
  console.log('  mood:', v.mood, 'energy:', v.energy, 'coins:', v.coins);

  // 计算前端会显示什么
  console.log('\n前端会显示:');
  console.log('  阶段名:', v.stage_name);
  console.log('  亲密度:', v.intimacy + '/' + (v.next_stage_threshold || 'MAX'));
  console.log('  进度条:', Math.round((v.intimacy - v.current_threshold) / (v.next_stage_threshold - v.current_threshold) * 100) + '%');
})();