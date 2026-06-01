const { chromium } = require('playwright');

async function verifyMyPage() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // Collect console logs
  const logs = [];
  page.on('console', msg => {
    logs.push(`[${msg.type()}] ${msg.text()}`);
  });

  try {
    console.log('Navigating to homepage on port 8888...');
    await page.goto('http://localhost:8888/', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);

    // Check DOM state - wait for Vue to mount
    const appContent = await page.evaluate(() => {
      const app = document.getElementById('app');
      return app ? app.innerHTML.substring(0, 300) : 'No #app found';
    });
    console.log('\n#app innerHTML preview:', appContent);

    // Find and click the 我的 tab
    console.log('\nClicking 我的 tab...');
    const tabFound = await page.evaluate(() => {
      const content = document.body.innerText;
      return content.includes('我的');
    });
    console.log('Contains 我的:', tabFound);

    const tabClicked = await page.locator('.tab-item').filter({ hasText: '我的' }).click();
    console.log('Clicked tab via Playwright');
    await page.waitForTimeout(2000);

    // Get current URL
    const currUrl = page.url();
    console.log('Current URL:', currUrl);

    // Take screenshot
    await page.screenshot({ path: 'verification/TASK-020/screenshot.png', fullPage: true });
    console.log('Screenshot saved to verification/TASK-020/screenshot.png');

    // Get final page content
    const content = await page.evaluate(() => document.body.innerText);
    console.log('\n--- Page Content ---');
    console.log(content);
    console.log('--- End ---');

    // Show any errors
    const errors = logs.filter(l => l.includes('[error]'));
    if (errors.length > 0) {
      console.log('\nConsole Errors:');
      errors.forEach(e => console.log(e));
    } else {
      console.log('\nNo console errors');
    }

  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await browser.close();
  }
}

verifyMyPage();