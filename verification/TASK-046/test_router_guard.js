// Test router guard - verify auth protection works
const http = require('http');

function makeRequest(url, token = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method: 'GET' }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, location: res.headers.location }));
    });
    if (token) req.setHeader('Authorization', `Bearer ${token}`);
    req.end();
  });
}

async function testRouterGuard() {
  console.log('Testing Router Guard...\n');

  // Test 1: Access / without token should redirect to /login
  console.log('Test 1: Access / without token');
  const result1 = await makeRequest('http://localhost:5173/');
  console.log(`  Status: ${result1.status}, Location: ${result1.location || 'none'}`);
  console.log(`  Expected: redirect to /login => ${result1.location === '/login' ? 'PASS' : 'FAIL'}\n`);

  // Test 2: Access /register should be allowed (public route)
  console.log('Test 2: Access /register (public route)');
  const result2 = await makeRequest('http://localhost:5173/register');
  console.log(`  Status: ${result2.status}`);
  console.log(`  Expected: 200 => ${result2.status === 200 ? 'PASS' : 'FAIL'}\n`);

  // Test 3: Access /login should be allowed (public route)
  console.log('Test 3: Access /login (public route)');
  const result3 = await makeRequest('http://localhost:5173/login');
  console.log(`  Status: ${result3.status}`);
  console.log(`  Expected: 200 => ${result3.status === 200 ? 'PASS' : 'FAIL'}\n`);

  // Test 4: Access /diary without token should redirect
  console.log('Test 4: Access /diary without token');
  const result4 = await makeRequest('http://localhost:5173/diary');
  console.log(`  Status: ${result4.status}, Location: ${result4.location || 'none'}`);
  console.log(`  Expected: redirect to /login => ${result4.location === '/login' ? 'PASS' : 'FAIL'}\n`);

  console.log('Router guard verification complete!');
}

testRouterGuard().catch(console.error);