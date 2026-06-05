<template>
  <div class="page-container">
    <div class="page-header">
      <h2>我的</h2>
    </div>
    <div class="profile-section">
      <div class="avatar">🧧</div>
      <div class="username">主人</div>
      <div class="level-badge">Lv.{{ level }}</div>
    </div>
    <div class="menu-list">
      <div class="menu-item">
        <span>时间线</span>
        <span class="arrow">›</span>
      </div>
      <div class="menu-item">
        <span>面容管理</span>
        <span class="arrow">›</span>
      </div>
      <div class="menu-item">
        <span>语音记忆</span>
        <span class="arrow">›</span>
      </div>
      <div class="menu-item">
        <span>收藏日记</span>
        <span class="arrow">›</span>
      </div>
      <div class="menu-item">
        <span>测试财神</span>
        <span class="arrow">›</span>
      </div>
    </div>
    <div class="settings">
      <button class="logout-btn" @click="handleLogout">退出登录</button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { logout } from '../../src/utils/auth'

const router = useRouter()
const level = ref(5)

// Handle logout
const handleLogout = async () => {
  await logout()
  router.replace('/login')
}
</script>

<style scoped>
.page-container {
  min-height: 500px;
  padding: 20px;
}

.page-header h2 {
  text-align: center;
  color: #8B4513;
  font-size: 20px;
  margin-bottom: 20px;
}

.profile-section {
  text-align: center;
  margin-bottom: 30px;
}

.avatar {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 15px;
  font-size: 40px;
}

.username {
  font-size: 18px;
  color: #333;
  font-weight: bold;
  margin-bottom: 8px;
}

.level-badge {
  display: inline-block;
  padding: 4px 12px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #FFF;
  border-radius: 12px;
  font-size: 12px;
}

.menu-list {
  background: #FFF;
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 20px;
}

.menu-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 20px;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
}

.menu-item:last-child {
  border-bottom: none;
}

.menu-item span:first-child {
  font-size: 14px;
  color: #333;
}

.arrow {
  color: #999;
  font-size: 18px;
}

.settings {
  padding: 0 20px;
}

.logout-btn {
  width: 100%;
  padding: 12px;
  background: #f5f5f5;
  border: none;
  border-radius: 8px;
  color: #666;
  font-size: 14px;
  cursor: pointer;
}
</style>