/**
 * Playwright Screenshot Script
 */

const { chromium } = require('playwright');

(async () => {
  // Launch browser with specific executable path
  const browser = await chromium.launch({
    executablePath: 'C:\\Users\\zzy\\AppData\\Local\\ms-playwright\\chromium-1223\\chrome-win64\\chrome.exe',
    headless: true
  });
  
  const page = await browser.newPage({
    viewport: { width: 400, height: 800 }
  });
  
  await page.goto('http://localhost:8080/test-page.html');
  await page.waitForTimeout(1000);
  
  // Take screenshot
  await page.screenshot({ 
    path: 'verification/homepage.png',
    fullPage: false
  });
  
  console.log('Screenshot saved to verification/homepage.png');
  
  await browser.close();
})();