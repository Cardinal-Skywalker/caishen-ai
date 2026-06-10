<template>
  <div class="login-page">
    <div class="logo-area">
      <span class="logo">🧧</span>
      <h1>财神AI玩偶</h1>
    </div>

    <form @submit.prevent="handleLogin" class="login-form">
      <div class="form-group">
        <input
          v-model="form.username"
          type="text"
          placeholder="用户名"
          class="input-field"
          :class="{ error: errors.username }"
          @input="clearUsernameError"
        />
        <span v-if="errors.username" class="error-msg">{{ errors.username }}</span>
      </div>

      <div class="form-group">
        <input
          v-model="form.password"
          type="password"
          placeholder="密码"
          class="input-field"
          :class="{ error: errors.password }"
          @input="clearPasswordError"
        />
        <span v-if="errors.password" class="error-msg">{{ errors.password }}</span>
      </div>

      <div class="error-message" v-if="error">{{ error }}</div>

      <button type="submit" class="login-btn" :disabled="loading">
        {{ loading ? '登录中...' : '登录' }}
      </button>

      <p class="links">
        <span>还没有账号？</span>
        <span class="link" @click="goRegister">立即注册</span>
      </p>
      <p class="links admin-link">
        <span class="link" @click="goAdminLogin">管理员入口</span>
      </p>
    </form>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

const form = reactive({
  username: '',
  password: ''
})

const errors = reactive({
  username: '',
  password: ''
})

const loading = ref(false)
const error = ref('')

const validate = () => {
  let valid = true

  // Username: required, min 4 chars
  if (!form.username || form.username.trim().length === 0) {
    errors.username = '请输入用户名'
    valid = false
  } else if (form.username.trim().length < 4) {
    errors.username = '用户名至少4个字符'
    valid = false
  }

  // Password: required, min 6 chars
  if (!form.password || form.password.length === 0) {
    errors.password = '请输入密码'
    valid = false
  } else if (form.password.length < 6) {
    errors.password = '密码至少6个字符'
    valid = false
  }

  return valid
}

const clearUsernameError = () => {
  errors.username = ''
}

const clearPasswordError = () => {
  errors.password = ''
}

const handleLogin = async () => {
  error.value = ''

  if (!validate()) {
    return
  }

  loading.value = true

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: form.username.trim(),
        password: form.password
      })
    })

    const data = await res.json()

    if (!res.ok || !data.success) {
      error.value = data.error || '登录失败，请检查用户名和密码'
      return
    }

    // Store token and user
    localStorage.setItem('caigod_token', data.token)
    localStorage.setItem('caigod_user', JSON.stringify(data.user))

    // Check if user has selected a fortune, redirect to fortune-select if not
    try {
      const fortuneRes = await fetch('/api/fortune/status', {
        headers: { 'Authorization': `Bearer ${data.token}` }
      })
      if (fortuneRes.status === 404) {
        // No fortune selected, redirect to fortune selection
        window.location.href = '/fortune-select'
        return
      }
    } catch (e) {
      // If error checking fortune, go to home anyway
    }

    // Redirect to home
    window.location.href = '/'
  } catch (err) {
    error.value = '网络错误，请稍后重试'
  } finally {
    loading.value = false
  }
}

const goRegister = () => {
  router.push('/register')
}

const goAdminLogin = () => {
  router.push('/admin_login')
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  padding: 60px 30px 30px;
  background: linear-gradient(135deg, #FFF8DC 0%, #FFECB3 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.logo-area {
  text-align: center;
  margin-bottom: 50px;
}

.logo {
  font-size: 80px;
  display: block;
  margin-bottom: 20px;
}

.logo-area h1 {
  color: #B8860B;
  font-size: 28px;
  font-weight: bold;
  margin: 0;
}

.login-form {
  width: 100%;
  max-width: 320px;
}

.form-group {
  margin-bottom: 20px;
}

.input-field {
  width: 100%;
  padding: 14px 16px;
  border: 2px solid #E8DCC8;
  border-radius: 12px;
  background: #FFF;
  color: #333;
  font-size: 16px;
  outline: none;
  transition: border-color 0.2s;
  box-sizing: border-box;
}

.input-field::placeholder {
  color: #999;
}

.input-field:focus {
  border-color: #FFD700;
}

.input-field.error {
  border-color: #ff6b6b;
}

.error-msg {
  display: block;
  color: #ff6b6b;
  font-size: 13px;
  margin-top: 6px;
  padding-left: 4px;
}

.error-message {
  color: #ff6b6b;
  text-align: center;
  margin-bottom: 15px;
  font-size: 14px;
  padding: 10px;
  background: rgba(255, 107, 107, 0.1);
  border-radius: 8px;
}

.login-btn {
  width: 100%;
  padding: 14px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border: none;
  border-radius: 12px;
  color: #5D4037;
  font-size: 18px;
  font-weight: bold;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  margin-top: 10px;
}

.login-btn:active {
  transform: scale(0.98);
}

.login-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.links {
  text-align: center;
  margin-top: 25px;
  color: #666;
  font-size: 14px;
}

.link {
  color: #FF8C00;
  cursor: pointer;
  margin-left: 5px;
  font-weight: 500;
}

.link:hover {
  text-decoration: underline;
}

.admin-link {
  margin-top: 10px;
  font-size: 12px;
}
</style>