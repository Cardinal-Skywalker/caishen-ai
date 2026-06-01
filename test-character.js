/**
 * Test Character API
 */
const http = require('http');

function request(method, path, data = null, token = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    if (token) {
      options.headers['Authorization'] = 'Bearer ' + token;
    }

    if (data) {
      const body = JSON.stringify(data);
      options.headers['Content-Length'] = Buffer.byteLength(body);
    }

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body: body }));
    });

    req.on('error', reject);
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

async function test() {
  // Register a new user
  const registerResp = await request('POST', '/api/auth/register', {
    username: 'chartest_' + Date.now(),
    password: 'test123'
  });

  console.log('Register:', registerResp.status, registerResp.body);

  if (registerResp.status !== 201) {
    console.error('Registration failed');
    return;
  }

  const user = JSON.parse(registerResp.body);
  const token = user.token;

  console.log('\n--- Testing Character API ---');

  // Test GET /api/character
  const getResp = await request('GET', '/api/character', null, token);
  console.log('\nGET /api/character:', getResp.status, getResp.body);

  // Test POST /api/character/interact - respectful
  const interact1 = await request('POST', '/api/character/interact', { interaction_type: 'respectful' }, token);
  console.log('POST /api/character/interact (respectful):', interact1.status, interact1.body);

  // Test POST /api/character/interact - financial_consult
  const interact2 = await request('POST', '/api/character/interact', { interaction_type: 'financial_consult' }, token);
  console.log('POST /api/character/interact (financial):', interact2.status, interact2.body);

  // Test POST /api/character/interact - casual
  const interact3 = await request('POST', '/api/character/interact', { interaction_type: 'casual' }, token);
  console.log('POST /api/character/interact (casual):', interact3.status, interact3.body);

  // Get final character state
  const getFinal = await request('GET', '/api/character', null, token);
  console.log('\nGET /api/character (final):', getFinal.status, getFinal.body);

  // Get history
  const history = await request('GET', '/api/character/history', null, token);
  console.log('GET /api/character/history:', history.status, history.body);

  console.log('\n=== All Character API tests completed! ===');
}

test().catch(e => console.error('Error:', e.message));