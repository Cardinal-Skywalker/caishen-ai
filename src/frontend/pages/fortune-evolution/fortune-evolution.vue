<!-- 财神进化 - 展示5个进化阶段与当前进度 -->
<template>
  <div class="page-container">
    <div class="page-header">
      <span class="back-btn" @click="goBack">←</span>
      <h2>财神进化</h2>
      <span class="intimacy-display">
        <span class="heart">❤️</span>
        <span class="intimacy-num">{{ intimacy }}</span>
      </span>
    </div>

    <div class="fortune-name-banner">
      <span class="fortune-name-cn">{{ fortuneName }}</span>
      <span class="fortune-name-title">{{ fortuneTitle }}</span>
    </div>

    <!-- 进化进度条 -->
    <div class="progress-section">
      <div class="progress-info">
        <span>{{ currentStageName }} ({{ currentStage }}/5)</span>
        <span v-if="nextStageName">距 {{ nextStageName }}: {{ intimacy }} / {{ nextThreshold }}</span>
        <span v-else>已达最高阶段</span>
      </div>
      <div class="progress-bar">
        <div class="progress-fill" :style="{ width: progressPercent + '%' }"></div>
      </div>
      <div class="progress-percent">{{ progressPercent }}%</div>
    </div>

    <!-- 进化阶段卡片 -->
    <div class="stages-grid">
      <div
        v-for="stage in 5"
        :key="stage"
        class="stage-card"
        :class="{
          current: stage === currentStage,
          unlocked: stage <= currentStage,
          'next-up': stage === currentStage + 1
        }"
      >
        <div class="stage-header">
          <span class="stage-num">第{{ stage }}阶</span>
          <span class="stage-name">{{ stageNames[stage] }}</span>
          <span v-if="stage <= currentStage" class="stage-status unlocked-tag">✓ 已达成</span>
          <span v-else-if="stage === currentStage + 1" class="stage-status next-tag">下一阶</span>
          <span v-else class="stage-status locked-tag">🔒 未解锁</span>
        </div>
        <div class="stage-image-wrap">
          <img
            v-if="stageImages[stage]"
            :src="stageImages[stage]"
            :alt="`Stage ${stage}`"
            class="stage-image"
            @error="onStageImageError(stage)"
          />
          <div v-else class="stage-image-placeholder">
            <span class="placeholder-emoji">{{ stageEmojis[stage - 1] }}</span>
            <span class="placeholder-hint">未生成</span>
          </div>
          <div v-if="!stageImages[stage] && stage <= currentStage" class="no-image-overlay">
            <span>未配置形象</span>
          </div>
        </div>
        <div class="stage-requirement">
          <span v-if="stage === 1">亲密度 0 - 默认形态</span>
          <span v-else>需要亲密度 ≥ {{ allThresholds[stage] }}</span>
        </div>
      </div>
    </div>

    <!-- 进化按钮 -->
    <div v-if="canEvolve" class="evolve-action">
      <button class="evolve-btn" :disabled="evolving" @click="doEvolve">
        {{ evolving ? '进化中...' : `进化到 ${nextStageName}!` }}
      </button>
      <p class="evolve-hint-text">亲密度已达到 {{ nextThreshold }}，可进化！</p>
    </div>

    <div v-else-if="nextStageName" class="evolve-locked">
      <p>还需 {{ nextThreshold - intimacy }} 亲密度才能进化到 {{ nextStageName }}</p>
      <p class="hint">通过对话、送礼、互动提升亲密度</p>
    </div>

    <div v-else class="evolve-max">
      <p>🎉 已达到最高阶段！</p>
    </div>

    <!-- 进化结果弹窗 -->
    <div v-if="evolveResult" class="result-modal" @click="closeResult">
      <div class="result-content" @click.stop>
        <div class="result-icon">✨</div>
        <h3>进化成功！</h3>
        <p>{{ evolveResult.message }}</p>
        <p class="result-detail">从 <b>{{ stageNames[evolveResult.from_stage] }}</b> 进化到 <b>{{ stageNames[evolveResult.to_stage] }}</b></p>
        <img v-if="evolveResult.character_image" :src="evolveResult.character_image" class="result-image" />
        <button class="result-btn" @click="closeResult">太棒了</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

const token = ref('')
const intimacy = ref(0)
const currentStage = ref(1)
const currentStageName = ref('初现')
const nextStageName = ref('小成')
const nextThreshold = ref(100)
const progressPercent = ref(0)
const canEvolve = ref(false)
const evolving = ref(false)
const evolveResult = ref(null)
const fortuneName = ref('')
const fortuneTitle = ref('')
const stageImages = ref({ 1: null, 2: null, 3: null, 4: null, 5: null })

