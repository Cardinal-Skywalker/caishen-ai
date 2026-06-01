<!-- 财神AI玩偶 - 聊天页面 -->
<template>
  <div class="chat-page">
    <!-- 顶部导航栏 -->
    <div class="chat-header">
      <div class="header-left" @click="goBack">
        <span class="back-icon">←</span>
      </div>
      <div class="header-center">
        <span class="fortune-name">{{ fortuneName }}</span>
        <span class="fortune-level">Lv.{{ fortuneLevel }}</span>
      </div>
      <div class="header-right" @click="openSettings">
        <span class="settings-icon">⚙️</span>
      </div>
    </div>

    <!-- 消息区域 -->
    <div class="messages-area" ref="messagesArea">
      <div class="messages-list">
        <!-- 财神消息 (左侧) -->
        <div v-for="(msg, index) in fortuneMessages" :key="'f-' + index" class="message-item fortune-message">
          <div class="avatar-wrapper">
            <div class="fortune-avatar-small">🧧</div>
          </div>
          <div class="message-bubble fortune-bubble">
            {{ msg.text }}
          </div>
        </div>

        <!-- 用户消息 (右侧蓝色气泡) -->
        <div v-for="(msg, index) in userMessages" :key="'u-' + index" class="message-item user-message">
          <div class="message-bubble user-bubble">
            {{ msg.text }}
          </div>
          <div class="avatar-wrapper">
            <div class="user-avatar-small">👤</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 输入区域 -->
    <div class="input-area">
      <!-- 快捷菜单 -->
      <div v-if="showQuickMenu" class="quick-menu">
        <button class="quick-btn" @click="sendQuickPhrase('今天还好吗？')">今天还好吗？</button>
        <button class="quick-btn" @click="sendQuickPhrase('要休息一下吗？')">要休息一下吗？</button>
        <button class="quick-btn" @click="sendQuickPhrase('谢谢你')">谢谢你</button>
        <button class="quick-btn" @click="sendQuickPhrase('晚安')">晚安</button>
      </div>

      <div class="input-row">
        <!-- 语音/文字切换 -->
        <button class="toggle-btn" @click="toggleInputMode">
          <span v-if="inputMode === 'text'">🎤</span>
          <span v-else>⌨️</span>
        </button>

        <!-- 文字输入框 -->
        <div v-if="inputMode === 'text'" class="text-input-wrapper">
          <input
            v-model="inputText"
            class="text-input"
            placeholder="发送消息..."
            @keyup.enter="sendMessage"
          />
          <button class="send-btn" @click="sendMessage" :disabled="!inputText.trim()">
            发送
          </button>
        </div>

        <!-- 按住说话按钮 -->
        <div v-else class="voice-input-wrapper">
          <button
            class="voice-input-btn"
            @touchstart.prevent="startRecording"
            @touchend.prevent="stopRecording"
            @mousedown.prevent="startRecording"
            @mouseup.prevent="stopRecording"
            @mouseleave.prevent="stopRecording"
            :class="{ recording: isRecording }"
          >
            <span v-if="!isRecording">按住说话</span>
            <span v-else>松开发送</span>
          </button>
        </div>

        <!-- 快捷菜单按钮 -->
        <button class="quick-menu-btn" @click="toggleQuickMenu">
          <span>+</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue'
import api from '../../src/api.js'

// 财神信息
const fortuneName = ref('赵公明')
const fortuneLevel = ref(5)

// 消息列表
const fortuneMessages = ref([])
const userMessages = ref([])

// 加载历史消息
const loadHistory = async () => {
  try {
    const data = await api.getHistory()
    if (data.messages && data.messages.length > 0) {
      data.messages.forEach(msg => {
        if (msg.sender_type === 'fortune') {
          fortuneMessages.value.push({ text: msg.content })
        } else if (msg.sender_type === 'user') {
          userMessages.value.push({ text: msg.content })
        }
      })
    }
  } catch (err) {
    // Fallback to default messages on error
    fortuneMessages.value = [
      { text: '你好！我是财神赵公明，今天需要我帮你招财吗？' },
      { text: '根据今天的运势，你可能会有意外的收获哦！' }
    ]
    userMessages.value = [
      { text: '早上好呀！' },
      { text: '太好了，我要走财运了！' }
    ]
  }
}

// 输入相关
const inputMode = ref('text') // 'text' or 'voice'
const inputText = ref('')
const isRecording = ref(false)
const showQuickMenu = ref(false)

// DOM 引用
const messagesArea = ref(null)

// 跳转到首页
const goBack = () => {
  console.log('Go back')
}

// 打开设置
const openSettings = () => {
  console.log('Open settings')
}

// 切换输入模式
const toggleInputMode = () => {
  inputMode.value = inputMode.value === 'text' ? 'voice' : 'text'
  console.log('Toggle input mode:', inputMode.value)
}

// 切换快捷菜单
const toggleQuickMenu = () => {
  showQuickMenu.value = !showQuickMenu.value
  console.log('Toggle quick menu:', showQuickMenu.value)
}

// 发送消息
const sendMessage = async () => {
  if (!inputText.value.trim()) return

  // 添加用户消息
  userMessages.value.push({ text: inputText.value })

  const sentText = inputText.value
  inputText.value = ''

  try {
    // Call backend API
    const data = await api.sendMessage(sentText)
    if (data.message) {
      fortuneMessages.value.push({ text: data.message })
    }
  } catch (err) {
    // Fallback on error
    const replies = [
      '哈哈，我很乐意帮助你！',
      '好的，我收到了！',
      '今天真是美好的一天呢～',
      '只要努力，运气一定会来的！',
      '保持乐观的心态，好运就会降临！'
    ]
    const reply = replies[Math.floor(Math.random() * replies.length)]
    fortuneMessages.value.push({ text: reply })
  }

  console.log('Send message:', sentText)
  scrollToBottom()
  nextTick(() => {
    scrollToBottom()
  })
}

