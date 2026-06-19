/**
 * 养成系统 E2E 测试
 * 覆盖：
 * 1. 初始 dashboard
 * 2. 对话 → 金币/亲密度/心情 增加 + 任务进度
 * 5 条对话自动完成"对话 5 次"任务
 * 3. 喂食 → 任务自动完成
 * 4. 行为分类 → 性格漂移
 * 5. 成就自动授予
 * 6. 财运风格根据 fortune_rating 推导
 * 7. 称号根据严肃度/亲和度推导
 */

const http = require('http');
const { execSync } = require('child_process');

function req(method, path, body, token) {
  return new Promise((resolve) => {
    const data = body ? JSON.stringify(body) : null;
    const headers = { 'Content-Type': 'application/json' };
    if (data) headers['Content-Length'] = Buffer.byteLength(data);
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const r = http.request({ hostname: '127.0.0.1', port: 3000, path, method, headers, timeout: 20000 }, (res) => {
      let d = ''; res.on('data', c => d += c);
      res.on('end', () => { try { resolve({ status: res.statusCode, body: JSON.parse(d) }); } catch (e) { resolve({ status: res.statusCode, body: d }); } });
    });
    r.on('error', e => resolve({ status: 'ERR', body: e.message }));
    r.on('timeout', () => { r.destroy(); resolve({ status: 'TIMEOUT' }); });
    if (data) r.write(data);
    r.end();
  });
}

let pass = 0, fail = 0;
const fails = [];
function assert(name, cond, info) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; fails.push({ name, info: JSON.stringify(info).slice(0, 200) }); console.log('  ❌ ' + name + ' -- ' + JSON.stringify(info).slice(0, 200)); }
}

async function suite(name, fn) {
  console.log('\n========== ' + name + ' ==========');
  await fn();
}

const mysql = (sql) => {
  try {
    return execSync(`"C:\\\\Program Files\\\\MySQL\\\\MySQL Server 8.2\\\\bin\\\\mysql.exe" -uroot -p123456 caigod_app -e "${sql}" 2>&1 | grep -v Warning`, { encoding: 'utf8' });
  } catch (e) { return e.stdout || e.message; }
};

