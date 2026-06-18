// Reproduce horizontal overflow on home page at phone widths
const { chromium } = require('playwright');

async function check(viewport, label) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  const page = await ctx.newPage();

  // Register via API to get a token
  const uname = 'debug_' + Date.now() + '_' + label;
  const r = await page.request.post('http://localhost:5173/api/auth/register', {
    data: { username: uname, password: 'test123456', nickname: 'Debug' }
  });
  const regBody = await r.json();
  const token = regBody.token;
  console.log(`[${label}] register status=${r.status()}, token=${token ? 'OK' : 'MISSING'}`);

  // Inject token then visit home
  await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle' });
  await page.evaluate((tk) => {
    localStorage.setItem('caigod_token', tk);
    localStorage.setItem('caigod_user', JSON.stringify({ id: 0, username: 'debug', nickname: 'Debug' }));
  }, token);
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);

  const info = await page.evaluate(() => {
    const html = document.documentElement;
    const body = document.body;
    const phone = document.querySelector('.phone');
    const content = document.querySelector('.content');
    const pageContainer = document.querySelector('.page-container');
    const fortuneAvatar = document.querySelector('.fortune-avatar');
    const avatarFrame = document.querySelector('.avatar-frame');
    const haloOuter = document.querySelector('.halo-outer');
    const haloInner = document.querySelector('.halo-inner');

    const overf = (el) => el ? {
      tag: el.tagName.toLowerCase(),
      cls: el.className,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      offsetWidth: el.offsetWidth,
      overflow: el.scrollWidth - el.clientWidth
    } : null;

    return {
      viewport: { w: window.innerWidth, h: window.innerHeight },
      overflows: {
        html: overf(html),
        body: overf(body),
        phone: overf(phone),
        content: overf(content),
        pageContainer: overf(pageContainer),
        fortuneAvatar: overf(fortuneAvatar),
        avatarFrame: avatarFrame ? {
          ...overf(avatarFrame),
          computedW: getComputedStyle(avatarFrame).width
        } : null,
        haloOuter: haloOuter ? {
          ...overf(haloOuter),
          computedW: getComputedStyle(haloOuter).width
        } : null,
        haloInner: haloInner ? {
          ...overf(haloInner),
          computedW: getComputedStyle(haloInner).width
        } : null,
      }
    };
  });

  await page.screenshot({ path: `e2e-screenshots/home-${label}.png`, fullPage: true });
  console.log(`[${label}]`, JSON.stringify(info, null, 2));

  await browser.close();
  return info;
}

(async () => {
  await check({ width: 320, height: 720 }, 'w320');
  await check({ width: 360, height: 780 }, 'w360');
  await check({ width: 375, height: 812 }, 'w375');
  await check({ width: 414, height: 896 }, 'w414');
})();
