const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  page.on('console', msg => {
    if (msg.type() === 'error') {
      console.log('Error:', msg.text());
    }
  });

  // Clear any localStorage/cookies first
  await page.addInitScript(() => {
    window.localStorage.clear();
  });

  // Navigate
  await page.goto('http://localhost:8907/fortune-select', {
    waitUntil: 'networkidle'
  });

  await page.waitForTimeout(3000);

  await page.screenshot({
    path: 'verification/TASK-051/screenshot.png',
    fullPage: true
  });

  console.log('URL:', page.url());
  const text = await page.textContent('body');
  console.log('Text:', text.substring(0, 300));

  await browser.close();
})();