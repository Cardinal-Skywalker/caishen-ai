<template>
  <div class="page-container">
    <div class="page-header">
      <a href="#" @click.prevent="goBack" class="back-btn">←</a>
      <h2>API设置</h2>
    </div>
    <div class="section">
      <h3>我的API配置</h3>
      <p class="hint">仅可管理自己的API设置，管理员可管理提示词模板</p>
      <div class="form-group">
        <label>提供商</label>
        <select v-model="settings.provider" class="input-field">
          <option value="custom">自定义API</option>
          <option value="openai">OpenAI</option>
          <option value="anthropic">Anthropic</option>
        </select>
      </div>
      <div class="form-group">
        <label>API端点</label>
        <input
          v-model="settings.apiEndpoint"
          type="text"
          placeholder="https://api.example.com/v1/chat"
          class="input-field"
        />
      </div>
      <div class="form-group">
        <label>API密钥</label>
        <input
          v-model="settings.apiKey"
          type="password"
          placeholder="sk-..."
          class="input-field"
        />
      </div>
      <div class="form-group">
        <label>模型</label>
        <input
          v-model="settings.model"
          type="text"
          placeholder="gpt-3.5-turbo"
          class="input-field"
        />
      </div>
      <div class="form-group">
        <label>Temperature</label>
        <input
          v-model="settings.temperature"
          type="number"
          step="0.1"
          min="0"
          max="2"
          class="input-field"
        />
      </div>
      <div class="form-group">
        <label>Max Tokens</label>
        <input
          v-model="settings.maxTokens"
          type="number"
          class="input-field"
        />
      </div>
      <div class="form-group checkbox-group">
        <label>
          <input v-model="settings.isActive" type="checkbox" />
          <span>启用自定义API</span>
        </label>
      </div>
    </div>
    <div class="button-group">
      <button class="save-btn" @click="saveSettings" :disabled="saving">
        {{ saving ? '保存中...' : '保存设置' }}
      </button>
      <button class="test-btn" @click="testApi" :disabled="testing">
        {{ testing ? '测试中...' : '测试连接' }}
      </button>
      <button class="reset-btn" @click="resetSettings" :disabled="saving">恢复默认</button>
    </div>
    <div class="success-message" v-if="saveSuccess">保存成功!</div>
    <div class="error-message" v-if="error">{{ error }}</div>
    <div class="test-result" v-if="testResult" :class="{ success: testPassed, failed: !testPassed }">
      {{ testResult }}
    </div>
    <div class="info-box">
      <p>提示：您只能管理自己的API设置。提示词模板需要管理员在管理后台修改。</p>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'

const settings = ref({
  provider: 'custom',
  apiEndpoint: '',
  apiKey: '',
  model: 'gpt-3.5-turbo',
  temperature: 0.7,
  maxTokens: 500,
  isActive: false
})
const saving = ref(false)
const saveSuccess = ref(false)
const error = ref('')
const testing = ref(false)
const testResult = ref('')
const testPassed = ref(false)

const goBack = () => {
  window.history.back()
}

// BUG FIX: get auth token from localStorage, build headers with Authorization.
// Previously, fetch() was called without the auth header, so the backend fell back
// to a shared "test user" (id=1), which caused settings to be saved to the wrong
// account and the chat to never see them.
const getAuthHeaders = () => {
  const token = localStorage.getItem('caigod_token')
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = 'Bearer ' + token
  return headers
}

const loadSettings = async () => {
  try {
    const res = await fetch('/api/llm', { headers: getAuthHeaders() })
    const data = await res.json()

    if (data.hasCustomConfig) {
      settings.value = {
        provider: data.provider,
        apiEndpoint: data.apiEndpoint || '',
        apiKey: '',
        model: data.model || 'gpt-3.5-turbo',
        temperature: data.temperature,
        maxTokens: data.maxTokens,
        isActive: data.isActive
      }
    }
  } catch (err) {
    console.error('Load settings error:', err)
  }
}

