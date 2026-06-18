// Detailed reproduction: understand parent container heights
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();

  const uname = 'd_' + Date.now();
  const r = await page.request.post('http://localhost:5173/api/auth/register', {
    data: { username: uname, password: 'test123456', nickname: 'D' }
  });
  const reg = await r.json();
  await page.goto('http://localhost:5173/login');
  await page.evaluate(tk => localStorage.setItem('caigod_token', tk), reg.token);
  await page.goto('http://localhost:5173/chat', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  // Measure all parent containers
  const info = await page.evaluate(() => {
    function dims(sel) {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        sel,
        top: r.top, bottom: r.bottom, height: r.height,
        scrollHeight: el.scrollHeight,
        scrollTop: el.scrollTop,
        clientHeight: el.clientHeight,
        position: cs.position,
        display: cs.display,
        flex: cs.flex,
        heightCss: cs.height,
        minHeight: cs.minHeight
      };
    }
    return {
      viewport: { w: window.innerWidth, h: window.innerHeight },
      phone: dims('.phone'),
      content: dims('.content'),
      chatPage: dims('.chat-page'),
      chatHeader: dims('.chat-header'),
      messagesArea: dims('.messages-area'),
      inputArea: dims('.input-area'),
      safeAreaTop: getComputedStyle(document.documentElement).getPropertyValue('--sait') || 'n/a'
    };
  });
  console.log(JSON.stringify(info, null, 2));
  await browser.close();
})();
