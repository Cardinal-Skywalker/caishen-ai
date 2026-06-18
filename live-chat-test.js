// Live test: register -> save settings -> send chat -> verify response
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();

  page.on('console', msg => {
    if (msg.type() === 'error') console.log('[browser error]', msg.text());
  });

  const uname = 'live_' + Date.now();
  const r = await page.request.post('http://localhost:5173/api/auth/register', {
    data: { username: uname, password: 'test123456', nickname: 'Live Test' }
  });
  const reg = await r.json();
  console.log('Registered user:', uname, 'id=' + reg.user.id);

  // Go to login, set token
  await page.goto('http://localhost:5173/login');
  await page.evaluate(tk => localStorage.setItem('caigod_token', tk), reg.token);

  // Go to settings page
  await page.goto('http://localhost:5173/settings', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Fill in API config
  await page.fill('input[placeholder*="api.example"]', 'https://api.moonshot.cn/v1/chat/completions');
  await page.fill('input[type="password"]', 'sk-live-test-12345');
  await page.fill('input[placeholder*="gpt"]', 'moonshot-v1-8k');

  // Save
  console.log('Saving settings...');
  await page.click('button.save-btn');
  await page.waitForTimeout(1000);

  const success = await page.locator('.success-message').isVisible();
  console.log('Settings save success message visible:', success);

  // Verify in DB
  const { execSync } = require('child_process');
  const out = execSync(`"C:\\\\Program Files\\\\MySQL\\\\MySQL Server 8.2\\\\bin\\\\mysql.exe" -uroot -p123456 caigod_app -e "SELECT user_id, model, is_active, LEFT(api_key, 12) as k FROM llm_settings WHERE user_id=${reg.user.id};" 2>&1 | grep -v Warning`).toString();
  console.log('DB after save:', out);

  // Now go to chat page
  console.log('\nGoing to chat page...');
  await page.goto('http://localhost:5173/chat', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  // Type and send a message
  await page.fill('input.text-input', '你好财神');
  await page.click('button.send-btn');
  await page.waitForTimeout(3000);

  // Check messages
  const messages = await page.locator('.message-bubble').allTextContents();
  console.log('Messages on page:', messages);

  // Check that there's a fortune reply
  const hasReply = messages.length >= 2;
  console.log('Has fortune reply:', hasReply);

  // Take screenshot
  await page.screenshot({ path: 'e2e-screenshots/chat-with-settings.png' });
  console.log('Screenshot saved');

  await browser.close();
})();
