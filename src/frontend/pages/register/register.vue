<template>
  <div class="register-page">
    <div class="header">
      <span class="back" @click="goBack">←</span>
      <h2>注册</h2>
    </div>

    <div class="logo-area">
      <span class="logo">🧧</span>
      <h1>财神AI玩偶</h1>
    </div>

    <form @submit.prevent="handleRegister" class="register-form">
      <div class="form-group">
        <input
          v-model="form.username"
          type="text"
          placeholder="用户名 (4-20位字母数字下划线)"
          class="input-field"
          :class="{ error: errors.username }"
          @input="clearFieldError('username')"
        />
        <span v-if="errors.username" class="error-msg">{{ errors.username }}</span>
      </div>

      <div class="form-group">
        <input
          v-model="form.password"
          type="password"
          placeholder="密码 (6-20位)"
          class="input-field"
          :class="{ error: errors.password }"
          @input="clearFieldError('password')"
        />
        <span v-if="errors.password" class="error-msg">{{ errors.password }}</span>
      </div>

      <div class="form-group">
        <input
          v-model="form.confirmPassword"
          type="password"
          placeholder="确认密码"
          class="input-field"
          :class="{ error: errors.confirmPassword }"
          @input="clearFieldError('confirmPassword')"
        />
        <span v-if="errors.confirmPassword" class="error-msg">{{ errors.confirmPassword }}</span>
      </div>

      <div class="form-group">
        <input
          v-model="form.nickname"
          type="text"
          placeholder="昵称（可选）"
          class="input-field"
          :class="{ error: errors.nickname }"
          @input="clearFieldError('nickname')"
        />
        <span v-if="errors.nickname" class="error-msg">{{ errors.nickname }}</span>
      </div>

      <div class="error-message" v-if="error">{{ error }}</div>

      <button type="submit" class="register-btn" :disabled="loading">
        {{ loading ? '注册中...' : '注册' }}
      </button>

      <p class="links">
        <span>已有账号？</span>
        <span class="link" @click="goLogin">立即登录</span>
      </p>
    </form>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'

const form = reactive({
  username: '',
  password: '',
  confirmPassword: '',
  nickname: ''
})

const errors = reactive({
  username: '',
  password: '',
  confirmPassword: '',
  nickname: ''
})

const loading = ref(false)
const error = ref('')

const validate = () => {
  let valid = true

  // Username: 4-20 chars, letters, numbers, underscore
  const usernameRegex = /^[a-zA-Z0-9_]{4,20}$/
  if (!form.username || form.username.trim().length === 0) {
    errors.username = '请输入用户名'
    valid = false
  } else if (!usernameRegex.test(form.username)) {
    errors.username = '用户名4-20位字母数字下划线'
    valid = false
  }

  // Password: 6-20 chars
  const passwordRegex = /^.{6,20}$/
  if (!form.password || form.password.length === 0) {
    errors.password = '请输入密码'
    valid = false
  } else if (!passwordRegex.test(form.password)) {
    errors.password = '密码6-20位'
    valid = false
  }

  // Confirm password: must match
  if (!form.confirmPassword || form.confirmPassword.length === 0) {
    errors.confirmPassword = '请再次输入密码'
    valid = false
  } else if (form.password !== form.confirmPassword) {
    errors.confirmPassword = '两次密码不一致'
    valid = false
  }

  // Nickname: optional, max 20 chars
  if (form.nickname && form.nickname.length > 20) {
    errors.nickname = '昵称最多20个字符'
    valid = false
  }

  return valid
}

const clearFieldError = (field) => {
  errors[field] = ''
}

const handleRegister = async () => {
  error.value = ''

  if (!validate()) {
    return
  }

  loading.value = true

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: form.username.trim(),
        password: form.password,
        nickname: form.nickname.trim() || undefined
      })
    })

    const data = await res.json()

    if (!res.ok || !data.success) {
      // Handle specific error messages
      if (data.error === 'Username already exists') {
        error.value = '用户名已存在，请更换用户名'
      } else if (data.error) {
        error.value = data.error
      } else {
        error.value = '注册失败'
      }
      return
    }

    // Store token and user
    localStorage.setItem('caigod_token', data.token)
    localStorage.setItem('caigod_user', JSON.stringify(data.user))

    // Registration successful, redirect to fortune selection
    window.location.href = '/fortune-select'
  } catch (err) {
    error.value = '网络错误，请稍后重试'
  } finally {
    loading.value = false
  }
}

const goBack = () => {
  window.history.back()
}

const goLogin = () => {
  window.location.href = '/login'
}
</script>

<style scoped>
.register-page {
  min-height: 100vh;
  padding: 20px 30px 30px;
  background: linear-gradient(135deg, #FFF8DC 0%, #FFECB3 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.header {
  width: 100%;
  display: flex;
  align-items: center;
  padding: 10px 0 30px;
  position: relative;
}

.back {
  font-size: 24px;
  color: #B8860B;
  cursor: pointer;
  padding: 5px 10px;
}

.header h2 {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  color: #B8860B;
  font-size: 20px;
  font-weight: bold;
  margin: 0;
}

.logo-area {
  text-align: center;
  margin-bottom: 30px;
}

.logo {
  font-size: 60px;
  display: block;
  margin-bottom: 10px;
}

.logo-area h1 {
  color: #B8860B;
  font-size: 24px;
  font-weight: bold;
  margin: 0;
}

.register-form {
  width: 100%;
  max-width: 320px;
}

.form-group {
  margin-bottom: 18px;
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

.register-btn {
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

.register-btn:active {
  transform: scale(0.98);
}

.register-btn:disabled {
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
</style>