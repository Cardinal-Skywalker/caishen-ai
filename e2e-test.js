/**
 * End-to-end Playwright test for 财神AI玩偶
 * Tests all key flows: login, home, evolution, shop, equip
 * Saves screenshots to ./e2e-screenshots/
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const SCREENSHOT_DIR = path.join(__dirname, 'e2e-screenshots');
const FRONTEND = 'http://localhost:5173';
const BACKEND = 'http://localhost:3000';
const TEST_USER = { username: 'caigod_test', password: 'caigod123' };
const ADMIN_USER = { username: 'admin', password: 'admin123' };

// Make sure screenshot dir exists
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

const tests = [];
const results = [];

function record(name, passed, details) {
  results.push({ name, passed, details });
  console.log(`${passed ? '✅' : '❌'} ${name}${details ? ' - ' + details : ''}`);
}

async function login(page, username, password) {
  await page.goto(FRONTEND + '/login');
  await page.waitForSelector('input[placeholder*="用户名"]', { timeout: 5000 });
  await page.fill('input[placeholder*="用户名"]', username);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  // Wait for navigation
  await page.waitForTimeout(2000);
}

async function test01_loginRedirect(browser) {
  const name = 'Test 1: Login redirects to home page';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await login(page, TEST_USER.username, TEST_USER.password);
    const url = page.url();
    const isHome = url === FRONTEND + '/' || url === FRONTEND;
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01_after_login.png'), fullPage: true });
    record(name, isHome, `URL: ${url}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01_error.png') });
  } finally {
    await page.close();
  }
}

async function test02_homePageFortuneImage(browser) {
  const name = 'Test 2: Home page shows fortune character image';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.waitForSelector('.fortune-avatar', { timeout: 5000 });
    // Wait for visual config to load (real images take longer to load)
    try {
      await page.waitForSelector('.avatar-image', { timeout: 5000 });
    } catch (e) {
      // If not found in 5s, wait a bit more
      await page.waitForTimeout(2000);
    }
    await page.waitForTimeout(1500);

    const hasImage = await page.locator('.avatar-image').count() > 0;
    const imgSrc = hasImage ? await page.locator('.avatar-image').first().getAttribute('src') : null;
    const imgLoaded = hasImage ? await page.locator('.avatar-image').first().evaluate(el => el.complete && el.naturalWidth > 0) : false;

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02_home_fortune_image.png'), fullPage: true });
    record(name, hasImage && imgLoaded, `Has image: ${hasImage}, Loaded: ${imgLoaded}, src: ${imgSrc ? imgSrc.substring(0, 60) : 'none'}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02_error.png') });
  } finally {
    await page.close();
  }
}

async function test03_navigationToChat(browser) {
  const name = 'Test 3: Click "对话" button navigates to /chat';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.waitForSelector('.fortune-avatar', { timeout: 5000 });
    await page.waitForTimeout(1000);

    // Find the "对话" button in quick-actions
    const chatBtn = page.locator('button.action-btn.primary:has-text("对话")').first();
    await chatBtn.waitFor({ state: 'visible', timeout: 3000 });
    await chatBtn.click();
    await page.waitForTimeout(1500);

    const url = page.url();
    const isChat = url.includes('/chat');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03_chat_page.png'), fullPage: true });
    record(name, isChat, `URL: ${url}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03_error.png') });
  } finally {
    await page.close();
  }
}

async function test04_navigationToShop(browser) {
  const name = 'Test 4: Click "更多→金币商店" navigates to /shop';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.waitForSelector('.fortune-avatar', { timeout: 5000 });
    await page.waitForTimeout(1000);

    // Click 更多 button
    await page.locator('button.action-btn:has-text("更多")').first().click();
    await page.waitForTimeout(500);
    // Click 金币商店 menu item
    await page.locator('button.menu-item:has-text("金币商店")').first().click();
    await page.waitForTimeout(2000);

    const url = page.url();
    const isShop = url.includes('/shop');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04_shop_page.png'), fullPage: true });
    record(name, isShop, `URL: ${url}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04_error.png') });
  } finally {
    await page.close();
  }
}

async function test05_evolutionPage(browser) {
  const name = 'Test 5: Click form-level-badge navigates to /fortune-evolution';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.waitForSelector('.form-level-badge', { timeout: 5000 });
    await page.waitForTimeout(1000);

    await page.locator('.form-level-badge').first().click();
    await page.waitForTimeout(2000);

    const url = page.url();
    const isEvo = url.includes('/fortune-evolution');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05_evolution_page.png'), fullPage: true });
    record(name, isEvo, `URL: ${url}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05_error.png') });
  } finally {
    await page.close();
  }
}

async function test06_evolutionPageStages(browser) {
  const name = 'Test 6: Evolution page shows 5 stage cards with images';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.goto(FRONTEND + '/fortune-evolution');
    await page.waitForSelector('.stage-card', { timeout: 5000 });
    // Wait for all stage images to actually load
    try {
      await page.waitForFunction(
        () => {
          const imgs = Array.from(document.querySelectorAll('.stage-image'));
          if (imgs.length === 0) return false;
          return imgs.every(img => img.complete && img.naturalWidth > 0);
        },
        { timeout: 15000 }
      );
    } catch (e) {
      // Continue even if not all loaded, we still count
    }

    const stageCount = await page.locator('.stage-card').count();
    const loadedImgs = await page.locator('.stage-image').evaluateAll(els =>
      els.filter(el => el.complete && el.naturalWidth > 0).length
    );
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06_evolution_stages.png'), fullPage: true });
    record(name, stageCount === 5 && loadedImgs >= 5, `Stage cards: ${stageCount}/5, Loaded images: ${loadedImgs}/5`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06_error.png') });
  } finally {
    await page.close();
  }
}

async function test07_shopHasBackgroundItems(browser) {
  const name = 'Test 7: Shop shows background items with "使用" button after owning';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    // First buy a background item via API to ensure we own it
    const loginRes = await fetch(`${BACKEND}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(TEST_USER)
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    // Buy a background item (id 21 = 紫禁金殿, cost 800, give 5000 coins)
    await fetch(`${BACKEND}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ADMIN_USER)
    }).then(r => r.json()).then(async adminData => {
      // Add coins via internal API (or just give by gift)
      // Use the simple approach: just buy if we have enough
    });

    // Give user enough coins: 1000+
    // Check current coins
    const statusRes = await fetch(`${BACKEND}/api/fortune/status`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const statusData = await statusRes.json();
    const currentCoins = statusData.fortune?.coin_balance || 0;
    console.log(`  Current coins: ${currentCoins}`);

    // Try to buy 紫禁金殿 (id 21, cost 800)
    if (currentCoins >= 800) {
      const buyRes = await fetch(`${BACKEND}/api/shop/buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ item_id: 21, quantity: 1 })
      });
      const buyData = await buyRes.json();
      console.log(`  Buy result: ${JSON.stringify(buyData).substring(0, 200)}`);
    }

    // Now visit shop page
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.goto(FRONTEND + '/shop');
    await page.waitForSelector('.product-card', { timeout: 5000 });
    await page.waitForTimeout(2000);

    // Switch to background category
    await page.locator('.category-tab:has-text("背景")').first().click();
    await page.waitForTimeout(1000);

    // Check for "使用" button or "装备中" badge
    const useBtns = await page.locator('.use-btn:has-text("使用")').count();
    const equippedBadges = await page.locator('.equipped-badge').count();

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07_shop_background.png'), fullPage: true });
    record(name, useBtns + equippedBadges > 0, `Use buttons: ${useBtns}, Equipped badges: ${equippedBadges}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07_error.png') });
  } finally {
    await page.close();
  }
}

async function test08_equipItem(browser) {
  const name = 'Test 8: Equip background item updates home page image';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    // Unequip first via API to start fresh
    const loginRes = await fetch(`${BACKEND}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(TEST_USER)
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    for (const slot of ['background', 'costume', 'accessory']) {
      await fetch(`${BACKEND}/api/fortune-assets/unequip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ slot })
      });
    }

    // Visit home, check no background
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.waitForSelector('.fortune-avatar', { timeout: 5000 });
    await page.waitForTimeout(2000);

    const beforeImgSrc = await page.locator('.avatar-image').first().getAttribute('src');
    const beforeHasBg = beforeImgSrc && beforeImgSrc.includes('bg_');

    // Visit shop, click the 使用 button for 蓬莱仙岛 (id 22, bg_mountain - we generated this)
    await page.goto(FRONTEND + '/shop');
    await page.waitForSelector('.product-card', { timeout: 5000 });
    await page.locator('.category-tab:has-text("背景")').first().click();
    await page.waitForTimeout(1500);

    // Find 蓬莱仙岛 and click its 使用 button
    const pengBtn = page.locator('.product-card:has-text("蓬莱仙岛") .use-btn').first();
    const pengBtnVisible = await pengBtn.count() > 0;
    if (!pengBtnVisible) {
      // 蓬莱仙岛 might not be owned; try buying first
      const buyBtn = page.locator('.product-card:has-text("蓬莱仙岛") .buy-btn').first();
      if (await buyBtn.count() > 0) {
        await buyBtn.click({ force: true });
        await page.waitForTimeout(1500);
      }
    }
    const pengBtn2 = page.locator('.product-card:has-text("蓬莱仙岛") .use-btn').first();
    if (await pengBtn2.count() > 0) {
      await pengBtn2.click({ force: true });
      await page.waitForTimeout(2000);
    }

    // Go back to home
    await page.goto(FRONTEND + '/');
    await page.waitForSelector('.fortune-avatar', { timeout: 5000 });
    await page.waitForTimeout(3000);

    const afterImgSrc = await page.locator('.avatar-image').first().getAttribute('src');
    const afterHasBg = afterImgSrc && afterImgSrc.includes('bg_');

    // Also check that equipment badge is shown
    const eqBadges = await page.locator('.eq-badge').count();

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08_home_with_equipped_bg.png'), fullPage: true });
    record(name, afterHasBg && beforeHasBg !== afterHasBg,
      `Before src: ${beforeImgSrc ? beforeImgSrc.substring(beforeImgSrc.length - 30) : 'none'}, After: ${afterImgSrc ? afterImgSrc.substring(afterImgSrc.length - 30) : 'none'}, eqBadges: ${eqBadges}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08_error.png') });
  } finally {
    await page.close();
  }
}

async function test11_equipCostume(browser) {
  const name = 'Test 11: Equip 帝王龙袍 (costume) shows costume image';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    const loginRes = await fetch(`${BACKEND}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(TEST_USER)
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    // Reset
    for (const slot of ['background', 'costume', 'accessory']) {
      await fetch(`${BACKEND}/api/fortune-assets/unequip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ slot })
      });
    }

    // Login and visit home, get base character image
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.waitForSelector('.fortune-avatar', { timeout: 5000 });
    await page.waitForTimeout(2000);
    const beforeSrc = await page.locator('.avatar-image').first().getAttribute('src');

    // Visit shop -> costume category
    await page.goto(FRONTEND + '/shop');
    await page.waitForSelector('.product-card', { timeout: 5000 });
    await page.locator('.category-tab:has-text("服装")').first().click();
    await page.waitForTimeout(1500);

    // Find 帝王龙袍 card and click its 使用 or 购买 button
    const dragonRobeCard = page.locator('.product-card:has-text("帝王龙袍")').first();
    const dragonRobeUse = dragonRobeCard.locator('.use-btn').first();
    if (await dragonRobeUse.count() === 0) {
      // Buy it first
      const buyBtn = dragonRobeCard.locator('.buy-btn').first();
      if (await buyBtn.count() > 0) {
        await buyBtn.click({ force: true });
        await page.waitForTimeout(2000);
      }
    }
    // Click 使用
    const useBtnAfter = page.locator('.product-card:has-text("帝王龙袍") .use-btn').first();
    if (await useBtnAfter.count() > 0) {
      await useBtnAfter.click({ force: true });
      await page.waitForTimeout(2500);
    }

    // Visit home, expect costume image
    await page.goto(FRONTEND + '/');
    await page.waitForSelector('.fortune-avatar', { timeout: 5000 });
    await page.waitForTimeout(3000);
    const afterSrc = await page.locator('.avatar-image').first().getAttribute('src');
    const hasCostume = afterSrc && afterSrc.includes('cos_');
    const eqBadgeCount = await page.locator('.eq-badge').count();

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '11_home_with_imperial_robe.png'), fullPage: true });
    record(name, hasCostume,
      `Before: ${beforeSrc ? beforeSrc.substring(beforeSrc.length - 30) : 'none'}, After: ${afterSrc ? afterSrc.substring(afterSrc.length - 30) : 'none'}, eqBadges: ${eqBadgeCount}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '11_error.png') });
  } finally {
    await page.close();
  }
}

async function test12_homeToInventory(browser) {
  const name = 'Test 12: Home page 仓库 button navigates to /inventory';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.waitForSelector('.fortune-avatar', { timeout: 5000 });
    await page.waitForTimeout(1500);

    // Click 仓库 button (it should be one of the action buttons)
    const inventoryBtn = page.locator('button.action-btn:has-text("仓库")').first();
    await inventoryBtn.waitFor({ state: 'visible', timeout: 3000 });
    await inventoryBtn.click();
    await page.waitForTimeout(2000);

    const url = page.url();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '12_inventory_page.png'), fullPage: true });
    record(name, url.includes('/inventory'), `URL: ${url}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '12_error.png') });
  } finally {
    await page.close();
  }
}

async function test13_inventoryEquipFlow(browser) {
  const name = 'Test 13: Inventory page can equip costume';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    const loginRes = await fetch(`${BACKEND}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(TEST_USER)
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    // Unequip first
    for (const slot of ['background', 'costume', 'accessory']) {
      await fetch(`${BACKEND}/api/fortune-assets/unequip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ slot })
      });
    }

    // Login and go to inventory
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.goto(FRONTEND + '/inventory');
    await page.waitForSelector('.item-card', { timeout: 5000 });
    await page.waitForTimeout(2000);

    // Click 服装 tab
    await page.locator('.cat-tab:has-text("服装")').first().click();
    await page.waitForTimeout(1000);

    // Click 装备 button on 黄金官服 card
    const goldRobeEquipBtn = page.locator('.item-card:has-text("黄金官服") button.equip-btn').first();
    await goldRobeEquipBtn.waitFor({ state: 'visible', timeout: 3000 });
    await goldRobeEquipBtn.click();
    await page.waitForTimeout(3000);

    // Check if equipped section shows 黄金官服
    const equippedCard = await page.locator('.equipped-card:has-text("黄金官服")').count();
    const equippedMark = await page.locator('.item-card.equipped:has-text("黄金官服")').count();

    // Go to home and verify image changed
    await page.goto(FRONTEND + '/');
    await page.waitForSelector('.fortune-avatar', { timeout: 5000 });
    await page.waitForTimeout(3000);
    const homeImg = await page.locator('.avatar-image').first().getAttribute('src');
    const homeHasCostume = homeImg && homeImg.includes('cos_dragon_robe');

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '13_inventory_equip_home.png'), fullPage: true });
    record(name, equippedCard > 0 && homeHasCostume,
      `Equipped card: ${equippedCard}, Mark: ${equippedMark}, Home: ${homeImg ? homeImg.substring(homeImg.length - 30) : 'none'}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '13_error.png') });
  } finally {
    await page.close();
  }
}

async function test18_intimacyProgressBar(browser) {
  const name = 'Test 18: Intimacy progress bar shows current/next-stage ratio';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    const loginRes = await fetch(`${BACKEND}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(TEST_USER)
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    // Set a known intimacy value
    const visRes = await fetch(`${BACKEND}/api/fortune-assets/visual`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const visData = await visRes.json();
    const currentIntimacy = visData.visual.intimacy;
    console.log(`  Current intimacy: ${currentIntimacy}`);

    // Expected next stage threshold
    const stages = [0, 100, 300, 600, 1000];
    let nextStage = 1000;
    for (const s of stages) {
      if (currentIntimacy < s) { nextStage = s; break; }
    }
    console.log(`  Next stage threshold: ${nextStage}`);

    // Login and check progress bar
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.waitForSelector('.fortune-avatar', { timeout: 5000 });
    await page.waitForTimeout(2000);

    // Read the displayed text and bar width
    const displayText = await page.locator('.status-item:has(.status-label:has-text("亲密度")) .status-value').first().textContent();
    const barWidth = await page.locator('.progress-fill.intimacy').first().evaluate(el => el.style.width);

    // Verify text shows current/goal format
    const textCorrect = displayText && displayText.includes('/') && displayText.includes(String(currentIntimacy));

    // Verify bar width is NOT always 100% (which was the bug)
    const widthValue = parseInt(barWidth);
    const widthReasonable = widthValue >= 0 && widthValue <= 100;

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '18_intimacy_progress.png'), fullPage: true });
    record(name, textCorrect && widthReasonable && widthValue < 100,
      `Intimacy: ${currentIntimacy}/${nextStage}, Display: "${displayText}", Bar: ${barWidth}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '18_error.png') });
  } finally {
    await page.close();
  }
}

async function test17_foodFeeding(browser) {
  const name = 'Test 17: Food feeding adds mood/energy/intimacy';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    const loginRes = await fetch(`${BACKEND}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(TEST_USER)
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    // Get baseline
    const visRes = await fetch(`${BACKEND}/api/fortune-assets/visual`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const visData = await visRes.json();
    const baseIntimacy = visData.visual.intimacy;
    const baseMood = visData.visual.mood;
    console.log(`  Before: mood=${baseMood}, intimacy=${baseIntimacy}`);

    // Login and go to inventory
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.goto(FRONTEND + '/inventory');
    await page.waitForSelector('.item-card', { timeout: 5000 });
    await page.waitForTimeout(1500);

    // Click 食物 tab
    await page.locator('.cat-tab:has-text("食物")').first().click();
    await page.waitForTimeout(800);

    // Find a food card and click its 投喂 button
    const feedBtn = page.locator('.item-card button.feed-btn').first();
    await feedBtn.waitFor({ state: 'visible', timeout: 3000 });
    await feedBtn.click();
    await page.waitForTimeout(1500);

    // Click 投喂 in modal
    const confirmBtn = page.locator('.modal-content:has-text("投喂") button.confirm-btn').first();
    if (await confirmBtn.count() > 0) {
      await confirmBtn.click();
      await page.waitForTimeout(3000);
    }

    // Check stats after
    const visRes2 = await fetch(`${BACKEND}/api/fortune-assets/visual`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const visData2 = await visRes2.json();
    const newIntimacy = visData2.visual.intimacy;
    const newMood = visData2.visual.mood;
    console.log(`  After:  mood=${newMood}, intimacy=${newIntimacy}`);

    // Intimacy should increase by 5
    const intimidadGrew = newIntimacy > baseIntimacy;

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '17_food_feed.png'), fullPage: true });
    record(name, intimidadGrew,
      `Mood ${baseMood}->${newMood}, Intimacy ${baseIntimacy}->${newIntimacy}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '17_error.png') });
  } finally {
    await page.close();
  }
}

async function test16_chatShowsCorrectFortuneName(browser) {
  const name = 'Test 16: Chat page shows the actual selected fortune name';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    // Change user's fortune to 比干 via the /api/fortune/select endpoint
    const loginRes = await fetch(`${BACKEND}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(TEST_USER)
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    // First get the 比干 fortune type ID
    const typesRes = await fetch(`${BACKEND}/api/fortune-types`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const typesData = await typesRes.json();
    const bigan = (typesData.fortune_types || []).find(t => t.code === 'bigan');
    if (!bigan) {
      record(name, false, 'Could not find bigan fortune type');
      return;
    }
    console.log('  bigan ID:', bigan.id, 'name:', bigan.name);

    // Call /select to switch to 比干
    const selectRes = await fetch(`${BACKEND}/api/fortune/select`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ fortuneTypeId: bigan.id })
    });
    const selectData = await selectRes.json();
    console.log('  Select result:', selectData.success ? 'OK' : selectData);

    // Login and go to chat
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.waitForSelector('.fortune-avatar', { timeout: 5000 });
    await page.waitForTimeout(1500);
    await page.locator('button.action-btn.primary:has-text("对话")').first().click();
    await page.waitForTimeout(3000);
    await page.waitForSelector('.fortune-name', { timeout: 5000 });

    // Read the displayed fortune name
    const headerName = await page.locator('.fortune-name').first().textContent();

    // The name should contain 比干, NOT 赵公明
    const isCorrect = headerName && headerName.includes('比干');
    const isWrong = headerName && headerName.includes('赵公明');

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '16_chat_bigan.png'), fullPage: true });
    record(name, isCorrect && !isWrong,
      `Header: "${headerName}", Correct: ${isCorrect}, Wrong: ${isWrong}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '16_error.png') });
  } finally {
    await page.close();
  }
}

async function test15_giftIncreasesIntimacy(browser) {
  const name = 'Test 15: Gifting an item increases intimacy';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    // Get baseline intimacy via API
    const loginRes = await fetch(`${BACKEND}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(TEST_USER)
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    // Read initial intimacy via /api/fortune-assets/visual
    const visRes = await fetch(`${BACKEND}/api/fortune-assets/visual`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const visData = await visRes.json();
    const intimacyBefore = visData.visual.intimacy;
    console.log(`  Intimacy before gift: ${intimacyBefore}`);

    // Login and go to inventory
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.goto(FRONTEND + '/inventory');
    await page.waitForSelector('.item-card', { timeout: 5000 });
    await page.waitForTimeout(1500);

    // Click 服装 tab to find giftable costumes
    await page.locator('.cat-tab:has-text("服装")').first().click();
    await page.waitForTimeout(1500);

    // Click the 赠送 button on the first item
    const giftBtn = page.locator('.item-card button.gift-btn').first();
    await giftBtn.waitFor({ state: 'visible', timeout: 8000 });
    await giftBtn.click();
    await page.waitForTimeout(2000);

    // Click confirm gift in modal
    const confirmBtn = page.locator('.modal-content:has-text("送礼") button.confirm-btn').first();
    if (await confirmBtn.count() > 0) {
      await confirmBtn.click();
      await page.waitForTimeout(3000);
    }

    // Check intimacy after via API
    const visRes2 = await fetch(`${BACKEND}/api/fortune-assets/visual`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const visData2 = await visRes2.json();
    const intimacyAfter = visData2.visual.intimacy;
    console.log(`  Intimacy after gift: ${intimacyAfter}`);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '15_gift_intimacy.png'), fullPage: true });
    record(name, intimacyAfter > intimacyBefore,
      `Before: ${intimacyBefore}, After: ${intimacyAfter}, Delta: +${intimacyAfter - intimacyBefore}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '15_error.png') });
  } finally {
    await page.close();
  }
}

async function test14_chatHistoryPersistence(browser) {
  const name = 'Test 14: Chat history persists across navigation';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    // Login
    await login(page, TEST_USER.username, TEST_USER.password);
    await page.waitForSelector('.fortune-avatar', { timeout: 5000 });
    await page.waitForTimeout(1500);

    // Go to chat
    await page.locator('button.action-btn.primary:has-text("对话")').first().click();
    await page.waitForTimeout(2000);
    await page.waitForSelector('.text-input', { timeout: 5000 });

    // Send a unique message
    const testMessage = 'TEST_' + Date.now();
    await page.fill('input.text-input', testMessage);
    await page.locator('button.send-btn').click();
    await page.waitForTimeout(5000);

    // Count messages - use a high limit so we capture all messages
    const msgCountBefore = await page.evaluate(() => {
      // Use the fetch API directly to get all messages with high limit
      return fetch('/api/chat/history?limit=200&offset=0', {
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('caigod_token') }
      }).then(r => r.json()).then(j => j.messages?.length || 0);
    });
    // Wait for the async evaluate
    const actualCountBefore = await page.evaluate(async () => {
      const r = await fetch('/api/chat/history?limit=200&offset=0', {
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('caigod_token') }
      });
      const j = await r.json();
      return j.messages?.length || 0;
    });

    // Navigate away to home
    await page.locator('.back-icon').first().click();
    await page.waitForTimeout(2000);

    // Navigate back to chat
    await page.locator('button.action-btn.primary:has-text("对话")').first().click();
    await page.waitForTimeout(3000);
    await page.waitForSelector('.message-item', { timeout: 5000 });

    // Verify test message still present
    const messageText = await page.locator(`.message-bubble:has-text("${testMessage}")`).count();
    const actualCountAfter = await page.evaluate(async () => {
      const r = await fetch('/api/chat/history?limit=200&offset=0', {
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('caigod_token') }
      });
      const j = await r.json();
      return j.messages?.length || 0;
    });
    const msgCountAfter = await page.locator('.message-item').count();

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '14_chat_history.png'), fullPage: true });
    // History persists if test message is still visible (regardless of total count)
    record(name, messageText > 0 && actualCountAfter === actualCountBefore,
      `Before: ${actualCountBefore} msgs, After: ${actualCountAfter} msgs, Found test msg: ${messageText > 0}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '14_error.png') });
  } finally {
    await page.close();
  }
}

async function test09_adminLogin(browser) {
  const name = 'Test 9: Admin login works';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await page.goto(FRONTEND + '/admin_login');
    await page.waitForTimeout(1500);
    // Find username and password inputs
    const inputs = await page.locator('input').count();
    console.log(`  Found ${inputs} inputs on admin login page`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09a_admin_login.png'), fullPage: true });

    // Try filling by index since admin_login might use different placeholders
    const allInputs = await page.locator('input').all();
    if (allInputs.length >= 2) {
      await allInputs[0].fill(ADMIN_USER.username);
      await allInputs[1].fill(ADMIN_USER.password);
      // Find and click submit button
      await page.locator('button[type="submit"], button:has-text("登录")').first().click();
      await page.waitForTimeout(2000);
    }

    const url = page.url();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09b_admin_page.png'), fullPage: true });
    record(name, url.includes('/admin'), `URL: ${url}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09_error.png') });
  } finally {
    await page.close();
  }
}

async function test10_adminShowsGenerationSection(browser) {
  const name = 'Test 10: Admin page shows image generation section';
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await page.goto(FRONTEND + '/admin_login');
    await page.waitForTimeout(1000);
    const allInputs = await page.locator('input').all();
    if (allInputs.length >= 2) {
      await allInputs[0].fill(ADMIN_USER.username);
      await allInputs[1].fill(ADMIN_USER.password);
      await page.locator('button[type="submit"], button:has-text("登录")').first().click();
      await page.waitForTimeout(2000);
    }
    await page.goto(FRONTEND + '/admin');
    await page.waitForTimeout(2000);

    const hasGenerationSection = await page.locator('h3:has-text("财神形象生成")').count() > 0;
    const hasBatchBtn = await page.locator('button.batch-btn:has-text("批量生成 5 财神 × 5 阶段")').count() > 0;
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '10_admin_generation.png'), fullPage: true });
    record(name, hasGenerationSection && hasBatchBtn, `Section: ${hasGenerationSection}, Button: ${hasBatchBtn}`);
  } catch (err) {
    record(name, false, `Error: ${err.message}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '10_error.png') });
  } finally {
    await page.close();
  }
}

(async () => {
  console.log('\n========================================');
  console.log('  财神AI玩偶 - E2E 测试');
  console.log('========================================\n');

  const browser = await chromium.launch({ headless: true });
  try {
    await test01_loginRedirect(browser);
    await test02_homePageFortuneImage(browser);
    await test03_navigationToChat(browser);
    await test04_navigationToShop(browser);
    await test05_evolutionPage(browser);
    await test06_evolutionPageStages(browser);
    await test07_shopHasBackgroundItems(browser);
    await test08_equipItem(browser);
    await test09_adminLogin(browser);
    await test10_adminShowsGenerationSection(browser);
    await test11_equipCostume(browser);
    await test12_homeToInventory(browser);
    await test13_inventoryEquipFlow(browser);
    await test14_chatHistoryPersistence(browser);
    await test15_giftIncreasesIntimacy(browser);
    await test16_chatShowsCorrectFortuneName(browser);
    await test17_foodFeeding(browser);
    await test18_intimacyProgressBar(browser);
  } finally {
    await browser.close();
  }

  console.log('\n========================================');
  console.log('  测试结果汇总');
  console.log('========================================');
  const passed = results.filter(r => r.passed).length;
  const failed = results.length - passed;
  console.log(`\n总测试数: ${results.length}`);
  console.log(`通过: ${passed} ✅`);
  console.log(`失败: ${failed} ❌\n`);

  console.log('详细结果:');
  results.forEach((r, i) => {
    console.log(`  ${i+1}. ${r.passed ? '✅' : '❌'} ${r.name}`);
    if (r.details) console.log(`     ${r.details}`);
  });

  console.log(`\n截图保存目录: ${SCREENSHOT_DIR}`);
  console.log(`  文件数: ${fs.readdirSync(SCREENSHOT_DIR).length}\n`);

  process.exit(failed > 0 ? 1 : 0);
})();
