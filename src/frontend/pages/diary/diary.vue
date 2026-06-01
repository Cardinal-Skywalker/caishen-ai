<template>
  <div class="page-container">
    <div class="page-header">
      <h2>日记</h2>
    </div>
    <div class="filter-toolbar">
      <div class="filter-tabs">
        <div
          v-for="tab in tabs"
          :key="tab.value"
          class="tab"
          :class="{ active: activeTab === tab.value }"
          @click="activeTab = tab.value"
        >
          {{ tab.label }}
        </div>
      </div>
      <div
        class="calendar-toggle"
        :class="{ active: showCalendar }"
        @click="showCalendar = !showCalendar"
      >
        <span class="calendar-icon">📅</span>
        <span class="calendar-text">{{ showCalendar ? '列表' : '日历' }}</span>
      </div>
    </div>

    <div v-if="showCalendar" class="calendar-view">
      <div class="calendar-header">
        <button class="nav-btn" @click="prevMonth">&lt;</button>
        <span class="month-label">{{ currentMonthLabel }}</span>
        <button class="nav-btn" @click="nextMonth">&gt;</button>
      </div>
      <div class="calendar-grid">
        <div class="weekday" v-for="day in weekDays" :key="day">{{ day }}</div>
        <div
          v-for="day in calendarDays"
          :key="day.date"
          class="calendar-day"
          :class="{ 'has-diary': day.hasDiary, 'empty': !day.date }"
        >
          {{ day.day }}
        </div>
      </div>
    </div>

    <div class="diary-list" v-else>
      <div
        v-for="diary in filteredDiaries"
        :key="diary.id"
        class="diary-card"
        :class="{ unread: !diary.read }"
        @click="viewDiary(diary)"
      >
        <div class="diary-date">{{ diary.date }}</div>
        <div class="diary-content">
          <div class="diary-info">
            <div class="diary-title">{{ diary.title }}</div>
            <div class="diary-summary">{{ diary.summary }}</div>
          </div>
          <div v-if="diary.image" class="diary-image">
            <img :src="diary.image" alt="diary image" />
          </div>
        </div>
        <div class="diary-footer">
          <div class="diary-tag" :class="'tag-' + diary.category">{{ diary.categoryLabel }}</div>
          <div v-if="!diary.read" class="unread-badge">未读</div>
        </div>
      </div>
      <div v-if="filteredDiaries.length === 0" class="empty-state">
        暂无日记
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const tabs = [
  { label: '全部', value: 'all' },
  { label: '日常', value: 'daily' },
  { label: '旅行', value: 'travel' },
  { label: '互动', value: 'interaction' },
  { label: '里程碑', value: 'milestone' }
]

const weekDays = ['日', '一', '二', '三', '四', '五', '六']

const categoryLabels = {
  daily: '日常',
  travel: '旅行',
  interaction: '互动',
  milestone: '里程碑'
}

const mockDiaries = [
  {
    id: 1,
    date: '2026-06-01',
    title: '今天的美好时光',
    summary: '和财神一起度过了愉快的一天，我们也去散步了',
    category: 'daily',
    read: false,
    image: ''
  },
  {
    id: 2,
    date: '2026-05-30',
    title: '第一次旅行',
    summary: '带财神去了一个很远的地方旅游，见到了很多新朋友',
    category: 'travel',
    read: true,
    image: ''
  },
  {
    id: 3,
    date: '2026-05-28',
    title: '亲密互动',
    summary: '今天和财神说了很多心里话，感觉更亲近了',
    category: 'interaction',
    read: true,
    image: ''
  },
  {
    id: 4,
    date: '2026-05-25',
    title: '达成成就',
    summary: '终于让财神开心地笑了，建立了深厚友谊',
    category: 'milestone',
    read: false,
    image: ''
  },
  {
    id: 5,
    date: '2026-05-20',
    title: '日常生活',
    summary: '平凡的一天，陪着财神吃饭睡觉',
    category: 'daily',
    read: true,
    image: ''
  }
]

const activeTab = ref('all')
const showCalendar = ref(false)
const currentMonth = ref(new Date())

const currentMonthLabel = computed(() => {
  const year = currentMonth.value.getFullYear()
  const month = currentMonth.value.getMonth() + 1
  return `${year}年${month}月`
})

