<template>
  <div class="phone">
    <div class="header" v-if="!isChatPage">
      <div class="title">财神AI玩偶</div>
    </div>

    <div class="content">
      <router-view v-slot="{ Component }">
        <transition name="fade" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </div>

    <!-- Tab Bar - Hide on chat page -->
    <div class="tab-bar" v-if="!isChatPage">
      <div
        class="tab-item"
        :class="{ active: currentRoute === '/' }"
        @click="goTo('/')"
      >
        <span class="tab-icon">🏠</span>
        <span>首页</span>
      </div>
      <div
        class="tab-item"
        :class="{ active: currentRoute === '/diary' }"
        @click="goTo('/diary')"
      >
        <span class="tab-icon">📔</span>
        <span>日记</span>
      </div>
      <div
        class="tab-item"
        :class="{ active: currentRoute === '/growth' }"
        @click="goTo('/growth')"
      >
        <span class="tab-icon">📈</span>
        <span>养成</span>
      </div>
      <div
        class="tab-item"
        :class="{ active: currentRoute === '/my' }"
        @click="goTo('/my')"
      >
        <span class="tab-icon">👤</span>
        <span>我的</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { isLoggedIn, verifyToken } from '../utils/auth'

const router = useRouter()
const route = useRoute()

const currentRoute = computed(() => route.path)
const isChatPage = computed(() => route.path === '/chat')

const goTo = (path) => {
  router.push(path)
}

// Check login status on route change
const checkAuth = async () => {
  // Skip if already on public route (including admin)
  const publicRoutes = ['/login', '/register', '/admin_login', '/admin', '/fortune-select']
  if (publicRoutes.includes(route.path)) {
    return
  }

  // Check if admin token exists
  const adminToken = localStorage.getItem('admin_token')
  if (adminToken) {
    // Admin is logged in, go to admin page
    router.replace('/admin')
    return
  }

  // Check if not logged in
  if (!isLoggedIn()) {
    router.replace('/login')
    return
  }

  // Verify token with backend
  const result = await verifyToken()
  if (!result.success) {
    router.replace('/login')
    return
  }

  // Token valid, redirect to home
  router.replace('/')
}

// Use watch to check auth on route changes
watch(
  () => route.path,
  (newPath) => {
    checkAuth()
  }
)

// Note: Don't call checkAuth in onMounted - it runs before router is ready
// The router guard will handle initial auth check
</script>

<style>
* { margin: 0; padding: 0; box-sizing: border-box; }

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: linear-gradient(180deg, #FFF8DC 0%, #FFE4B5 100%);
  min-height: 100vh;
  padding: 20px;
}

.phone {
  max-width: 400px;
  margin: 0 auto;
  background: #FFF;
  border-radius: 30px;
  overflow: hidden;
  box-shadow: 0 10px 40px rgba(0,0,0,0.2);
}

.header {
  text-align: center;
  padding: 30px 20px 20px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border-radius: 30px 30px 0 0;
}

.title {
  font-size: 24px;
  font-weight: bold;
  color: #8B4513;
}

.content {
  min-height: 500px;
}

/* Tab Bar */
.tab-bar {
  display: flex;
  border-top: 1px solid #EEE;
  padding: 10px 0;
  background: #FFF;
  border-radius: 0 0 30px 30px;
}

.tab-item {
  flex: 1;
  text-align: center;
  font-size: 12px;
  color: #999;
  cursor: pointer;
  padding: 8px 0;
}

.tab-item.active {
  color: #FFD700;
}

.tab-icon {
  font-size: 20px;
  display: block;
  margin-bottom: 2px;
}

/* Page transition */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>