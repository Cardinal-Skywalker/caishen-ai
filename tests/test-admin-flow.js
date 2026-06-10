/**
 * Test Admin Flow
 */

const { chromium } = require('playwright');

const BASE_URL = 'http://localhost:8888';
const API_URL = 'http://localhost:3000/api';

async function testAdmin() {
  console.log('Testing admin flow...');

  const browser = await chromium.launch({
    executablePath: 'C:\\Users\\zzy\\AppData\\Local\\ms-playwright\\chromium-1223\\chrome-win64\\chrome.exe',
    headless: false
  });

  const context = await browser.newContext({
    viewport: { width: 400, height: 800 }
  });
  const page = await context.newPage();

  try {
    // Step 1: Get admin token first
    console.log('1. Getting admin token...');
    const loginRes = await fetch(API_URL + '/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin',
        password: 'admin123'
      })
    });
    const loginData = await loginRes.json();
    const adminToken = loginData.token;
    console.log('  Got token:', adminToken.substring(0, 20) + '...');

    // Step 2: Navigate to admin_login first to establish session
    console.log('2. Going to admin_login page...');
    await page.goto(BASE_URL + '/admin_login', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(1000);

    // Step 3: Set token in localStorage BEFORE navigating to /admin
    console.log('3. Setting admin token...');
    await page.evaluate((token) => {
      localStorage.setItem('admin_token', token);
      localStorage.setItem('admin_user', 'admin');
    }, adminToken);

    // Step 4: Now navigate to admin
    console.log('4. Navigating to admin page...');
    await page.goto(BASE_URL + '/admin', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(3000);

    // Step 5: Get visible text
    const visibleText = await page.locator('body').innerText();
    console.log('\n=== Page Text ===');
    console.log(visibleText.substring(0, 800));

    // Save screenshot
    await page.screenshot({ path: 'verification/TASK-055/screenshot-admin-full.png', fullPage: true });
    console.log('\nScreenshot saved!');

    await browser.close();
    console.log('\nDone!');
  } catch (err) {
    console.error('Error:', err.message);
    await browser.close();
  }
}

testAdmin();