const filteredDiaries = computed(() => {
  let diaries = mockDiaries.map(d => ({
    ...d,
    categoryLabel: categoryLabels[d.category]
  }))
  if (activeTab.value !== 'all') {
    diaries = diaries.filter(d => d.category === activeTab.value)
  }
  return diaries.sort((a, b) => new Date(b.date) - new Date(a.date))
})

const calendarDays = computed(() => {
  const year = currentMonth.value.getFullYear()
  const month = currentMonth.value.getMonth()
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const days = []
  for (let i = 0; i < firstDay; i++) {
    days.push({ day: '', date: '' })
  }
  for (let i = 1; i <= daysInMonth; i++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`
    days.push({
      day: i,
      date: dateStr,
      hasDiary: mockDiaries.some(d => d.date === dateStr)
    })
  }
  return days
})

const prevMonth = () => {
  currentMonth.value = new Date(
    currentMonth.value.getFullYear(),
    currentMonth.value.getMonth() - 1,
    1
  )
}

const nextMonth = () => {
  currentMonth.value = new Date(
    currentMonth.value.getFullYear(),
    currentMonth.value.getMonth() + 1,
    1
  )
}

const viewDiary = (diary) => {
  uni.navigateTo({
    url: `/pages/diary-detail/diary-detail?id=${diary.id}`
  })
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

.filter-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20px;
  gap: 10px;
}

.filter-tabs {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 5px;
  flex: 1;
}

.tab {
  padding: 8px 16px;
  background: #FFF;
  border-radius: 20px;
  font-size: 12px;
  color: #666;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.3s ease;
}

.tab:hover {
  transform: scale(1.05);
}

.tab.active {
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #FFF;
  box-shadow: 0 2px 8px rgba(255, 165, 0, 0.3);
}

.calendar-toggle {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 8px 12px;
  background: #FFF;
  border-radius: 20px;
  font-size: 12px;
  color: #666;
  cursor: pointer;
  transition: all 0.3s ease;
  white-space: nowrap;
}

.calendar-toggle.active {
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #FFF;
}

.calendar-icon {
  font-size: 14px;
}

/* Calendar View */
.calendar-view {
  background: #FFF;
  border-radius: 12px;
  padding: 15px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.calendar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
}

.nav-btn {
  background: none;
  border: none;
  font-size: 18px;
  color: #8B4513;
  cursor: pointer;
  padding: 5px 10px;
}

.month-label {
  font-size: 16px;
  font-weight: bold;
  color: #8B4513;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 5px;
}

.weekday {
  text-align: center;
  font-size: 12px;
  color: #999;
  padding: 5px;
}

.calendar-day {
  text-align: center;
  padding: 8px;
  font-size: 14px;
  color: #333;
  border-radius: 50%;
}

.calendar-day.empty {
  background: transparent;
}

.calendar-day.has-diary {
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #FFF;
  cursor: pointer;
}

/* Diary List */
.diary-list {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.diary-card {
  background: #FFF;
  border-radius: 12px;
  padding: 15px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  transition: all 0.3s ease;
  cursor: pointer;
}

.diary-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
}

.diary-card.unread {
  border-left: 3px solid #FFD700;
}

.diary-date {
  font-size: 12px;
  color: #999;
  margin-bottom: 8px;
}

.diary-content {
  display: flex;
  gap: 15px;
  margin-bottom: 10px;
}

.diary-info {
  flex: 1;
}

.diary-title {
  font-size: 16px;
  color: #8B4513;
  font-weight: bold;
  margin-bottom: 8px;
}

.diary-summary {
  font-size: 14px;
  color: #666;
  line-height: 1.5;
}

.diary-image img {
  width: 80px;
  height: 80px;
  border-radius: 8px;
  object-fit: cover;
}

.diary-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.diary-tag {
  padding: 4px 12px;
  border-radius: 12px;
  font-size: 11px;
  color: #FFF;
}

.tag-daily {
  background: #87CEEB;
}

.tag-travel {
  background: #9370DB;
}

.tag-interaction {
  background: #FF69B4;
}

.tag-milestone {
  background: #FFD700;
}

.unread-badge {
  padding: 2px 8px;
  background: #FF4444;
  color: #FFF;
  border-radius: 10px;
  font-size: 10px;
}

.empty-state {
  text-align: center;
  padding: 40px;
  color: #999;
  font-size: 14px;
}
</style>