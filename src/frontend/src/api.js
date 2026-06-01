/**
 * API Service - communicates with backend
 */

const API_BASE = 'http://localhost:3000/api'

// Store token in localStorage for demo
const getToken = () => localStorage.getItem('caigod_token')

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

  // Health check
  async healthCheck() {
    const res = await fetch(`${API_BASE}/health`)
    return res.json()
  }
}

export default api