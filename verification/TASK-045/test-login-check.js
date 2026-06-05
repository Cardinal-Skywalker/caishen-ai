// Test login check functionality
const TOKEN_KEY = 'caigod_token';

// Clear any existing token for testing
localStorage.removeItem(TOKEN_KEY);

// Test 1: Not logged in - console will check and redirect
console.log('Test 1: No token');
console.log('Has token?', !!localStorage.getItem(TOKEN_KEY));

// Simulate login
localStorage.setItem(TOKEN_KEY, 'test_token_12345');
console.log('Test 2: With token');
console.log('Has token?', !!localStorage.getItem(TOKEN_KEY));

// Clear again
localStorage.removeItem(TOKEN_KEY);
console.log('Cleared');

// Output to verify
console.log('localStorage value:', localStorage.getItem(TOKEN_KEY));