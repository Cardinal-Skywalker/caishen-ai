/**
 * Verification Screenshot Script
 * Captures screenshots of the user management test flow
 */

const { chromium } = require('playwright');

const BASE_URL = 'http://localhost:8080';
const API_URL = 'http://localhost:3000/api';

function generateUsername() {
  return 'verify_' + Date.now();
}

async function captureScreenshots() {
  console.log('Capturing verification screenshots...');

  const browser = await chromium.launch({
    executablePath: 'C:\\Users\\zzy\\AppData\\Local\\ms-playwright\\chromium-1223\\chrome-win64\\chrome.exe',
    headless: false
  });

  const context = await browser.newContext({
    viewport: { width: 400, height: 800 }
  });
  const page = await context.newPage();

  try {
    // 1. Register page
    console.log('1. Capturing register page...');
    await page.goto(BASE_URL + '/register', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'verification/TASK-047/screenshot-register.png', fullPage: true });

    // 2. Register and login
    const username = generateUsername();
    const regRes = await fetch(API_URL + '/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username,
        password: 'test123456',
        nickname: 'Verify User'
      })
    });
    const regData = await regRes.json();
    const token = regData.token;

    // Set token and navigate to home
    await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 15000 });
    await page.evaluate(function(t) {
      localStorage.setItem('caigod_token', t);
      localStorage.setItem('caigod_user', JSON.stringify({ id: 1, username: 'test' }));
    }, token);

    // 3. Homepage (authenticated)
    console.log('2. Capturing home page (authenticated)...');
    await page.goto(BASE_URL + '/', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'verification/TASK-047/screenshot-home.png', fullPage: true });

    // 4. Login page
    console.log('3. Capturing login page...');
    await page.goto(BASE_URL + '/login', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'verification/TASK-047/screenshot-login.png', fullPage: true });

    console.log('Screenshots captured successfully!');
  } catch (err) {
    console.log('Error: ' + err.message);
  } finally {
    await browser.close();
  }
}

captureScreenshots();