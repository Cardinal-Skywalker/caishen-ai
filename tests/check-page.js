/**
 * Check Page Content
 */

const { chromium } = require('playwright');

const BASE_URL = 'http://localhost:8888';
const API_URL = 'http://localhost:3000/api';

async function checkPage() {
  console.log('Checking page...');

  const browser = await chromium.launch({
    executablePath: 'C:\\Users\\zzy\\AppData\\Local\\ms-playwright\\chromium-1223\\chrome-win64\\chrome.exe',
    headless: false
  });

  const context = await browser.newContext({
    viewport: { width: 400, height: 800 }
  });
  const page = await context.newPage();

  try {
    // Get admin token
    const loginRes = await fetch(API_URL + '/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin',
        password: 'admin123'
      })
    });
    const loginData = await loginRes.json().catch(() => ({}));
    const adminToken = loginData.token || 'test_token';

    await page.goto(BASE_URL + '/admin', { waitUntil: 'networkidle', timeout: 15000 });
    await page.evaluate((token) => localStorage.setItem('admin_token', token), adminToken);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    // Get all button text
    const buttons = await page.locator('button').allTextContents();
    console.log('\nButtons on page:');
    buttons.forEach((b, i) => console.log(`  ${i}: ${b}`));

    // Get page content summary
    const content = await page.content();
    console.log('\nContent check:');
    console.log('  Contains 五路财神:', content.includes('五路财神'));
    console.log('  Contains 赵公明:', content.includes('赵公明'));
    console.log('  Contains 比干:', content.includes('比干'));
    console.log('  Contains 对话测试:', content.includes('对话测试'));

    await browser.close();
    console.log('\nDone!');
  } catch (err) {
    console.error('Error:', err.message);
    await browser.close();
  }
}

checkPage();