const stageNames = {
  1: '初现',
  2: '小成',
  3: '大成',
  4: '圆满',
  5: '极道'
}
const stageEmojis = ['🧒', '🧑', '👨', '🧙', '🌟']
const allThresholds = { 1: 0, 2: 100, 3: 300, 4: 600, 5: 1000 }

const onStageImageError = (stage) => {
  stageImages.value[stage] = null
}

const goBack = () => {
  router.push('/')
}

const loadEvolutionInfo = async () => {
  try {
    const res = await fetch('/api/fortune-assets/evolution-info', {
      headers: { 'Authorization': `Bearer ${token.value}` }
    })
    const data = await res.json()
    if (data.success) {
      intimacy.value = data.intimacy
      currentStage.value = data.current_stage
      currentStageName.value = data.current_stage_name
      nextStageName.value = data.next_stage_name || ''
      nextThreshold.value = data.next_threshold || 0
      progressPercent.value = data.progress
      canEvolve.value = data.can_evolve
    }
  } catch (err) {
    console.error('Load evolution info error:', err)
  }
}

const loadFortuneName = async () => {
  try {
    const res = await fetch('/api/fortune-assets/visual', {
      headers: { 'Authorization': `Bearer ${token.value}` }
    })
    const data = await res.json()
    if (data.success) {
      fortuneName.value = data.visual.fortune_name
      fortuneTitle.value = data.visual.fortune_title
    }
  } catch (err) {
    console.error('Load fortune name error:', err)
  }
}

const loadStageImages = async () => {
  // Load images for all 5 stages of the current user's fortune
  // Get user's fortune_code first
  let myCode = null
  try {
    const visualRes = await fetch('/api/fortune-assets/visual', {
      headers: { 'Authorization': `Bearer ${token.value}` }
    })
    const visualData = await visualRes.json()
    myCode = visualData.visual?.fortune_code
  } catch (e) {
    console.error('Load visual for stage images error:', e)
  }
  if (!myCode) return

  // Load all 5 stages in parallel
  const stagePromises = []
  for (let s = 1; s <= 5; s++) {
    stagePromises.push(
      fetch(`/api/fortune-assets/stage/${s}`, {
        headers: { 'Authorization': `Bearer ${token.value}` }
      })
        .then(r => r.json())
        .then(data => {
          if (data.success && data.assets) {
            const match = data.assets.find(a => a.fortune_code === myCode)
            if (match?.image_url) {
              stageImages.value[s] = match.image_url
            }
          }
        })
        .catch(err => console.error(`Load stage ${s} image error:`, err))
    )
  }
  await Promise.all(stagePromises)
}

