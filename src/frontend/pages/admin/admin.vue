<template>
  <div class="page-container">
    <div class="page-header">
      <h2>管理后台</h2>
      <span class="logout-btn" @click="handleLogout">退出</span>
    </div>
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-value">{{ stats.users || 0 }}</div>
        <div class="stat-label">用户数</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ stats.fortunes || 0 }}</div>
        <div class="stat-label">财神数</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ stats.messages || 0 }}</div>
        <div class="stat-label">消息数</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ stats.diaries || 0 }}</div>
        <div class="stat-label">日记数</div>
      </div>
    </div>
    <div class="section">
      <h3>提示词模板</h3>
      <textarea
        v-model="promptTemplate"
        class="prompt-input"
        rows="6"
        placeholder="输入AI提示词模板..."
      ></textarea>
      <button class="save-btn" @click="savePromptTemplate" :disabled="saving">
        {{ saving ? '保存中...' : '保存修改' }}
      </button>
      <div class="success-message" v-if="saveSuccess">保存成功!</div>
    </div>
    <div class="section">
      <h3>快捷操作</h3>
      <div class="action-buttons">
        <a href="/settings" class="action-btn">用户设置</a>
      </div>
    </div>
    <div class="section">
      <h3>对话测试</h3>
      <div class="chat-section">
        <div class="chat-messages" ref="chatMessagesRef">
          <div v-for="msg in chatMessages" :key="msg.id" class="message" :class="msg.sender">
            <span class="message-sender">{{ msg.sender === 'user' ? '你' : '财神' }}</span>
            <div class="message-content">{{ msg.content }}</div>
          </div>
        </div>
        <div class="chat-input-area">
          <input
            v-model="chatInput"
            class="chat-input"
            placeholder="输入消息测试提示词..."
            @keyup.enter="sendChatMessage"
          />
          <button class="send-btn" @click="sendChatMessage" :disabled="chatLoading || !chatInput.trim()">
            {{ chatLoading ? '...' : '发送' }}
          </button>
        </div>
        <div class="api-key-section">
          <div class="api-config-row">
            <input
              v-model="apiEndpoint"
              class="api-key-input"
              placeholder="API地址 (如 https://api.moonshot.cn/v1/chat/completions)"
            />
          </div>
          <div class="api-config-row">
            <input
              v-model="apiModel"
              class="api-key-input"
              placeholder="模型名 (如 moonshot-v1-8k)"
            />
          </div>
          <div class="api-config-row">
            <input
              v-model="apiKey"
              type="password"
              class="api-key-input"
              placeholder="API Key"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'

const stats = ref({})
const promptTemplate = ref('')
const saving = ref(false)
const saveSuccess = ref(false)

// Chat related refs
const chatMessages = ref([])
const chatInput = ref('')
const chatLoading = ref(false)
const apiKey = ref('')
const apiEndpoint = ref('')
const apiModel = ref('')
const chatMessagesRef = ref(null)

const sendChatMessage = async () => {
  if (!chatInput.value.trim() || chatLoading.value) return

  const userMessage = chatInput.value.trim()
  chatLoading.value = true

  // Add user message
  chatMessages.value.push({
    id: Date.now(),
    sender: 'user',
    content: userMessage
  })

  // Scroll to bottom
  setTimeout(() => {
    if (chatMessagesRef.value) {
      chatMessagesRef.value.scrollTop = chatMessagesRef.value.scrollHeight
    }
  }, 50)

  try {
    const token = localStorage.getItem('admin_token')
    const body = {
      content: userMessage,
      user_id: 173,  // Test user for admin
      promptTemplate: promptTemplate.value  // Use current prompt template
    }

    // Add LLM config if provided
    if (apiKey.value.trim()) {
      body.apiKey = apiKey.value.trim()
    }
    if (apiEndpoint.value.trim()) {
      body.apiEndpoint = apiEndpoint.value.trim()
    }
    if (apiModel.value.trim()) {
      body.model = apiModel.value.trim()
    }

    const res = await fetch('/api/chat/test', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    })

    const data = await res.json()

    if (data.reply) {
      chatMessages.value.push({
        id: Date.now() + 1,
        sender: 'fortune',
        content: data.reply
      })
    } else if (data.error) {
      chatMessages.value.push({
        id: Date.now() + 1,
        sender: 'fortune',
        content: '错误: ' + data.error
      })
    }

    // Scroll to bottom
    setTimeout(() => {
      if (chatMessagesRef.value) {
        chatMessagesRef.value.scrollTop = chatMessagesRef.value.scrollHeight
      }
    }, 50)
  } catch (err) {
    console.error('Chat error:', err)
    chatMessages.value.push({
      id: Date.now() + 1,
      sender: 'fortune',
      content: '发送失败: ' + err.message
    })
  } finally {
    chatLoading.value = false
    chatInput.value = ''
  }
}

