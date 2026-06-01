<!-- 财神AI玩偶 - 首页 -->
<template>
  <div class="page-container">
    <!-- 连接状态 Badge -->
    <div class="connection-badge" :class="{ online: isConnected, offline: !isConnected }">
      <span class="connection-dot"></span>
      <span class="connection-text">{{ isConnected ? '在线' : '离线' }}</span>
    </div>

    <!-- 财神形象区 - 带点击分区 -->
    <div class="fortune-avatar" @click="handleAvatarTap">
      <div class="avatar-wrapper" :class="avatarAnimation">
        <div class="avatar-circle">
          <!-- 点击分区覆盖层 -->
          <div class="tap-zones">
            <div class="zone zone-head" @click.stop="tapZone('head')" @longpress.stop="longPressZone('head')">
              <span class="zone-label">头</span>
            </div>
            <div class="zone zone-face" @click.stop="tapZone('face')" @longpress.stop="longPressZone('face')">
              <span class="zone-label">脸</span>
            </div>
            <div class="zone zone-belly" @click.stop="tapZone('belly')">
              <span class="zone-label">肚子</span>
            </div>
            <div class="zone zone-hands" @click.stop="tapZone('hands')">
              <span class="zone-label">手</span>
            </div>
            <div class="zone zone-feet" @click.stop="tapZone('feet')">
              <span class="zone-label">脚</span>
            </div>
          </div>
          <span class="avatar-emoji">🧧</span>
        </div>
      </div>
      <div class="fortune-name">{{ fortuneName }}{{ fortuneTitle ? '·' + fortuneTitle : '' }}</div>

      <!-- 触摸反馈 -->
      <div v-if="touchFeedback.show" class="touch-feedback-inline">
        <span>{{ touchFeedback.emoji }}</span>
        <span class="feedback-text">{{ touchFeedback.text }}</span>
      </div>
    </div>

    <!-- 状态面板 -->
    <div class="status-panel">
      <div class="panel-title">今日状态</div>

      <div class="status-item">
        <span class="status-label">心情</span>
        <div class="progress-bar">
          <div class="progress-fill" :style="{ width: mood + '%' }"></div>
        </div>
        <span class="status-value">{{ mood }}%</span>
      </div>

      <div class="status-item">
        <span class="status-label">精力</span>
        <div class="progress-bar">
          <div class="progress-fill energy" :style="{ width: energy + '%' }"></div>
        </div>
        <span class="status-value">{{ energy }}</span>
      </div>

      <div class="status-item">
        <span class="status-label">亲密度</span>
        <div class="progress-bar">
          <div class="progress-fill intimacy" :style="{ width: Math.min(intimacy, 100) + '%' }"></div>
        </div>
        <span class="status-value">{{ intimacy }}</span>
      </div>
    </div>

    <!-- 快捷操作 -->
    <div class="quick-actions">
      <button class="action-btn primary" @click="openChat">对话</button>
      <button class="action-btn" @click="showMore">更多</button>
    </div>

    <!-- 按住说话按钮 -->
    <div class="voice-button-area">
      <button
        class="voice-btn"
        @touchstart.prevent="startRecording"
        @touchend.prevent="stopRecording"
        @mousedown.prevent="startRecording"
        @mouseup.prevent="stopRecording"
        @mouseleave.prevent="stopRecording"
      >
        <span class="voice-icon">🎤</span>
        <span class="voice-text">按住说话</span>
      </button>
    </div>

    <div class="quick-phrases">
      <button class="phrase-btn" @click="sendPhrase('早安')">早安</button>
      <button class="phrase-btn" @click="sendPhrase('辛苦了')">辛苦了</button>
      <button class="phrase-btn" @click="sendPhrase('今天财运如何？')">财运如何？</button>
      <button class="phrase-btn" @click="sendPhrase('我好想你')">我好想你</button>
    </div>

    <!-- 更多菜单弹窗 -->
    <div v-if="showMoreMenu" class="more-menu-overlay" @click="showMoreMenu = false">
      <div class="more-menu" @click.stop>
        <button class="menu-item" @click="handleMenuAction('feed')">🍚 喂食</button>
        <button class="menu-item" @click="handleMenuAction('sleep')">😴 睡觉</button>
        <button class="menu-item" @click="handleMenuAction('gift')">🎁 送礼</button>
        <button class="menu-item" @click="handleMenuAction('diary')">📔 查看日记</button>
      </div>
    </div>

    <!-- 金币显示 -->
    <div class="coin-display">
      <span class="coin-icon">💰</span>
      <span class="coin-amount">{{ coins }}</span>
    </div>

    <!-- 今日运势 -->
    <div class="luck-display">
      <span class="luck-label">今日运势</span>
      <span class="luck-value" :style="{ color: todaysLuckColor }">{{ todaysLuck }}</span>
    </div>

    <!-- 离线遮罩 -->
    <div v-if="!isConnected" class="offline-overlay">
      <div class="offline-content">
        <span class="offline-icon">📡</span>
        <span class="offline-text">财神已断开连接</span>
        <span class="offline-hint">请检查设备网络</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