const doEvolve = async () => {
  if (evolving.value || !canEvolve.value) return
  evolving.value = true
  try {
    const res = await fetch('/api/fortune-assets/evolve', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token.value}`
      }
    })
    const data = await res.json()
    if (data.success) {
      evolveResult.value = data
      // Refresh data
      await loadEvolutionInfo()
      await loadStageImages()
    } else {
      alert(data.message || '进化失败')
    }
  } catch (err) {
    console.error('Evolve error:', err)
    alert('进化失败')
  } finally {
    evolving.value = false
  }
}

const closeResult = () => {
  evolveResult.value = null
}

onMounted(async () => {
  token.value = localStorage.getItem('caigod_token') || ''
  if (!token.value) {
    router.push('/login')
    return
  }
  await Promise.all([loadEvolutionInfo(), loadFortuneName()])
  await loadStageImages()
})
</script>

<style scoped>
.page-container {
  min-height: 100vh;
  background: linear-gradient(135deg, #FFF8DC 0%, #FFE4B5 100%);
  padding-bottom: 30px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 15px 20px;
  background: linear-gradient(135deg, #FFD700 0%, #FFA500 100%);
  position: sticky;
  top: 0;
  z-index: 100;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.back-btn {
  font-size: 24px;
  color: #8B4513;
  cursor: pointer;
  padding: 5px 10px;
  font-weight: bold;
}

.page-header h2 {
  margin: 0;
  font-size: 18px;
  color: #8B4513;
}

.intimacy-display {
  display: flex;
  align-items: center;
  gap: 4px;
  background: rgba(255,255,255,0.4);
  padding: 4px 12px;
  border-radius: 15px;
  font-weight: bold;
  color: #8B4513;
}

.heart {
  font-size: 14px;
}

.intimacy-num {
  font-size: 14px;
}

.fortune-name-banner {
  text-align: center;
  margin: 20px 0 10px;
}

.fortune-name-cn {
  font-size: 22px;
  font-weight: bold;
  color: #8B4513;
  margin-right: 8px;
}

.fortune-name-title {
  font-size: 14px;
  color: #999;
}

.progress-section {
  margin: 15px 20px;
  padding: 15px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}

.progress-info {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
  color: #666;
  margin-bottom: 8px;
}

.progress-bar {
  height: 12px;
  background: #EEE;
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 5px;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #FFD700, #FFA500, #FF4500);
  border-radius: 6px;
  transition: width 0.5s ease;
}

.progress-percent {
  text-align: right;
  font-size: 12px;
  color: #999;
}

.stages-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 0 20px;
  margin-bottom: 20px;
}

.stage-card {
  background: #fff;
  border-radius: 12px;
  padding: 15px;
  display: flex;
  align-items: center;
  gap: 15px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
  border: 2px solid transparent;
  transition: all 0.3s;
}

.stage-card.current {
  border-color: #FFD700;
  box-shadow: 0 4px 16px rgba(255, 215, 0, 0.3);
  transform: scale(1.02);
}

.stage-card.unlocked {
  background: linear-gradient(135deg, #FFF8DC, #fff);
}

.stage-card.next-up {
  border-color: #FFA500;
  border-style: dashed;
  opacity: 0.85;
}

.stage-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 90px;
}

.stage-num {
  font-size: 12px;
  color: #999;
  font-weight: bold;
}

.stage-name {
  font-size: 18px;
  font-weight: bold;
  color: #8B4513;
}

.stage-status {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 8px;
  display: inline-block;
  width: fit-content;
}

.unlocked-tag {
  color: #4CAF50;
  background: #E8F5E9;
}

.next-tag {
  color: #FF8C00;
  background: #FFF3E0;
}

.locked-tag {
  color: #999;
  background: #F5F5F5;
}

.stage-image-wrap {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  overflow: hidden;
  position: relative;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stage-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.stage-image-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: white;
}

.placeholder-emoji {
  font-size: 32px;
}

.placeholder-hint {
  font-size: 10px;
  margin-top: 2px;
}

.no-image-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: rgba(0,0,0,0.6);
  color: white;
  font-size: 10px;
  text-align: center;
  padding: 2px 0;
}

.stage-requirement {
  flex: 1;
  font-size: 13px;
  color: #666;
}

.evolve-action, .evolve-locked, .evolve-max {
  text-align: center;
  padding: 20px;
}

.evolve-btn {
  padding: 14px 40px;
  background: linear-gradient(135deg, #FFD700, #FFA500, #FF4500);
  background-size: 200% 200%;
  animation: gradient-shift 3s ease infinite;
  border: none;
  border-radius: 30px;
  color: white;
  font-size: 18px;
  font-weight: bold;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(255, 165, 0, 0.5);
  transition: transform 0.2s;
}

.evolve-btn:hover:not(:disabled) {
  transform: scale(1.05);
}

.evolve-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@keyframes gradient-shift {
  0%, 100% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
}

.evolve-hint-text {
  margin-top: 10px;
  color: #FF4500;
  font-size: 14px;
  font-weight: bold;
}

.evolve-locked p, .evolve-max p {
  margin: 8px 0;
  color: #666;
  font-size: 14px;
}

.hint {
  font-size: 12px;
  color: #999;
}

/* Result modal */
.result-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  animation: fadeIn 0.3s;
}

.result-content {
  background: #fff;
  border-radius: 20px;
  padding: 30px 25px;
  width: 80%;
  max-width: 320px;
  text-align: center;
  animation: pop 0.4s;
}

.result-icon {
  font-size: 50px;
  margin-bottom: 10px;
  animation: spin 2s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes pop {
  0% { transform: scale(0.5); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.result-content h3 {
  color: #FFD700;
  font-size: 22px;
  margin: 10px 0;
}

.result-detail {
  color: #666;
  font-size: 13px;
  margin: 10px 0;
}

.result-image {
  width: 150px;
  height: 150px;
  border-radius: 50%;
  object-fit: cover;
  margin: 15px 0;
  border: 4px solid #FFD700;
  box-shadow: 0 0 30px rgba(255, 215, 0, 0.5);
}

.result-btn {
  padding: 12px 30px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border: none;
  border-radius: 25px;
  color: white;
  font-size: 16px;
  cursor: pointer;
  font-weight: bold;
}
</style>
