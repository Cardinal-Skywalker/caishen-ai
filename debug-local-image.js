// Debug: check what /api/fortune-assets/visual returns for demo_vip locally
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true });
  const page = await ctx.newPage();

  page.on('console', msg => console.log(`[BROWSER ${msg.type()}]`, msg.text()));
  page.on('response', async res => {
    if (res.url().includes('/api/fortune-assets/visual')) {
      console.log(`[API ${res.status()}] GET /api/fortune-assets/visual`);
      try {
        const body = await res.json();
        console.log('  Response:', JSON.stringify(body).slice(0, 600));
      } catch(e) {}
    }
  });

  await page.goto('http://localhost:5173/login');
  await page.fill('input[type="text"]', 'demo_vip');
  await page.fill('input[type="password"]', 'caishen888');
  await page.click('button:has-text("登录")');
  await page.waitForTimeout(2000);

  // Direct API call
  console.log('\n=== Direct API call ===');
  const visualData = await page.evaluate(async () => {
    const token = localStorage.getItem('caigod_token');
    const res = await fetch('/api/fortune-assets/visual', {
      headers: { Authorization: 'Bearer ' + token }
    });
    const data = await res.json();
    return { status: res.status, data };
  });
  console.log('Visual data:', JSON.stringify(visualData, null, 2));

  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });