// Debug: verify timeline is rendered with all 30 dates
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();

  const uname = 'dbg_' + Date.now();
  const r = await page.request.post('http://localhost:5173/api/auth/register', {
    data: { username: uname, password: 'test123456', nickname: 'D' }
  });
  const reg = await r.json();
  await page.goto('http://localhost:5173/login');
  await page.evaluate(tk => localStorage.setItem('caigod_token', tk), reg.token);
  await page.goto('http://localhost:5173/growth', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  const items = await page.locator('.timeline-item').count();
  console.log('Timeline items in DOM:', items);
  const dates = await page.locator('.day-date').allTextContents();
  console.log('Dates:', dates.join(' '));

  // Take screenshot of just the timeline section
  const timeline = await page.locator('.timeline-section');
  await timeline.screenshot({ path: 'e2e-screenshots/timeline-only.png' });
  console.log('Timeline screenshot saved');

  // Take full page screenshot
  await page.screenshot({ path: 'e2e-screenshots/growth-fresh.png', fullPage: true });
  console.log('Full page screenshot saved');

  await browser.close();
})();