// 发送快捷短语
const sendQuickPhrase = async (phrase) => {
  userMessages.value.push({ text: phrase })
  showQuickMenu.value = false

  try {
    // Call backend API
    const data = await api.sendMessage(phrase)
    if (data.message) {
      fortuneMessages.value.push({ text: data.message })
    }
  } catch (err) {
    // Fallback on error
    const replies = [
      '哈哈，我很乐意帮助你！',
      '好的，我收到了！',
      '今天真是美好的一天呢～',
      '只要努力，运气一定会来的！',
      '保持乐观的心态，好运就会降临！'
    ]
    const reply = replies[Math.floor(Math.random() * replies.length)]
    fortuneMessages.value.push({ text: reply })
  }

  console.log('Send quick phrase:', phrase)
  scrollToBottom()
  nextTick(() => {
    scrollToBottom()
  })
}

// 开始录音
const startRecording = () => {
  isRecording.value = true
  console.log('Start recording')
}

// 停止录音
const stopRecording = async () => {
  isRecording.value = false
  // 模拟语音转文字并发送
  const mockVoiceTexts = ['今天天气真好呢', '我想和你聊聊天']
  const randomText = mockVoiceTexts[Math.floor(Math.random() * mockVoiceTexts.length)]
  userMessages.value.push({ text: randomText })

  try {
    const data = await api.sendMessage(randomText)
    if (data.message) {
      fortuneMessages.value.push({ text: data.message })
    } else {
      fortuneMessages.value.push({ text: '我听到啦！继续保持～' })
    }
  } catch (err) {
    fortuneMessages.value.push({ text: '我听到啦！继续保持～' })
  }

  console.log('Stop recording, send:', randomText)
  nextTick(() => {
    scrollToBottom()
  })
}

// 滚动到底部
const scrollToBottom = () => {
  if (messagesArea.value) {
    messagesArea.value.scrollTop = messagesArea.value.scrollHeight
  }
}

onMounted(async () => {
  console.log('Chat page mounted')
  await loadHistory()
  nextTick(() => {
    scrollToBottom()
  })
})
</script>

<style scoped>
.chat-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #FFF8DC;
}

/* 顶部导航 */
.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 50px;
  padding: 0 15px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.header-left, .header-right {
  width: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.back-icon, .settings-icon {
  font-size: 20px;
}

.header-center {
  display: flex;
  align-items: center;
  gap: 8px;
}

.fortune-name {
  font-size: 16px;
  font-weight: bold;
  color: #8B4513;
}

.fortune-level {
  font-size: 12px;
  color: #FFF;
  background: rgba(139, 69, 19, 0.3);
  padding: 2px 8px;
  border-radius: 10px;
}

/* 消息区域 */
.messages-area {
  flex: 1;
  overflow-y: auto;
  padding: 15px;
}

.messages-list {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.message-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

/* 财神消息在左边 */
.fortune-message {
  justify-content: flex-start;
}

.user-message {
  justify-content: flex-end;
}

.avatar-wrapper {
  flex-shrink: 0;
}

.fortune-avatar-small {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  box-shadow: 0 2px 6px rgba(255, 165, 0, 0.3);
}

.user-avatar-small {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #667EEA;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  box-shadow: 0 2px 6px rgba(102, 126, 234, 0.3);
}

/* 气泡样式 */
.message-bubble {
  max-width: 70%;
  padding: 10px 15px;
  border-radius: 15px;
  font-size: 14px;
  line-height: 1.5;
  word-break: break-word;
}

/* 财神金色气泡 */
.fortune-bubble {
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #5D3A1A;
  border-bottom-left-radius: 3px;
}

/* 用户蓝色气泡 */
.user-bubble {
  background: linear-gradient(135deg, #667EEA, #764BA2);
  color: #FFF;
  border-bottom-right-radius: 3px;
}

/* 输入区域 */
.input-area {
  background: #FFF;
  border-top: 1px solid #EEE;
  padding: 10px;
}

.quick-menu {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-bottom: 10px;
}

.quick-btn {
  padding: 6px 12px;
  background: rgba(255, 215, 0, 0.2);
  border: none;
  border-radius: 15px;
  font-size: 12px;
  color: #8B4513;
  cursor: pointer;
}

.input-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.toggle-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #F5F5F5;
  border: none;
  font-size: 18px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.text-input-wrapper {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
}

.text-input {
  flex: 1;
  height: 36px;
  padding: 0 12px;
  border: 1px solid #DDD;
  border-radius: 18px;
  font-size: 14px;
  outline: none;
}

.text-input:focus {
  border-color: #FFD700;
}

.send-btn {
  height: 36px;
  padding: 0 15px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border: none;
  border-radius: 18px;
  color: #FFF;
  font-size: 14px;
  cursor: pointer;
}

.send-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.voice-input-wrapper {
  flex: 1;
}

.voice-input-btn {
  width: 100%;
  height: 36px;
  background: linear-gradient(135deg, #667EEA, #764BA2);
  border: none;
  border-radius: 18px;
  color: #FFF;
  font-size: 14px;
  cursor: pointer;
  transition: transform 0.1s;
}

.voice-input-btn.recording {
  background: linear-gradient(135deg, #EF4444, #DC2626);
  animation: pulse 1s infinite;
}

@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.02); }
}

.quick-menu-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #F5F5F5;
  border: none;
  font-size: 20px;
  font-weight: bold;
  color: #666;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>