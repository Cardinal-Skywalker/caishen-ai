/**
 * API Service - communicates with backend
 */

// 自动检测 API base：优先用 localStorage 中的覆盖值，否则用同源
const getApiBase = () => {
  const stored = localStorage.getItem('caigod_api_base')
  if (stored) return stored
  // 移动端：默认用当前页面的同源地址（部署到同域时无需配置）
  if (typeof window !== 'undefined' && window.location && window.location.host) {
    const { protocol, host } = window.location
    return `${protocol}//${host}/api`
  }
  return 'http://localhost:3000/api'
}

const API_BASE = getApiBase()

// Get token from localStorage (must be logged in)
// Returns null if no valid token
const getToken = () => {
  return localStorage.getItem('caigod_token') || null
}

// Ensure we have a token before making API calls
const requireAuth = () => {
  const token = getToken()
  if (!token) {
    throw new Error('NOT_LOGGED_IN')
  }
  return token
}

export const api = {
  // Send message and get AI response with mood simulation
  async sendMessage(content, messageType = 'text') {
    const token = requireAuth()
    const res = await fetch(`${API_BASE}/chat/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ content, message_type: messageType })
    })
    const data = await res.json()
    return data
  },

  // Get message history
  async getHistory(limit = 20, offset = 0) {
    const token = requireAuth()
    const res = await fetch(`${API_BASE}/chat/history?limit=${limit}&offset=${offset}`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })
    const data = await res.json()
    return data
  },

  // Get fortune status
  async getStatus() {
    const token = requireAuth()
    const res = await fetch(`${API_BASE}/fortune/status`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })
    const data = await res.json()
    return data
  },

  // Get form evolution info
  async getForm() {
    const token = requireAuth()
    const res = await fetch(`${API_BASE}/form`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })
    const data = await res.json()
    return data
  },

  // Evolve form
  async evolveForm() {
    const token = requireAuth()
    const res = await fetch(`${API_BASE}/form/evolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    })
    const data = await res.json()
    return data
  },

  // Customize form (Ultimate only)
  async customizeForm(skinColor, auraColor) {
    const token = requireAuth()
    const res = await fetch(`${API_BASE}/form/customize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ skin_color: skinColor, aura_color: auraColor })
    })
    const data = await res.json()
    return data
  },

  // Get available expressions
  async getExpressions() {
    const token = requireAuth()
    const res = await fetch(`${API_BASE}/form/expressions`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })
    const data = await res.json()
    return data
  },

  // Health check
  async healthCheck() {
    const res = await fetch(`${API_BASE}/health`)
    return res.json()
  },

  // Inventory API
  async getInventory() {
    const token = requireAuth()
    const res = await fetch(`${API_BASE}/inventory`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })
    const data = await res.json()
    return data
  },

  async getGiftableItems() {
    const token = requireAuth()
    const res = await fetch(`${API_BASE}/inventory/giftable`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })
    const data = await res.json()
    return data
  },

  async sendGift(itemId, quantity, message) {
    const token = requireAuth()
    const res = await fetch(`${API_BASE}/inventory/gift`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ itemId, quantity, message })
    })
    const data = await res.json()
    return data
  },

  async getGiftHistory(limit = 20, offset = 0) {
    const token = requireAuth()
    const res = await fetch(`${API_BASE}/inventory/gift-history?limit=${limit}&offset=${offset}`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })
    const data = await res.json()
    return data
  }
}

export default api