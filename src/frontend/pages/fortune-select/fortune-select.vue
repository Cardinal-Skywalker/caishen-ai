<template>
  <div class="fortune-select-page">
    <div class="header">
      <span class="back-btn" @click="goBack">←</span>
      <h1>选择你的财神</h1>
    </div>

    <div class="subtitle">请选择一位财神作为你的守护神</div>

    <div class="fortune-grid" v-if="fortuneTypes.length > 0">
      <div
        v-for="(fortune, index) in fortuneTypes"
        :key="fortune.id"
        class="fortune-card"
        :class="{ selected: selectedId === fortune.id }"
        @click="selectFortune(fortune)"
      >
        <div class="avatar">{{ fortune.avatar_emoji }}</div>
        <div class="name">{{ fortune.name }}</div>
        <div class="title">{{ fortune.title }}</div>
      </div>
    </div>

    <div class="loading" v-else-if="loading">加载中...</div>
    <div class="error" v-else-if="error">{{ error }}</div>

    <!-- Detail Modal -->
    <div class="modal-overlay" v-if="showModal" @click="closeModal">
      <div class="modal-content" @click.stop>
        <div class="modal-avatar">{{ selectedFortune?.avatar_emoji }}</div>
        <h2>{{ selectedFortune?.name }}</h2>
        <h3>{{ selectedFortune?.title }}</h3>
        <p class="description">{{ selectedFortune?.description }}</p>
        <p class="catchphrase" v-if="selectedFortune?.catchphrase">
          "{{ selectedFortune?.catchphrase }}"
        </p>
        <div class="modal-buttons">
          <button class="cancel-btn" @click="closeModal">取消</button>
          <button class="confirm-btn" @click="confirmSelection" :disabled="submitting">
            {{ submitting ? '选择中...' : '确认选择' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

const fortuneTypes = ref([])
const loading = ref(true)
const error = ref('')
const showModal = ref(false)
const selectedFortune = ref(null)
const selectedId = ref(null)
const submitting = ref(false)

const fetchFortuneTypes = async () => {
  loading.value = true
  error.value = ''

  try {
    const res = await fetch('/api/fortune-types?active=true')
    const data = await res.json()

    if (!res.ok) {
      error.value = data.error || '加载失败'
      return
    }

    fortuneTypes.value = data.fortune_types || []
  } catch (err) {
    error.value = '网络错误'
  } finally {
    loading.value = false
  }
}

const selectFortune = (fortune) => {
  selectedFortune.value = fortune
  selectedId.value = fortune.id
  showModal.value = true
}

const closeModal = () => {
  showModal.value = false
  selectedFortune.value = null
}

const confirmSelection = async () => {
  if (!selectedFortune.value || submitting.value) return

  submitting.value = true

  try {
    const token = localStorage.getItem('caigod_token')

    const res = await fetch('/api/fortune/select', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        fortuneTypeId: selectedFortune.value.id
      })
    })

    const data = await res.json()

    if (!res.ok || !data.success) {
      alert(data.error || '选择失败')
      return
    }

    // Redirect to home
    window.location.href = '/'
  } catch (err) {
    alert('网络错误')
  } finally {
    submitting.value = false
  }
}

const goBack = () => {
  router.push('/login')
}

onMounted(() => {
  fetchFortuneTypes()
})
</script>

<style scoped>
.fortune-select-page {
  min-height: 100vh;
  padding: 60px 20px 30px;
  background: linear-gradient(135deg, #FFF8DC 0%, #FFECB3 100%);
}

.header {
  display: flex;
  align-items: center;
  padding: 0 0 20px;
  margin-bottom: 20px;
}

.back-btn {
  font-size: 28px;
  color: #5D4037;
  cursor: pointer;
  padding: 5px 15px 5px 0;
}

.header h1 {
  flex: 1;
  text-align: center;
  font-size: 22px;
  color: #5D4037;
  margin: 0;
  padding-right: 45px;
}

.subtitle {
  text-align: center;
  color: #8B7355;
  font-size: 16px;
  margin-bottom: 30px;
}

.fortune-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 15px;
  padding: 10px;
}

.fortune-card {
  background: #FFF;
  border-radius: 16px;
  padding: 20px 10px;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;
  border: 3px solid transparent;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.fortune-card:active {
  transform: scale(0.95);
}

.fortune-card.selected {
  border-color: #FFD700;
  background: linear-gradient(135deg, #FFF9E6 0%, #FFECB3 100%);
}

.avatar {
  font-size: 40px;
  margin-bottom: 10px;
}

.name {
  font-size: 16px;
  font-weight: bold;
  color: #5D4037;
  margin-bottom: 5px;
}

.title {
  font-size: 13px;
  color: #8B7355;
}

.loading,
.error {
  text-align: center;
  padding: 40px;
  color: #666;
}

.error {
  color: #ff6b6b;
}

/* Modal */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.modal-content {
  background: #FFF;
  border-radius: 20px;
  padding: 30px;
  width: 85%;
  max-width: 320px;
  text-align: center;
  margin: 20px;
}

.modal-avatar {
  font-size: 60px;
  margin-bottom: 15px;
}

.modal-content h2 {
  color: #5D4037;
  font-size: 24px;
  margin: 0 0 5px;
}

.modal-content h3 {
  color: #8B7355;
  font-size: 16px;
  font-weight: normal;
  margin: 0 0 20px;
}

.description {
  color: #666;
  font-size: 14px;
  line-height: 1.6;
  margin-bottom: 15px;
}

.catchphrase {
  color: #FF8C00;
  font-size: 14px;
  font-style: italic;
  margin-bottom: 25px;
}

.modal-buttons {
  display: flex;
  gap: 15px;
  justify-content: center;
}

.cancel-btn {
  flex: 1;
  padding: 12px;
  background: #F5F5F5;
  border: none;
  border-radius: 10px;
  color: #666;
  font-size: 16px;
  cursor: pointer;
}

.confirm-btn {
  flex: 1;
  padding: 12px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border: none;
  border-radius: 10px;
  color: #5D4037;
  font-size: 16px;
  font-weight: bold;
  cursor: pointer;
}

.confirm-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>