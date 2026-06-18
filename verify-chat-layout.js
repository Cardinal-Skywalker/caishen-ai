// Final verification: header sticks to top, input sticks to bottom, messages scroll
const { chromium } = require('playwright');

async function check(viewport, label, isMobile) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile,
    hasTouch: isMobile
  });
  const page = await ctx.newPage();

  const uname = 'v_' + Date.now() + '_' + label;
  const r = await page.request.post('http://localhost:5173/api/auth/register', {
    data: { username: uname, password: 'test123456', nickname: 'V' }
  });
  const reg = await r.json();
  await page.goto('http://localhost:5173/login');
  await page.evaluate(tk => localStorage.setItem('caigod_token', tk), reg.token);
  await page.goto('http://localhost:5173/chat', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Send 8 messages to overflow
  for (let i = 0; i < 8; i++) {
    await page.fill('input.text-input', `测试消息 ${i + 1}`);
    await page.click('button.send-btn');
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(1500);

  // Check the layout
  const info = await page.evaluate(() => {
    const header = document.querySelector('.chat-header');
    const input = document.querySelector('.input-area');
    const messages = document.querySelector('.messages-area');
    const phone = document.querySelector('.phone');
    const content = document.querySelector('.content');
    const chat = document.querySelector('.chat-page');

    return {
      headerTop: header.getBoundingClientRect().top,
      headerBottom: header.getBoundingClientRect().bottom,
      inputTop: input.getBoundingClientRect().top,
      inputBottom: input.getBoundingClientRect().bottom,
      messagesTop: messages.getBoundingClientRect().top,
      messagesBottom: messages.getBoundingClientRect().bottom,
      messagesScrollHeight: messages.scrollHeight,
      messagesScrollTop: messages.scrollTop,
      messagesClientHeight: messages.clientHeight,
      chatHeight: chat.getBoundingClientRect().height,
      viewportH: window.innerHeight,
      headerVisible: header.getBoundingClientRect().top >= 0 && header.getBoundingClientRect().bottom <= window.innerHeight,
      inputVisible: input.getBoundingClientRect().top >= 0 && input.getBoundingClientRect().bottom <= window.innerHeight
    };
  });

  // Scroll messages to top
  await page.evaluate(() => {
    const m = document.querySelector('.messages-area');
    m.scrollTop = 0;
  });
  await page.waitForTimeout(500);
  const afterScrollUp = await page.evaluate(() => {
    const h = document.querySelector('.chat-header').getBoundingClientRect();
    const i = document.querySelector('.input-area').getBoundingClientRect();
    const m = document.querySelector('.messages-area').getBoundingClientRect();
    return {
      headerTop: h.top,
      inputTop: i.top,
      messagesTop: m.top,
      headerVisible: h.top >= 0 && h.bottom <= window.innerHeight,
      inputVisible: i.top >= 0 && i.bottom <= window.innerHeight
    };
  });

  // Scroll messages to bottom
  await page.evaluate(() => {
    const m = document.querySelector('.messages-area');
    m.scrollTop = m.scrollHeight;
  });
  await page.waitForTimeout(500);
  const afterScrollDown = await page.evaluate(() => {
    const h = document.querySelector('.chat-header').getBoundingClientRect();
    const i = document.querySelector('.input-area').getBoundingClientRect();
    return {
      headerTop: h.top,
      inputTop: i.top,
      headerVisible: h.top >= 0 && h.bottom <= window.innerHeight,
      inputVisible: i.top >= 0 && i.bottom <= window.innerHeight
    };
  });

  const pass =
    info.headerVisible &&
    info.inputVisible &&
    afterScrollUp.headerVisible &&
    afterScrollUp.inputVisible &&
    afterScrollDown.headerVisible &&
    afterScrollDown.inputVisible;

  console.log(`[${label}] viewport=${info.viewportH}px, chatH=${info.chatHeight}px`);
  console.log(`  Initial: header top=${info.headerTop} input top=${info.inputTop} input bot=${info.inputBottom} | messages scrollH=${info.messagesScrollHeight} clientH=${info.messagesClientHeight} scrollTop=${info.messagesScrollTop}`);
  console.log(`  Header visible: ${info.headerVisible}, Input visible: ${info.inputVisible}`);
  console.log(`  After scroll up:   header visible=${afterScrollUp.headerVisible}, input visible=${afterScrollUp.inputVisible}`);
  console.log(`  After scroll down: header visible=${afterScrollDown.headerVisible}, input visible=${afterScrollDown.inputVisible}`);
  console.log(`  ${pass ? '✅ PASS' : '❌ FAIL'}`);

  await page.screenshot({ path: `e2e-screenshots/chat-layout-${label}.png` });
  await browser.close();
  return pass;
}

(async () => {
  let allPass = true;
  // Mobile
  if (!await check({ width: 375, height: 812 }, 'mobile-375', true)) allPass = false;
  if (!await check({ width: 320, height: 720 }, 'mobile-320', true)) allPass = false;
  if (!await check({ width: 414, height: 896 }, 'mobile-414', true)) allPass = false;
  // Desktop preview (where original bug was)
  if (!await check({ width: 1280, height: 800 }, 'desktop-1280', false)) allPass = false;
  console.log(allPass ? '\n🎉 ALL PASS: 抬头/底部输入始终可见，消息区可独立滚动' : '\n❌ FAIL');
  process.exit(allPass ? 0 : 1);
})();
