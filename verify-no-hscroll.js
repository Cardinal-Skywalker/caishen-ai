// Final verification: no horizontal scroll on any phone width
const { chromium } = require('playwright');

(async () => {
  const widths = [320, 360, 375, 414];
  const browser = await chromium.launch();
  let allPass = true;

  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();

    const uname = 'verify_' + Date.now() + '_' + w;
    const r = await page.request.post('http://localhost:5173/api/auth/register', {
      data: { username: uname, password: 'test123456', nickname: 'V' }
    });
    const reg = await r.json();
    await page.goto('http://localhost:5173/login');
    await page.evaluate(tk => localStorage.setItem('caigod_token', tk), reg.token);
    await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    const overflow = await page.evaluate(() => {
      const w = window.innerWidth;
      const html = document.documentElement;
      const body = document.body;
      const content = document.querySelector('.content');
      const phone = document.querySelector('.phone');
      return {
        viewport: w,
        htmlHasHScroll: html.scrollWidth > html.clientWidth,
        bodyHasHScroll: body.scrollWidth > body.clientWidth,
        contentHasHScroll: content ? content.scrollWidth > content.clientWidth : null,
        phoneHasHScroll: phone ? phone.scrollWidth > phone.clientWidth : null,
        maxScroll: Math.max(html.scrollWidth, body.scrollWidth, content?.scrollWidth || 0, phone?.scrollWidth || 0)
      };
    });

    const pass = !overflow.htmlHasHScroll && !overflow.bodyHasHScroll && !overflow.contentHasHScroll && !overflow.phoneHasHScroll;
    console.log(`${pass ? '✅' : '❌'} viewport=${overflow.viewport} maxScroll=${overflow.maxScroll} (html=${overflow.htmlHasHScroll}, body=${overflow.bodyHasHScroll}, content=${overflow.contentHasHScroll}, phone=${overflow.phoneHasHScroll})`);
    if (!pass) allPass = false;

    await ctx.close();
  }

  await browser.close();
  console.log(allPass ? '\n🎉 ALL VIEWPORTS PASS: 无横向滚动' : '\n❌ FAIL');
  process.exit(allPass ? 0 : 1);
})();
