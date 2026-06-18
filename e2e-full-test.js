/**
 * 财神AI玩偶 - 端到端测试
 * 覆盖：注册/登录、状态查询、对话、日记、任务、商店、性格、关系、记忆、动作
 */

const http = require('http');

const BASE = 'http://localhost:3000';

function request(method, path, body, token) {
  return new Promise((resolve) => {
    const data = body ? JSON.stringify(body) : null;
    const headers = { 'Content-Type': 'application/json' };
    if (data) headers['Content-Length'] = Buffer.byteLength(data);
    if (token) headers['Authorization'] = 'Bearer ' + token;

    const req = http.request({ hostname: '127.0.0.1', port: 3000, path, method, headers, timeout: 15000 }, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => {
        let parsed = null;
        try { parsed = JSON.parse(d); } catch (e) { parsed = d; }
        resolve({ status: res.statusCode, body: parsed });
      });
    });
    req.on('error', (e) => resolve({ status: 'ERROR', body: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ status: 'TIMEOUT', body: '' }); });
    if (data) req.write(data);
    req.end();
  });
}

let pass = 0, fail = 0;
const failures = [];
function assert(name, cond, info) {
  if (cond) {
    pass++;
    console.log(`  ✅ ${name}`);
  } else {
    fail++;
    failures.push({ name, info });
    console.log(`  ❌ ${name} -- ${JSON.stringify(info).substring(0, 200)}`);
  }
}

async function suite(name, fn) {
  console.log(`\n========== ${name} ==========`);
  await fn();
}

