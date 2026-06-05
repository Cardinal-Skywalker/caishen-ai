// Test script for register page
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  try {
    // Navigate to register page
    console.log('Navigating to register page...');
    await page.goto('http://localhost:8898/register', { waitUntil: 'networkidle', timeout: 30000 });

    // Wait for content to load
    await page.waitForTimeout(2000);

    // Get page content
    const content = await page.content();
    console.log('Page loaded. Checking for register elements...');

    // Check for key elements
    const hasRegisterHeader = content.includes('注册');
    const hasUsernameField = content.includes('用户名');
    const hasPasswordField = content.includes('密码');
    const hasNicknameField = content.includes('昵称');

    console.log('Elements found:', { hasRegisterHeader, hasUsernameField, hasPasswordField, hasNicknameField });

    // Take screenshot
    await page.screenshot({ path: 'verification/TASK-044/screenshot.png', fullPage: true });
    console.log('Screenshot saved to verification/TASK-044/screenshot.png');

  } catch (error) {
    console.error('Error:', error.message);
  }

  await browser.close();
})();