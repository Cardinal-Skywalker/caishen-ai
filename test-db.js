// Test DB connectivity
const http = require('http');

const req = http.request({
  hostname: '127.0.0.1',
  port: 3000,
  path: '/api/shop/items',
  method: 'GET'
}, (res) => {
  let data = '';
  res.on('data', c => data += c);
  res.on('end', () => {
    console.log('Shop Items Response:');
    console.log(data.substring(0, 500));
  });
});

req.on('error', e => console.error('Error:', e.message));
req.end();