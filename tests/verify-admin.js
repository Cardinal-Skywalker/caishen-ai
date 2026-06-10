/**
 * Admin UI Verification Script
 * Captures screenshot of admin fortune management page
 */

const { chromium } = require('playwright');

const BASE_URL = 'http://localhost:8888';
const API_URL = 'http://localhost:3000/api';

async function verifyAdmin() {
  console.log('Verifying admin fortune management UI...');

  const browser = await chromium.launch({
    executablePath: 'C:\\Users\\zzy\\AppData\\Local\\ms-playwright\\chromium-1223\\chrome-win64\\chrome.exe',
    headless: false
  });

  const context = await browser.newContext({
    viewport: { width: 400, height: 800 }
  });
  const page = await context.newPage();

  try {
    // First, get admin token via API
    console.log('1. Logging in as admin...');
    const loginRes = await fetch(API_URL + '/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin',
        password: 'admin123'
      })
    });

    if (!loginRes.ok) {
      console.log('Admin login may need setup, trying to access page directly...');
    }

    const loginData = await loginRes.json().catch(() => ({}));
    const adminToken = loginData.token || 'test_token';

    console.log('2. Navigating to admin page...');
    await page.goto(BASE_URL + '/admin', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);

    // Set admin token in localStorage
    await page.evaluate((token) => {
      localStorage.setItem('admin_token', token);
    }, adminToken);

    // Reload to apply token
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    console.log('3. Taking screenshot...');
    await page.screenshot({ path: 'verification/TASK-055/screenshot.png', fullPage: true });

    // Get page content for verification
    const pageContent = await page.content();
    const hasFortuneTypes = pageContent.includes('五路财神') || pageContent.includes('fortune-type');
    const hasChatSection = pageContent.includes('对话测试') || pageContent.includes('chat');

    console.log('\n=== VERIFICATION RESULTS ===');
    console.log('Fortune types section found:', hasFortuneTypes);
    console.log('Chat test section found:', hasChatSection);
    console.log('Screenshot saved: verification/TASK-055/screenshot.png');

    await browser.close();
    console.log('\nDone!');
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    await browser.close();
    process.exit(1);
  }
}

verifyAdmin();