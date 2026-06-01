<!-- 财神AI玩偶 - 首页 -->
<template>
  <div class="page-container">
    <!-- 财神形象区 -->
    <div class="fortune-avatar">
      <div class="avatar-circle">
        <span class="avatar-emoji">🧧</span>
      </div>
      <div class="fortune-name">{{ fortuneName }}{{ fortuneTitle ? '·' + fortuneTitle : '' }}</div>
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
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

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

onMounted(() => {
  console.log('Home page mounted')
})

const openChat = () => {
  router.push('/chat')
}

const showMore = () => {
  showMoreMenu.value = !showMoreMenu.value
  console.log('Show more menu:', showMoreMenu.value)
}

const handleMenuAction = (action) => {
  console.log('Menu action:', action)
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
}

.avatar-emoji {
  font-size: 60px;
}

.fortune-name {
  font-size: 18px;
  color: #8B4513;
  font-weight: bold;
  margin-top: 10px;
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
</style>