async function main() {
  // 1. 基础健康检查
  await suite('1. 基础健康检查', async () => {
    const r = await request('GET', '/api/health');
    assert('GET /api/health', r.status === 200 && r.body.status === 'ok', r);
  });

  // 2. 用户注册与登录
  const testUser = `e2e_${Date.now()}`;
  const testPwd = 'test123456';
  let token = null;
  let userId = null;
  await suite('2. 用户注册与登录', async () => {
    // 注册
    const reg = await request('POST', '/api/auth/register', { username: testUser, password: testPwd, nickname: 'E2E测试用户' });
    assert('POST /api/auth/register', reg.status === 201 || (reg.status === 200 && reg.body.success), reg);

    // 登录
    const login = await request('POST', '/api/auth/login', { username: testUser, password: testPwd });
    assert('POST /api/auth/login 成功', login.status === 200 && login.body.token, login);
    token = login.body.token;
    userId = login.body.user?.id;
    assert('Token 存在', !!token, { token: !!token });
    assert('UserId 存在', !!userId, { userId });

    // 重复登录
    const login2 = await request('POST', '/api/auth/login', { username: testUser, password: testPwd });
    assert('重复登录有效', login2.status === 200 && !!login2.body.token, login2);

    // 错误密码
    const bad = await request('POST', '/api/auth/login', { username: testUser, password: 'wrong_pwd' });
    assert('错误密码被拒绝', bad.status === 401, bad);

    // 验证 token
    const verify = await request('GET', '/api/auth/verify', null, token);
    assert('GET /api/auth/verify', verify.status === 200 && verify.body.success, verify);
  });

  if (!token) {
    console.log('\n❌ 登录失败，无法继续后续测试');
    return;
  }

  // 3. 财神状态
  await suite('3. 财神状态查询', async () => {
    const r = await request('GET', '/api/fortune/status', null, token);
    assert('GET /api/fortune/status', r.status === 200, r);
    if (r.body && r.body.data) {
      const d = r.body.data;
      assert('  心情(mood) 字段存在', typeof d.mood !== 'undefined', { mood: d.mood });
      assert('  精力(energy) 字段存在', typeof d.energy !== 'undefined', { energy: d.energy });
      assert('  亲密度(intimacy) 字段存在', typeof d.intimacy !== 'undefined', { intimacy: d.intimacy });
    }
  });

  // 4. 对话
  await suite('4. 对话系统', async () => {
    const r = await request('POST', '/api/chat/send', { content: '财神你好', message_type: 'text' }, token);
    assert('POST /api/chat/send 发送', r.status === 200, r);
    assert('  返回 message 字段', !!(r.body && r.body.message), r.body);

    const h = await request('GET', '/api/chat/history?limit=10&offset=0', null, token);
    assert('GET /api/chat/history', h.status === 200, h);
    if (h.body) {
      assert('  历史消息数组', Array.isArray(h.body.messages || h.body.data?.messages), h.body);
    }
  });

  // 5. 日记
  await suite('5. 日记系统', async () => {
    const r = await request('GET', '/api/diary/list?limit=10&page=1', null, token);
    assert('GET /api/diary/list 列表', r.status === 200, r);
    if (r.body) {
      const list = r.body.data?.diaries || r.body.diaries || r.body.data;
      assert('  返回数组或带 diaries 字段', Array.isArray(list) || !!r.body.data, r.body);
    }

    // 触发生成日记
    const gen = await request('POST', '/api/diary/generate-sample', {}, token);
    assert('POST /api/diary/generate-sample', gen.status === 200 || gen.status === 404, gen);
  });

  // 6. 任务
  await suite('6. 任务系统', async () => {
    const r = await request('GET', '/api/tasks/list', null, token);
    assert('GET /api/tasks/list', r.status === 200, r);
  });

  // 7. 商店
  await suite('7. 商店与背包', async () => {
    const items = await request('GET', '/api/shop/items', null, token);
    assert('GET /api/shop/items', items.status === 200, items);

    const inv = await request('GET', '/api/inventory', null, token);
    assert('GET /api/inventory', inv.status === 200, inv);
  });

  // 8. 性格
  await suite('8. 性格系统', async () => {
    const r = await request('GET', '/api/character', null, token);
    assert('GET /api/character', r.status === 200, r);
    if (r.body && r.body.data) {
      const d = r.body.data;
      assert('  严肃度字段', typeof d.seriousness !== 'undefined' || typeof d.serious !== 'undefined', d);
    }
  });

  // 9. 关系
  await suite('9. 关系等级', async () => {
    const r = await request('GET', '/api/relationship', null, token);
    assert('GET /api/relationship', r.status === 200, r);
  });

  // 10. 形态
  await suite('10. 形态系统', async () => {
    const r = await request('GET', '/api/form', null, token);
    assert('GET /api/form', r.status === 200, r);

    const exp = await request('GET', '/api/form/expressions', null, token);
    assert('GET /api/form/expressions', exp.status === 200, exp);
  });

  // 11. 动作互动
  await suite('11. 动作互动', async () => {
    const feed = await request('POST', '/api/actions/feed', {}, token);
    // 200 = 喂食成功; 400 + cooldown = 距上次喂食不足 4 小时（功能正常）
    assert('POST /api/actions/feed 喂食 (200 或 cooldown 400)', feed.status === 200 || (feed.status === 400 && feed.body && feed.body.cooldown), feed);

    const sleep = await request('POST', '/api/actions/sleep', {}, token);
    assert('POST /api/actions/sleep 睡觉', sleep.status === 200 || sleep.status === 400, sleep);

    const wake = await request('POST', '/api/actions/wake', {}, token);
    assert('POST /api/actions/wake 唤醒', wake.status === 200 || wake.status === 400, wake);
  });

  // 12. 情绪
  await suite('12. 情绪系统', async () => {
    const r = await request('GET', '/api/emotion', null, token);
    assert('GET /api/emotion', r.status === 200, r);
  });

  // 13. 记忆
  await suite('13. 记忆系统', async () => {
    const r = await request('GET', '/api/memory/list', null, token);
    assert('GET /api/memory/list', r.status === 200, r);
  });

  // 14. 硬件
  await suite('14. 硬件连接', async () => {
    const r = await request('GET', '/api/hardware/status', null, token);
    assert('GET /api/hardware/status', r.status === 200, r);
  });

  // 15. LLM 配置
  await suite('15. LLM 配置', async () => {
    const r = await request('GET', '/api/llm', null, token);
    assert('GET /api/llm (401/200/403)', r.status === 200 || r.status === 401 || r.status === 403, r);
  });

  // 16. 前端页面可访问性
  await suite('16. 前端 H5 页面可访问性', async () => {
    const r = await new Promise((resolve) => {
      const req = http.request({ hostname: '127.0.0.1', port: 5173, path: '/', method: 'GET', timeout: 8000 }, (res) => {
        resolve({ status: res.statusCode });
      });
      req.on('error', (e) => resolve({ status: 'ERROR', body: e.message }));
      req.on('timeout', () => { req.destroy(); resolve({ status: 'TIMEOUT' }); });
      req.end();
    });
    assert('GET http://localhost:5173/ (Vite)', r.status === 200, r);

    // 代理 /api/health 通过 Vite
    const proxyR = await new Promise((resolve) => {
      const req = http.request({ hostname: '127.0.0.1', port: 5173, path: '/api/health', method: 'GET', timeout: 8000 }, (res) => {
        let d = ''; res.on('data', c => d += c); res.on('end', () => resolve({ status: res.statusCode, body: d }));
      });
      req.on('error', (e) => resolve({ status: 'ERROR', body: e.message }));
      req.on('timeout', () => { req.destroy(); resolve({ status: 'TIMEOUT' }); });
      req.end();
    });
    assert('Vite 代理 /api/health', proxyR.status === 200, proxyR);
  });

  // 输出汇总
  console.log(`\n========== 总结 ==========`);
  console.log(`✅ 通过: ${pass}`);
  console.log(`❌ 失败: ${fail}`);
  if (fail > 0) {
    console.log(`\n失败详情：`);
    failures.forEach((f, i) => console.log(`  ${i+1}. ${f.name} -> ${JSON.stringify(f.info).substring(0, 200)}`));
  }
  process.exit(fail > 0 ? 1 : 0);
}

main().catch((e) => { console.error('FATAL', e); process.exit(2); });