const saveSettings = async () => {
  saving.value = true
  saveSuccess.value = false
  error.value = ''

  try {
    const res = await fetch('/api/llm', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        provider: settings.value.provider,
        apiEndpoint: settings.value.apiEndpoint,
        apiKey: settings.value.apiKey,
        model: settings.value.model,
        temperature: settings.value.temperature,
        maxTokens: settings.value.maxTokens,
        isActive: settings.value.isActive
      })
    })

    const data = await res.json()

    if (!res.ok) {
      error.value = data.error || '保存失败'
      return
    }

    saveSuccess.value = true
    setTimeout(() => { saveSuccess.value = false }, 3000)
  } catch (err) {
    error.value = '网络错误'
  } finally {
    saving.value = false
  }
}

const resetSettings = async () => {
  saving.value = true
  saveSuccess.value = false
  error.value = ''

  try {
    const res = await fetch('/api/llm', {
      method: 'DELETE',
      headers: getAuthHeaders()
    })

    if (res.ok) {
      settings.value = {
        provider: 'custom',
        apiEndpoint: '',
        apiKey: '',
        model: 'gpt-3.5-turbo',
        temperature: 0.7,
        maxTokens: 500,
        isActive: false
      }
      saveSuccess.value = true
      setTimeout(() => { saveSuccess.value = false }, 3000)
    }
  } catch (err) {
    error.value = '网络错误'
  } finally {
    saving.value = false
  }
}

const testApi = async () => {
  testing.value = true
  testResult.value = ''
  testPassed.value = false
  error.value = ''

  try {
    const res = await fetch('/api/llm/test', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        provider: settings.value.provider,
        apiEndpoint: settings.value.apiEndpoint,
        apiKey: settings.value.apiKey,
        model: settings.value.model,
        temperature: settings.value.temperature,
        maxTokens: settings.value.maxTokens
      })
    })

    const data = await res.json()

    if (data.success) {
      testPassed.value = true
      testResult.value = '✅ API连接验证通过！AI回复：' + (data.reply?.substring(0, 100) || '')
    } else {
      testPassed.value = false
      testResult.value = '❌ 连接失败: ' + (data.error || '未知错误')
    }
  } catch (err) {
    testPassed.value = false
    testResult.value = '❌ 网络错误: ' + err.message
  } finally {
    testing.value = false
  }
}

onMounted(() => {
  loadSettings()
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
  align-items: center;
  margin-bottom: 20px;
}

.back-btn {
  font-size: 24px;
  color: #333;
  text-decoration: none;
  margin-right: 15px;
}

.page-header h2 {
  font-size: 20px;
  color: #333;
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
  margin-bottom: 10px;
}

.hint {
  font-size: 12px;
  color: #999;
  margin-bottom: 20px;
}

.form-group {
  margin-bottom: 15px;
}

.form-group label {
  display: block;
  font-size: 14px;
  color: #666;
  margin-bottom: 8px;
}

.input-field {
  width: 100%;
  padding: 12px;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 14px;
  box-sizing: border-box;
}

.checkbox-group label {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}

.checkbox-group span {
  font-size: 14px;
  color: #333;
}

.button-group {
  display: flex;
  gap: 15px;
  margin-bottom: 15px;
}

.save-btn {
  flex: 1;
  padding: 14px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border: none;
  border-radius: 10px;
  color: #fff;
  font-size: 16px;
  cursor: pointer;
}

.save-btn:disabled {
  opacity: 0.6;
}

.reset-btn {
  padding: 14px 20px;
  background: #f0f0f0;
  border: none;
  border-radius: 10px;
  color: #666;
  font-size: 16px;
  cursor: pointer;
}

.test-btn {
  padding: 14px 20px;
  background: #1890ff;
  border: none;
  border-radius: 10px;
  color: #fff;
  font-size: 16px;
  cursor: pointer;
}

.test-btn:disabled {
  opacity: 0.6;
}

.test-result {
  padding: 15px;
  border-radius: 8px;
  margin: 15px 0;
  text-align: center;
}

.test-result.success {
  background: #f6ffed;
  border: 1px solid #b7eb8f;
  color: #52c41a;
}

.test-result.failed {
  background: #fff2f0;
  border: 1px solid #ffccc7;
  color: #ff6b6b;
}

.success-message {
  color: #52c41a;
  text-align: center;
  margin-bottom: 15px;
}

.error-message {
  color: #ff6b6b;
  text-align: center;
  margin-bottom: 15px;
}

.info-box {
  background: #e6f7ff;
  border-radius: 8px;
  padding: 15px;
}

.info-box p {
  font-size: 13px;
  color: #1890ff;
  margin: 0;
}
</style>