// Visual: screenshot of growth page with real data
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  // Bypass cache
  await page.route('**/*', (route) => route.continue());

  const uname = 'shot_' + Date.now();
  const r = await page.request.post('http://localhost:5173/api/auth/register', {
    data: { username: uname, password: 'test123456', nickname: 'G' }
  });
  const reg = await r.json();
  await page.goto('http://localhost:5173/login');
  await page.evaluate(tk => localStorage.setItem('caigod_token', tk), reg.token);

  // Seed some activity
  for (let i = 0; i < 5; i++) {
    await page.request.post('http://localhost:5173/api/chat/send', {
      data: { content: `消息 ${i+1}`, message_type: 'text' },
      headers: { 'Authorization': 'Bearer ' + reg.token, 'Content-Type': 'application/json' }
    });
  }
  await page.request.post('http://localhost:5173/api/actions/feed', {
    data: {},
    headers: { 'Authorization': 'Bearer ' + reg.token, 'Content-Type': 'application/json' }
  });
  await page.request.post('http://localhost:5173/api/chat/send', {
    data: { content: '求财神指点股票', message_type: 'text' },
    headers: { 'Authorization': 'Bearer ' + reg.token, 'Content-Type': 'application/json' }
  });

  await page.goto('http://localhost:5173/growth', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'e2e-screenshots/growth-real.png', fullPage: true });
  console.log('Screenshot saved');
  await browser.close();
})();
