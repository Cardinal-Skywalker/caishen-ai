<template>
  <div class="page-container">
    <div class="page-header">
      <h2>日记</h2>
    </div>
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
    <div class="diary-list">
      <div class="diary-card" v-for="i in 3" :key="i">
        <div class="diary-date">2026-06-0{{ i }}</div>
        <div class="diary-title">今天的美好时光</div>
        <div class="diary-summary">和财神一起度过了愉快的一天...</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const tabs = [
  { label: '全部', value: 'all' },
  { label: '日常', value: 'daily' },
  { label: '旅行', value: 'travel' },
  { label: '互动', value: 'interaction' },
  { label: '里程碑', value: 'milestone' }
]

const activeTab = ref('all')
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

.filter-tabs {
  display: flex;
  gap: 10px;
  margin-bottom: 20px;
  overflow-x: auto;
  padding-bottom: 10px;
}

.tab {
  padding: 8px 16px;
  background: #FFF;
  border-radius: 20px;
  font-size: 12px;
  color: #666;
  white-space: nowrap;
  cursor: pointer;
}

.tab.active {
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #FFF;
}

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
}

.diary-date {
  font-size: 12px;
  color: #999;
  margin-bottom: 8px;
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
}
</style>