/**
 * User Management E2E Test Suite
 * Tests: Registration, Login, Session Persistence, Logout, Data Isolation, API Protection
 *
 * This test suite uses API-based testing
 */

const { chromium } = require('playwright');

const BASE_URL = 'http://localhost:8888';
const API_URL = 'http://localhost:8888/api';

// Helper: Generate unique username with random suffix
var userCounter = 0;
function generateUsername() {
  userCounter++;
  return 'testuser_' + Date.now() + '_' + userCounter;
}

// ============================================
// TEST 1: Registration API
// ============================================
async function testRegistrationAPI() {
  console.log('\n=== TEST 1: Registration API ===');

  const username = generateUsername();

  try {
    const res = await fetch(API_URL + '/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username,
        password: 'test123456',
        nickname: 'Test User'
      })
    });

    const data = await res.json();

    console.log('  Status: ' + res.status);
    console.log('  Token received: ' + (data.token ? 'YES' : 'NO'));
    console.log('  User ID: ' + data.user?.id);

    var passed = res.status === 201 && !!data.token && !!data.user?.id;
    console.log('  RESULT: ' + (passed ? 'PASSED' : 'FAILED'));

    return { passed: passed, details: 'Status: ' + res.status + ', Token: ' + (data.token ? 'YES' : 'NO') };
  } catch (err) {
    console.log('  ERROR: ' + err.message);
    return { passed: false, error: err.message };
  }
}

// ============================================
// TEST 2: Login API
// ============================================
async function testLoginAPI() {
  console.log('\n=== TEST 2: Login API ===');

  // First, register a test user
  const username = generateUsername();

  await fetch(API_URL + '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: username,
      password: 'test123456',
      nickname: 'Test User'
    })
  });

  try {
    // Now try to login
    const res = await fetch(API_URL + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username,
        password: 'test123456'
      })
    });

    const data = await res.json();

    console.log('  Status: ' + res.status);
    console.log('  Token received: ' + (data.token ? 'YES' : 'NO'));
    console.log('  User ID: ' + data.user?.id);

    var passed = res.status === 200 && !!data.token && !!data.user?.id;
    console.log('  RESULT: ' + (passed ? 'PASSED' : 'FAILED'));

    return { passed: passed, details: 'Status: ' + res.status + ', Token: ' + (data.token ? 'YES' : 'NO') };
  } catch (err) {
    console.log('  ERROR: ' + err.message);
    return { passed: false, error: err.message };
  }
}

// ============================================
// TEST 3: Session Persistence (localStorage check)
// ============================================
async function testSessionPersistence() {
  console.log('\n=== TEST 3: Session Persistence (localStorage) ===');

  const browser = await chromium.launch({
    headless: true
  });

  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    // Register a user via API first to get token
    const username = generateUsername();
    const regRes = await fetch(API_URL + '/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username,
        password: 'test123456',
        nickname: 'Test User'
      })
    });
    const regData = await regRes.json();
    const token = regData.token;
    const userId = regData.user.id;

    // First go to login page (public route), then set token with correct user data
    await page.goto(BASE_URL + '/login', { waitUntil: 'networkidle', timeout: 15000 });
    await page.evaluate(function(data) {
      localStorage.setItem('caigod_token', data.token);
      localStorage.setItem('caigod_user', JSON.stringify(data.user));
    }, { token: token, user: { id: userId, username: username } });

    console.log('  Token set in localStorage: YES');

    // Verify token is set BEFORE navigation
    const tokenBeforeNav = await page.evaluate(function() {
      return localStorage.getItem('caigod_token');
    });
    console.log('  Token verified before nav: ' + (tokenBeforeNav ? 'YES' : 'NO'));

    // Now navigate - router guard will verify token
    await page.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(3000);

    // Take screenshot
    await page.screenshot({ path: 'verification/TASK-047/test-03-session.png', fullPage: false });

    // Check if token still exists after navigation
    const tokenAfterNav = await page.evaluate(function() {
      return localStorage.getItem('caigod_token');
    });

    console.log('  Token after navigation: ' + (tokenAfterNav ? 'YES' : 'NO'));

    // Test passes if token persists
    var passed = !!tokenAfterNav;
    console.log('  RESULT: ' + (passed ? 'PASSED' : 'FAILED'));

    return { passed: passed, details: 'Token persisted: ' + (tokenAfterNav ? 'YES' : 'NO') };
  } catch (err) {
    console.log('  ERROR: ' + err.message);
    return { passed: false, error: err.message };
  } finally {
    await browser.close();
  }
}

