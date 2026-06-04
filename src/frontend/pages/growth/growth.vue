<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-left"></div>
      <h2>养成</h2>
      <div class="header-right" @click="goToShop">
        <span class="shop-icon">🛒</span>
        <span class="shop-text">商店</span>
      </div>
    </div>

    <!-- Character Panel -->
    <div class="character-panel">
      <!-- Radar Chart -->
      <div class="radar-chart">
        <svg viewBox="0 0 200 200" class="radar-svg">
          <!-- Background circles -->
          <circle cx="100" cy="100" r="80" class="radar-grid" />
          <circle cx="100" cy="100" r="60" class="radar-grid" />
          <circle cx="100" cy="100" r="40" class="radar-grid" />
          <circle cx="100" cy="100" r="20" class="radar-grid" />

          <!-- Axis lines -->
          <line x1="100" y1="20" x2="100" y2="180" class="radar-axis" />
          <line x1="20" y1="100" x2="180" y2="100" class="radar-axis" />
          <line x1="43" y1="43" x2="157" y2="157" class="radar-axis" />
          <line x1="157" y1="43" x2="43" y2="157" class="radar-axis" />

          <!-- Data polygon -->
          <polygon
            :points="radarPoints"
            class="radar-data-polygon"
          />

          <!-- Labels -->
          <text x="100" y="15" class="radar-label">严肃度</text>
          <text x="100" y="195" class="radar-label" text-anchor="middle">亲和力</text>
          <text x="15" y="105" class="radar-label">财运</text>
          <text x="185" y="105" class="radar-label">幸运值</text>
          <text x="30" y="35" class="radar-label">魅力</text>
          <text x="170" y="35" class="radar-label">智慧</text>
        </svg>
      </div>

      <!-- Persona Card -->
      <div class="persona-card">
        <div class="persona-title">{{ persona.title }}</div>
        <div class="persona-catchphrase">"{{ persona.catchphrase }}"</div>
        <div class="persona-desc">{{ persona.description }}</div>
        <div class="fortune-style">
          <span class="style-label">财运风格:</span>
          <span class="style-value">{{ persona.fortuneStyle }}</span>
        </div>
      </div>
    </div>

    <!-- Drift Timeline -->
    <div class="timeline-section">
      <h3>成长轨迹 (30天)</h3>
      <div class="timeline">
        <div
          v-for="(day, index) in driftTimeline"
          :key="index"
          class="timeline-item"
          :class="{ active: day.active }"
        >
          <div class="day-dot"></div>
          <div class="day-info">
            <span class="day-date">{{ day.date }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Daily Tasks -->
    <div class="task-section">
      <h3>每日任务</h3>
      <div class="task-list">
        <div class="task-item" v-for="task in dailyTasks" :key="task.id">
          <div class="task-name">{{ task.name }}</div>
          <div class="progress-bar">
            <div class="progress-fill" :style="{ width: task.progress + '%' }"></div>
          </div>
          <div class="task-reward">{{ task.reward }}</div>
        </div>
      </div>
    </div>

    <!-- Weekly Challenges -->
    <div class="task-section weekly-section">
      <h3>本周挑战</h3>
      <div class="task-list">
        <div class="task-item challenge-item" v-for="task in weeklyTasks" :key="task.id">
          <div class="challenge-icon">{{ task.icon }}</div>
          <div class="challenge-info">
            <div class="task-name">{{ task.name }}</div>
            <div class="progress-bar">
              <div class="progress-fill" :style="{ width: task.progress + '%' }"></div>
            </div>
            <div class="task-progress-text">{{ task.current }}/{{ task.target }}</div>
          </div>
          <div class="task-reward">{{ task.reward }}</div>
        </div>
      </div>
    </div>

    <!-- Achievement Wall -->
    <div class="achievement-section">
      <h3>成就墙</h3>
      <div class="achievement-grid">
        <div
          class="achievement-item"
          v-for="achievement in achievements"
          :key="achievement.id"
          :class="{ locked: !achievement.unlocked }"
        >
          <div class="achievement-icon">{{ achievement.icon }}</div>
          <div class="achievement-name">{{ achievement.name }}</div>
          <div class="achievement-desc">{{ achievement.description }}</div>
        </div>
      </div>
    </div>

    <!-- Task History -->
    <div class="history-section">
      <h3>任务记录 (30天)</h3>
      <div class="history-list">
        <div
          class="history-item"
          v-for="record in taskHistory"
          :key="record.date"
        >
          <div class="history-date">{{ record.date }}</div>
          <div class="history-content">
            <span class="history-task-name">{{ record.task }}</span>
            <span class="history-action">{{ record.action }}</span>
          </div>
          <div class="history-reward">{{ record.reward }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

// Navigate to shop
const goToShop = () => {
  router.push('/shop')
}

// Radar chart data - 6 dimensions
const radarData = ref([85, 70, 90, 65, 75, 80])

// Calculate polygon points for radar chart
const radarPoints = computed(() => {
  const center = 100
  const radius = 80
  const sides = 6
  const angleStep = (Math.PI * 2) / sides

  return radarData.value.map((value, i) => {
    const angle = angleStep * i - Math.PI / 2 // Start from top
    const r = (value / 100) * radius
    const x = center + r * Math.cos(angle)
    const y = center + r * Math.sin(angle)
    return `${x},${y}`
  }).join(' ')
})

// Persona data
const persona = ref({
  title: '严谨理财师',
  catchphrase: '稳扎稳打，积少成多',
  description: '你是一位踏实可靠的财运守护者，善于积累财富，对金钱有敏锐的触觉。每次互动都经过深思熟虑，喜欢稳定的理财方式。',
  fortuneStyle: '稳健型'
})

// Generate 30-day drift timeline
const driftTimeline = ref(
  Array.from({ length: 30 }, (_, i) => {
    const date = new Date()
    date.setDate(date.getDate() - (29 - i))
    const month = date.getMonth() + 1
    const day = date.getDate()
    return {
      date: `${month}/${day}`,
      active: Math.random() > 0.5 // Random activity for demo
    }
  })
)

// Daily tasks
const dailyTasks = ref([
  { id: 1, name: '对话 5 分钟', progress: 60, reward: '+50 金币' },
  { id: 2, name: '喂食', progress: 100, reward: '+30 金币' },
  { id: 3, name: '查看日记', progress: 0, reward: '+20 金币' }
])

// Weekly challenges
const weeklyTasks = ref([
  { id: 1, icon: '💬', name: '累计对话 30 分钟', progress: 70, current: 21, target: 30, reward: '+200 金币' },
  { id: 2, icon: '❤️', name: '互动 10 次', progress: 50, current: 5, target: 10, reward: '+150 金币' }
])

// Achievements
const achievements = ref([
  { id: 1, icon: '🌟', name: '初次相遇', description: '完成首次对话', unlocked: true },
  { id: 2, icon: '💬', name: '话匣子', description: '连续对话7天', unlocked: true },
  { id: 3, icon: '🥰', name: '亲密无间', description: '亲密度达到50', unlocked: true },
  { id: 4, icon: '💰', name: '小富翁', description: '获得1000金币', unlocked: true },
  { id: 5, icon: '📔', name: '记录者', description: '写满10篇日记', unlocked: false },
  { id: 6, icon: '🏆', name: '风云人物', description: '解锁全部成就', unlocked: false }
])

// Task history (last 30 days)
const taskHistory = ref(
  Array.from({ length: 15 }, (_, i) => {
    const date = new Date()
    date.setDate(date.getDate() - i)
    const month = date.getMonth() + 1
    const day = date.getDate()
    const tasks = ['对话', '喂食', '查看日记', '送礼物']
    const task = tasks[i % tasks.length]
    return {
      date: `${month}/${day}`,
      task: task,
      action: task === '对话' ? '对话 5 分钟' : task === '喂食' ? '投喂食物' : task === '查看日记' ? '浏览日记' : '送出礼物',
      reward: '+' + (task === '对话' ? 50 : task === '喂食' ? 30 : 20) + '金币'
    }
  })
)
</script>

<style scoped>
.page-container {
  min-height: 500px;
  padding: 20px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 15px;
}

.header-left {
  width: 50px;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  padding: 8px 12px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border-radius: 20px;
}

.shop-icon {
  font-size: 18px;
}

.shop-text {
  font-size: 14px;
  color: #333;
}

.page-header h2 {
  text-align: center;
  color: #8B4513;
  font-size: 20px;
}

.character-panel {
  background: #FFF;
  border-radius: 12px;
  padding: 15px;
  margin-bottom: 20px;
}

.task-section h3 {
  font-size: 16px;
  color: #8B4513;
  margin-bottom: 15px;
}

.task-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.task-item {
  background: #FFF;
  border-radius: 12px;
  padding: 12px 15px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.task-name {
  width: 100px;
  font-size: 14px;
  color: #333;
}

.progress-bar {
  flex: 1;
  height: 8px;
  background: #EEE;
  border-radius: 4px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #FFD700, #FFA500);
  border-radius: 4px;
}

.task-reward {
  font-size: 12px;
  color: #FFA500;
}

/* Weekly Challenge Styles */
.weekly-section {
  background: #FFFAF0;
}

.challenge-item {
  background: linear-gradient(135deg, #FFE4B5, #FFDAB9);
}

.challenge-icon {
  font-size: 24px;
}

.challenge-info {
  flex: 1;
}

.task-progress-text {
  font-size: 12px;
  color: #666;
  margin-top: 4px;
}

/* Achievement Wall Styles */
.achievement-section {
  background: #FFF;
  border-radius: 12px;
  padding: 15px;
  margin-bottom: 20px;
}

.achievement-section h3 {
  font-size: 16px;
  color: #8B4513;
  margin-bottom: 15px;
}

.achievement-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.achievement-item {
  background: linear-gradient(135deg, #FFF8DC, #FFE4B5);
  border-radius: 8px;
  padding: 10px;
  text-align: center;
  transition: transform 0.2s;
}

.achievement-item.locked {
  background: #F5F5F5;
  opacity: 0.6;
}

.achievement-item.locked .achievement-icon,
.achievement-item.locked .achievement-name,
.achievement-item.locked .achievement-desc {
  color: #999;
}

.achievement-item .achievement-icon {
  font-size: 24px;
  margin-bottom: 5px;
}

.achievement-name {
  font-size: 12px;
  color: #8B4513;
  font-weight: bold;
  margin-bottom: 3px;
}

.achievement-desc {
  font-size: 10px;
  color: #666;
}

/* Task History Styles */
.history-section {
  background: #FFF;
  border-radius: 12px;
  padding: 15px;
  margin-bottom: 20px;
}

.history-section h3 {
  font-size: 16px;
  color: #8B4513;
  margin-bottom: 15px;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.history-item {
  display: flex;
  align-items: center;
  padding: 8px;
  background: #FAFAFA;
  border-radius: 8px;
  gap: 10px;
}

.history-date {
  font-size: 12px;
  color: #999;
  width: 50px;
}

.history-content {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.history-task-name {
  font-size: 13px;
  color: #333;
}

.history-action {
  font-size: 11px;
  color: #888;
}

.history-reward {
  font-size: 12px;
  color: #FFA500;
}

/* Radar Chart Styles */
.radar-chart {
  width: 100%;
  aspect-ratio: 1;
  max-width: 220px;
  margin: 0 auto 15px;
}

.radar-svg {
  width: 100%;
  height: 100%;
}

.radar-grid {
  fill: none;
  stroke: #E0E0E0;
  stroke-width: 1;
}

.radar-axis {
  stroke: #E0E0E0;
  stroke-width: 1;
}

.radar-data-polygon {
  fill: rgba(255, 215, 0, 0.4);
  stroke: #FFD700;
  stroke-width: 2;
}

.radar-label {
  font-size: 10px;
  fill: #666;
  text-anchor: middle;
}

/* Persona Card */
.persona-card {
  background: linear-gradient(135deg, #FFF8DC, #FFE4B5);
  border-radius: 12px;
  padding: 15px;
  text-align: center;
  margin-bottom: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.persona-title {
  font-size: 20px;
  color: #8B4513;
  font-weight: bold;
  margin-bottom: 8px;
}

.persona-catchphrase {
  font-size: 14px;
  color: #D2691E;
  font-style: italic;
  margin-bottom: 10px;
}

.persona-desc {
  font-size: 12px;
  color: #666;
  line-height: 1.5;
  margin-bottom: 10px;
}

.fortune-style {
  padding-top: 10px;
  border-top: 1px dashed #DEB887;
}

.style-label {
  font-size: 12px;
  color: #8B4513;
  margin-right: 5px;
}

.style-value {
  font-size: 12px;
  color: #FF8C00;
  font-weight: bold;
}

/* Timeline Section */
.timeline-section {
  background: #FFF;
  border-radius: 12px;
  padding: 15px;
  margin-bottom: 20px;
}

.timeline-section h3 {
  font-size: 16px;
  color: #8B4513;
  margin-bottom: 15px;
}

.timeline {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.timeline-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.day-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #E0E0E0;
  border: 2px solid #CCC;
}

.timeline-item.active .day-dot {
  background: #FFD700;
  border-color: #FFA500;
}

.day-info {
  font-size: 10px;
  color: #999;
}

.day-date {
  white-space: nowrap;
}
</style>