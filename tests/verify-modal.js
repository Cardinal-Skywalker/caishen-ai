/**
 * Admin Modal Test Script
 */

const { chromium } = require('playwright');

const BASE_URL = 'http://localhost:8888';
const API_URL = 'http://localhost:3000/api';

async function testModal() {
  console.log('Testing modal...');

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

    // Click first edit button
    const editBtn = page.locator('button:has-text("编辑")').first();
    await editBtn.click();
    await page.waitForTimeout(1500);

    // Save screenshot
    await page.screenshot({ path: 'verification/TASK-055/screenshot-edit-modal.png', fullPage: true });

    // Check what's visible
    const bodyText = await page.locator('body').textContent();
    console.log('Body contains 编辑:', bodyText.includes('编辑'));
    console.log('Body contains 测试对话:', bodyText.includes('测试对话'));
    console.log('Body contains 提示词:', bodyText.includes('提示词'));

    await browser.close();
    console.log('Done!');
  } catch (err) {
    console.error('Error:', err.message);
    await browser.close();
  }
}

testModal();