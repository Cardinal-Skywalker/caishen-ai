// Test register endpoint
const http = require('http');

const postData = JSON.stringify({
  username: 'testapi_' + Date.now(),
  password: 'test123',
  nickname: 'API Test'
});

const req = http.request({
  hostname: '127.0.0.1',
  port: 3000,
  path: '/api/auth/register',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': postData.length
  }
}, (res) => {
  let data = '';
  res.on('data', c => data += c);
  res.on('end', () => {
    console.log('Register Response (Status ' + res.statusCode + '):');
    console.log(data);
  });
});

req.on('error', e => console.error('Error:', e.message));
req.write(postData);
req.end();