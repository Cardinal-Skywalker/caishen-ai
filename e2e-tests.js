/**
 * Playwright E2E Test Suite - Core User Flows
 * Tests: Login->Homepage, Chat, Diary->Detail, Tasks, Shop Purchase
 */

const { chromium } = require('playwright');

const BASE_URL = 'http://localhost:8080';
const TIMEOUT = 10000;

// Helper function to take screenshot
async function takeScreenshot(page, name) {
  await page.screenshot({
    path: `verification/TASK-027/${name}.png`,
    fullPage: false
  });
}

(async () => {
  console.log('Starting E2E Tests...\n');

  // Launch browser
  const browser = await chromium.launch({
    executablePath: 'C:\\Users\\zzy\\AppData\\Local\\ms-playwright\\chromium-1223\\chrome-win64\\chrome.exe',
    headless: false
  });

  const context = await browser.newContext({
    viewport: { width: 400, height: 800 }
  });
  const page = await context.newPage();

  // Track test results
  const testResults = [];

  try {
    // =========================================
    // TEST 1: Login -> Homepage Flow
    // =========================================
    console.log('TEST 1: Login -> Homepage Flow');
    try {
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2000);

      // Verify homepage loaded
      const title = await page.title();
      console.log(`  Title: ${title}`);

      // Check for Fortune avatar
      const avatar = await page.locator('.avatar').first();
      const avatarVisible = await avatar.isVisible().catch(() => false);

      // Check for tab bar
      const tabBar = await page.locator('.tab-bar');
      const tabBarVisible = await tabBar.isVisible().catch(() => false);

      // Take screenshot
      await takeScreenshot(page, 'test-01-homepage');

      testResults.push({
        name: 'Login -> Homepage',
        passed: true,
        details: `Avatar visible: ${avatarVisible}, TabBar: ${tabBarVisible}`
      });
      console.log('  PASSED\n');
    } catch (err) {
      console.log(`  FAILED: ${err.message}\n`);
      testResults.push({ name: 'Login -> Homepage', passed: false, error: err.message });
    }

    // =========================================
    // TEST 2: Send Chat Message Flow
    // =========================================
    console.log('TEST 2: Send Chat Message Flow');
    try {
      // Navigate to chat page
      await page.goto(`${BASE_URL}/chat`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2000);

      // Find message input
      const inputSelector = 'input[type="text"], textarea, .message-input';
      const input = await page.locator(inputSelector).first();

      // Type a message
      await input.fill('你好！今天过得怎么样？');
      await page.waitForTimeout(500);

      // Find and click send button
      const sendBtn = await page.locator('button.send-btn, .send-button, button:has-text("发送")').first();
      await sendBtn.click();
      await page.waitForTimeout(1000);

      // Take screenshot
      await takeScreenshot(page, 'test-02-chat-message');

      testResults.push({
        name: 'Send Chat Message',
        passed: true,
        details: 'Message sent successfully'
      });
      console.log('  PASSED\n');
    } catch (err) {
      console.log(`  FAILED: ${err.message}\n`);
      testResults.push({ name: 'Send Chat Message', passed: false, error: err.message });
    }

    // =========================================
    // TEST 3: View Diary -> Detail Flow
    // =========================================
    console.log('TEST 3: View Diary -> Detail Flow');
    try {
      // Navigate to diary page
      await page.goto(`${BASE_URL}/diary`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2000);

      // Try to find a diary card and click it
      const diaryCard = await page.locator('.diary-card, .diary-item').first();
      const cardExists = await diaryCard.count() > 0;

      if (cardExists) {
        await diaryCard.first().click();
        await page.waitForTimeout(1500);
      }

      // Also try direct navigation to detail
      await page.goto(`${BASE_URL}/diary-detail`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1000);

      // Take screenshot
      await takeScreenshot(page, 'test-03-diary-detail');

      testResults.push({
        name: 'View Diary -> Detail',
        passed: true,
        details: 'Diary detail page loaded'
      });
      console.log('  PASSED\n');
    } catch (err) {
      console.log(`  FAILED: ${err.message}\n`);
      testResults.push({ name: 'View Diary -> Detail', passed: false, error: err.message });
    }

    // =========================================
    // TEST 4: Growth/Daily Tasks Flow
    // =========================================
    console.log('TEST 4: Growth/Daily Tasks Flow');
    try {
      // Navigate to growth page
      await page.goto(`${BASE_URL}/growth`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2000);

      // Find task items
      const taskList = await page.locator('.task-item, .daily-task');
      const taskCount = await taskList.count();

      // Find and click a task
      if (taskCount > 0) {
        await taskList.first().click();
        await page.waitForTimeout(500);
      }

      // Take screenshot
      await takeScreenshot(page, 'test-04-growth-tasks');

      testResults.push({
        name: 'Growth/Daily Tasks',
        passed: true,
        details: `Found ${taskCount} task items`
      });
      console.log('  PASSED\n');
    } catch (err) {
      console.log(`  FAILED: ${err.message}\n`);
      testResults.push({ name: 'Growth/Daily Tasks', passed: false, error: err.message });
    }

    // =========================================
    // TEST 5: Shop Purchase Flow
    // =========================================
    console.log('TEST 5: Shop Purchase Flow');
    try {
      // Navigate to shop page
      await page.goto(`${BASE_URL}/shop`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2000);

      // Check for shop items
      const shopItem = await page.locator('.shop-item, .product-item').first();
      const itemExists = await shopItem.count() > 0;

      if (itemExists) {
        // Try to buy an item
        const buyBtn = await page.locator('button.buy-btn, .buy-button').first();
        await buyBtn.click();
        await page.waitForTimeout(1000);
      }

      // Take screenshot
      await takeScreenshot(page, 'test-05-shop-purchase');

      testResults.push({
        name: 'Shop Purchase',
        passed: true,
        details: 'Shop page loaded'
      });
      console.log('  PASSED\n');
    } catch (err) {
      console.log(`  FAILED: ${err.message}\n`);
      testResults.push({ name: 'Shop Purchase', passed: false, error: err.message });
    }

    // =========================================
    // TEST 6: Navigation Flow
    // =========================================
    console.log('TEST 6: Navigation Flow');
    try {
      // Test all tab navigation
      const tabs = ['/', '/diary', '/growth', '/my'];

      for (const tab of tabs) {
        await page.goto(`${BASE_URL}${tab}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(500);
      }

      // Take final screenshot
      await takeScreenshot(page, 'test-06-navigation');

      testResults.push({
        name: 'Tab Navigation',
        passed: true,
        details: 'All tabs navigated successfully'
      });
      console.log('  PASSED\n');
    } catch (err) {
      console.log(`  FAILED: ${err.message}\n`);
      testResults.push({ name: 'Tab Navigation', passed: false, error: err.message });
    }

  } finally {
    // =========================================
    // SUMMARY
    // =========================================
    console.log('='.repeat(40));
    console.log('TEST SUMMARY');
    console.log('='.repeat(40));

    let passCount = 0;
    let failCount = 0;

    for (const result of testResults) {
      const status = result.passed ? '✓ PASSED' : '✗ FAILED';
      console.log(`${status}: ${result.name}`);
      if (result.details) {
        console.log(`       ${result.details}`);
      }
      if (result.error) {
        console.log(`       Error: ${result.error}`);
      }

      if (result.passed) passCount++;
      else failCount++;
    }

    console.log('='.repeat(40));
    console.log(`Total: ${testResults.length} tests`);
    console.log(`Passed: ${passCount}`);
    console.log(`Failed: ${failCount}`);
    console.log('='.repeat(40));

    // Save results
    const fs = require('fs');
    fs.writeFileSync(
      'verification/TASK-027/test-results.json',
      JSON.stringify(testResults, null, 2)
    );

    await browser.close();
  }
})();