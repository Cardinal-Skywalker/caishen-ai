<template>
  <div class="page-container">
    <div class="logo-area">
      <div class="logo">🔐</div>
      <h2>管理员登录</h2>
    </div>
    <form @submit.prevent="handleLogin" class="login-form">
      <div class="form-group">
        <input
          v-model="username"
          type="text"
          placeholder="管理员账号"
          class="input-field"
          required
        />
      </div>
      <div class="form-group">
        <input
          v-model="password"
          type="password"
          placeholder="密码"
          class="input-field"
          required
        />
      </div>
      <div class="error-message" v-if="error">{{ error }}</div>
      <button type="submit" class="login-btn" :disabled="loading">
        {{ loading ? '登录中...' : '登录' }}
      </button>
    </form>
    <div class="back-link">
      <a href="#" @click.prevent="goBack">返回用户版</a>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

const username = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

const goBack = () => {
  router.push('/')
}

const handleLogin = async () => {
  loading.value = true
  error.value = ''

  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.value, password: password.value })
    })

    const data = await res.json()

    if (!res.ok) {
      error.value = data.error || '登录失败'
      return
    }

    // Store admin token
    localStorage.setItem('admin_token', data.token)
    localStorage.setItem('admin_user', JSON.stringify(data.user))

    // Redirect to admin dashboard
    router.push('/admin')
  } catch (err) {
    error.value = '网络错误，请稍后重试'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.page-container {
  min-height: 100vh;
  padding: 60px 30px 30px;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
}

.logo-area {
  text-align: center;
  margin-bottom: 50px;
}

.logo {
  font-size: 70px;
  margin-bottom: 20px;
}

.logo-area h2 {
  color: #fff;
  font-size: 24px;
}

.login-form {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  padding: 30px;
  backdrop-filter: blur(10px);
}

.form-group {
  margin-bottom: 20px;
}

.input-field {
  width: 100%;
  padding: 14px 16px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  font-size: 16px;
  outline: none;
}

.input-field::placeholder {
  color: rgba(255, 255, 255, 0.5);
}

.input-field:focus {
  border-color: #FFD700;
}

.error-message {
  color: #ff6b6b;
  text-align: center;
  margin-bottom: 15px;
  font-size: 14px;
}

.login-btn {
  width: 100%;
  padding: 14px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border: none;
  border-radius: 10px;
  color: #1a1a2e;
  font-size: 16px;
  font-weight: bold;
  cursor: pointer;
  transition: transform 0.2s;
}

.login-btn:active {
  transform: scale(0.98);
}

.login-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.back-link {
  text-align: center;
  margin-top: 30px;
}

.back-link a {
  color: rgba(255, 255, 255, 0.6);
  text-decoration: none;
  font-size: 14px;
}

.back-link a:hover {
  color: #FFD700;
}
</style>