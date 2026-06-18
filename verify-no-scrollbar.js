// Verify scrollbars are hidden on all pages
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();

  // Register
  const uname = 'scroll_' + Date.now();
  const r = await page.request.post('http://localhost:5173/api/auth/register', {
    data: { username: uname, password: 'test123456', nickname: 'S' }
  });
  const reg = await r.json();
  await page.goto('http://localhost:5173/login');
  await page.evaluate(tk => localStorage.setItem('caigod_token', tk), reg.token);
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  // Pages to check
  const pages = ['/', '/chat', '/diary', '/growth', '/my', '/shop', '/inventory', '/settings'];

  for (const path of pages) {
    await page.goto('http://localhost:5173' + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);

    // Check that the computed scrollbar width is 0
    const info = await page.evaluate(() => {
      const checks = [];
      const elements = document.querySelectorAll('*');
      let nonZeroScrollbar = null;
      for (const el of elements) {
        // Only check elements that actually have scrollable content
        if (el.scrollHeight > el.clientHeight + 1) {
          const cs = getComputedStyle(el);
          // Check WebKit scrollbar width via offset
          const inner = el.offsetWidth;
          const client = el.clientWidth;
          // Look for ::-webkit-scrollbar computed style - can't query that easily,
          // but if scrollbar-width is 'none' and -ms-overflow-style is 'none' we're good
          if (cs.scrollbarWidth === 'auto' || cs.scrollbarWidth === 'thin') {
            // potential issue
            if (!nonZeroScrollbar) {
              nonZeroScrollbar = { tag: el.tagName, cls: el.className.substring(0, 50), scrollbarWidth: cs.scrollbarWidth };
            }
          }
        }
      }
      return {
        body: {
          scrollbarWidth: getComputedStyle(document.body).scrollbarWidth,
          msOverflowStyle: getComputedStyle(document.body).msOverflowStyle
        },
        nonZeroScrollbar
      };
    });

    console.log(`${path} -> body scrollbar-width=${info.body.scrollbarWidth}, ms-overflow-style=${info.body.msOverflowStyle}, issue=${info.nonZeroScrollbar ? JSON.stringify(info.nonZeroScrollbar) : 'none'}`);
  }

  // Take screenshot of chat page to see if scrollbar is visible
  await page.goto('http://localhost:5173/chat', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'e2e-screenshots/chat-no-scrollbar.png', fullPage: false });

  await browser.close();
})();
