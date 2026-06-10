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
      <h3>五路财神管理</h3>
      <div class="fortune-types-list">
        <div v-for="ft in fortuneTypes" :key="ft.id" class="fortune-type-item">
          <span class="ft-emoji">{{ ft.avatar_emoji }}</span>
          <div class="ft-info">
            <div class="ft-name">{{ ft.name }}</div>
            <div class="ft-title">{{ ft.title }}</div>
          </div>
          <button class="edit-btn" @click="editFortuneType(ft)">编辑</button>
        </div>
      </div>
    </div>
    <!-- Edit Fortune Type Modal -->
    <div class="modal-overlay" v-if="showEditModal" @click="showEditModal = false">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h3>编辑 {{ editingFortune?.name }}</h3>
          <span class="close-btn" @click="showEditModal = false">&times;</span>
        </div>
        <div class="modal-body">
          <label>提示词模板</label>
          <textarea v-model="editPromptTemplate" rows="6" class="prompt-input"></textarea>
          <label>人格描述</label>
          <input v-model="editPersonality" class="api-key-input" placeholder="人格特点..." />
        </div>
        <div class="modal-footer">
          <button class="save-btn" @click="saveFortuneType" :disabled="savingFt">
            {{ savingFt ? '保存中...' : '保存' }}
          </button>
          <button class="test-btn" @click="testFortuneChat" :disabled="testLoading">
            {{ testLoading ? '测试中...' : '测试对话' }}
          </button>
        </div>
      </div>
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

// Fortune types
const fortuneTypes = ref([])
const showEditModal = ref(false)
const editingFortune = ref(null)
const editPromptTemplate = ref('')
const editPersonality = ref('')
const savingFt = ref(false)

const editFortuneType = (ft) => {
  editingFortune.value = ft
  editPromptTemplate.value = ft.prompt_template || ''
  editPersonality.value = ft.personality || ''
  showEditModal.value = true
}

const saveFortuneType = async () => {
  if (!editingFortune.value || savingFt.value) return
  savingFt.value = true
  try {
    const token = localStorage.getItem('admin_token')
    await fetch(`/api/admin/fortune-types/${editingFortune.value.code}/prompt`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        prompt_template: editPromptTemplate.value,
        personality: editPersonality.value
      })
    })
    // Refresh list
    const res = await fetch('/api/admin/fortune-types', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
    const data = await res.json()
    fortuneTypes.value = data.fortune_types || []
    showEditModal.value = false
  } catch (err) {
    console.error('Save error:', err)
  } finally {
    savingFt.value = false
  }
}

// Test fortune chat state
const testFortuneCode = ref(null)

// Current fortune being tested (for edit modal)
const currentTestFortune = ref(null)
const testLoading = ref(false)

const testFortuneChat = async () => {
  if (!editingFortune.value || testLoading.value) return

  testLoading.value = true
  currentTestFortune.value = editingFortune.value

  // Ask user for test message
  const message = prompt(`请输入测试消息 (测试 ${editingFortune.value.name}):`)
  if (!message) {
    testLoading.value = false
    return
  }

  try {
    const token = localStorage.getItem('admin_token')
    const res = await fetch(`/api/admin/fortune-types/${editingFortune.value.code}/chat`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message: message,
        apiKey: apiKey.value || undefined,
        apiEndpoint: apiEndpoint.value || undefined,
        model: apiModel.value || undefined
      })
    })

    const data = await res.json()
    if (data.reply) {
      alert(`财神回复: ${data.reply}`)
    } else if (data.error) {
      alert(`错误: ${data.error}`)
    }
  } catch (err) {
    alert('请求失败: ' + err.message)
  } finally {
    testLoading.value = false
  }
}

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
  loadFortuneTypes()
})

const loadFortuneTypes = async () => {
  try {
    const token = localStorage.getItem('admin_token')
    const res = await fetch('/api/admin/fortune-types', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
    const data = await res.json()
    fortuneTypes.value = data.fortune_types || []
  } catch (err) {
    console.error('Load fortune types error:', err)
  }
}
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

/* Fortune types list */
.fortune-types-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.fortune-type-item {
  display: flex;
  align-items: center;
  padding: 12px;
  background: #fff;
  border-radius: 8px;
  gap: 12px;
}

.ft-emoji {
  font-size: 28px;
}

.ft-info {
  flex: 1;
}

.ft-name {
  font-weight: bold;
  font-size: 16px;
}

.ft-title {
  color: #666;
  font-size: 12px;
}

.edit-btn {
  padding: 8px 16px;
  background: #007aff;
  color: #fff;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}

/* Modal */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: #fff;
  border-radius: 12px;
  padding: 20px;
  width: 90%;
  max-width: 500px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
}

.close-btn {
  font-size: 24px;
  cursor: pointer;
}

.modal-body {
  margin-bottom: 15px;
}

.modal-body label {
  display: block;
  margin-bottom: 5px;
  font-weight: bold;
}

.modal-footer {
  display: flex;
  gap: 10px;
}

.test-btn {
  padding: 10px 20px;
  background: #34c759;
  color: #fff;
  border: none;
  border-radius: 6px;
  cursor: pointer;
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