// 硬件连接状态
const isConnected = ref(true)
const hardwareStatus = ref({
  deviceId: '',
  firmware: '',
  battery: 100,
  signalStrength: 100
})

// 心跳轮询定时器
let heartbeatTimer = null
const HEARTBEAT_INTERVAL = 30000 // 30秒轮询一次

// 基本状态
const fortuneName = ref('赵公明')
const fortuneTitle = ref('正财神')
const mood = ref(75)
const energy = ref(85)
const intimacy = ref(320)
const coins = ref(150)
const todaysLuck = ref('大吉')
const todaysLuckColor = ref('#FFD700')
const showMoreMenu = ref(false)
const isRecording = ref(false)

// Avatar动画状态
const avatarAnimation = ref('')

// 触摸反馈
const touchFeedback = ref({
  show: false,
  emoji: '',
  text: ''
})

// 长按定时器
let longPressTimer = null
let feedbackTimer = null

// 不同亲密度级别的反应差异
const currentLevel = computed(() => {
  if (intimacy.value < 100) return 'stranger'
  if (intimacy.value < 300) return 'acquaintance'
  if (intimacy.value < 600) return 'friend'
  if (intimacy.value < 1000) return 'confidant'
  return 'partner'
})

// 各区域的反应配置
const zoneReactions = {
  head: {
    tap: { emoji: '😊', text: '开心~被人摸头了', moodChange: 5 },
    longPress: { emoji: '😄', text: '太好玩了~', moodChange: 10 },
    shy: { emoji: '😳', text: '人家好害羞~', moodChange: 5 }
  },
  face: {
    tap: { emoji: '😊', text: '脸红了~', moodChange: 8 },
    longPress: { emoji: '🤭', text: '不要捏我脸~', moodChange: 5 },
    blush: { emoji: '😊', text: '脸红心跳~', moodChange: 8 }
  },
  belly: {
    tap: { emoji: '😂', text: '哈哈好痒~', moodChange: 5 },
    laugh: { emoji: '🤣', text: '笑到肚子疼', moodChange: 5 }
  },
  hands: {
    tap: { emoji: '💪', text: '看我的力量！', moodChange: 3 },
    showOff: { emoji: '😎', text: '厉害吧~', moodChange: 3 }
  },
  feet: {
    tap: { emoji: '🦘', text: '跳一个~', moodChange: 5 },
    jump: { emoji: '🐰', text: '蹦蹦跳跳~', moodChange: 5 }
  }
}

// 处理Avatar点击（空白区域）
const handleAvatarTap = (e) => {
  // 如果点击的是分区，不处理
  if (e.target.closest('.tap-zones')) return
  console.log('Avatar tapped')
}

// 点击分区处理
const tapZone = (zone) => {
  console.log('Tap zone:', zone)

  const reaction = zoneReactions[zone]
  if (!reaction) return

  // 根据亲和度调整反应
  let text = reaction.tap.text
  let moodDelta = reaction.tap.moodChange

  // 低亲和度时反应更拘谨
  if (currentLevel.value === 'stranger') {
    text = '...' + text.substring(3)
    moodDelta = Math.floor(moodDelta * 0.5)
  }

  // 显示反馈
  showTouchFeedback(reaction.tap.emoji, text)

  // 更新心情值
  updateMood(moodDelta)
}

