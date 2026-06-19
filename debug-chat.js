// Debug chat flow
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true });
  const page = await ctx.newPage();

  page.on('console', msg => {
    if (msg.type() === 'error' || msg.text().includes('Chat') || msg.text().includes('Send') || msg.text().includes('reply')) {
      console.log(`[browser ${msg.type()}]`, msg.text());
    }
  });
  page.on('response', async res => {
    if (res.url().includes('/api/chat/send')) {
      const body = await res.text().catch(() => '');
      console.log(`[API ${res.status()}] POST /api/chat/send`);
      console.log('  Response:', body.substring(0, 300));
    }
  });

  await page.goto('http://localhost:5173/login');
  await page.fill('input[type="text"]', 'demo_vip');
  await page.fill('input[type="password"]', 'caishen888');
  await page.click('button:has-text("登录")');
  await page.waitForTimeout(2000);

  console.log('=== Navigate to chat ===');
  await page.goto('http://localhost:5173/chat', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  console.log('=== Send message ===');
  await page.fill('input.text-input', '你好，财神');
  await page.click('button.send-btn');
  await page.waitForTimeout(3000);

  // Check messages displayed
  const messages = await page.evaluate(() => {
    const items = document.querySelectorAll('.message-item');
    return Array.from(items).map(el => ({
      sender: el.classList.contains('user-message') ? 'user' : 'fortune',
      text: el.querySelector('.message-bubble')?.textContent?.trim()
    }));
  });
  console.log('\nMessages displayed:');
  messages.forEach((m, i) => console.log(`  ${i+1}. [${m.sender}] ${m.text}`));

  await page.screenshot({ path: 'e2e-screenshots/chat-debug.png' });
  console.log('Screenshot saved');

  await browser.close();
})();