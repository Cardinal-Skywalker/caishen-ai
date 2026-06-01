<template>
  <div class="page-container">
    <div class="page-header">
      <h2>养成</h2>
    </div>
    <div class="character-panel">
      <div class="radar-chart">
        <div class="chart-placeholder">
          <span>性格雷达图</span>
        </div>
      </div>
      <div class="persona-card">
        <div class="persona-title">严肃认真型</div>
        <div class="persona-desc">稳重可靠，注重礼节</div>
      </div>
    </div>
    <div class="task-section">
      <h3>每日任务</h3>
      <div class="task-list">
        <div class="task-item">
          <div class="task-name">对话 5 分钟</div>
          <div class="progress-bar"><div class="progress-fill" style="width: 60%"></div></div>
          <div class="task-reward">+50 金币</div>
        </div>
        <div class="task-item">
          <div class="task-name">喂食</div>
          <div class="progress-bar"><div class="progress-fill" style="width: 100%"></div></div>
          <div class="task-reward">+30 金币</div>
        </div>
        <div class="task-item">
          <div class="task-name">查看日记</div>
          <div class="progress-bar"><div class="progress-fill" style="width: 0%"></div></div>
          <div class="task-reward">+20 金币</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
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

.radar-chart {
  margin-bottom: 15px;
}

.chart-placeholder {
  height: 150px;
  background: #f5f5f5;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
}

.persona-card {
  text-align: center;
}

.persona-title {
  font-size: 16px;
  color: #8B4513;
  font-weight: bold;
  margin-bottom: 5px;
}

.persona-desc {
  font-size: 12px;
  color: #666;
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
</style>