// ============================================
// TEST 4: Logout Flow
// ============================================
async function testLogoutAPI() {
  console.log('\n=== TEST 4: Logout Flow ===');

  // Register and login to get a token
  const username = generateUsername();

  const registerRes = await fetch(API_URL + '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: username,
      password: 'test123456',
      nickname: 'Test User'
    })
  });
  const registerData = await registerRes.json();
  const token = registerData.token;

  try {
    // Call logout API
    const res = await fetch(API_URL + '/auth/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token
      }
    });

    const data = await res.json();

    console.log('  Status: ' + res.status);
    console.log('  Logout success: ' + data.success);

    // Note: JWT is stateless, so token is still valid after logout
    // This is expected behavior for JWT-based auth
    // We verify logout API returns success
    var passed = res.status === 200 && data.success === true;
    console.log('  RESULT: ' + (passed ? 'PASSED' : 'FAILED'));

    return { passed: passed, details: 'Logout: ' + data.success };
  } catch (err) {
    console.log('  ERROR: ' + err.message);
    return { passed: false, error: err.message };
  }
}

// ============================================
// TEST 5: Data Isolation
// ============================================
async function testDataIsolation() {
  console.log('\n=== TEST 5: Data Isolation ===');

  const username1 = generateUsername();
  const username2 = generateUsername();

  // Register two users
  await fetch(API_URL + '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username1, password: 'test123456', nickname: 'User1' })
  });

  await new Promise(function(resolve) { setTimeout(resolve, 100); });

  await fetch(API_URL + '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username2, password: 'test123456', nickname: 'User2' })
  });

  // Login as user1
  const res1 = await fetch(API_URL + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username1, password: 'test123456' })
  });
  const data1 = await res1.json();
  const token1 = data1.token;

  // Login as user2
  const res2 = await fetch(API_URL + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username2, password: 'test123456' })
  });
  const data2 = await res2.json();
  const token2 = data2.token;

  // Verify each user can only see their own data
  const user1Res = await fetch(API_URL + '/auth/verify', {
    headers: { Authorization: 'Bearer ' + token1 }
  });
  const user1Data = await user1Res.json();

  const user2Res = await fetch(API_URL + '/auth/verify', {
    headers: { Authorization: 'Bearer ' + token2 }
  });
  const user2Data = await user2Res.json();

  console.log('  User1 ID: ' + user1Data.user.id + ', username: ' + user1Data.user.username);
  console.log('  User2 ID: ' + user2Data.user.id + ', username: ' + user2Data.user.username);

  // Verify different users have different IDs
  var passed = user1Data.user.id !== user2Data.user.id &&
              user1Data.user.username === username1 &&
              user2Data.user.username === username2;

  console.log('  RESULT: ' + (passed ? 'PASSED' : 'FAILED'));
  return { passed: passed, details: 'User1 ID: ' + user1Data.user.id + ', User2 ID: ' + user2Data.user.id };
}

// ============================================
// TEST 6: API Protection
// ============================================
async function testAPIProtection() {
  console.log('\n=== TEST 6: API Protection ===');

  // Test 1: Without token
  const res1 = await fetch(API_URL + '/auth/verify');
  console.log('  Without token: ' + res1.status + ' (expected 401)');

  // Test 2: With invalid token
  const res2 = await fetch(API_URL + '/auth/verify', {
    headers: { Authorization: 'Bearer invalid_token_123' }
  });
  console.log('  With invalid token: ' + res2.status + ' (expected 401)');

  // Test 3: With valid token
  const username = generateUsername();
  const registerRes = await fetch(API_URL + '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username, password: 'test123456' })
  });
  const registerData = await registerRes.json();

  const res3 = await fetch(API_URL + '/auth/verify', {
    headers: { Authorization: 'Bearer ' + registerData.token }
  });
  console.log('  With valid token: ' + res3.status + ' (expected 200)');

  var passed = res1.status === 401 && res2.status === 401 && res3.status === 200;
  console.log('  RESULT: ' + (passed ? 'PASSED' : 'FAILED'));
  return { passed: passed, details: res1.status + ', ' + res2.status + ', ' + res3.status };
}