// 长按分区处理
const longPressZone = (zone) => {
  console.log('Long press zone:', zone)

  const reaction = zoneReactions[zone]
  if (!reaction?.longPress) return

  let text = reaction.longPress.text
  let moodDelta = reaction.longPress.moodChange

  if (currentLevel.value === 'stranger') {
    text = '...' + text.substring(3)
    moodDelta = Math.floor(moodDelta * 0.5)
  }

  showTouchFeedback(reaction.longPress.emoji, text)
  updateMood(moodDelta)
}

// 显示触摸反馈
const showTouchFeedback = (emoji, text) => {
  console.log('[FEEDBACK] Showing:', emoji, text)

  // 清除之前的定时器
  if (feedbackTimer) clearTimeout(feedbackTimer)

  touchFeedback.value = {
    show: true,
    emoji,
    text
  }

  // 设置反馈动画
  avatarAnimation.value = 'bounce'

  // 显示更长时间以便查看 (延长到5秒)
  feedbackTimer = setTimeout(() => {
    touchFeedback.value.show = false
    avatarAnimation.value = ''
  }, 5000)
}

// 更新心情值
const updateMood = (delta) => {
  mood.value = Math.max(0, Math.min(100, mood.value + delta))
}

onMounted(async () => {
  console.log('Home page mounted')

  // 初始化获取硬件状态
  await fetchHardwareStatus()

  // 获取动作状态
  await loadActionStatus()

  // 启动心跳轮询
  startHeartbeatPolling()
})

// 获取硬件状态
const fetchHardwareStatus = async () => {
  try {
    const res = await fetch('/api/hardware/status')
    const data = await res.json()

    isConnected.value = data.connected
    hardwareStatus.value = {
      deviceId: data.deviceId || '',
      firmware: data.firmware || '',
      battery: data.battery || 100,
      signalStrength: data.signalStrength || 100
    }

    console.log('[Hardware] Status:', data)
  } catch (err) {
    console.error('[Hardware] Fetch error:', err)
    isConnected.value = false
  }
}

// 启动心跳轮询
const startHeartbeatPolling = () => {
  if (heartbeatTimer) clearInterval(heartbeatTimer)

  heartbeatTimer = setInterval(() => {
    fetchHardwareStatus()
  }, HEARTBEAT_INTERVAL)
}

// 停止心跳轮询
const stopHeartbeatPolling = () => {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
  }
}

const API_BASE = '/api'

// 动作相关状态
const actionStatus = ref({
  feed_count: 0,
  max_free_feeds: 3,
  last_feed_available: true,
  remaining_feed_cooldown_hours: 0,
  sleep_active: false,
  remaining_sleep_hours: 0
})

// 加载动作状态
const loadActionStatus = async () => {
  try {
    const res = await fetch(`${API_BASE}/actions/status?user_id=1`)
    const data = await res.json()
    actionStatus.value = data
  } catch (err) {
    console.error('Load action status error:', err)
  }
}

