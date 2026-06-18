// Visual: scroll the messages area and verify header/input stay put
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();

  const uname = 'scroll_' + Date.now();
  const r = await page.request.post('http://localhost:5173/api/auth/register', {
    data: { username: uname, password: 'test123456', nickname: 'S' }
  });
  const reg = await r.json();
  await page.goto('http://localhost:5173/login');
  await page.evaluate(tk => localStorage.setItem('caigod_token', tk), reg.token);
  await page.goto('http://localhost:5173/chat', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Send 10 messages
  for (let i = 0; i < 10; i++) {
    await page.fill('input.text-input', `消息 ${i + 1}`);
    await page.click('button.send-btn');
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(1500);

  // Scroll messages to top
  await page.evaluate(() => { document.querySelector('.messages-area').scrollTop = 0; });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'e2e-screenshots/chat-scrolled-top.png' });

  // Scroll messages to middle
  await page.evaluate(() => {
    const m = document.querySelector('.messages-area');
    m.scrollTop = (m.scrollHeight - m.clientHeight) / 2;
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'e2e-screenshots/chat-scrolled-middle.png' });

  // Scroll messages to bottom
  await page.evaluate(() => {
    const m = document.querySelector('.messages-area');
    m.scrollTop = m.scrollHeight;
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'e2e-screenshots/chat-scrolled-bottom.png' });

  await browser.close();
  console.log('done');
})();