// ============================================
// TEST 7: Login Validation
// ============================================
async function testLoginValidation() {
  console.log('\n=== TEST 7: Login Validation ===');

  // Test 1: Wrong password
  const username = generateUsername();
  await fetch(API_URL + '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username, password: 'test123456' })
  });

  const res1 = await fetch(API_URL + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username, password: 'wrongpassword' })
  });
  console.log('  Wrong password: ' + res1.status + ' (expected 401)');

  // Test 2: Non-existent user
  const res2 = await fetch(API_URL + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'nonexistent_user_xyz', password: 'test123456' })
  });
  console.log('  Non-existent user: ' + res2.status + ' (expected 401)');

  // Test 3: Empty credentials
  const res3 = await fetch(API_URL + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: '', password: '' })
  });
  console.log('  Empty credentials: ' + res3.status + ' (expected 400)');

  var passed = res1.status === 401 && res2.status === 401 && res3.status === 400;
  console.log('  RESULT: ' + (passed ? 'PASSED' : 'FAILED'));
  return { passed: passed, details: res1.status + ', ' + res2.status + ', ' + res3.status };
}

// ============================================
// TEST 8: Duplicate Username Rejection
// ============================================
async function testDuplicateUsername() {
  console.log('\n=== TEST 8: Duplicate Username Rejection ===');

  const username = generateUsername();

  // Register first time
  const res1 = await fetch(API_URL + '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: username,
      password: 'test123456',
      nickname: 'Test'
    })
  });
  console.log('  First registration: ' + res1.status + ' (expected 201)');

  // Try to register same username again
  const res2 = await fetch(API_URL + '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: username,
      password: 'test123456',
      nickname: 'Test2'
    })
  });
  console.log('  Duplicate username: ' + res2.status + ' (expected 400)');

  var passed = res1.status === 201 && res2.status === 400;
  console.log('  RESULT: ' + (passed ? 'PASSED' : 'FAILED'));
  return { passed: passed, details: res1.status + ', ' + res2.status };
}

// ============================================
// Run All Tests
// ============================================
async function runAllTests() {
  console.log('\n========================================');
  console.log('User Management E2E Test Suite');
  console.log('========================================');
  console.log('Testing: ' + API_URL);

  const results = [];

  // Run API tests
  results.push(await testRegistrationAPI());
  results.push(await testLoginAPI());
  results.push(await testSessionPersistence());
  results.push(await testLogoutAPI());
  results.push(await testDataIsolation());
  results.push(await testAPIProtection());
  results.push(await testLoginValidation());
  results.push(await testDuplicateUsername());

  // Summary
  console.log('\n========================================');
  console.log('Test Summary');
  console.log('========================================');

  const passed = results.filter(function(r) { return r.passed; }).length;
  const total = results.length;

  results.forEach(function(r, i) {
    console.log('  Test ' + (i + 1) + ': ' + (r.passed ? 'PASSED' : 'FAILED') + ' - ' + (r.details || r.error));
  });

  console.log('\nTotal: ' + passed + '/' + total + ' passed');

  return results;
}

// Run tests
runAllTests().then(function(results) {
  const passed = results.filter(function(r) { return r.passed; }).length;
  console.log('\n========================================');
  console.log('Final Result: ' + passed + '/' + results.length + ' tests passed');
  console.log('========================================');
  process.exit(passed === results.length ? 0 : 1);
}).catch(function(err) {
  console.error('Test suite error:', err);
  process.exit(1);
});