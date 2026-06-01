<template>
  <div class="page-container">
    <div class="page-header">
      <h2>养成</h2>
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
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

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