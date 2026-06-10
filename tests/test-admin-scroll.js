/**
 * Test Admin Scroll
 */

const { chromium } = require('playwright');

const BASE_URL = 'http://localhost:8888';
const API_URL = 'http://localhost:3000/api';

async function testAdmin() {
  console.log('Testing admin scroll...');

  const browser = await chromium.launch({
    executablePath: 'C:\\Users\\zzy\\AppData\\Local\\ms-playwright\\chromium-1223\\chrome-win64\\chrome.exe',
    headless: false
  });

  const context = await browser.newContext({
    viewport: { width: 400, height: 800 }
  });
  const page = await context.newPage();

  try {
    // Get token
    const loginRes = await fetch(API_URL + '/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' })
    });
    const loginData = await loginRes.json();
    const adminToken = loginData.token;

    // Go to admin_login, set token, then go to admin
    await page.goto(BASE_URL + '/admin_login', { waitUntil: 'networkidle' });
    await page.evaluate((token) => {
      localStorage.setItem('admin_token', token);
      localStorage.setItem('admin_user', 'admin');
    }, adminToken);
    await page.goto(BASE_URL + '/admin', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    // Scroll down to see fortune list
    console.log('Scrolling down...');
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(1000);

    // Get text after scroll
    const visibleText = await page.locator('body').innerText();
    console.log('\n=== Page Text (after scroll) ===');
    console.log(visibleText);

    // Save screenshot
    await page.screenshot({ path: 'verification/TASK-055/screenshot.png', fullPage: true });
    console.log('\nScreenshot saved to verification/TASK-055/screenshot.png');

    await browser.close();
    console.log('\nDone!');
  } catch (err) {
    console.error('Error:', err.message);
    await browser.close();
  }
}

testAdmin();