const loadStats = async () => {
  try {
    const token = localStorage.getItem('admin_token')
    console.log('Admin page token:', token ? 'exists' : 'missing')
    console.log('Admin token value:', token)
    if (!token) {
      window.location.href = '/admin_login'
      return
    }

    const res = await fetch('/api/admin/stats', {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    })
    console.log('Stats API response:', res.status)

    if (!res.ok) {
      window.location.href = '/admin_login'
      return
    }

    const data = await res.json()
    stats.value = data.stats
    promptTemplate.value = data.promptTemplate || ''
  } catch (err) {
    console.error('Load stats error:', err)
  }
}

const savePromptTemplate = async () => {
  saving.value = true
  saveSuccess.value = false

  try {
    const token = localStorage.getItem('admin_token')
    const res = await fetch('/api/admin/prompt-template', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ promptTemplate: promptTemplate.value })
    })

    if (res.ok) {
      saveSuccess.value = true
      setTimeout(() => { saveSuccess.value = false }, 3000)
    }
  } catch (err) {
    console.error('Save prompt error:', err)
  } finally {
    saving.value = false
  }
}

const handleLogout = () => {
  localStorage.removeItem('admin_token')
  localStorage.removeItem('admin_user')
  window.location.href = '/admin_login'
}

onMounted(() => {
  loadStats()
})
</script>

<style scoped>
.page-container {
  min-height: 100vh;
  padding: 20px;
  background: #f5f5f5;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.page-header h2 {
  color: #333;
  font-size: 20px;
}

.logout-btn {
  color: #666;
  font-size: 14px;
  cursor: pointer;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 15px;
  margin-bottom: 25px;
}

.stat-card {
  background: #fff;
  border-radius: 12px;
  padding: 20px;
  text-align: center;
}

.stat-value {
  font-size: 28px;
  font-weight: bold;
  color: #FFD700;
  margin-bottom: 5px;
}

.stat-label {
  font-size: 14px;
  color: #666;
}

.section {
  background: #fff;
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 20px;
}

.section h3 {
  font-size: 16px;
  color: #333;
  margin-bottom: 15px;
}

.prompt-input {
  width: 100%;
  padding: 12px;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 14px;
  line-height: 1.6;
  resize: vertical;
  font-family: inherit;
  margin-bottom: 15px;
}

.save-btn {
  padding: 10px 20px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border: none;
  border-radius: 8px;
  color: #fff;
  font-size: 14px;
  cursor: pointer;
}

.save-btn:disabled {
  opacity: 0.6;
}

.success-message {
  color: #52c41a;
  font-size: 14px;
  margin-top: 10px;
  text-align: center;
}

.action-buttons {
  display: flex;
  gap: 10px;
}

.action-btn {
  flex: 1;
  padding: 12px;
  background: #f0f0f0;
  border-radius: 8px;
  text-align: center;
  color: #333;
  text-decoration: none;
  font-size: 14px;
}

/* Chat section styles */
.chat-section {
  background: #fff;
  border-radius: 12px;
  padding: 15px;
}

.chat-messages {
  max-height: 300px;
  overflow-y: auto;
  margin-bottom: 15px;
  padding: 10px;
  background: #f9f9f9;
  border-radius: 8px;
}

.message {
  margin-bottom: 12px;
  padding: 8px 12px;
  border-radius: 12px;
  max-width: 80%;
}

.message.user {
  background: #FFD700;
  margin-left: auto;
  text-align: right;
}

.message.fortune {
  background: #f0f0f0;
  margin-right: auto;
}

.message-sender {
  font-size: 12px;
  color: #666;
  display: block;
  margin-bottom: 4px;
}

.message-content {
  font-size: 14px;
  line-height: 1.4;
}

.chat-input-area {
  display: flex;
  gap: 10px;
  margin-bottom: 10px;
}

.chat-input {
  flex: 1;
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 14px;
}

.send-btn {
  padding: 10px 20px;
  background: #FFD700;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  cursor: pointer;
}

.send-btn:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.api-key-section {
  margin-top: 10px;
}

.api-key-input {
  width: 100%;
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 14px;
}

.api-config-row {
  margin-bottom: 8px;
}
</style>