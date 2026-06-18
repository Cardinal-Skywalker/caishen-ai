<!-- 财神AI玩偶 - 聊天页面 -->
<template>
  <div class="chat-page">
    <!-- 顶部导航栏 -->
    <div class="chat-header">
      <div class="header-left" @click="goBack">
        <span class="back-icon">←</span>
      </div>
      <div class="header-center">
        <div class="fortune-info">
          <span class="fortune-name">{{ fortuneName }}</span>
          <span v-if="fortuneTitle" class="fortune-title">·{{ fortuneTitle }}</span>
        </div>
        <span class="fortune-level">Lv.{{ fortuneLevel }}</span>
      </div>
      <div class="header-right" @click="openSettings">
        <span class="settings-icon">⚙️</span>
      </div>
    </div>

    <!-- 消息区域 -->
    <div class="messages-area" ref="messagesArea">
      <div class="messages-list">
        <!-- 遍历合并后的消息列表，按时间戳排序 -->
        <div v-for="msg in messages" :key="msg.id" class="message-item" :class="msg.sender === 'fortune' ? 'fortune-message' : 'user-message'">
          <!-- 财神消息显示在左侧 -->
          <template v-if="msg.sender === 'fortune'">
            <div class="avatar-wrapper">
              <div class="fortune-avatar-small">🧧</div>
            </div>
            <div class="message-bubble fortune-bubble">
              {{ msg.text }}
            </div>
          </template>
          <!-- 用户消息显示在右侧 -->
          <template v-else>
            <div class="message-bubble user-bubble">
              {{ msg.text }}
            </div>
            <div class="avatar-wrapper">
              <div class="user-avatar-small">👤</div>
            </div>
          </template>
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
import { ref, onMounted, nextTick, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import api from '../../src/api.js'

// 财神信息 (从后端 API 加载实际选择的财神)
const fortuneName = ref('赵公神')
const fortuneTitle = ref('')
const fortuneLevel = ref(5)
const loadingFortune = ref(false)

// 消息列表 - 合并为单一列表，按时间戳排序
const messages = ref([])

// Load the user's selected fortune info from the backend
const loadFortuneInfo = async () => {
  loadingFortune.value = true
  try {
    const data = await api.getStatus()
    if (data.fortune) {
      fortuneName.value = data.fortune.fortune_name || '财神'
      fortuneTitle.value = data.fortune.fortune_title || ''
      // Derive level from intimacy
      const intimacy = data.fortune.intimacy_value || 0
      if (intimacy < 100) fortuneLevel.value = 1
      else if (intimacy < 300) fortuneLevel.value = 2
      else if (intimacy < 600) fortuneLevel.value = 3
      else if (intimacy < 1000) fortuneLevel.value = 4
      else fortuneLevel.value = 5
      console.log('[Chat] Loaded fortune:', fortuneName.value, fortuneTitle.value, 'Lv.', fortuneLevel.value)
    }
  } catch (err) {
    console.error('[Chat] loadFortuneInfo error:', err)
  } finally {
    loadingFortune.value = false
  }
}

// Load history from API (the source of truth). localStorage is a cache
// for fast initial render between page mounts, but API is always authoritative.
const loading = ref(false)
const loadHistory = async () => {
  loading.value = true
  try {
    // Always hit the API first - it has the actual saved messages
    const data = await api.getHistory(50, 0)
    const apiMessages = (data.messages || []).map(msg => ({
      id: msg.id || (Date.now() + Math.random()),
      sender: msg.sender_type,
      text: msg.content,
      timestamp: msg.created_at || new Date().toISOString(),
      _db: true   // mark as loaded from DB
    }))

    if (apiMessages.length > 0) {
      messages.value = apiMessages
    } else {
      // No history yet - show welcome message with the actual fortune name
      messages.value = [
        { id: 1, sender: 'fortune', text: `你好！我是财神${fortuneName.value}，今天需要我帮你招财吗？`, timestamp: new Date().toISOString(), _db: false }
      ]
    }
    saveToLocalStorage()
  } catch (err) {
    console.error('[Chat] loadHistory error:', err)
    // Network error: fall back to localStorage cache
    const saved = localStorage.getItem('chat_messages')
    if (saved) {
      try {
        messages.value = JSON.parse(saved)
      } catch (e) {
        messages.value = [
          { id: 1, sender: 'fortune', text: '你好！我是财神，今天需要我帮你招财吗？', timestamp: new Date().toISOString() }
        ]
      }
    } else {
      messages.value = [
        { id: 1, sender: 'fortune', text: '你好！我是财神，今天需要我帮你招财吗？', timestamp: new Date().toISOString() }
      ]
    }
  } finally {
    loading.value = false
  }
}

// Save to localStorage
const saveToLocalStorage = () => {
  localStorage.setItem('chat_messages', JSON.stringify(messages.value))
}

// 输入相关
const inputMode = ref('text') // 'text' or 'voice'
const inputText = ref('')
const isRecording = ref(false)
const showQuickMenu = ref(false)

// 引入 router
import { useRouter } from 'vue-router'

// DOM 引用
const messagesArea = ref(null)

// 使用 Vue Router
const router = useRouter()

// BUG FIX 1: 跳转到首页 - 使用 Vue Router
const goBack = () => {
  // 使用 router.back() 返回上一页，或回到首页
  router.push('/')
}

// BUG FIX 2: 打开设置 - 跳转到设置页面
const openSettings = () => {
  router.push('/settings')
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

  // BUG FIX 3: 添加用户消息到合并列表
  const userMsg = {
    id: Date.now(),
    sender: 'user',
    text: inputText.value,
    timestamp: new Date().toISOString()
  }
  messages.value.push(userMsg)
  saveToLocalStorage()

  const sentText = inputText.value
  inputText.value = ''

  try {
    // Call backend API
    const data = await api.sendMessage(sentText)
    if (data.message) {
      messages.value.push({
        id: Date.now() + 1,
        sender: 'fortune',
        text: data.message,
        timestamp: new Date().toISOString()
      })
      saveToLocalStorage()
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
    messages.value.push({
      id: Date.now() + 1,
      sender: 'fortune',
      text: reply,
      timestamp: new Date().toISOString()
    })
  }

  console.log('Send message:', sentText)
  scrollToBottom()
  nextTick(() => {
    scrollToBottom()
  })
}

// 发送快捷短语
const sendQuickPhrase = async (phrase) => {
  // BUG FIX 3: 添加到合并列表
  messages.value.push({
    id: Date.now(),
    sender: 'user',
    text: phrase,
    timestamp: new Date().toISOString()
  })
  showQuickMenu.value = false

  try {
    // Call backend API
    const data = await api.sendMessage(phrase)
    if (data.message) {
      messages.value.push({
        id: Date.now() + 1,
        sender: 'fortune',
        text: data.message,
        timestamp: new Date().toISOString()
      })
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
    messages.value.push({
      id: Date.now() + 1,
      sender: 'fortune',
      text: reply,
      timestamp: new Date().toISOString()
    })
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

  // BUG FIX 3: 添加到合并列表
  messages.value.push({
    id: Date.now(),
    sender: 'user',
    text: randomText,
    timestamp: new Date().toISOString()
  })

  try {
    const data = await api.sendMessage(randomText)
    if (data.message) {
      messages.value.push({
        id: Date.now() + 1,
        sender: 'fortune',
        text: data.message,
        timestamp: new Date().toISOString()
      })
    } else {
      messages.value.push({
        id: Date.now() + 1,
        sender: 'fortune',
        text: '我听到啦！继续保持～',
        timestamp: new Date().toISOString()
      })
    }
  } catch (err) {
    messages.value.push({
      id: Date.now() + 1,
      sender: 'fortune',
      text: '我听到啦！继续保持～',
      timestamp: new Date().toISOString()
    })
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
  await loadFortuneInfo()
  await loadHistory()
  nextTick(() => {
    scrollToBottom()
  })
})

// Re-load history when user navigates to chat (in case component was kept alive)
const route = useRoute()
watch(() => route.path, async (newPath) => {
  if (newPath === '/chat') {
    console.log('[Chat] Route re-entered, reloading history')
    await loadFortuneInfo()
    await loadHistory()
    nextTick(() => scrollToBottom())
  }
})
</script>

<style scoped>
.chat-page {
  display: flex;
  flex-direction: column;
  /* 关键: 用 100% 占满父容器 (.content)，不要用 100vh — 否则在桌面预览或
     父容器比视口矮时，header 和 input 会跑出可视区 */
  height: 100%;
  min-height: 0;
  background: #FFF8DC;
  position: relative;
  /* 移动端: 当父容器刚好是视口大小时，100vh 也作为回退 */
  min-height: 100vh;
  min-height: 100dvh;
}

/* 顶部导航 */
.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 50px;
  padding: 0 15px;
  padding-top: env(safe-area-inset-top, 0);
  /* 安全区: 用 calc 防止 env 在不支持的浏览器下让高度变 0 */
  min-height: calc(50px + env(safe-area-inset-top, 0));
  background: linear-gradient(135deg, #FFD700, #FFA500);
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  flex-shrink: 0;
  position: sticky;
  top: 0;
  z-index: 10;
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

.fortune-title {
  font-size: 12px;
  color: #FFF;
  font-weight: normal;
  margin-left: 4px;
  opacity: 0.85;
}

.fortune-info {
  display: flex;
  align-items: baseline;
  gap: 2px;
}

.fortune-level {
  font-size: 12px;
  color: #FFF;
  background: rgba(139, 69, 19, 0.3);
  padding: 2px 8px;
  border-radius: 10px;
}

/* 消息区域 - 唯一可滚动区域，必须 min-height: 0 才能在 flex 中正确收缩 */
.messages-area {
  flex: 1 1 0;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  padding: 15px;
  overscroll-behavior: contain;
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

/* 输入区域 - 固定在底部 */
.input-area {
  background: #FFF;
  border-top: 1px solid #EEE;
  padding: 10px;
  /* iPhone X+ 底部安全区 */
  padding-bottom: calc(env(safe-area-inset-bottom, 0) + 10px);
  flex-shrink: 0;
  position: sticky;
  bottom: 0;
  z-index: 10;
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