/**
 * API Service - communicates with backend
 */

const API_BASE = 'http://localhost:3000/api'

// Generate a demo token for testing (userId=1)
// In production, this comes from login
const DEMO_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOjEsImlhdCI6MTc4MDU2MTg4NCwiZXhwIjoxNzgxMTY2Njg0fQ.O61LOxEC-zTt3rUG5ooVhpHa00wCe5p5she7GN2hWME'

// Store token in localStorage for demo, fallback to demo token
const getToken = () => {
  const stored = localStorage.getItem('caigod_token')
  if (stored) return stored
  // For demo, inject token into localStorage
  localStorage.setItem('caigod_token', DEMO_TOKEN)
  return DEMO_TOKEN
}

export const api = {
  // Send message and get AI response with mood simulation
  async sendMessage(content, messageType = 'text') {
    const res = await fetch(`${API_BASE}/chat/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken() || 'demo'}`
      },
      body: JSON.stringify({ content, message_type: messageType })
    })
    const data = await res.json()
    return data
  },

  // Get message history
  async getHistory(limit = 20, offset = 0) {
    const res = await fetch(`${API_BASE}/chat/history?limit=${limit}&offset=${offset}`, {
      headers: {
        'Authorization': `Bearer ${getToken() || 'demo'}`
      }
    })
    const data = await res.json()
    return data
  },

  // Get fortune status
  async getStatus() {
    const res = await fetch(`${API_BASE}/fortune/status`, {
      headers: {
        'Authorization': `Bearer ${getToken() || 'demo'}`
      }
    })
    const data = await res.json()
    return data
  },

  // Get form evolution info
  async getForm() {
    const res = await fetch(`${API_BASE}/form`, {
      headers: {
        'Authorization': `Bearer ${getToken() || 'demo'}`
      }
    })
    const data = await res.json()
    return data
  },

  // Evolve form
  async evolveForm() {
    const res = await fetch(`${API_BASE}/form/evolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken() || 'demo'}`
      }
    })
    const data = await res.json()
    return data
  },

  // Customize form (Ultimate only)
  async customizeForm(skinColor, auraColor) {
    const res = await fetch(`${API_BASE}/form/customize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken() || 'demo'}`
      },
      body: JSON.stringify({ skin_color: skinColor, aura_color: auraColor })
    })
    const data = await res.json()
    return data
  },

  // Get available expressions
  async getExpressions() {
    const res = await fetch(`${API_BASE}/form/expressions`, {
      headers: {
        'Authorization': `Bearer ${getToken() || 'demo'}`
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
    const res = await fetch(`${API_BASE}/inventory`, {
      headers: {
        'Authorization': `Bearer ${getToken() || 'demo'}`
      }
    })
    const data = await res.json()
    return data
  },

  async getGiftableItems() {
    const res = await fetch(`${API_BASE}/inventory/giftable`, {
      headers: {
        'Authorization': `Bearer ${getToken() || 'demo'}`
      }
    })
    const data = await res.json()
    return data
  },

  async sendGift(itemId, quantity, message) {
    const res = await fetch(`${API_BASE}/inventory/gift`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken() || 'demo'}`
      },
      body: JSON.stringify({ itemId, quantity, message })
    })
    const data = await res.json()
    return data
  },

  async getGiftHistory(limit = 20, offset = 0) {
    const res = await fetch(`${API_BASE}/inventory/gift-history?limit=${limit}&offset=${offset}`, {
      headers: {
        'Authorization': `Bearer ${getToken() || 'demo'}`
      }
    })
    const data = await res.json()
    return data
  }
}

export default api