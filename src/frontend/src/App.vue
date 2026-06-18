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

  // Token valid - do not force redirect, allow current navigation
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

/* 全局隐藏滚动条 - 跨浏览器 (WebKit / Firefox / IE/Edge legacy)
   保留可滚动行为，只隐藏滚动条 UI */
* {
  scrollbar-width: none;          /* Firefox */
  -ms-overflow-style: none;       /* IE 10+ and Edge legacy */
}
*::-webkit-scrollbar {
  width: 0;
  height: 0;
  display: none;                  /* WebKit / Blink (Chrome, Safari, Edge Chromium) */
}

html, body {
  width: 100%;
  height: 100%;
  overflow-x: hidden;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  background: linear-gradient(180deg, #FFF8DC 0%, #FFE4B5 100%);
  /* 移动端：全屏，无外边距 */
  -webkit-tap-highlight-color: transparent;
  -webkit-touch-callout: none;
  touch-action: manipulation;
  overscroll-behavior-y: contain;
}

/* 手机端：全屏铺满 */
.phone {
  width: 100%;
  min-height: 100vh;
  background: #FFF;
  display: flex;
  flex-direction: column;
  position: relative;
}

/* 桌面端：手机壳预览（开发调试用） */
@media (min-width: 600px) {
  body {
    padding: 20px;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .phone {
    max-width: 400px;
    min-height: 0;
    height: 90vh;
    max-height: 800px;
    margin: 0 auto;
    border-radius: 30px;
    overflow: hidden;
    box-shadow: 0 10px 40px rgba(0,0,0,0.2);
  }
}

.header {
  text-align: center;
  padding: calc(env(safe-area-inset-top, 0) + 30px) 20px 20px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  /* 移动端不需要圆角，桌面端有 */
  flex-shrink: 0;
}

@media (min-width: 600px) {
  .header {
    border-radius: 30px 30px 0 0;
    padding-top: 30px;
  }
}

.title {
  font-size: 24px;
  font-weight: bold;
  color: #8B4513;
}

.content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
}

/* Tab Bar */
.tab-bar {
  display: flex;
  border-top: 1px solid #EEE;
  padding: calc(env(safe-area-inset-bottom, 0) + 8px) 0 8px;
  background: #FFF;
  flex-shrink: 0;
}

@media (min-width: 600px) {
  .tab-bar {
    border-radius: 0 0 30px 30px;
    padding: 10px 0;
  }
}

.tab-item {
  flex: 1;
  text-align: center;
  font-size: 12px;
  color: #999;
  cursor: pointer;
  padding: 8px 0;
  /* 移动端点击优化 */
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  transition: transform 0.1s ease;
}

.tab-item:active {
  transform: scale(0.95);
  background: rgba(255, 215, 0, 0.1);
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

/* 全局按钮触摸优化 */
button {
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}

/* 移动端隐藏滚动条但保留滚动 */
/* (滚动条样式已通过全局 * 选择器在文件顶部隐藏，无需在此重复) */
</style>