// 喂食
const feed = async () => {
  try {
    const res = await fetch(`${API_BASE}/actions/feed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: 1 })
    })
    const data = await res.json()

    if (data.success) {
      // 更新本地状态
      energy.value = Math.min(100, energy.value + data.energy_gained)
      mood.value = Math.min(100, mood.value + data.mood_gained)

      // 显示反馈
      showTouchFeedback('😊', data.message)

      // 刷新动作状态
      await loadActionStatus()
    } else if (data.cooldown) {
      showTouchFeedback('⏰', data.error)
    } else {
      showTouchFeedback('😢', data.error || '喂食失败')
    }
  } catch (err) {
    console.error('Feed error:', err)
    showTouchFeedback('😢', '喂食出错啦')
  }
}

// 睡觉
const sleep = async () => {
  try {
    const res = await fetch(`${API_BASE}/actions/sleep`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: 1 })
    })
    const data = await res.json()

    if (data.success) {
      // 进入睡眠模式
      actionStatus.value.sleep_active = true

      // 显示反馈
      showTouchFeedback('😴', data.message)

      // 刷新动作状态
      await loadActionStatus()
    } else if (data.sleep_active) {
      showTouchFeedback('💤', data.error)
    } else if (data.cooldown) {
      showTouchFeedback('⏰', data.error)
    } else {
      showTouchFeedback('😢', data.error || '睡觉失败')
    }
  } catch (err) {
    console.error('Sleep error:', err)
    showTouchFeedback('😢', '睡觉出错啦')
  }
}

// 送礼 - 跳转到商店
const gift = () => {
  router.push('/shop')
  showMoreMenu.value = false
}

const openChat = () => {
  router.push('/chat')
}

const showMore = () => {
  showMoreMenu.value = !showMoreMenu.value
  console.log('Show more menu:', showMoreMenu.value)
}

const handleMenuAction = async (action) => {
  console.log('Menu action:', action)

  switch (action) {
    case 'feed':
      await feed()
      break
    case 'sleep':
      await sleep()
      break
    case 'gift':
      gift()
      break
    case 'diary':
      router.push('/diary')
      break
  }

  showMoreMenu.value = false
}

const sendPhrase = (text) => {
  console.log('Sending phrase:', text)
}

const startRecording = () => {
  isRecording.value = true
  console.log('Start recording')
}

const stopRecording = () => {
  isRecording.value = false
  console.log('Stop recording')
}
</script>

<style scoped>
.page-container {
  min-height: 500px;
  padding: 20px;
}

.fortune-avatar {
  text-align: center;
  padding: 30px 0;
  position: relative;
}

.avatar-wrapper {
  display: inline-block;
  transition: transform 0.2s ease;
}

.avatar-wrapper.bounce {
  animation: bounce 0.5s ease infinite;
}

@keyframes bounce {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-10px) scale(1.05); }
}

.avatar-wrapper.shake {
  animation: shake 0.5s ease;
}

@keyframes shake {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(-5deg); }
  75% { transform: rotate(5deg); }
}

.avatar-wrapper.shrink {
  animation: shrink 0.3s ease;
}

@keyframes shrink {
  0% { transform: scale(1); }
  50% { transform: scale(0.9); }
  100% { transform: scale(1); }
}

.avatar-circle {
  width: 120px;
  height: 120px;
  border-radius: 50%;
  background: linear-gradient(135deg, #FFD700 0%, #FFA500 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;
  box-shadow: 0 4px 12px rgba(255, 165, 0, 0.4);
  position: relative;
}

.avatar-emoji {
  font-size: 60px;
}

/* 点击分区覆盖层 */
.tap-zones {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  grid-template-rows: 1fr 1fr 1fr;
}

.zone {
  border: 1px dashed transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s ease;
  position: relative;
}

.zone:hover, .zone:active {
  border-color: rgba(255, 255, 255, 0.5);
  background: rgba(255, 255, 255, 0.2);
}

.zone-label {
  font-size: 10px;
  color: white;
  opacity: 0;
  transition: opacity 0.2s ease;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
}

.zone:hover .zone-label,
.zone:active .zone-label {
  opacity: 1;
}

/* 分区位置 */
.zone-head {
  grid-column: 2;
  grid-row: 1;
}

.zone-face {
  grid-column: 2;
  grid-row: 2;
}

.zone-belly {
  grid-column: 2;
  grid-row: 3;
}

.zone-hands {
  grid-column: 1 / 3;
  grid-row: 3;
  min-width: 80px;
}

.zone-feet {
  grid-column: 3;
  grid-row: 3;
}

.fortune-name {
  font-size: 18px;
  color: #8B4513;
  font-weight: bold;
  margin-top: 10px;
}

/* 触摸反馈 - 内联显示在名字下方 */
.touch-feedback-inline {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 8px;
  padding: 8px 16px;
  background: rgba(255, 215, 0, 0.3);
  border-radius: 20px;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  0% { opacity: 0; transform: translateY(-5px); }
  100% { opacity: 1; transform: translateY(0); }
}

.touch-feedback-inline span:first-child {
  font-size: 20px;
}

.feedback-text {
  font-size: 14px;
  color: #8B4513;
  font-weight: bold;
}

.status-panel {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  padding: 15px;
  margin: 20px 0;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.panel-title {
  font-size: 14px;
  color: #8B4513;
  font-weight: bold;
  margin-bottom: 15px;
}

.status-item {
  display: flex;
  align-items: center;
  margin: 12px 0;
}

.status-label {
  width: 60px;
  font-size: 14px;
  color: #666;
}

.progress-bar {
  flex: 1;
  height: 10px;
  background: #EEE;
  border-radius: 5px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #FFD700, #FFA500);
  border-radius: 5px;
  transition: width 0.3s ease;
}

.progress-fill.energy {
  background: linear-gradient(90deg, #87CEEB, #4682B4);
}

.progress-fill.intimacy {
  background: linear-gradient(90deg, #FF69B4, #FF1493);
}

.status-value {
  width: 40px;
  text-align: right;
  font-size: 14px;
  color: #333;
}

.quick-actions {
  display: flex;
  gap: 10px;
  margin: 20px 0;
}

.action-btn {
  flex: 1;
  height: 40px;
  border-radius: 20px;
  background: #FFF;
  border: 1px solid #FFD700;
  color: #8B4513;
  font-size: 14px;
  cursor: pointer;
}

.action-btn.primary {
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #FFF;
  border: none;
}

.voice-button-area {
  display: flex;
  justify-content: center;
  margin: 15px 0;
}

.voice-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 30px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border-radius: 30px;
  border: none;
  color: #FFF;
  font-size: 14px;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(255, 165, 0, 0.4);
  transition: transform 0.1s ease, box-shadow 0.1s ease;
}

.voice-btn:active {
  transform: scale(0.95);
  box-shadow: 0 2px 6px rgba(255, 165, 0, 0.3);
}

.voice-icon {
  font-size: 18px;
}

.quick-phrases {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  margin: 15px 0;
}

.phrase-btn {
  padding: 8px 15px;
  background: rgba(255, 215, 0, 0.2);
  border-radius: 15px;
  font-size: 12px;
  color: #8B4513;
  border: none;
  cursor: pointer;
}

/* 更多菜单弹窗 */
.more-menu-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.more-menu {
  background: #FFF;
  border-radius: 16px;
  padding: 20px;
  width: 80%;
  max-width: 300px;
}

.menu-item {
  display: block;
  width: 100%;
  padding: 15px;
  background: none;
  border: none;
  font-size: 16px;
  color: #333;
  text-align: left;
  cursor: pointer;
  border-bottom: 1px solid #EEE;
}

.menu-item:last-child {
  border-bottom: none;
}

.coin-display {
  text-align: center;
  margin-top: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
}

.coin-icon {
  font-size: 20px;
}

.coin-amount {
  font-size: 20px;
  font-weight: bold;
  color: #8B4513;
}

.luck-display {
  text-align: center;
  margin-top: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(255, 215, 0, 0.1);
  padding: 10px 20px;
  border-radius: 8px;
}

.luck-label {
  font-size: 12px;
  color: #8B4513;
}

.luck-value {
  font-size: 18px;
  font-weight: bold;
}

/* 连接状态 Badge */
.connection-badge {
  position: fixed;
  top: 20px;
  right: 20px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 15px;
  font-size: 12px;
  z-index: 100;
}

.connection-badge.online {
  background: rgba(76, 175, 80, 0.9);
  color: white;
}

.connection-badge.offline {
  background: rgba(158, 158, 158, 0.9);
  color: white;
}

.connection-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #FFF;
}

.connection-badge.offline .connection-dot {
  background: #CCC;
}

/* 离线遮罩 */
.offline-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.offline-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 15px;
  padding: 40px;
  background: rgba(30, 30, 30, 0.95);
  border-radius: 20px;
  color: white;
}

.offline-icon {
  font-size: 50px;
  opacity: 0.8;
}

.offline-text {
  font-size: 20px;
  font-weight: bold;
}

.offline-hint {
  font-size: 14px;
  color: #AAA;
}
</style>