(async () => {
  // 注册
  const uname = 'growth_' + Date.now();
  let r = await req('POST', '/api/auth/register', { username: uname, password: 'test123456', nickname: 'Growth Test' });
  const token = r.body.token;
  const userId = r.body.user.id;
  console.log('Registered user:', uname, 'id=' + userId);

  // 1. 初始 dashboard
  await suite('1. 初始 dashboard - 任务自动生成', async () => {
    r = await req('GET', '/api/growth/dashboard', null, token);
    assert('GET /api/growth/dashboard 200', r.status === 200, r);
    assert('  3 个每日任务', r.body.daily_tasks.length === 3, r.body.daily_tasks.length);
    assert('  4 个每周任务', r.body.weekly_tasks.length === 4, r.body.weekly_tasks.length);
    assert('  6 个成就模板', r.body.achievements.length === 6, r.body.achievements.length);
    assert('  雷达 6 维', r.body.radar.length === 6, r.body.radar.length);
    assert('  初始 0 成就解锁', r.body.achievements.every(a => !a.unlocked), 'has unlocked');
    const f = r.body.fortune;
    assert('  初始金币 100', f.coins === 100, f.coins);
    assert('  初始亲密度 0', f.intimacy === 0, f.intimacy);
    console.log('  📊 财运风格: ' + r.body.persona.fortune_style + ' / ' + r.body.persona.title_name);
  });

  // 2. 5 次对话 - 验证任务自动完成
  await suite('2. 5 次对话 → 金币/亲密度/任务进度', async () => {
    const beforeCoins = (await req('GET', '/api/fortune/status', null, token)).body.fortune.coin_balance;
    const beforeIntimacy = (await req('GET', '/api/fortune/status', null, token)).body.fortune.intimacy_value;

    for (let i = 0; i < 5; i++) {
      r = await req('POST', '/api/chat/send', { content: `消息 ${i+1}: 今天股票行情怎么样`, message_type: 'text' }, token);
      assert(`  对话 #${i+1} 200 + 5 金币`, r.status === 200 && r.body.growth && r.body.growth.coins_gained === 5, r.body);
    }

    const after = (await req('GET', '/api/fortune/status', null, token)).body.fortune;
    // Coin delta = 5×5 (chat) + 50 (task reward) + 100 (亲密无间 achievement) = 175
    assert('金币增加 (含任务+成就奖励)', after.coin_balance - beforeCoins === 175, { before: beforeCoins, after: after.coin_balance, delta: after.coin_balance - beforeCoins });
    // Intimacy delta = 5×10 (chat) + 5 (task) = 55
    assert('亲密度增加 (含任务奖励)', after.intimacy_value - beforeIntimacy === 55, { before: beforeIntimacy, after: after.intimacy_value, delta: after.intimacy_value - beforeIntimacy });

    // 任务进度
    r = await req('GET', '/api/growth/dashboard', null, token);
    const chatTask = r.body.daily_tasks.find(t => t.title === '与财神对话');
    assert('对话任务 5/5 已完成', chatTask.completed && chatTask.progress === chatTask.target, chatTask);
  });

  // 3. 喂食 → 投喂任务完成
  await suite('3. 喂食 → 投喂任务自动完成', async () => {
    r = await req('POST', '/api/actions/feed', {}, token);
    assert('POST /api/actions/feed 200', r.status === 200, r);
    assert('  growth 返回', !!(r.body.growth), r.body);

    r = await req('GET', '/api/growth/dashboard', null, token);
    const feedTask = r.body.daily_tasks.find(t => t.title === '投喂财神');
    assert('投喂任务 1/1 已完成', feedTask.completed && feedTask.progress === feedTask.target, feedTask);
  });

  // 4. 行为分类 → 性格漂移
  await suite('4. 行为分类 → 性格漂移', async () => {
    // 投资类
    const beforeChar = (await req('GET', '/api/character', null, token)).body;
    console.log('  Before: 严肃度=' + beforeChar.seriousness + ' 亲和=' + beforeChar.affinity + ' 财运=' + beforeChar.fortune_rating);
    await req('POST', '/api/chat/send', { content: '求财神指点股票投资', message_type: 'text' }, token);
    const after = (await req('GET', '/api/character', null, token)).body;
    console.log('  After 求财: 严肃度=' + after.seriousness + ' 亲和=' + after.affinity + ' 财运=' + after.fortune_rating);
    assert('  财运值增加 (求财)', after.fortune_rating > beforeChar.fortune_rating, { before: beforeChar.fortune_rating, after: after.fortune_rating });

    // 调侃
    const b2 = (await req('GET', '/api/character', null, token)).body;
    await req('POST', '/api/chat/send', { content: '哈哈 财神你真逗', message_type: 'text' }, token);
    const a2 = (await req('GET', '/api/character', null, token)).body;
    console.log('  After 调侃: 严肃度=' + a2.seriousness + ' 亲和=' + a2.affinity);
    assert('  严肃度下降 (调侃)', a2.seriousness < b2.seriousness, { before: b2.seriousness, after: a2.seriousness });

    // 飘移记录
    r = await req('GET', '/api/character/history', null, token);
    assert('  飘移记录 > 0', r.body.history && r.body.history.length > 0, r.body.history?.length);
    console.log('  📜 飘移类型: ' + r.body.history.slice(0, 5).map(h => h.type).join(', '));
  });

  // 5. 成就自动授予
  await suite('5. 成就自动授予', async () => {
    r = await req('GET', '/api/growth/dashboard', null, token);
    const ach = r.body.achievements;
    const firstChat = ach.find(a => a.code === 'first_chat');
    assert('"初次相遇" 成就已解锁 (至少 1 次对话)', firstChat.unlocked, firstChat);
    console.log('  已解锁: ' + ach.filter(a => a.unlocked).map(a => a.name).join(', '));
  });

  // 6. 财运风格
  await suite('6. 财运风格计算', async () => {
    r = await req('GET', '/api/growth/fortune-style', null, token);
    assert('GET /api/growth/fortune-style 200', r.status === 200, r);
    assert('  返回 style', !!r.body.style, r.body);
    assert('  返回 title', !!r.body.title, r.body);
    assert('  返回 all_styles 4 档', r.body.all_styles && r.body.all_styles.length === 4, r.body.all_styles?.length);
    console.log('  当前: ' + r.body.style.name + ' (' + r.body.title.name + ')');
    console.log('  档位: ' + r.body.all_styles.map(s => s.name).join(' / '));
  });

  // 7. 任务历史
  await suite('7. 任务历史', async () => {
    r = await req('GET', '/api/growth/dashboard', null, token);
    const hist = r.body.task_history;
    assert('任务历史 >= 2 (对话+喂食)', hist.length >= 2, hist.length);
    console.log('  最近完成: ' + hist.slice(0, 3).map(h => h.title).join(', '));
  });

  // 8. 30 天时间线
  await suite('8. 30 天成长轨迹', async () => {
    r = await req('GET', '/api/growth/dashboard', null, token);
    const tl = r.body.timeline;
    assert('时间线 30 天', tl.length === 30, tl.length);
    const activeDays = tl.filter(d => d.has_activity).length;
    assert('今日有活动', tl[tl.length - 1].has_activity, tl[tl.length - 1]);
    console.log('  活跃天数: ' + activeDays + ' / 30');
  });

  // 9. 周任务进度
  await suite('9. 周任务进度', async () => {
    r = await req('GET', '/api/growth/dashboard', null, token);
    const w = r.body.weekly_tasks;
    const chatWeek = w.find(t => t.title === '累计对话30条');
    assert('周对话任务进度 = 7 (5 + 2)', chatWeek.progress === 7, chatWeek);
    const interWeek = w.find(t => t.title === '互动15次');
    assert('周互动任务进度 >= 6', interWeek.progress >= 6, interWeek);
  });

  // 10. 鉴权
  await suite('10. 鉴权', async () => {
    r = await req('GET', '/api/growth/dashboard');
    assert('GET /api/growth/dashboard 无 token 401', r.status === 401, r);
    r = await req('POST', '/api/actions/feed', {});
    assert('POST /api/actions/feed 无 token 401', r.status === 401, r);
  });

  // 总结
  console.log('\n========== 总结 ==========');
  console.log('✅ 通过: ' + pass);
  console.log('❌ 失败: ' + fail);
  if (fail > 0) {
    console.log('\n失败详情:');
    fails.forEach((f, i) => console.log('  ' + (i+1) + '. ' + f.name + ' -> ' + f.info));
  }
  process.exit(fail > 0 ? 1 : 0);
})();
