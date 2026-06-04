/**
 * Frontend Auth Utility Module
 * Token and user management for 财神AI玩偶
 */

const TOKEN_KEY = 'caigod_token';
const USER_KEY = 'caigod_user';

/**
 * Get stored authentication token
 * @returns {string|null}
 */
export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

/**
 * Store authentication token
 * @param {string} token
 */
export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

/**
 * Remove authentication token and user data
 */
export function removeToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

/**
 * Get stored user data
 * @returns {object|null}
 */
export function getUser() {
  const userStr = localStorage.getItem(USER_KEY);
  if (!userStr) return null;
  try {
    return JSON.parse(userStr);
  } catch {
    return null;
  }
}

/**
 * Store user data
 * @param {object} user
 */
export function setUser(user) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

/**
 * Check if user is logged in
 * @returns {boolean}
 */
export function isLoggedIn() {
  return !!localStorage.getItem(TOKEN_KEY);
}

/**
 * Check if current user is admin
 * @returns {boolean}
 */
export function isAdmin() {
  const user = getUser();
  return user?.role === 'admin';
}

/**
 * Login with username and password
 * @param {string} username
 * @param {string} password
 * @returns {Promise<object>}
 */
export async function login(username, password) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();

  if (data.success) {
    setToken(data.token);
    setUser(data.user);
  }

  return data;
}

/**
 * Register new user
 * @param {object} data - { username, password, nickname? }
 * @returns {Promise<object>}
 */
export async function register(data) {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  const result = await res.json();

  if (result.success) {
    setToken(result.token);
    setUser(result.user);
  }

  return result;
}

/**
 * Logout current user
 * @returns {Promise<void>}
 */
export async function logout() {
  const token = getToken();

  if (token) {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
    } catch {
      // Network error, continue with local cleanup
    }
  }

  removeToken();
}

/**
 * Verify current token with backend
 * @returns {Promise<object>}
 */
export async function verifyToken() {
  const token = getToken();
  if (!token) {
    return { success: false, message: 'No token' };
  }

  try {
    const res = await fetch('/api/auth/verify', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await res.json();

    if (data.success) {
      setUser(data.user);
    } else {
      removeToken();
    }

    return data;
  } catch {
    removeToken();
    return { success: false, message: 'Verification failed' };
  }
}

// Named exports
export default {
  getToken,
  setToken,
  removeToken,
  getUser,
  setUser,
  isLoggedIn,
  isAdmin,
  login,
  register,
  logout,
  verifyToken
};