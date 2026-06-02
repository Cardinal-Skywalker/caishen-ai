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
        <a href="/pages/settings/settings.html" class="action-btn">用户设置</a>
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

const loadStats = async () => {
  try {
    const token = localStorage.getItem('admin_token')
    if (!token) {
      window.location.href = '/pages/admin_login/admin-login.html'
      return
    }

    const res = await fetch('http://localhost:3000/api/admin/stats', {
      headers: { Authorization: `Bearer ${token}` }
    })

    if (!res.ok) {
      window.location.href = '/pages/admin_login/admin-login.html'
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
    const res = await fetch('http://localhost:3000/api/admin/prompt-template', {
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
  window.location.href = '/pages/admin_login/admin-login.html'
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
</style>