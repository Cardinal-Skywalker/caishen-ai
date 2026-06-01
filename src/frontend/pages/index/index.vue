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

    <div class="quick-phrases">
      <button class="phrase-btn" @click="sendPhrase('早安')">早安</button>
      <button class="phrase-btn" @click="sendPhrase('辛苦了')">辛苦了</button>
      <button class="phrase-btn" @click="sendPhrase('今天财运如何？')">财运如何？</button>
      <button class="phrase-btn" @click="sendPhrase('我好想你')">我好想你</button>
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

const fortuneName = ref('赵公明')
const fortuneTitle = ref('正财神')
const mood = ref(75)
const energy = ref(85)
const intimacy = ref(320)
const coins = ref(150)
const todaysLuck = ref('大吉')
const todaysLuckColor = ref('#FFD700')

onMounted(() => {
  console.log('Home page mounted')
})

const openChat = () => {
  console.log('Open chat')
}

const showMore = () => {
  console.log('Show more menu')
}

const sendPhrase = (text) => {
  console.log('Sending phrase:', text)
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