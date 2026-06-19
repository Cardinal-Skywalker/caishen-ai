/**
 * Check Page Content Full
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
    // Try login first
    console.log('1. Trying admin login...');
    const loginRes = await fetch(API_URL + '/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin',
        password: 'admin123'
      })
    });
    console.log('  Login status:', loginRes.status);

    const loginData = await loginRes.json().catch(() => ({}));
    console.log('  Login response:', JSON.stringify(loginData).substring(0, 200));
    const adminToken = loginData.token || 'test_token';

    // Navigate to admin page
    console.log('2. Navigating to admin page...');
    await page.goto(BASE_URL + '/admin', { waitUntil: 'networkidle', timeout: 15000 });

    // Set token
    await page.evaluate((token) => {
      localStorage.setItem('admin_token', token);
      console.log('Token set:', token ? 'yes' : 'no');
    }, adminToken);

    // Reload
    console.log('3. Reloading page...');
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);

    // Get visible text
    const visibleText = await page.locator('body').innerText();
    console.log('\n=== Visible Page Text ===');
    console.log(visibleText.substring(0, 500));

    await browser.close();
    console.log('\nDone!');
  } catch (err) {
    console.error('Error:', err.message);
    await browser.close();
  }
}

checkPage();