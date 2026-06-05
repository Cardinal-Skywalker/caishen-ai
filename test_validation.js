// Test script for register validation
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  try {
    console.log('Navigating to register page...');
    await page.goto('http://localhost:8898/register', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(1500);

    // Submit with empty fields to trigger validation
    console.log('Clicking register button with empty fields...');
    await page.click('button[type="submit"]');

    // Wait for validation errors
    await page.waitForTimeout(500);

    // Check for error messages
    const errorMessages = await page.evaluate(() => {
      const errorElements = document.querySelectorAll('.error-msg');
      return Array.from(errorElements).map(el => el.textContent);
    });

    console.log('Validation errors found:', errorMessages.filter(e => e));

    // Now test with mismatched passwords
    console.log('Testing mismatched passwords...');
    await page.fill('input[placeholder*="用户名"]', 'testuser123');
    await page.fill('input[placeholder*="密码"]', 'password123');
    await page.fill('input[placeholder*="确认"]', 'differentpassword');
    await page.click('button[type="submit"]');

    await page.waitForTimeout(500);
    const errorMessages2 = await page.evaluate(() => {
      const errorElements = document.querySelectorAll('.error-msg');
      return Array.from(errorElements).map(el => el.textContent);
    });

    console.log('Errors after mismatched password:', errorMessages2);

    // Take screenshot
    await page.screenshot({ path: 'verification/TASK-044/screenshot-validation.png', fullPage: true });
    console.log('Validation screenshot saved');

  } catch (error) {
    console.error('Error:', error.message);
  }

  await browser.close();
})();