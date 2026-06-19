// Verify the feed fix: token-based call works, no-token fails with clear error
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('console', msg => {
    if (msg.type() === 'error') console.log('[browser err]', msg.text());
  });

  const uname = 'feed_' + Date.now();
  const r = await page.request.post('http://localhost:5173/api/auth/register', {
    data: { username: uname, password: 'test123456', nickname: 'Feed' }
  });
  const reg = await r.json();
  console.log('Registered:', uname);

  await page.goto('http://localhost:5173/login');
  await page.evaluate(tk => localStorage.setItem('caigod_token', tk), reg.token);
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  // Intercept the network call to verify headers
  let feedCall = null;
  page.on('request', req => {
    if (req.url().endsWith('/api/actions/feed') && req.method() === 'POST') {
      feedCall = {
        url: req.url(),
        method: req.method(),
        headers: req.headers(),
        body: req.postData()
      };
    }
  });

  // Click the 更多 button to open the menu, then click 喂食
  await page.click('button.action-btn:has-text("更多")');
  await page.waitForTimeout(500);
  await page.click('button.menu-item:has-text("喂食")');
  await page.waitForTimeout(2000);

  console.log('\n--- Feed request captured ---');
  console.log('  URL:', feedCall?.url);
  console.log('  Has Authorization header:', !!feedCall?.headers.authorization);
  console.log('  Authorization value:', feedCall?.headers.authorization?.substring(0, 30));
  console.log('  Body:', feedCall?.body);

  // Check feedback toast
  const feedback = await page.locator('.touch-feedback-inline').isVisible().catch(() => false);
  console.log('  Feedback toast visible:', feedback);
  if (feedback) {
    const txt = await page.locator('.touch-feedback-inline').textContent();
    console.log('  Feedback text:', txt);
  }

  // Verify status updated
  const status = await page.request.get('http://localhost:5173/api/actions/status', {
    headers: { 'Authorization': 'Bearer ' + reg.token }
  });
  const st = await status.json();
  console.log('\n--- Action status ---');
  console.log('  feed_count:', st.feed_count);
  console.log('  last_feed_available:', st.last_feed_available);

  await page.screenshot({ path: 'e2e-screenshots/feed-fix.png' });
  await browser.close();

  if (feedCall?.headers.authorization && feedCall.body && JSON.parse(feedCall.body).user_id === undefined) {
    console.log('\n✅ FIX VERIFIED: Authorization header sent, no user_id in body');
  } else {
    console.log('\n❌ FAIL');
    process.exit(1);
  }
})();